const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");const {createServer}=require("../src/server.cjs");
test("HTTP entrypoint, persistent join, LAN URLs and private sessions",async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"rubox-test-"));const file=path.join(dir,"session.json");let srv=createServer({file,port:0});let a=await srv.start();let base="http://127.0.0.1:"+a.port;const get=async(p,t)=>fetch(base+p,{headers:t?{Authorization:"Bearer "+t}:{}});const post=async(d,t)=>fetch(base+"/api/action",{method:"POST",headers:{"Content-Type":"application/json",...(t?{Authorization:"Bearer "+t}:{})},body:JSON.stringify(d)});
 try{
 assert.equal((await get("/")).status,200);assert.equal((await get("/play")).status,200);
 const n=await(await get("/api/network")).json();assert(n.urls.length>=1);
 const v=await(await post({action:"join",code:n.code,name:"Ваня"})).json();assert(v.token);assert(v.state.me.host);
 const pub=await(await get("/api/state")).json();assert.equal(pub.me,null);assert(!JSON.stringify(pub).includes(v.token));
 assert.equal((await post({action:"bot"})).status,400);
 assert.equal((await post({action:"bot"},v.token)).status,200);
 await new Promise(resolve=>srv.server.close(resolve));srv=createServer({file,port:0});a=await srv.start();base="http://127.0.0.1:"+a.port;
 const p=await(await get("/api/state",v.token)).json();assert(p.me.host);assert.equal(p.players.length,2);
 }finally{await new Promise(resolve=>srv.server.close(resolve));fs.rmSync(dir,{recursive:true,force:true})}
});
