import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import http from 'node:http';
import {startServer} from '../runtime.mjs';
import {lobby, dispatch, phaseIdFor} from '../session.mjs';
import {createSeatReturn} from './seat-return.mjs';

test('pairing is scoped to a waiting phone and a single game, expires and does not renew on duplicate taps',()=>{
  const waiting=createSeatReturn();
  waiting.issue('one','game',0);
  const a=waiting.current('one','game',0);
  assert.match(a.code,/^\d{6}$/);
  waiting.issue('one','game',60000);
  assert.deepEqual(waiting.current('one','game',119999),a);
  waiting.issue('two','game',1000);
  const b=waiting.current('two','game',1000);
  assert.notEqual(a.code,b.code);
  assert.throws(()=>waiting.take(a.code,'game',120000));
  assert.equal(waiting.current('one','game',120000),null);
  assert.throws(()=>waiting.take(b.code,'new game',120000));
  waiting.issue('three','game',0);
  const c=waiting.current('three','game',0);
  assert.equal(waiting.take(c.code,'game',100),'three');
  assert.throws(()=>waiting.take(c.code,'game',100));
});

test('a disconnected ready phone cannot start an unattended seat',()=>{
  const room={...lobby('room'),roster:[1,2,3,4].map(n=>({id:'p'+n,ready:true,online:n!==2}))};
  assert.throws(()=>dispatch(room,{role:'host',id:'tv'},{type:'start',phaseId:phaseIdFor(room)}),/на связи/);
});

test('return QR uses the same single invitation as the TV and is limited to the leader',async t=>{
  const root=fileURLToPath(new URL('../public/',import.meta.url));
  const srv=await startServer({port:0,root,networkInterfaces:()=>({
    ethernet:[{family:'IPv4',address:'192.168.56.1'}],wifi:[{family:'IPv4',address:'10.0.0.3'}]
  })});
  t.after(()=>srv.close());
  const base='http://127.0.0.1:'+srv.port;
  const tv=()=>fetch(base+'/api',{headers:{'X-Screen':'tv'}}).then(r=>r.json());
  const {urls,phaseId}=await tv();
  const through=(url,action,cookie='')=>new Promise((resolve,reject)=>{
    const req=http.request(base+'/api',{method:action?'POST':'GET',headers:{
      Host:new URL(url).host,Origin:url,Cookie:cookie,'X-Screen':'mobile'
    }},res=>{let data='';res.on('data',c=>data+=c);res.on('end',()=>resolve([JSON.parse(data),res.headers["set-cookie"]?.[0]?.split(";")[0]]));});
    req.on('error',reject);req.end(action?JSON.stringify(action):undefined);
  });
  assert.deepEqual(urls,['http://10.0.0.3:'+srv.port]);
  const [joined,cookie]=await through(urls[0],{type:'join',value:'Первый',avatar:1,phaseId});
  assert(joined.mine);
  assert.deepEqual(joined.urls,[]);
  const command=async(type,extra={})=>{
    const [v]=await through(urls[0],{type,phaseId:(await tv()).phaseId,...extra},cookie);
    assert(!v.error,v.error);
    return v;
  };
  await command('bot-add',{count:3});
  await command('ready',{value:true});
  const started=await command('start');
  assert.equal(started.joinQrIndex,0);
  assert.equal((await through(urls[0]))[0].joinQrIndex,undefined);
  assert.deepEqual((await tv()).urls,urls);
  assert.equal((await fetch(base+'/qr0?v='+encodeURIComponent(urls[0]))).status,200);
});

test('approved phone replacement preserves a paused secret vote, hand, identity and revokes old access',{timeout:30000},async t=>{
  const root=fileURLToPath(new URL('../public/',import.meta.url));
  const srv=await startServer({port:0,root,ip:'127.0.0.1'});
  t.after(()=>srv.close());
  const base='http://127.0.0.1:'+srv.port;
  let phaseId;
  function phone(screen='mobile'){
    let cookie='';
    return async (type,fields={},expected=200)=>{
      const r=await fetch(base+'/api',{method:type?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},
        body:type?JSON.stringify({type,phaseId,...fields}):undefined});
      cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;
      const data=await r.json();assert.equal(r.status,expected,data.error||type);
      if(data.phaseId)phaseId=data.phaseId;
      return data;
    };
  }
  const tv=phone('tv'), fresh=phone(), [host,old,other,last]=Array.from({length:4},()=>phone());
  await tv();
  await fresh('return-code',{},400);
  for(const [i,p] of [host,old,other,last].entries())await p('join',{value:'Игрок '+i,avatar:i+1});
  await host('narration',{value:false});
  await host('settings',{value:{rulesGuide:false,anonymousVote:true,storyMode:false}});
  for(const p of [host,old,other,last])await p('ready',{value:true});
  let state=await host('start',{scenarioId:'05'});
  for(let n=0;state.phase!=='vote'&&n<100;n++)state=await host('advance',{confirm:true});
  assert.equal(state.phase,'vote');
  const id=(await old()).mine;
  const vote=state.candidates.find(x=>x!==id);
  await old('vote',{targetId:vote});
  await host('pause');
  const before=await old();
  assert.equal(before.me.voteTargetId,vote);
  await old('return-code',{},400);
  const ticket=await fresh('return-code');
  assert(!ticket.me&&!ticket.mine&&ticket.pairing);
  const action={confirm:true,targetId:id,code:ticket.pairing.code};
  await host('return-seat',action,400); // still present
  await fresh('cancel-return');
  assert(!(await fresh()).pairing);
  const end=Date.now()+15000;
  while((await host()).roster.find(p=>p.id===id).online){
    assert(Date.now()<end);await wait(300);
  }
  await host('transfer',{targetId:id},400);
  await host('return-seat',action,400); // cancelled
  action.code=(await fresh('return-code')).pairing.code;
  for(const check of [host,other,last,tv]){
    const data=await check();assert(!data.pairing&&!data.me?.voteTargetId);
    assert(!data.players.some(x=>x.voteTargetId));
  }
  await other('return-seat',action,400);
  await fresh('return-seat',action,400);
  await host('return-seat',{...action,phaseId:'old'},400);
  await host('return-seat',{...action,confirm:false},400);
  await host('return-seat',{...action,code:'000000'},400);
  await host('return-seat',{...action,targetId:state.leader},400);
  const result=await host('return-seat',action);
  assert.equal(result.mine,state.leader);assert.equal(result.submitted,1);
  assert(result.roster.find(p=>p.id===id).online);
  const next=await fresh();
  assert.equal(next.mine,id);assert.equal(next.phaseId,before.phaseId);assert(next.paused);
  assert.deepEqual(next.me.cards,before.me.cards);
  assert.deepEqual(next.me.abilities,before.me.abilities);
  assert.equal(next.me.voteTargetId,vote);assert(!next.pairing);
  const revoked=await old();
  assert.equal(revoked.mine,null);assert(!revoked.me);
  await host('resume');
  await fresh('vote',{targetId:vote},400);
  assert.equal((await tv()).submitted,1);
  assert.equal((await tv()).roster.length,4);
});
