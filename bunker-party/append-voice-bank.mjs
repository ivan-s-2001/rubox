import {readFileSync,writeFileSync,appendFileSync,renameSync,unlinkSync,statSync,readdirSync,mkdirSync,linkSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import {gzipSync} from "node:zlib";
import {createVoiceBank,readPCM16} from "./voice-bank.mjs";
const MAX_SHARD=1536*1024,MAX_PACK=1024*1024*1024;
const sha=b=>createHash("sha256").update(b).digest("hex");
const [baseDir,planFile,wavDir,outDir]=process.argv.slice(2);
if(!baseDir||!planFile||!wavDir||!outDir)throw Error("Usage: node append-voice-bank.mjs oldBank combined-plan.json deltaWavs outputStage");
if(resolve(baseDir)===resolve(outDir))throw Error("Cannot overwrite frozen bank");
const oldManifest=join(baseDir,"voice-bank.json"),old=JSON.parse(readFileSync(oldManifest,"utf8")),plan=JSON.parse(readFileSync(planFile,"utf8"));
if(old.codec!=="gzip-pcm16le-mono-shards")throw Error("Expected sharded base");
createVoiceBank({manifestPath:oldManifest,packPath:baseDir});
const oldClips=new Map(old.clips.map(c=>[c.id,c])),oldSegments=new Map(old.segments.map(s=>[s.id,s]));
const nextRenders=new Map(plan.renders.map(r=>[r.id,r]));
for(const id of oldClips.keys())if(!nextRenders.has(id))throw Error("Combined plan removes existing clip "+id);
const nextSegments=plan.segments.map(({id,text,audioId,renderText,pauseMs})=>({id,text,audioId,renderText,pauseMs}));
const nextSegMap=new Map(nextSegments.map(s=>[s.id,s]));
for(const [id,s] of oldSegments)if(JSON.stringify(nextSegMap.get(id))!==JSON.stringify(s))throw Error("Combined plan changes existing segment "+id);
const additions=plan.renders.filter(r=>!oldClips.has(r.id));
if(new Set(additions.map(r=>r.id)).size!==additions.length)throw Error("Duplicate delta clip");
const expected=new Set(additions.map(r=>r.id+".wav")),actual=readdirSync(wavDir).filter(x=>x.endsWith(".wav"));
if(actual.length!==expected.size||actual.some(x=>!expected.has(x)))throw Error("Delta WAV list differs from manifest");
mkdirSync(outDir,{recursive:true});
if(readdirSync(outDir).length)throw Error("Output stage must be empty");
const clips=[...old.clips],shards=[...old.shards],newShards=[];let total=old.shards.reduce((a,x)=>a+x.bytes,0),rawBytes=0,deltaBytes=0;
function push(data){
 const parts=[];let at=0;
 while(at<data.length){
  let s=newShards.at(-1);
  // Never modify the last old shard, even if partially filled.
  if(!s||s.bytes===MAX_SHARD){s={file:"voice-"+String(shards.length).padStart(4,"0")+".bin",bytes:0};shards.push(s);newShards.push(s);writeFileSync(join(outDir,s.file+".tmp"),Buffer.alloc(0));}
  const length=Math.min(MAX_SHARD-s.bytes,data.length-at);
  appendFileSync(join(outDir,s.file+".tmp"),data.subarray(at,at+length));
  parts.push({file:s.file,offset:s.bytes,length});s.bytes+=length;at+=length;
 }
 return parts;
}
try{
 for(const entry of additions){
  if(!/^[a-f0-9]{64}$/.test(entry.id)||sha(entry.text)!==entry.id)throw Error("Invalid render ID");
  const {rate,pcm}=readPCM16(readFileSync(join(wavDir,entry.id+".wav")));
  if(rate!==old.sampleRate)throw Error("Delta sample rate mismatch");
  const compressed=gzipSync(pcm,{level:6});
  clips.push({id:entry.id,parts:push(compressed),length:compressed.length,pcmBytes:pcm.length,sha256:sha(pcm)});
  total+=compressed.length;deltaBytes+=compressed.length;rawBytes+=pcm.length;
  if(total>MAX_PACK)throw Error("Voice pack too large");
 }
 // Hardlink old blobs for validation/package staging; these are read-only and
 // must never be written. Git transfer needs only new shard files + manifest.
 for(const s of old.shards)linkSync(join(baseDir,s.file),join(outDir,s.file));
 for(const s of newShards){if(statSync(join(outDir,s.file+".tmp")).size!==s.bytes)throw Error("Pack size mismatch");renameSync(join(outDir,s.file+".tmp"),join(outDir,s.file));}
 const index={...old,segments:nextSegments,clips,shards};
 const manifest=join(outDir,"voice-bank.json");
 writeFileSync(manifest+".tmp",JSON.stringify(index));renameSync(manifest+".tmp",manifest);
 createVoiceBank({manifestPath:manifest,packPath:outDir});
 const deltaFiles=["voice-bank.json",...newShards.map(s=>s.file)];
 const deltaChecksums=deltaFiles.map(file=>sha(readFileSync(join(outDir,file)))+"  "+file).join("\n")+"\n";
 writeFileSync(join(outDir,"DELTA-SHA256SUMS.txt"),deltaChecksums);
 console.log({oldClips:old.clips.length,addedClips:additions.length,totalClips:clips.length,oldShards:old.shards.length,newShards:newShards.length,rawBytes,deltaBytes,totalBytes:total,manifestSha:sha(readFileSync(manifest)),deltaChecksumsSha:sha(deltaChecksums)});
}catch(e){for(const s of newShards)try{unlinkSync(join(outDir,s.file+".tmp"));}catch{}throw e;}
