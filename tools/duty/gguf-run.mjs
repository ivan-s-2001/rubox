import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import {createHash,randomBytes} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {loadPlan,exportEvents,sha} from './duty-catalog.mjs';
import {wavPCM16,readPCM16} from './voice-bank.mjs';
import {canonicalHash} from './stress-run.mjs';
import {verifyDuty} from './verify-duty.mjs';
import {publishDuty} from './publish-duty.mjs';
const HERE=path.dirname(fileURLToPath(import.meta.url));
const MODEL='siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf',REV='c16b3af3db3095120efc1ebb73f6522442bcb3b1';
const COMMIT='7b923e60af99239b876f33c192b736623ab573cf',MODEL_SHA='3bd0eb6fe97120d8039a138032f72d238f366f57392a6f99a849103c3839f51b',TOKEN_SHA='836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258',REF_SHA='cf8dad4374af008fe16a80e2f4aa2a45416c8dfb917408b4ed9e77817ba56381';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const write=(p,x)=>{const t=p+'.tmp';fs.writeFileSync(t,JSON.stringify(x,null,2)+'\n');fs.renameSync(t,p);};
const same=(a,b)=>canonicalHash(a)===canonicalHash(b);
const hashFile=async p=>{const h=createHash('sha256');for await(const b of fs.createReadStream(p))h.update(b);return h.digest('hex');};
const fail=s=>{throw Error(s)};
export function prepared(){
 const plan=loadPlan(path.join(HERE,'voicebank/voice-bank.json'),path.join(HERE,'voicebank/event-pools.json'));
 const ovPath=path.join(HERE,'stress-overrides.json'),ov=read(ovPath),reference=read(path.join(HERE,'dispatcher.json')).sealed,refFile=path.join(HERE,'voicebank/dispatcher/sealed.wav');
 const referenceWav=fs.readFileSync(refFile),{rate,pcm}=readPCM16(referenceWav);
 if(reference.sha256!==REF_SHA||sha(referenceWav)!==REF_SHA||!(pcm.length/2/rate>0&&pcm.length/2/rate<=30)||!reference.text)fail('Exact ICL reference invalid');
 if(ov.version!==2||ov.sourceFingerprint!==plan.fingerprint)fail('Prepared stress overrides not exact');
 const renders=new Map(plan.segments.map(x=>[x.audioId,x.renderText]));
 if(renders.size!==3346||Object.keys(ov.prepared).length!==renders.size)fail('Expected 3346 reviewed unique renders');
 const entries=[];
 for(const [audioId,renderText] of renders){
  const stressInput=ov.prepared[audioId],speech=ov.speech?.[renderText]??renderText;
  if(sha(renderText)!==audioId||typeof stressInput!=='string'||/[0-9A-Za-z/%°×]/u.test(speech))fail('Wrong canonical render: '+audioId);
  const plain=stressInput.replace(/\u0301/gu,'');
  if(plain.length!==speech.length||[...plain].some((c,i)=>c!==speech[i]&&!(c==='ё'&&speech[i]==='е')&&!(c==='Ё'&&speech[i]==='Е'))||[...stressInput].some((c,i)=>c==='\u0301'&&!/[аеёиоуыэюя]/iu.test(stressInput[i-1]??''))||stressInput.includes('+')||(ov.phrases[renderText]&&ov.phrases[renderText]!==stressInput))fail('Prepared wording invalid: '+audioId);
  entries.push({audioId,renderText,...(speech!==renderText?{speechText:speech}:{}),stressInput,stressInputSha256:sha(stressInput),source:ov.phrases[renderText]?'manual':'ruaccent',seed:(parseInt(audioId.slice(0,8),16)+2027)>>>0});
 }
 return {plan,entries,reference,referenceWav,overridesSha256:sha(fs.readFileSync(ovPath))};
}
export function retrySeed(e,attempt){if(!Number.isInteger(attempt)||attempt<0||attempt>5)fail('Invalid retry index');const seed=(e.seed+Math.imul(attempt,0x9e3779b9))>>>0;return seed===0xffffffff?0xfffffffe:seed;}
class AudioCandidateError extends Error{}
function validClip(cache,e,engine){
 try{
  const wav=fs.readFileSync(path.join(cache,e.audioId+'.wav')),m=read(path.join(cache,e.audioId+'.json')),{rate,pcm}=readPCM16(wav);
  if(!same(m.entry,e)||!same(m.engine,engine)||m.wavSha256!==sha(wav)||m.pcmSha256!==sha(pcm)||m.rate!==rate||rate!==24000||m.frames!==pcm.length/2||!audible(pcm))return null;
  const retry=m.retryIndex??0;if(!Number.isInteger(retry)||retry<0||retry>5||(m.seedUsed??e.seed)!==retrySeed(e,retry))return null;
  return m;
 }catch{return null;}
}
function audible(pcm){let peak=0;for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));return peak>=33;}
function cap(e){return Math.min(8192,Math.max(384,e.renderText.length*12));}
async function engineFor(v,s){
 const proof=read(v.proof), server=path.resolve(v.server),talker=path.resolve(v.talker),mmproj=path.resolve(v.mmproj);
 if(proof.model!==MODEL||proof.revision!==REV||proof.sourceModelSha256!==MODEL_SHA||proof.sourceTokenizerSha256!==TOKEN_SHA||proof.converterCommit!==COMMIT||proof.iclEncoderVerified!==true||proof.talkerType!=='Q8_0'||!['F16','BF16'].includes(proof.mmprojType))fail('Unverified exact-checkpoint conversion proof');
 const [talkerSha256,mmprojSha256,serverSha256]=await Promise.all([hashFile(talker),hashFile(mmproj),hashFile(server)]);
 if(proof.talkerSha256!==talkerSha256||proof.mmprojSha256!==mmprojSha256)fail('Converted checkpoint SHA mismatch');
 const version=spawnSync(server,['--version'],{encoding:'utf8'});
 if(version.status!==0||!(version.stdout+version.stderr).includes(COMMIT.slice(0,7)))fail('Runtime version differs from converter');
 const engine={backend:'llama.cpp/tts',runtimeCommit:COMMIT,serverSha256,talkerSha256,mmprojSha256,talkerType:proof.talkerType,mmprojType:proof.mmprojType,model:MODEL,revision:REV,sourceModelSha256:MODEL_SHA,sourceTokenizerSha256:TOKEN_SHA,referenceSha256:REF_SHA,referenceText:s.reference.text,icl:true,rawPrompt:true,threads:v.threads,device:'cpu',contextSize:8192,seedPolicy:'sha256(canonical renderText) first32bits + 2027 modulo 2^32',sampling:{top_k:50,top_p:0.95,temperature:0.8,repeat_penalty:1.05,min_p:0},provenance:'GGUF conversion, not the PyTorch runtime; same source model and reference, sampling algorithms differ'};
 return {engine,server,talker,mmproj};
}
async function freePort(){return await new Promise((ok,no)=>{const s=net.createServer();s.once('error',no);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(err=>err?no(err):ok(p));});});}
const badRef=/no reference codes|reference codes are skipped|speaker embedding only|encode failed \(reference codes\)|speaker file is ignored|tokenization of the reference text failed|no speaker reference provided/i;
async function startServer(b,out){
 const port=await freePort(),base=`http://127.0.0.1:${port}`,key=randomBytes(24).toString('hex');
 const log=fs.createWriteStream(path.join(out,'server-'+Date.now()+'.log'),{flags:'wx'});
 const args=['-m',b.talker,'-mm',b.mmproj,'--host','127.0.0.1','--port',String(port),'--api-key',key,'--no-webui','-np','1','-ngl','0','-t',String(b.engine.threads),'-c',String(b.engine.contextSize),'--tts-lang','ru','--min-p','0'];
 const child=spawn(b.server,args,{stdio:['ignore','pipe','pipe'],windowsHide:true});
 let ended=false,failed,refFailure='';
 for(const stream of [child.stdout,child.stderr])createInterface({input:stream}).on('line',line=>{log.write(line.replaceAll(key,'[redacted]')+'\n');if(badRef.test(line))refFailure=line;});
 child.once('error',e=>{failed=e;ended=true;});child.once('exit',()=>{ended=true;});
 const stop=async()=>{if(!ended)child.kill();for(let i=0;i<100&&!ended;i++)await delay(100);if(!ended){child.kill('SIGKILL');for(let i=0;i<100&&!ended;i++)await delay(100);}log.end();};
 try{
  const deadline=Date.now()+300000;
  for(;;){if(ended)fail('Server failed: '+(failed??child.exitCode));if(refFailure)fail(refFailure);
   try{const r=await fetch(base+'/health',{headers:{authorization:'Bearer '+key},signal:AbortSignal.timeout(3000)});if(r.ok)break;}catch{}
   if(Date.now()>deadline)fail('Local GGUF server failed to become ready');await delay(500);
  }
  return {stop,alive:()=>!ended,refFailure:()=>refFailure,generate:async(e,s,seed)=>{
   if(ended||refFailure)fail('Server not usable: '+refFailure);
   const maxFrames=cap(e),body={input:e.stressInput,lang:'ru',raw_prompt:true,speaker_ref_b64:s.referenceWav.toString('base64'),speaker_ref_text:s.reference.text,top_k:50,top_p:0.95,temperature:0.8,repeat_penalty:1.05,seed,n_predict:maxFrames,response_format:'pcm16',stream:false};
   const response=await fetch(base+'/tts',{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(3600000)});
   if(!response.ok)fail('Local TTS failed '+response.status+': '+(await response.text()).slice(0,400));
   const type=(response.headers.get('content-type')??'').toLowerCase().replace(/\s/g,'');
   if(!type.startsWith('audio/pcm;')||!type.includes('rate=24000')||!type.includes('encoding=signed-int')||!type.includes('bits=16')||(type.includes('channels=')&&!type.includes('channels=1')))fail('Unexpected PCM output format: '+type);
   const pcm=Buffer.from(await response.arrayBuffer());await delay(80);
   if(refFailure||ended)fail('ICL or runtime failure: '+refFailure);
   const duration=pcm.length/48000;
   if(pcm.length%2||duration<=Math.max(0.2,e.renderText.length/40)||duration>120||duration>=maxFrames/12.5*.98||!audible(pcm))throw new AudioCandidateError('Rejected PCM '+e.audioId+' duration='+duration.toFixed(3)+'s expectedMin='+Math.max(0.2,e.renderText.length/40).toFixed(3)+'s bytes='+pcm.length+' audible='+(! (pcm.length%2)&&audible(pcm)));
   const wav=wavPCM16(pcm,24000);readPCM16(wav);return {wav,pcm};
  }};
 }catch(e){await stop();throw e;}
}
function pickSamples(s){
 const result=[];for(const t of ['Все на местах. Теперь можно начинать.','Убежище рассчитано на четыре из восьми участников.','Таможни больше нет, а багаж проверяем.']){const e=s.entries.find(x=>x.renderText===t);if(e)result.push(e);}
 if(result.length<3)for(const e of s.entries){if(!result.some(x=>x.audioId===e.audioId))result.push(e);if(result.length===3)break;}
 return result;
}
function proofFor(sample,cache,engine){
 const clips=sample.map(e=>{const m=validClip(cache,e,engine);if(!m)fail('Missing valid real sample '+e.audioId);return {id:e.audioId,wavSha256:m.wavSha256,stressInputSha256:e.stressInputSha256,elapsedSeconds:m.elapsedSeconds,frames:m.frames};});return {version:1,engineHash:canonicalHash(engine),clips};
}
function verifyApproval(run,sample,cache,engine){
 const proof=proofFor(sample,cache,engine),approval=read(path.join(run,'approval.json'));
 if(approval.approved!==true||approval.proofHash!==canonicalHash(proof)||!approval.reviewNote)fail('Real GGUF ICL sample approval required before full render/pack');return approval;
}
async function render(s,b,run,cache,selected,limit){
 const pending=selected.filter(e=>!validClip(cache,e,b.engine)).slice(0,limit??selected.length);
 if(!pending.length)return;
 const server=await startServer(b,run);
 const interrupt=()=>{void server.stop().finally(()=>process.exit(130));};process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
 try{
  const unresolved=[];
  for(const [i,e] of pending.entries()){
   console.log(`[${i+1}/${pending.length}] ${e.stressInput}`);const start=performance.now();let audio,retryIndex=0,seedUsed=e.seed;
   for(;retryIndex<=5;retryIndex++){seedUsed=retrySeed(e,retryIndex);try{audio=await server.generate(e,s,seedUsed);break;}catch(err){if(!(err instanceof AudioCandidateError))throw err;console.warn('Candidate '+(retryIndex+1)+'/6 rejected:',err.message);}}
   if(!audio){unresolved.push(e.audioId);console.error('No valid candidate after six deterministic seeds:',e.audioId);continue;}
   const {wav,pcm}=audio;
   const meta={entry:e,engine:b.engine,wavSha256:sha(wav),pcmSha256:sha(pcm),rate:24000,frames:pcm.length/2,elapsedSeconds:(performance.now()-start)/1000,retryIndex,seedUsed,iclEvidence:'Reference transcript supplied, exact ICL encoder conversion verified, no fallback warning from pinned runtime'};
   const dst=path.join(cache,e.audioId+'.wav');fs.writeFileSync(dst+'.tmp',wav);fs.renameSync(dst+'.tmp',dst);write(path.join(cache,e.audioId+'.json'),meta);
   if(!validClip(cache,e,b.engine))fail('Written clip failed integrity check');console.log(`${meta.elapsedSeconds.toFixed(2)} sec; ${(meta.frames/24000).toFixed(2)} audio sec; retry=${retryIndex}`);
  }
  if(unresolved.length)fail('Unresolved clips; verified remainder preserved: '+unresolved.join(','));
 }finally{process.removeListener('SIGINT',interrupt);process.removeListener('SIGTERM',interrupt);await server.stop();}
}
async function pack(s,b,run,cache,bank,approval){
 const metas=s.entries.map(e=>{const m=validClip(cache,e,b.engine);if(!m)fail('Incomplete bank: '+e.audioId);return m;});
 const inputManifest={sourceFingerprint:s.plan.fingerprint,overridesSha256:s.overridesSha256,engine:b.engine,entries:s.entries};
 const provenance={version:1,model:MODEL,revision:REV,sourceFingerprint:s.plan.fingerprint,inputManifestHash:canonicalHash(inputManifest),overridesSha256:s.overridesSha256,referenceSha256:REF_SHA,engine:b.engine,engineHash:canonicalHash(b.engine),retryPolicy:'Candidate 0 canonical seed; retry index 1..5 adds 0x9e3779b9 per index, uint32, excludes random sentinel. Same input/ICL; only structurally valid PCM saved.',approval,clips:metas.map(m=>({id:m.entry.audioId,inputSha256:m.entry.stressInputSha256,wavSha256:m.wavSha256,pcmSha256:m.pcmSha256,sampleRate:m.rate,frames:m.frames,retryIndex:m.retryIndex??0,seedUsed:m.seedUsed??m.entry.seed})).sort((a,b)=>a.id.localeCompare(b.id,'en'))};
 async function verifyExactBank(dir){
  const summary=await verifyDuty(s.plan,dir),p=read(path.join(dir,'stress-provenance.json'));
  if(!same(p,provenance))fail('GGUF provenance differs from current complete approved cache');return summary;
 }
 if(fs.existsSync(bank))return await verifyExactBank(bank);
 const stage=fs.mkdtempSync(path.join(run,'pack-')),planFile=path.join(stage,'plan.json');
 try{
  write(planFile,{segments:s.plan.segments,renders:s.entries.map(e=>({id:e.audioId,text:e.renderText}))});
  const r=spawnSync(process.execPath,[path.join(HERE,'pack-voice-bank.mjs'),planFile,cache,stage],{stdio:'inherit'});
  if(r.status!==0)fail('Pack failed');exportEvents(s.plan,cache,stage);fs.unlinkSync(planFile);write(path.join(stage,'stress-provenance.json'),provenance);
  const verified=await verifyExactBank(stage);fs.renameSync(stage,bank);return verified;
 }catch(e){console.error('Unfinished staging directory:',stage);throw e;}
}

