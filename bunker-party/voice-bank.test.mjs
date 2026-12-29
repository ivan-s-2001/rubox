import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync,readFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createVoiceBank,createBankTTS,readPCM16,wavPCM16} from "./voice-bank.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function fixture(){
 const d=mkdtempSync(join(tmpdir(),"voice-bank-fixture-")),wav=join(d,"wav");mkdirSync(wav);
 const text=["Открыта карта.","Проверьте условия."],audio=[];
 const ids=text.map(sha);
 for(let i=0;i<2;i++){const pcm=Buffer.alloc(3200);for(let n=0;n<pcm.length/2;n++)pcm.writeInt16LE((n%20-10)*(i+1)*120,n*2);audio.push(pcm);writeFileSync(join(wav,ids[i]+".wav"),wavPCM16(pcm,16000));}
 const plan={version:1,segments:text.map((x,i)=>({text:x,id:ids[i],audioId:ids[i],renderText:x,pauseMs:80})),renders:text.map((x,i)=>({text:x,id:ids[i]}))};
 const planPath=join(d,"plan.json");writeFileSync(planPath,JSON.stringify(plan));const packer=fileURLToPath(new URL("./pack-voice-bank.mjs",import.meta.url));
 const proc=spawnSync(process.execPath,[packer,planPath,wav,d],{encoding:"utf8"});assert.equal(proc.status,0,proc.stderr);
 return {d,manifestPath:join(d,"voice-bank.json"),packPath:d,text,audio};
}
test("real gzip PCM pack, exact concatenation/pause, missing segment returns no partial speech",async()=>{
 const x=fixture();try{
  const b=createVoiceBank(x);const wav=await b.render(x.text.join(" "));const got=readPCM16(wav);assert.equal(got.rate,16000);
  assert.deepEqual(got.pcm,Buffer.concat([x.audio[0],Buffer.alloc(2560),x.audio[1]]));
  assert.equal(await b.render(x.text[0]+" Неизвестный ник."),null);
  const c=new AbortController();c.abort();assert.equal(await b.render(x.text.join(" "),{signal:c.signal}),null);
 }finally{rmSync(x.d,{force:true,recursive:true});}
});
test("identifiers and offsets validated; corrupt audio rejects, never partial",async()=>{
 const x=fixture();try{
  const index=JSON.parse(readFileSync(x.manifestPath));const original=JSON.stringify(index);
  index.segments[0].audioId="../private";writeFileSync(x.manifestPath,JSON.stringify(index));assert.throws(()=>createVoiceBank(x));
  writeFileSync(x.manifestPath,original);const raw=readFileSync(join(x.packPath,"voice-0000.bin"));raw[4]^=255;raw[20]^=255;writeFileSync(join(x.packPath,"voice-0000.bin"),raw);const b=createVoiceBank(x);
  await assert.rejects(b.render(x.text[0]));
 }finally{rmSync(x.d,{force:true,recursive:true});}
});
test("host only; exact phase media TV-only; cancel and caption-on-miss; no child process",async()=>{
 const x=fixture();try{
  const b=createBankTTS({bank:createVoiceBank(x)});assert.throws(()=>b.setEnabled(true,false));assert(b.setEnabled(true,true));
  assert(b.offer({id:"one",phaseId:"p",text:x.text.join(" ")}));for(let i=0;i<50&&!b.status({tv:true}).mediaId;i++)await wait(5);
  const m=b.status({tv:true}).mediaId;assert(m);assert(!b.status().mediaId);assert(b.media(m,{tv:true}));assert.equal(b.media(m),null);
  b.clear();assert.equal(b.media(m,{tv:true}),null);
  b.offer({id:"two",phaseId:"q",text:"Неизвестный ник."});for(let i=0;i<50&&b.status().state==="loading";i++)await wait(5);assert.equal(b.status().state,"caption");assert(!b.status({tv:true}).mediaId);
  b.offer({id:"three",phaseId:"q",text:x.text.join(" ")});b.clear();await wait(30);assert(!b.status({tv:true}).mediaId);b.close();
 }finally{rmSync(x.d,{force:true,recursive:true});}
});
test("compressed long clip crosses 1.5 MiB shard safely; missing shard or traversal rejected",async()=>{
 const d=mkdtempSync(join(tmpdir(),"voice-shard-fixture-")),wav=join(d,"wav");mkdirSync(wav);
 try{
  const text="Длинная тестовая фраза.",id=sha(text),pcm=Buffer.alloc(3*1024*1024);
  let seed=1234567;for(let i=0;i<pcm.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;pcm[i]=seed&255;}
  writeFileSync(join(wav,id+".wav"),wavPCM16(pcm,16000));
  const plan={version:1,segments:[{text,id,audioId:id,renderText:text,pauseMs:50}],renders:[{text,id}]};
  const planPath=join(d,"plan.json");writeFileSync(planPath,JSON.stringify(plan));
  const proc=spawnSync(process.execPath,[fileURLToPath(new URL("./pack-voice-bank.mjs",import.meta.url)),planPath,wav,d],{encoding:"utf8"});assert.equal(proc.status,0,proc.stderr);
  const manifestPath=join(d,"voice-bank.json"),index=JSON.parse(readFileSync(manifestPath));assert(index.shards.length>=2);assert(index.shards.every(x=>x.bytes<=1536*1024));assert(index.clips[0].parts.length>=2);
  const bank=createVoiceBank({manifestPath,packPath:d});assert.deepEqual(readPCM16(await bank.render(text)).pcm,pcm);
  const original=JSON.stringify(index);index.clips[0].parts[0].file="../private";writeFileSync(manifestPath,JSON.stringify(index));assert.throws(()=>createVoiceBank({manifestPath,packPath:d}));
  writeFileSync(manifestPath,original);rmSync(join(d,index.shards.at(-1).file));assert.throws(()=>createVoiceBank({manifestPath,packPath:d}));
 }finally{rmSync(d,{force:true,recursive:true});}
});
