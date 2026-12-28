import {test} from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {io,type Socket} from 'socket.io-client';
import {randomUUID} from 'node:crypto';
import type {Snapshot,Command,Ack} from '../src/protocol';
test('actual server keeps bank and player guesses private, validates atomic editor saves, game actions deduplicate',async()=>{
 const data=await mkdtemp(join(tmpdir(),'rubox-network-')),port=18789,base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,PORT:String(port),RUBOX_DATA_DIR:data},stdio:'ignore'}); const sockets:Socket[]=[];
 const post=(path:string,body:unknown,token?:string)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 try {
  for(let n=0;n<100;n++){try{if((await fetch(base+'/health')).ok)break}catch{}await new Promise(r=>setTimeout(r,50))}
  const editor=await (await post('/api/editor',{})).json() as {token:string};assert.ok(editor.token);
  const auth={Authorization:'Bearer '+editor.token};
  assert.equal((await fetch(base+'/api/pack')).status,403);
  const original=await (await fetch(base+'/api/pack',{headers:auth})).json() as any;assert.ok(original.items.length>=4);
  const saved={...original,title:'Проверка',items:Array.from({length:1000},(_,i)=>({...original.items[i%original.items.length],id:'test-'+i,question:'Уникальный вопрос '+i,answer:i})),comparisons:[{id:'p-test',leftId:'test-0',rightId:'test-'+original.items.length}]};
  assert.equal((await post('/api/pack',saved,editor.token)).status,200);
  assert.equal((await post('/api/pack',{...saved,items:[{...saved.items[0],answer:.1},...saved.items.slice(1)]},editor.token)).status,400);
  const bytes=Buffer.from(JSON.stringify({...saved,title:'Проверка — Юникод'}),'utf8');const split=bytes.indexOf(Buffer.from('—'))+1;assert.ok(split>0);
  const splitResponse=await new Promise<number>((ok,fail)=>{const req=request(base+'/api/pack',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+editor.token}},res=>{res.resume();res.on('end',()=>ok(res.statusCode||0))});req.on('error',fail);req.write(bytes.subarray(0,split));setTimeout(()=>req.end(bytes.subarray(split)),20)});assert.equal(splitResponse,200);
  saved.title='Проверка — Юникод';
  const persisted=JSON.parse(await readFile(join(data,'na-glaz-pack.json'),'utf8'));assert.deepEqual(persisted,saved);
  assert.equal((await fetch(base+'/src/games/na-glaz/content.json')).status,400);
  for(const name of await readdir('dist/assets')){const js=await readFile(join('dist/assets',name),'utf8');assert.ok(!js.includes(original.items[0].explanation),'default bank bundled into TV client')}
  const host=await (await post('/api/create',{})).json() as any;const players=[];for(let i=0;i<5;i++)players.push(await (await post('/api/join',{code:host.code,name:'Игрок '+i})).json());
  const views=new Map<Socket,Snapshot>();
  const connect=async(c:any)=>{const s=io(base,{auth:{code:c.code,token:c.token},transports:['websocket'],reconnection:false});sockets.push(s);s.on('snapshot',(v:Snapshot)=>views.set(s,v));await new Promise<void>((resolve,reject)=>{s.once('snapshot',()=>resolve());s.once('connect_error',reject)});return s}
  const tv=await connect(host),phones=[];for(const player of players)phones.push(await connect(player));
  const command=(s:Socket,c:Omit<Command,'id'|'revision'> & Record<string,unknown>,id=randomUUID())=>new Promise<Ack>((resolve,reject)=>s.timeout(3000).emit('command',{...c,id,revision:views.get(s)!.revision,gameEpoch:views.get(s)!.gameEpoch},(error:unknown,ack:Ack)=>error?reject(error):resolve(ack)));
  for(const p of phones)assert.ok((await command(p,{type:'ready',ready:true})).ok);
  await new Promise(r=>setTimeout(r,50));assert.ok((await command(tv,{type:'start'})).ok);await new Promise(r=>setTimeout(r,50));
  const g=views.get(tv)!.game!;assert.equal(g.phase,'prompt');assert.ok(!Object.hasOwn(g,'result'));assert.ok(!Object.hasOwn(g.question!,'answer'));
  const id=randomUUID();const ack=await command(phones[0],{type:'submit',phaseId:g.phaseId,value:100},id);assert.ok(ack.ok);
  await new Promise(r=>setTimeout(r,50));const retry=await command(phones[0],{type:'submit',phaseId:g.phaseId,value:100},id);assert.deepEqual(retry,ack);
  assert.equal((views.get(phones[0])!.game as any).guess,100);for(const p of phones.slice(1))assert.equal((views.get(p)!.game as any).guess,null);assert.ok(!JSON.stringify(views.get(tv)!.game).includes('"guess"'));
  for(const p of phones.slice(1))assert.ok((await command(p,{type:'submit',phaseId:g.phaseId,value:100})).ok);
  await new Promise(r=>setTimeout(r,50));const reveal=views.get(tv)!.game!;assert.equal(reveal.phase,'reveal');assert.ok(reveal.result);assert.equal(new Set(reveal.result!.rows.map(r=>r.rank)).size,1);assert.equal(new Set(reveal.result!.rows.map(r=>r.points)).size,1);
 } finally {for(const s of sockets)s.disconnect();child.kill();await rm(data,{recursive:true,force:true})}
});
