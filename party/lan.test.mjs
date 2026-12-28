import test from 'node:test';import assert from 'node:assert/strict';import {WebSocket} from 'ws';import {startServer} from './server.mjs';
function sleep(ms){return new Promise(r=>setTimeout(r,ms))}
async function until(f,ms=6000){let e=Date.now()+ms;while(Date.now()<e){if(f())return;await sleep(20)}throw Error('timeout')}
test('five real WebSocket players, one host spectator, all four upstream games, authenticated input epochs and return',async()=>{
 const srv=await startServer({port:0});const url='http://127.0.0.1:'+srv.port;
 const clients=[];
 async function post(p,b={}){const r=await fetch(url+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});assert.equal(r.status,200);return r.json()}
 async function conn(c){const ws=new WebSocket(url.replace('http','ws')),out={ws,view:null,errors:[],send(m){ws.send(JSON.stringify(m))}};clients.push(out);ws.on('message',raw=>{const m=JSON.parse(raw);if(m.t==='state')out.view=m;if(m.t==='error')out.errors.push(m.message)});await new Promise(r=>ws.once('open',r));out.send({t:'hello',code:c.code,token:c.token});await until(()=>out.view);return out}
 try{
 const h=await post('/api/create'),host=await conn(h),ps=[];
 for(let i=0;i<5;i++){const c=await post('/api/join',{code:h.code,name:'Игрок '+(i+1)}),p=await conn(c);ps.push(p);p.send({t:'ready',ready:true})}
 await until(()=>host.view.players.length===5&&host.view.players.every(p=>p.ready));
 for(const game of ['sumo','kart','cycles','blaster']){
 host.send({t:'select',game});await until(()=>host.view.game===game);host.send({t:'start'});await until(()=>host.view.phase==='playing',8000);assert.equal(host.view.players.length,5);const field=game==='kart'?'k':game==='cycles'?'c':'p';assert.equal(host.view.s[field].length,5);await until(()=>ps.every(p=>p.view.phase==='playing'));for(let i=0;i<5;i++){const p=ps[i];assert.equal(p.view.s[field].length,1);p.send({t:'input',epoch:p.view.epoch,mx:.2,mz:0,dash:false,dir:i%4,throttle:1,steer:.1,aim:0,fire:true})}
 await sleep(350);host.send({t:'return'});await until(()=>host.view.phase==='waiting');for(const p of ps)p.send({t:'ready',ready:true});await until(()=>host.view.players.every(p=>p.ready));
 }
 host.send({t:'close'});assert.equal(host.errors.length,0);
 }finally{for(const p of clients)p.ws.terminate();await srv.close()}
});
