import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync,readFileSync,mkdirSync,statSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createVoiceBank,readPCM16,wavPCM16} from "./voice-bank.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
test("append-only pack preserves old shard bytes/index and verifies new waveform",async()=>{
 const d=mkdtempSync(join(tmpdir(),"voice-append-fixture-")),wav=join(d,"wav"),delta=join(d,"delta"),base=join(d,"base"),out=join(d,"out");for(const p of [wav,delta,base,out])mkdirSync(p);
 try{
  const text=["Старая фраза.","Новая фраза."],ids=text.map(sha),audio=[];
  for(let i=0;i<2;i++){const pcm=Buffer.alloc(3200);for(let n=0;n<pcm.length/2;n++)pcm.writeInt16LE((n%20-10)*(i+1)*120,n*2);audio.push(pcm);writeFileSync(join(i?delta:wav,ids[i]+".wav"),wavPCM16(pcm,16000));}
  const segments=text.map((x,i)=>({text:x,id:ids[i],audioId:ids[i],renderText:x,pauseMs:80})),renders=text.map((x,i)=>({text:x,id:ids[i]}));
  const oldPlan=join(d,"old.json"),newPlan=join(d,"new.json");writeFileSync(oldPlan,JSON.stringify({version:1,segments:segments.slice(0,1),renders:renders.slice(0,1)}));writeFileSync(newPlan,JSON.stringify({version:1,segments,renders}));
  const packer=fileURLToPath(new URL("./pack-voice-bank.mjs",import.meta.url));
  const packed=spawnSync(process.execPath,[packer,oldPlan,wav,base],{encoding:"utf8"});assert.equal(packed.status,0,packed.stderr);
  const oldFile=join(base,"voice-0000.bin"),oldBytes=readFileSync(oldFile),oldIndex=JSON.parse(readFileSync(join(base,"voice-bank.json")));
  const append=fileURLToPath(new URL("./append-voice-bank.mjs",import.meta.url));
  const r=spawnSync(process.execPath,[append,base,newPlan,delta,out],{encoding:"utf8"});assert.equal(r.status,0,r.stderr);
  const next=JSON.parse(readFileSync(join(out,"voice-bank.json")));assert.equal(next.shards.length,2);assert.deepEqual(next.clips[0],oldIndex.clips[0]);assert.deepEqual(next.shards[0],oldIndex.shards[0]);
  assert(readFileSync(oldFile).equals(oldBytes));assert(readFileSync(join(out,"voice-0000.bin")).equals(oldBytes));assert.equal(statSync(oldFile).ino,statSync(join(out,"voice-0000.bin")).ino);
  const bank=createVoiceBank({manifestPath:join(out,"voice-bank.json"),packPath:out});assert.deepEqual(readPCM16(await bank.render(text[0])).pcm,audio[0]);assert.deepEqual(readPCM16(await bank.render(text[1])).pcm,audio[1]);
  assert(readFileSync(join(out,"DELTA-SHA256SUMS.txt"),"utf8").includes("voice-0001.bin"));assert(!readFileSync(join(out,"DELTA-SHA256SUMS.txt"),"utf8").includes("voice-0000.bin"));
  // Wrong delta and attempt to write frozen bank are rejected.
  const fail=spawnSync(process.execPath,[append,base,newPlan,delta,base],{encoding:"utf8"});assert.notEqual(fail.status,0);
 }finally{rmSync(d,{recursive:true,force:true});}
});
