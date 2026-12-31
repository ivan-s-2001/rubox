import test from "node:test";
import assert from "node:assert/strict";
import {startServer} from "./runtime.mjs";
import {fileURLToPath} from "node:url";
test("real HTTP clear all bots only host/lobby, human members retained",async()=>{
 const server=await startServer({port:0,root:fileURLToPath(new URL("./public/",import.meta.url))});const base="http://127.0.0.1:"+server.port;
 try{
  const cookies=new Map();
  async function send(client,a,code=200){const headers={"X-Screen":"mobile"};if(cookies.has(client))headers.Cookie=cookies.get(client);if(a){headers.Origin=base;headers["Content-Type"]="application/json";}
   const r=await fetch(base+"/api",{method:a?"POST":"GET",headers,body:a?JSON.stringify(a):undefined});const c=r.headers.get("set-cookie");if(c)cookies.set(client,c.split(";")[0]);const data=await r.json();assert.equal(r.status,code,JSON.stringify(data));return data;
  }
  let v=await send("host");v=await send("host",{type:"join",phaseId:v.phaseId,value:"Ведущий",avatar:1});const id=v.mine;
  let p=await send("peer");p=await send("peer",{type:"join",phaseId:p.phaseId,value:"Друг",avatar:2});const peer=p.mine;
  v=await send("host",{type:"bot-add",phaseId:v.phaseId,count:14});assert.equal(v.roster.length,16);
  await send("peer",{type:"bot-clear",phaseId:v.phaseId},400);
  await send("host",{type:"bot-clear",phaseId:"old"},400);
  v=await send("host",{type:"bot-clear",phaseId:v.phaseId});assert.deepEqual(v.roster.map(x=>x.id),[id,peer]);assert.equal(v.botSettings.count,0);
  v=await send("host",{type:"bot-add",phaseId:v.phaseId,count:2});await send("peer",{type:"ready",phaseId:v.phaseId,value:true});v=await send("host",{type:"ready",phaseId:v.phaseId,value:true});
  v=await send("host",{type:"start",phaseId:v.phaseId});assert.equal(v.phase,"rules");await send("host",{type:"bot-clear",phaseId:v.phaseId},400);
 }finally{await server.close();}
});
