const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");const {createServer}=require("../src/server.cjs");
test("HTTP entrypoint, persistent join, LAN URLs and private sessions",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-test-"));const file=path.join(dir,"session.json");let srv=createServer({file,port:0,networkAddresses:()=>["192.168.10.8"]});let a=await srv.start();let base="http://127.0.0.1:"+a.port;const get=async(p,t)=>fetch(base+p,{headers:t?{Authorization:"Bearer "+t}:{}});const post=async(d,t)=>fetch(base+"/api/action",{method:"POST",headers:{"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{})},body:JSON.stringify(d)});
 try{
 assert.equal((await get("/")).status,200);assert.equal((await get("/play")).status,200);
 const n=await(await get("/api/network")).json();assert.equal(n.urls.length,1);assert(n.urls[0].includes("192.168.10.8"));assert(n.localUrl.includes("127.0.0.1"));assert(!n.urls.some(x=>x.includes("127.0.0.1")));assert.equal((await get("/api/qr?ip=127.0.0.1")).status,400);
 const v=await(await post({action:"join",code:n.code,name:"Ваня"})).json();assert(v.token);assert(v.state.me.host);
 const pub=await(await get("/api/state")).json();assert.equal(pub.me,null);assert(!JSON.stringify(pub).includes(v.token));
 assert.equal((await post({action:"bot"})).status,400);
 assert.equal((await post({action:"bot"},v.token)).status,200);
 await new Promise(resolve=>srv.server.close(resolve));srv=createServer({file,port:0});a=await srv.start();base="http://127.0.0.1:"+a.port;
 const p=await(await get("/api/state",v.token)).json();assert(p.me.host);assert.equal(p.players.length,2);
 }finally{await new Promise(resolve=>srv.server.close(resolve));fs.rmSync(dir,{recursive:true,force:true})}
});

test("no-LAN state never advertises loopback QR; fresh LAN and stale address are distinct",async()=>{let ips=[];const dir=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-net-"));const s=createServer({file:path.join(dir,"state.json"),port:0,networkAddresses:()=>ips});const a=await s.start(),base="http://127.0.0.1:"+a.port;try{let v=await(await fetch(base+"/api/network")).json();assert.deepEqual(v.urls,[]);assert.equal((await fetch(base+"/api/qr?ip=127.0.0.1")).status,400);ips=["192.168.2.31"];v=await(await fetch(base+"/api/network")).json();assert(v.urls[0].includes("192.168.2.31"));const qr=await fetch(base+"/api/qr?ip=192.168.2.31");assert.equal(qr.status,200);assert((await qr.text()).includes("<svg"));ips=[];assert.equal((await fetch(base+"/api/qr?ip=192.168.2.31")).status,400);}finally{await new Promise(r=>s.server.close(r));fs.rmSync(dir,{recursive:true,force:true})}});
