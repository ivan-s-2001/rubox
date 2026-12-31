import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function setup(t){
 const s=await startServer({port:0,root,voiceConfig:null});t.after(()=>s.close());
 const base='http://127.0.0.1:'+s.port;
 const req=async ({screen='mobile',cookie='',a,origin=base,path='/api',method,body,host}={})=>{
  if(host)return new Promise((resolve,reject)=>{
    const r=http.request(base+path,{method:method??(a?'POST':'GET'),headers:{'X-Screen':screen,Origin:origin,Cookie:cookie,Host:host}},q=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>resolve({status:q.statusCode,data:b}));});r.on('error',reject);r.end(body??(a?JSON.stringify(a):undefined));
  });
  const r=await fetch(base+path,{method:method??(a?'POST':'GET'),headers:{'X-Screen':screen,Origin:origin,Cookie:cookie},body:body??(a?JSON.stringify(a):undefined)});
  return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.text()};
 };
 const client=(cookie='',screen='mobile')=>({cookie,async send(a,status=200){const r=await req({a,cookie:this.cookie,screen});this.cookie=r.cookie||this.cookie;assert.equal(r.status,status,r.data);return JSON.parse(r.data);}});
 const tv=client('','tv'), host=client(), v=await tv.send(), own=await host.send({type:'join',phaseId:v.phaseId,value:'Хозяин',avatar:1});
 return {base,req,client,tv,host,own,phaseId:v.phaseId};
}
test('kicked guest cookies share bounded LRU; immediate rejoin and joined leader preserved', {timeout:30000},async t=>{
 const x=await setup(t);let firstCookie,firstId,last;
 for(let i=0;i<270;i++){
  const p=x.client(),own=await p.send({type:'join',phaseId:x.phaseId,value:'Гость '+i,avatar:2});
  if(i===0){firstCookie=p.cookie;firstId=own.mine;}
  await x.host.send({type:'kick',phaseId:x.phaseId,targetId:own.mine});
  last={p,id:own.mine};
 }
 const old=await x.req({cookie:firstCookie});assert.equal(old.status,200);assert(old.cookie);assert.notEqual(old.cookie,firstCookie);assert.equal(JSON.parse(old.data).mine,null);
 const rejoin=await last.p.send({type:'join',phaseId:x.phaseId,value:'Вернулся',avatar:2});
 assert.equal(rejoin.mine,last.id);assert.notEqual(rejoin.mine,firstId);
 assert.equal((await x.host.send()).mine,x.own.mine);
});
test('handoff during delayed host POST and repeated/stale requests cannot mutate the room', {timeout:15000},async t=>{
 const x=await setup(t),p=x.client(),v=await p.send({type:'join',phaseId:x.phaseId,value:'Другой',avatar:2});
 const body=JSON.stringify({type:'settings',phaseId:x.phaseId,value:{anonymousVote:false}});
 let r;const done=new Promise((resolve,reject)=>{
  r=http.request(x.base+'/api',{method:'POST',headers:{'X-Screen':'mobile',Origin:x.base,Cookie:x.host.cookie}},q=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>resolve({status:q.statusCode,body:b}));});r.on('error',reject);r.write(body.slice(0,20));
 });
 await sleep(80);
 await x.host.send({type:'transfer',phaseId:x.phaseId,targetId:v.mine});
 r.end(body.slice(20));assert.equal((await done).status,400);
 assert.equal((await x.tv.send()).config.anonymousVote,true);
 await p.send({type:'settings',phaseId:x.phaseId,value:{anonymousVote:false}});
 assert.equal((await x.tv.send()).config.anonymousVote,false);
 await p.send({type:'settings',phaseId:x.phaseId,value:{anonymousVote:true}},400);
 const current=await x.tv.send();
 const tries=[
  {a:{type:'start',phaseId:current.phaseId},cookie:x.host.cookie},
  {a:{type:'transfer',phaseId:current.phaseId,targetId:x.own.mine}},
  {a:{type:'settings',phaseId:current.phaseId,value:{risk:false}},cookie:p.cookie,origin:'http://evil.invalid'},
  {a:{type:'settings',phaseId:current.phaseId,value:{risk:false}},cookie:p.cookie,host:'evil.invalid'},
  {a:{type:'transfer',phaseId:current.phaseId,targetId:x.own.mine},cookie:p.cookie,screen:'tv'},
  ...['null','[]','{','{"type":"join","avatar":2}','"foo"',JSON.stringify({type:'settings',phaseId:current.phaseId,value:{extra:'X'.repeat(6000)}})].map(body=>({body,method:'POST',cookie:p.cookie}))
 ];
 for(const item of tries){const q=await x.req(item);assert([400,403].includes(q.status),JSON.stringify({item,q}));}
 const after=await x.tv.send();assert.equal(after.leader,v.mine);assert.equal(after.phaseId,current.phaseId);assert.deepEqual(after.config,current.config);assert.equal(after.roster.length,2);
});