// Fixed deterministic assignment: greedy balance fixed request overhead + speech length.
export function balancedShards(entries,count){
 if(!Number.isInteger(count)||count<1||count>20)fail('Invalid shard count');
 const weighted=entries.map((e,i)=>({e,i,w:100+(e.speechText??e.renderText).length}));
 weighted.sort((a,b)=>b.w-a.w||a.i-b.i);
 const bins=Array.from({length:count},(_,index)=>({index,weight:0,items:[]}));
 for(const row of weighted){let b=bins[0];for(const x of bins)if(x.weight<b.weight)b=x;b.items.push(row);b.weight+=row.w;}
 return bins.map(b=>b.items.sort((a,b)=>a.i-b.i).map(x=>x.e));
}
function shardDir(root,index){return path.join(root,'shard-'+String(index).padStart(2,'0'));}
function mergeShards(s,b,run,cache,shardsRoot,count,inputManifest,approval,sample){
 const engineKey=canonicalHash(b.engine).slice(0,20),jobs=balancedShards(s.entries,count),sampleIds=new Set(sample.map(x=>x.audioId)),all=new Set(),verified=[];
 for(const [index,entries] of jobs.entries()){
  const dir=path.join(shardDir(shardsRoot,index),engineKey),src=path.join(dir,'cache');
  if(!same(read(path.join(dir,'inputs.json')),inputManifest))fail('Different input manifest on shard '+index);
  if(!same(verifyApproval(dir,sample,src,b.engine),approval))fail('Different sample approval on shard '+index);
  const expected=new Map(entries.map(x=>[x.audioId,x]));
  for(const name of fs.readdirSync(src)){
   const match=/^([a-f0-9]{64})\.(?:wav|json)$/.exec(name);
   if(match&&!expected.has(match[1])&&!sampleIds.has(match[1]))fail('Unexpected foreign audio on shard '+index+': '+name);
  }
  for(const e of entries){
   if(all.has(e.audioId))fail('Shard overlap: '+e.audioId);all.add(e.audioId);
   const m=validClip(src,e,b.engine);if(!m)fail('Missing/invalid shard clip '+index+': '+e.audioId);
   verified.push({e,m,src});
  }
 }
 if(all.size!==s.entries.length)fail('Shard coverage incomplete');
 for(const {e,m,src} of verified){
  const dest=path.join(cache,e.audioId+'.wav'),meta=path.join(cache,e.audioId+'.json'),old=validClip(cache,e,b.engine);
  if(old){if(old.wavSha256!==m.wavSha256||old.pcmSha256!==m.pcmSha256)fail('Destination already has a conflicting verified clip '+e.audioId);continue;}
  fs.copyFileSync(path.join(src,e.audioId+'.wav'),dest+'.tmp');fs.renameSync(dest+'.tmp',dest);
  write(meta,m);if(!validClip(cache,e,b.engine))fail('Merge output failed integrity '+e.audioId);
 }
 const n=s.entries.filter(e=>validClip(cache,e,b.engine)).length;
 if(n!==s.entries.length)fail('Incomplete merged bank');console.log('Verified merged clips:',n,'/',s.entries.length);return n;
}

