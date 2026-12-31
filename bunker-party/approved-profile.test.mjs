import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {dispatch,lobby,phaseIdFor} from './session.mjs';
import {startServer} from './runtime.mjs';
const actor=id=>({role:'player',id});
test('profile command updates only own ready/name/avatar, preserves session and protects lobby',()=>{
 let s={...lobby('profile'),roster:[{id:'p1',name:'Один',avatar:1,ready:true,online:true,seat:9},{id:'p2',name:'Два',avatar:2,ready:true,online:true},{id:'bot',name:'Бот',avatar:3,ready:true,bot:true}]};
 const cmd=(who,value,extra={})=>dispatch(s,who,{type:'profile',phaseId:phaseIdFor(s),value,...extra});
 const next=cmd(actor('p1'),{name:'  Новое имя  ',avatar:4});
 assert.deepEqual(next.roster[0],{...s.roster[0],name:'Новое имя',avatar:4,ready:false});
 assert.strictEqual(next.roster[1],s.roster[1]);assert.strictEqual(next.roster[2],s.roster[2]);
 assert.equal(next.serial,s.serial);assert.equal(next.revision,s.revision+1);
 assert.equal(phaseIdFor(next),phaseIdFor(s));
 assert.strictEqual(cmd(actor('p1'),{name:' Один ',avatar:1}),s);
 for(const value of [null,[],{}, {name:' ',avatar:1},{name:'я'.repeat(33),avatar:1},{name:'пиздец',avatar:1},{name:'A',avatar:0},{name:'A',avatar:17},{name:'A',avatar:'4'},{name:'A',avatar:1.5},{name:'A',avatar:2},{name:'A',avatar:3},{name:'A',avatar:4,bot:true}])assert.throws(()=>cmd(actor('p1'),value));
 for(const who of [actor('bot'),actor('missing'),{role:'host',id:'p1'}])assert.throws(()=>cmd(who,{name:'A',avatar:4}),/лично в лобби/);
 for(const field of ['targetId','playerId','id'])assert.throws(()=>cmd(actor('p1'),{name:'A',avatar:4},{[field]:'p2'}));
 assert.throws(()=>cmd(actor('p1'),{name:'A',avatar:4},{phaseId:'stale'}),/этап завершён/);
 s={...s,config:{...s.config,audience:'adult'}};
 assert.equal(cmd(actor('p1'),{name:'пиздец',avatar:4}).roster[0].name,'пиздец');
});
function client(base,screen='mobile'){
 let cookie='';
 return {get cookie(){return cookie},async send(a,expected=200){
  const headers={'X-Screen':screen,...(cookie?{Cookie:cookie}:{}),...(a?{Origin:base,'Content-Type':'application/json'}:{})};
  const r=await fetch(base+'/api',{method:a?'POST':'GET',headers,body:a?JSON.stringify(a):undefined});
  const c=r.headers.get('set-cookie');if(c)cookie=c.split(';')[0];
  const d=await r.json();assert.equal(r.status,expected,JSON.stringify(d));return d;
 }};
}
test('real HTTP own profile update, invalid/stale actions, host/session continuity and active-game rejection',async()=>{
 const root=fileURLToPath(new URL('./public/',import.meta.url));
 const server=await startServer({port:0,root,recordedOnly:true,networkInterfaces:()=>({})});
 const base='http://127.0.0.1:'+server.port, tv=client(base,'tv'), phones=Array.from({length:5},()=>client(base));
 try{
  let state=await tv.send(),phaseId=state.phaseId;
  const cmd=(c,type,extra={},expected=200)=>c.send({type,phaseId,...extra},expected);
  await cmd(phones[4],'profile',{value:{name:'Без места',avatar:16}},400);
  const ids=[];
  for(let i=0;i<4;i++){const d=await cmd(phones[i],'join',{value:'Игрок '+(i+1),avatar:i+1});ids.push(d.mine);await cmd(phones[i],'ready',{value:true});}
  const leader=phones[0],cookie=leader.cookie,guestCookie=phones[1].cookie;
  state=await tv.send();assert.equal(state.leader,ids[0]);
  const before=state.roster;
  let d=await cmd(leader,'profile',{value:{name:'  Ведущий  ',avatar:5}});
  assert.equal(leader.cookie,cookie);assert.equal(d.mine,ids[0]);assert.equal(d.leader,ids[0]);assert.equal(d.phaseId,phaseId);
  assert.deepEqual(d.roster[0],{...before[0],name:'Ведущий',avatar:5,ready:false});
  assert.deepEqual(d.roster.slice(1),before.slice(1));
  assert.equal((await tv.send()).roster[0].name,'Ведущий');
  await cmd(leader,'ready',{value:true});
  d=await cmd(leader,'profile',{value:{name:'Ведущий',avatar:5}});assert.equal(d.roster[0].ready,true);
  d=await cmd(phones[1],'profile',{value:{name:'Другое имя',avatar:1}});
  assert.equal(phones[1].cookie,guestCookie);assert.equal(d.mine,ids[1]);assert.equal(d.leader,ids[0]);assert.equal(d.roster[1].ready,false);
  for(const payload of [{value:{name:'A',avatar:1}},{value:{name:'пиздец',avatar:6}},{value:{name:'',avatar:6}},{value:{name:'A',avatar:17}},{value:{name:'A',avatar:6,bot:true}},{targetId:ids[1],value:{name:'A',avatar:6}},{bot:true,value:{name:'A',avatar:6}}])await cmd(leader,'profile',payload,400);
  assert.match((await cmd(tv,'profile',{value:{name:'A',avatar:6}},400)).error,/Только просмотр/);
  const oldPhase=phaseId;d=await cmd(leader,'settings',{value:{risk:false,rulesGuide:false}});phaseId=d.phaseId;assert.notEqual(phaseId,oldPhase);
  assert.match((await leader.send({type:'profile',phaseId:oldPhase,value:{name:'A',avatar:6}},400)).error,/этап завершён/);
  for(let i=0;i<4;i++)await cmd(phones[i],'ready',{value:true});
  d=await cmd(leader,'start');phaseId=d.phaseId;assert.equal(d.phase,'intro');
  assert.match((await cmd(leader,'profile',{value:{name:'A',avatar:6}},400)).error,/лично в лобби/);
  state=await tv.send();assert.equal(state.roster[0].name,'Ведущий');assert.equal(state.roster[1].name,'Другое имя');
 }finally{await server.close()}
});
