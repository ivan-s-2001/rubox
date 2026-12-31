import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
test('anonymous cookie churn is bounded, all 16 joined sessions retained, evicted in-flight join rejected',{timeout:30000},async t=>{
 const srv=await startServer({port:0,root,ip:null,voiceConfig:null});t.after(()=>srv.close());
 const base='http://127.0.0.1:'+srv.port;
 const req=async ({screen='mobile',cookie='',a}={})=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.json()}};
 const client=(cookie='')=>({cookie,async send(a){const r=await req({a,cookie:this.cookie});this.cookie=r.cookie||this.cookie;assert.equal(r.status,200,JSON.stringify(r.data));return r.data;}});
 const tv=()=>req({screen:'tv'}).then(x=>x.data), p=Array.from({length:16},()=>client());
 let v=await tv();for(let i=0;i<15;i++)await p[i].send({type:'join',phaseId:v.phaseId,value:'Игрок '+i,avatar:i+1});
 const anonymous=await req();assert(anonymous.cookie);const oldCookie=anonymous.cookie;
 const chunked=JSON.stringify({type:'join',phaseId:v.phaseId,value:'Ожидающий',avatar:16});
 let partial;const completion=new Promise((resolve,reject)=>{
  partial=http.request(base+'/api',{method:'POST',headers:{'X-Screen':'mobile',Origin:base,Cookie:oldCookie,'Content-Type':'application/json'}},r=>{let body='';r.on('data',x=>body+=x);r.on('end',()=>resolve({status:r.statusCode,body:JSON.parse(body)}));});partial.on('error',reject);partial.write(chunked.slice(0,12));
 });
 await new Promise(r=>setTimeout(r,50));
 // New sessions are true cookie-less HTTP clients, not fake entries in a test map.
 for(let i=0;i<300;i+=20){const wave=await Promise.all(Array.from({length:20},()=>req()));assert(wave.every(x=>x.status===200&&x.cookie));}
 partial.end(chunked.slice(12));const stale=await completion;
 assert.equal(stale.status,400,'an evicted join request must not create an orphan player');
 assert.match(stale.body.error,/сессия|Сессия/);
 const restored=await req({cookie:oldCookie});assert.ok(restored.cookie,'old guest cookie must rotate after cap');assert.notEqual(restored.cookie,oldCookie);assert.equal(restored.data.mine,null);
 assert.equal((await tv()).roster.length,15);
 await p[15].send({type:'join',phaseId:v.phaseId,value:'Игрок 16',avatar:16});
 for(let i=0;i<16;i++)await p[i].send({type:'ready',phaseId:v.phaseId,value:true});
 await p[0].send({type:'start',phaseId:v.phaseId,scenarioId:'05'});v=await tv();await p[0].send({type:'rule-skip',phaseId:v.phaseId});v=await tv();
 await p[0].send({type:'advance',phaseId:v.phaseId});v=await tv();await p[0].send({type:'advance',phaseId:v.phaseId});
 // Advance to a real expulsion: being excluded from the shelter still retains
 // the participant's authenticated seat and their legal camp actions.
 v=await tv();
 for(let step=0;step<90&&v.phase!=="elimination";step++){
  if(v.phase==="vote"||v.phase==="runoff"){
    for(const c of p){if(!["vote","runoff"].includes(v.phase))break;
      const h=await c.send();if(h.me.canVote){await c.send({type:"vote",phaseId:v.phaseId,targetId:v.candidates.find(id=>id!==h.mine)});v=await tv();}}
    if(["vote","runoff"].includes(v.phase)){await p[0].send({type:"advance",phaseId:v.phaseId,confirm:true});v=await tv();}
  } else {await p[0].send({type:"advance",phaseId:v.phaseId,confirm:true});v=await tv();}
 }
 assert.equal(v.phase,"elimination");
 const before=await Promise.all(p.map(c=>c.send()));assert(before.every(x=>x.me.cards.length===10));assert.equal(before.filter(h=>!h.me.alive).length,1);
 // Further 500 cookie-less clients during the game must not evict real participants,
 // including a phone which hasn't polled during the flood.
 for(let i=0;i<500;i+=20){const wave=await Promise.all(Array.from({length:20},()=>req()));assert(wave.every(x=>x.status===200&&x.cookie));}
 for(let i=0;i<p.length;i++){
  const h=await req({cookie:p[i].cookie});
  assert.equal(h.cookie,undefined);assert.equal(h.data.mine,before[i].mine);assert.equal(h.data.me.alive,before[i].me.alive);assert.deepEqual(h.data.me.cards.map(c=>c.id),before[i].me.cards.map(c=>c.id));
 }
 assert.equal((await tv()).roster.length,16);
});
