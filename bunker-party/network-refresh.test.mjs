import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
import QR from './qr/index.js';
import http from 'node:http';
const root=fileURLToPath(new URL('./public/',import.meta.url));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const mock=(address,family='IPv4',internal=false)=>({address,family,internal});
const pathFor=url=>{const q=new QR(4,0);q.addData(url);q.make();return q.modules.map((row,y)=>row.map((v,x)=>v?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')};
async function until(get,ok,limit=5000){let s;const end=Date.now()+limit;do{s=await get();if(ok(s))return s;await wait(50);}while(Date.now()<end);throw Error('Network change not announced: '+JSON.stringify(s.urls));}
test('new LAN interface appears in TV URLs and QR without restarting or resetting active phase',{timeout:15000},async t=>{
 let interfaces={lo:[mock('127.0.0.1','IPv4',true)],public:[mock('8.8.8.8'),mock('2001::1','IPv6')]};
 const srv=await startServer({port:0,root,ip:null,voiceConfig:null,networkInterfaces:()=>interfaces});t.after(()=>srv.close());
 const base='http://127.0.0.1:'+srv.port;
 const client=(screen='mobile')=>{let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status,await r.clone().text());return r.json();};};
 const tv=client('tv'),p=Array.from({length:4},()=>client());
 const get=()=>tv();const act=async(i,type,x={})=>p[i]({type,phaseId:(await get()).phaseId,...x});
 const qr=()=>fetch(base+'/qr0').then(r=>r.text());
 let v=await get();assert.deepEqual(v.urls,[base]);assert((await qr()).includes('d="'+pathFor(base)+'"'));
 const previous=v;interfaces={...interfaces,wlan:[mock('192.168.77.11'),mock('192.168.77.11')],vpn:[mock('10.2.3.4')]};
 const wlan='http://192.168.77.11:'+srv.port, vpn='http://10.2.3.4:'+srv.port;
 v=await until(get,s=>s.urls.includes(wlan));assert.deepEqual(v.urls,[wlan]);assert.equal(v.phaseId,previous.phaseId);assert(v.revision>previous.revision);
 assert((await qr()).includes('d="'+pathFor(wlan)+'"'));
 assert.equal((await fetch(base+'/qr1')).status,404);
 assert.equal((await fetch(base+'/lan-health')).status,204);
 const requestVia=url=>new Promise((resolve,reject)=>{const req=http.get(base+'/api',{headers:{'X-Screen':'mobile',Host:new URL(url).host}},r=>{r.resume();r.on('end',()=>resolve({status:r.statusCode}));});req.on('error',reject);});
 assert.equal((await requestVia(wlan)).status,200);assert.equal((await requestVia('http://8.8.8.8:'+srv.port)).status,403);
 // Interface enumeration order is not a state change.
 const unchanged=v.revision;interfaces={vpn:interfaces.vpn,wlan:interfaces.wlan,lo:interfaces.lo,public:interfaces.public};
 await wait(2200);assert.equal((await get()).revision,unchanged);
 for(let i=0;i<4;i++){await act(i,'join',{avatar:i+1,value:'Игрок '+i});await act(i,'ready',{value:true});}
 await act(0,'start',{scenarioId:'05'});v=await get();const active=v.phaseId,game=v.gameId,players=v.roster.map(x=>x.id);
 // Same logical game remains active when the adapter receives a new address.
 interfaces={wlan:[mock('192.168.77.12')],lo:interfaces.lo};const next='http://192.168.77.12:'+srv.port;
 v=await until(get,s=>s.urls.includes(next));assert.deepEqual(v.urls,[next]);assert.equal(v.phaseId,active);assert.equal(v.gameId,game);assert.deepEqual(v.roster.map(x=>x.id),players);
 assert((await qr()).includes('d="'+pathFor(next)+'"'));assert.equal((await requestVia(next)).status,200);assert.equal((await requestVia(wlan)).status,403);
 assert.deepEqual(srv.urls,[next]);
});
test('explicit RUBOX_IP remains fixed even when detected adapters change',async t=>{
 let count=0;const srv=await startServer({port:0,root,ip:'192.168.99.8',voiceConfig:null,networkInterfaces:()=>{count++;return {wlan:[mock('192.168.77.11')]}}});t.after(()=>srv.close());
 const base='http://127.0.0.1:'+srv.port,expected='http://192.168.99.8:'+srv.port;
 const get=()=>fetch(base+'/api',{headers:{'X-Screen':'tv'}}).then(r=>r.json());
 const first=await get();assert.deepEqual(first.urls,[expected]);await wait(2200);const second=await get();assert.equal(second.revision,first.revision);assert.deepEqual(second.urls,[expected]);assert.equal(count,0);
});