async function main(){
 const mode=process.argv[2];if(!['sample','render','merge','pack','publish'].includes(mode))fail('Mode required: sample/render/merge/pack/publish');
 const {values:v}=parseArgs({args:process.argv.slice(3),options:{server:{type:'string'},talker:{type:'string'},mmproj:{type:'string'},proof:{type:'string'},out:{type:'string'},threads:{type:'string',default:'6'},limit:{type:'string'},repo:{type:'string'},'shard-count':{type:'string',default:'1'},'shard-index':{type:'string'},'shards-root':{type:'string'}}});
 for(const field of ['server','talker','mmproj','proof','out'])if(!v[field])fail('Required --'+field);
 v.threads=Number(v.threads);const limit=v.limit===undefined?undefined:Number(v.limit);
 if(!Number.isInteger(v.threads)||v.threads<1||v.threads>64||(limit!==undefined&&(!Number.isInteger(limit)||limit<1)))fail('Bad threads/limit');
 const count=Number(v['shard-count']),index=v['shard-index']===undefined?undefined:Number(v['shard-index']);
 if(!Number.isInteger(count)||count<1||count>20||(index!==undefined&&(!Number.isInteger(index)||index<0||index>=count))||(mode==='render'&&count>1&&index===undefined)||(mode==='merge'&&(!v['shards-root']||count<2))||(index!==undefined&&mode!=='render'))fail('Bad shard options');
 const s=prepared(),b=await engineFor(v,s),base=path.resolve(v.out);
 if(base===HERE||base.startsWith(path.resolve(HERE,'voicebank')+path.sep))fail('Output must be separate from source bank');
 const run=path.join(base,canonicalHash(b.engine).slice(0,20)),cache=path.join(run,'cache'),bank=path.join(run,'bank'),samples=path.join(run,'samples');
 fs.mkdirSync(cache,{recursive:true});
 const manifestPath=path.join(run,'inputs.json'),inputManifest={version:1,sourceFingerprint:s.plan.fingerprint,overridesSha256:s.overridesSha256,engine:b.engine,entries:s.entries};
 if(fs.existsSync(manifestPath)&&!same(read(manifestPath),inputManifest))fail('Existing input manifest changed; use a different run folder');write(manifestPath,inputManifest);
 const selected=pickSamples(s);console.log('Engine dir:',run);
 if(mode==='sample'){
  await render(s,b,run,cache,selected);const proof=proofFor(selected,cache,b.engine);fs.mkdirSync(samples,{recursive:true});
  selected.forEach((e,i)=>{const stem=String(i+1).padStart(2,'0');fs.copyFileSync(path.join(cache,e.audioId+'.wav'),path.join(samples,stem+'.wav'));fs.writeFileSync(path.join(samples,stem+'.txt'),e.stressInput,'utf8');});
  write(path.join(run,'sample-proof.json'),proof);console.log('Listen to actual samples:',samples,'proofHash:',canonicalHash(proof));return;
 }
 const approval=verifyApproval(run,selected,cache,b.engine);
 if(mode==='render'){
  const assigned=index===undefined?s.entries:balancedShards(s.entries,count)[index];
  await render(s,b,run,cache,assigned,limit);
  const n=assigned.filter(e=>validClip(cache,e,b.engine)).length;
  console.log('Verified shard:',index??0,n,'/',assigned.length,'global local cache:',s.entries.filter(e=>validClip(cache,e,b.engine)).length);
  if(n!==assigned.length&&limit===undefined)fail('Incomplete shard; nothing published');return;
 }
 if(mode==='merge'){
  mergeShards(s,b,run,cache,path.resolve(v['shards-root']),count,inputManifest,approval,selected);return;
 }
 const verified=await pack(s,b,run,cache,bank,approval);console.log(verified,'bank:',bank);
 if(mode==='publish'){
  if(!v.repo)fail('Explicit --repo for dedicated publication clone required');
  console.log(await publishDuty(s.plan,bank,path.resolve(v.repo)));
 }
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main().catch(e=>{console.error(e.message);process.exitCode=1;});

// Explicit extension uses the exact verified original model and approval.
export {engineFor,pickSamples,verifyApproval,render,validClip};
