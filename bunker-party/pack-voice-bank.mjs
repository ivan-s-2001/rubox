import {readFileSync,writeFileSync,appendFileSync,renameSync,unlinkSync,statSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {readPCM16} from "./voice-bank.mjs";
const [planPath,wavDir,outDir]=process.argv.slice(2);
if(!planPath||!wavDir||!outDir)throw Error("Usage: node pack-voice-bank.mjs segments.json rendered-wavs out-directory");
const plan=JSON.parse(readFileSync(planPath,"utf8")),MAX_SHARD=1536*1024,MAX_PACK=MAX_SHARD*1024;
const sha=b=>createHash("sha256").update(b).digest("hex");
const clips=[],shards=[];let total=0,rawBytes=0,rate;
const manifest=join(outDir,"voice-bank.json");
function push(data){
 const parts=[];let at=0;
 while(at<data.length){
  let s=shards.at(-1);
  if(!s||s.bytes===MAX_SHARD){s={file:"voice-"+String(shards.length).padStart(4,"0")+".bin",bytes:0};shards.push(s);writeFileSync(join(outDir,s.file+".tmp"),Buffer.alloc(0));}
  const length=Math.min(MAX_SHARD-s.bytes,data.length-at);
  appendFileSync(join(outDir,s.file+".tmp"),data.subarray(at,at+length));
  parts.push({file:s.file,offset:s.bytes,length});s.bytes+=length;at+=length;
 }
 return parts;
}
try{
 for(const entry of plan.renders){
  if(!/^[a-f0-9]{64}$/.test(entry.id)||sha(entry.text)!==entry.id)throw Error("Invalid render ID");
  const {rate:r,pcm}=readPCM16(readFileSync(join(wavDir,entry.id+".wav")));
  if(rate&&r!==rate)throw Error("All clips must have one sample rate");
  rate=r;const compressed=gzipSync(pcm,{level:6});
  clips.push({id:entry.id,parts:push(compressed),length:compressed.length,pcmBytes:pcm.length,sha256:sha(pcm)});
  total+=compressed.length;rawBytes+=pcm.length;
  if(total>MAX_PACK)throw Error("Voice pack too large");
 }
 const index={version:1,codec:"gzip-pcm16le-mono-shards",sampleRate:rate,segments:plan.segments.map(({id,text,audioId,renderText,pauseMs})=>({id,text,audioId,renderText,pauseMs})),clips,shards};
 for(const s of shards){if(statSync(join(outDir,s.file+".tmp")).size!==s.bytes)throw Error("Pack size mismatch");renameSync(join(outDir,s.file+".tmp"),join(outDir,s.file));}
 writeFileSync(manifest+".tmp",JSON.stringify(index));renameSync(manifest+".tmp",manifest);
 console.log({clips:clips.length,rate,rawBytes,packBytes:total,shards:shards.length,ratio:(total/rawBytes).toFixed(3)});
}catch(e){for(const s of shards)try{unlinkSync(join(outDir,s.file+".tmp"));}catch{}throw e;}
