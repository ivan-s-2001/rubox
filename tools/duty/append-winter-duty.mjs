#!/usr/bin/env node
// Append-only extension of the *published* exact RU-Stress voice bank, not a
// renderer/publisher. No fetch/push/commit; only the eight known winter final
// challenges can be added. Existing shards and all event WAVs are frozen.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';

export const EXPECTED_HEAD='98e9443be8ff56b2275c053635b2271c6fe566b1';
export const BASE_MANIFEST='tools/duty/voicebank/voice-bank.json';
export const CATALOG='tools/duty/voicebank/event-pools.json';
export const OVERRIDES='tools/duty/stress-overrides.json';
export const BANK='bunker-party/voicebank/duty';
export const CHALLENGES='bunker-party/winter-challenges.json';
export const BASE_FINGERPRINT='a9ef6aecbe446b5fd236febbd6e8430df937cef88930a41c516a639c8621b31f';
const fail=s=>{throw Error(s)};
const sha=x=>createHash('sha256').update(x).digest('hex');
const asJson=x=>JSON.stringify(x,null,2)+'\n';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
export const canonicalHash=x=>sha(JSON.stringify(canon(x)));
const eq=(a,b)=>canonicalHash(a)===canonicalHash(b);
const git=(repo,...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const own=(o,k)=>Object.hasOwn(o,k);
const keyPattern=/^[a-f0-9]{64}$/;
const idPattern=/^ny0[1-8]$/;
const hex=x=>typeof x==='string'&&keyPattern.test(x);
const plain=x=>x.replace(/\u0301/gu,'');
const summaryEq=(s,n)=>s.segments===n.segments&&s.clips===n.clips&&s.eventWavs===n.eventWavs;
function assertFile(p){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink())fail('Expected plain file: '+p);return p;}
function assertDir(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink())fail('Expected plain directory: '+p);return p;}
function assertRepoPath(repo,relative,kind='file'){
 let at=repo;for(const [i,p] of relative.split('/').entries()){if(!p||p==='.'||p==='..')fail('Bad path');at=path.join(at,p);if(i===relative.split('/').length-1&&kind==='missing'){
   if(fs.existsSync(at)||(()=>{try{fs.lstatSync(at);return true;}catch{return false;}})())fail('Unexpected existing path: '+at);
 }else if(i===relative.split('/').length-1&&kind==='file')assertFile(at);else assertDir(at);}
 return at;
}
function checkHead(repo){
 if(git(repo,'rev-parse','--show-toplevel')!==fs.realpathSync(repo)||git(repo,'rev-parse','HEAD')!==EXPECTED_HEAD)fail('Expected exact published target checkout '+EXPECTED_HEAD);
 if(git(repo,'status','--porcelain','--untracked-files=all'))fail('Checkout dirty; no files will be overwritten');
}
function expectedEntry(audioId,renderText,ov){
 const stressInput=ov.prepared?.[audioId],speech=ov.speech?.[renderText]??renderText;
 if(sha(renderText)!==audioId||typeof stressInput!=='string'||/[0-9A-Za-z/%°×]/u.test(speech))fail('Wrong canonical render: '+audioId);
 const u=plain(stressInput);
 if(u.length!==speech.length||[...u].some((c,i)=>c!==speech[i]&&!(c==='ё'&&speech[i]==='е')&&!(c==='Ё'&&speech[i]==='Е'))||[...stressInput].some((c,i)=>c==='\u0301'&&!/[аеёиоуыэюя]/iu.test(stressInput[i-1]??''))||stressInput.includes('+')||(ov.phrases[renderText]&&ov.phrases[renderText]!==stressInput))fail('Invalid prepared wording: '+audioId);
 return {audioId,renderText,...(speech!==renderText?{speechText:speech}:{}),stressInput,stressInputSha256:sha(stressInput),source:ov.phrases[renderText]?'manual':'ruaccent',seed:(parseInt(audioId.slice(0,8),16)+2027)>>>0};
}
export function retrySeed(e,attempt){if(!Number.isInteger(attempt)||attempt<0||attempt>5)fail('Invalid retry index');const seed=(e.seed+Math.imul(attempt,0x9e3779b9))>>>0;return seed===0xffffffff?0xfffffffe:seed;}
export function checkExtension(input,exact,oldIds){
 if(!input||input.version!==1||!Array.isArray(input.challenges)||input.challenges.length!==8||Object.keys(exact).length!==8||Object.keys(exact).some(k=>!idPattern.test(k)))fail('Wrong extension shape/count');
 const seen=new Set(),audioIds=new Set(),rows=[];
 for(const c of input.challenges){
  if(!c||Object.keys(c).sort().join(',')!=='id,stressInput,text')fail('Malformed extension row');
  const {id,text,stressInput}=c;
  if(typeof id!=='string'||!idPattern.test(id)||seen.has(id)||!own(exact,id)||typeof text!=='string'||text!==exact[id]||typeof stressInput!=='string'||plain(stressInput)!==text||!stressInput.includes('\u0301')||/[0-9A-Za-z/%°×+]/u.test(stressInput)||[...stressInput].some((x,i)=>x==='\u0301'&&!/[аеёиоуыэюя]/iu.test(stressInput[i-1]??'')))fail('Invalid exact challenge '+id);
  seen.add(id);const audioId=sha(text);if(oldIds.has(audioId)||audioIds.has(audioId))fail('Challenge is not an independent new clip '+id);audioIds.add(audioId);
  rows.push({audioId,renderText:text,stressInput,stressInputSha256:sha(stressInput),source:'manual',seed:(parseInt(audioId.slice(0,8),16)+2027)>>>0});
 }
 return rows;
}
export function verifyClip(meta,wav,e,engine,readPCM16){
 const {rate,pcm}=readPCM16(wav);
 const duration=pcm.length/48000,cap=Math.min(8192,Math.max(384,e.renderText.length*12));
 let peak=0;for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
 if(!meta||!eq(meta.entry,e)||!eq(meta.engine,engine)||meta.wavSha256!==sha(wav)||meta.pcmSha256!==sha(pcm)||meta.rate!==rate||rate!==24000||meta.frames!==pcm.length/2||peak<33||duration<=Math.max(.2,e.renderText.length/40)||duration>120||duration>=cap/12.5*.98||!Number.isInteger(meta.retryIndex)||meta.retryIndex<0||meta.retryIndex>5||meta.seedUsed!==retrySeed(e,meta.retryIndex)||!Number.isFinite(meta.elapsedSeconds)||meta.elapsedSeconds<=0||meta.iclEvidence!=='Reference transcript supplied, exact ICL encoder conversion verified, no fallback warning from pinned runtime')fail('Invalid exact clip metadata/PCM '+e.audioId);
 return {id:e.audioId,inputSha256:e.stressInputSha256,wavSha256:meta.wavSha256,pcmSha256:meta.pcmSha256,sampleRate:rate,frames:meta.frames,retryIndex:meta.retryIndex,seedUsed:meta.seedUsed};
}
function linkTree(src,dest){
 assertDir(src);fs.mkdirSync(dest);
 for(const n of fs.readdirSync(src)){
  const a=path.join(src,n),b=path.join(dest,n),s=fs.lstatSync(a);
  if(s.isSymbolicLink())fail('Link not allowed: '+a);
  if(s.isDirectory())linkTree(a,b);else if(s.isFile())fs.linkSync(a,b);else fail('Not a plain file: '+a);
 }
}
function replaceFingerprint(bytes,oldFingerprint,newFingerprint){
 const a=bytes.toString('utf8'),re=new RegExp('("fingerprint"\\s*:\\s*")'+oldFingerprint+'(")','g');
 let count=0;const b=a.replace(re,(_,left,right)=>{count++;return left+newFingerprint+right;});
 if(count!==1)fail('Expected exact event fingerprint occurrence');
 const old=JSON.parse(a),next=JSON.parse(b);if(old.fingerprint!==oldFingerprint||next.fingerprint!==newFingerprint||!eq({...old,fingerprint:newFingerprint},next))fail('Event index changed beyond fingerprint');
 return Buffer.from(b);
}
function writeAtomic(dst,bytes){const temp=dst+'.winter-tmp-'+process.pid;try{fs.writeFileSync(temp,bytes,{flag:'wx'});fs.renameSync(temp,dst);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}}

export async function appendWinter({repo,wavDir,inputsFile,extensionFile,stageGit=true,proofFile}){
 repo=fs.realpathSync(repo);wavDir=fs.realpathSync(wavDir);assertDir(wavDir);checkHead(repo);
 const loadPlan=(await import(pathToFileURL(assertRepoPath(repo,'tools/duty/duty-catalog.mjs')).href)).loadPlan;
 const verifyDuty=(await import(pathToFileURL(assertRepoPath(repo,'tools/duty/verify-duty.mjs')).href)).verifyDuty;
 const {readPCM16,createVoiceBank}=(await import(pathToFileURL(assertRepoPath(repo,'tools/duty/voice-bank.mjs')).href));
 const bankDir=assertRepoPath(repo,BANK,'dir'),sourceFile=assertRepoPath(repo,BASE_MANIFEST),catalogFile=assertRepoPath(repo,CATALOG),overrideFile=assertRepoPath(repo,OVERRIDES),provFile=assertRepoPath(repo,BANK+'/stress-provenance.json'),oldBankFile=assertRepoPath(repo,BANK+'/voice-bank.json');
 const oldPlan=loadPlan(sourceFile,catalogFile),source=read(sourceFile),oldBank=read(oldBankFile),ov=read(overrideFile),ovBytes=fs.readFileSync(overrideFile),prov=read(provFile),oldInputs=read(assertFile(inputsFile));
 if(oldPlan.fingerprint!==BASE_FINGERPRINT||source.segments.length!==2979||oldPlan.segments.length!==3347||oldBank.clips.length!==3346||oldBank.shards.length!==283||prov.clips.length!==3346||ov.version!==2||ov.sourceFingerprint!==oldPlan.fingerprint||Object.keys(ov.prepared).length!==3346||prov.engineHash!==canonicalHash(prov.engine)||prov.sourceFingerprint!==oldPlan.fingerprint||prov.overridesSha256!==sha(ovBytes)||prov.approval?.approved!==true||!hex(prov.approval?.proofHash)||prov.engine?.backend!=='llama.cpp/tts'||prov.engine.icl!==true||prov.engine.rawPrompt!==true)fail('Published source/engine/provenance mismatch');
 const oldRenders=new Map(oldPlan.segments.map(x=>[x.audioId,x.renderText]));
 const oldEntries=[...oldRenders].map(([id,t])=>expectedEntry(id,t,ov));
 const {version,...oldInputContent}=oldInputs,oldInputPreimage={sourceFingerprint:oldPlan.fingerprint,overridesSha256:sha(ovBytes),engine:prov.engine,entries:oldEntries};
 if(version!==1||!eq(oldInputContent,oldInputPreimage)||canonicalHash(oldInputContent)!==prov.inputManifestHash)fail('Original common input manifest is not the attested source');
 const priorById=new Map(prov.clips.map(x=>[x.id,x]));
 for(const e of oldEntries){const m=priorById.get(e.audioId);if(!m||m.inputSha256!==e.stressInputSha256||m.seedUsed!==retrySeed(e,m.retryIndex??0))fail('Prior clip input/seed changed: '+e.audioId);}
 const rows=checkExtension(read(assertFile(extensionFile)),read(assertRepoPath(repo,CHALLENGES)),new Set(oldRenders.keys()));
 const proof=read(assertFile(proofFile??path.join(wavDir,'proof.json')));
 if(proof.version!==1||proof.baseSourceFingerprint!==oldPlan.fingerprint||proof.engineHash!==prov.engineHash||!eq(proof.engine,prov.engine)||!eq(proof.approval,prov.approval)||!eq(proof.rows,rows))fail('Wrong or incomplete extension render proof');
 const expected=new Set(rows.flatMap(e=>[e.audioId+'.wav',e.audioId+'.json']));
 const dirNames=fs.readdirSync(wavDir), actual=dirNames.filter(x=>/^[a-f0-9]{64}\.(wav|json)$/.test(x));
 if(actual.length!==expected.size||actual.some(x=>!expected.has(x))||dirNames.some(x=>!expected.has(x)&&!['base-inputs.json','extension-inputs.json','proof.json'].includes(x)))fail('Unexpected/missing extension render files');
 const newMeta=rows.map(e=>verifyClip(read(assertFile(path.join(wavDir,e.audioId+'.json'))),fs.readFileSync(assertFile(path.join(wavDir,e.audioId+'.wav'))),e,prov.engine,readPCM16));
 console.log('Verify original published bank...');const before=await verifyDuty(oldPlan,bankDir);
 if(!summaryEq(before,{segments:3347,clips:3346,eventWavs:369}))fail('Original bank verification count mismatch');
 const oldShardProof=oldBank.shards.map(s=>({file:s.file,sha:sha(fs.readFileSync(assertRepoPath(repo,BANK+'/'+s.file)))}));
 // The helper uses hardlinks to the old shards. Stage on the SAME filesystem,
 // completely outside the checkout. Never write those linked old blobs.
 const work=fs.mkdtempSync(path.join(path.dirname(repo),'.winter-duty-extension-'));
 try {
  const finalStage=path.join(work,'bank'),newSource=path.join(work,'source.json'),combined=path.join(work,'plan.json');
  const newBase={...source,segments:[...source.segments,...rows.map(e=>({text:e.renderText,renderText:e.renderText,pauseMs:210,id:e.audioId,audioId:e.audioId}))]};
  fs.writeFileSync(newSource,JSON.stringify(newBase));
  const plan=loadPlan(newSource,catalogFile);
  if(newBase.segments.length!==2987||plan.segments.length!==3355||new Set(plan.segments.map(x=>x.audioId)).size!==3354||!eq(plan.pools,oldPlan.pools))fail('Combined base/catalog count or source overlap');
  const candidateMap=new Map(plan.segments.map(x=>[x.id,x]));
  for(const s of oldPlan.segments)if(JSON.stringify(candidateMap.get(s.id))!==JSON.stringify(s))fail('Existing segment changed '+s.id);
  const newOv={...ov,sourceFingerprint:plan.fingerprint,phrases:{...ov.phrases,...Object.fromEntries(rows.map(e=>[e.renderText,e.stressInput]))},prepared:{...ov.prepared,...Object.fromEntries(rows.map(e=>[e.audioId,e.stressInput]))}};
  if(Object.keys(newOv.phrases).length!==Object.keys(ov.phrases).length+8||Object.keys(newOv.prepared).length!==3354||!eq(newOv.speech,ov.speech))fail('Prepared stress extension overlaps old source');
  const overrideBytes=Buffer.from(asJson(newOv)),oldEntryMap=new Map(oldInputs.entries.map(e=>[e.audioId,e])),newEntryMap=new Map(rows.map(e=>[e.audioId,e]));
  const combinedEntries=[...new Map(plan.segments.map(x=>[x.audioId,x.renderText]))].map(([id,t])=>{
   const e=oldEntryMap.get(id)??newEntryMap.get(id);if(!e||!eq(e,expectedEntry(id,t,newOv)))fail('Combined entry mismatch '+id);return e;
  });
  if(combinedEntries.length!==3354)fail('Combined input entry count');
  const combinedInputs={sourceFingerprint:plan.fingerprint,overridesSha256:sha(overrideBytes),engine:prov.engine,entries:combinedEntries};
  const updatedProv={...prov,sourceFingerprint:plan.fingerprint,overridesSha256:combinedInputs.overridesSha256,inputManifestHash:canonicalHash(combinedInputs),clips:[...prov.clips,...newMeta].sort((a,b)=>a.id.localeCompare(b.id,'en'))};
  if(updatedProv.clips.length!==3354||new Set(updatedProv.clips.map(x=>x.id)).size!==3354)fail('Combined provenance overlap');
  fs.writeFileSync(combined,JSON.stringify({segments:plan.segments,renders:combinedEntries.map(e=>({id:e.audioId,text:e.renderText}))}));
  // Use the canonical append implementation. Its two field orderings predate
  // the Duty bank; it compares JSON.stringify(oldSegment) byte-for-byte. Fix
  // ONLY ordering in an isolated copy, never editing the tracked helper.
  const helperFile=assertRepoPath(repo,'bunker-party/append-voice-bank.mjs');
  const helper=fs.readFileSync(helperFile,'utf8'),oldOrder='({id,text,audioId,renderText,pauseMs})=>({id,text,audioId,renderText,pauseMs})',newOrder='({id,text,renderText,audioId,pauseMs})=>({id,text,renderText,audioId,pauseMs})';
  if(helper.split(oldOrder).length!==2)fail('Unexpected append helper version; inspect field order');
  fs.writeFileSync(path.join(work,'append-voice-bank.mjs'),helper.replace(oldOrder,newOrder));
  fs.copyFileSync(assertRepoPath(repo,'bunker-party/voice-bank.mjs'),path.join(work,'voice-bank.mjs'));
  // Dedicated delta directory avoids mixing in original common proof files.
  const delta=path.join(work,'delta');fs.mkdirSync(delta);
  for(const e of rows)fs.copyFileSync(path.join(wavDir,e.audioId+'.wav'),path.join(delta,e.audioId+'.wav'),fs.constants.COPYFILE_EXCL);
  const appended=spawnSync(process.execPath,[path.join(work,'append-voice-bank.mjs'),bankDir,combined,delta,finalStage],{stdio:'inherit'});
  if(appended.status!==0)fail('Append helper failed');
  const next=read(path.join(finalStage,'voice-bank.json'));
  if(next.clips.length!==3354||next.segments.length!==3355||next.shards.length<=oldBank.shards.length||JSON.stringify(next.clips.slice(0,3346))!==JSON.stringify(oldBank.clips)||JSON.stringify(next.shards.slice(0,283))!==JSON.stringify(oldBank.shards)||JSON.stringify(next.segments)!==JSON.stringify(plan.segments))fail('Append helper changed frozen audio IDs/shards');
  for(const {file,sha:expected} of oldShardProof){if(sha(fs.readFileSync(path.join(bankDir,file)))!==expected||sha(fs.readFileSync(path.join(finalStage,file)))!==expected)fail('Frozen shard bytes changed '+file);}
  // Never rename the old bank dir. Event WAVs are hardlinked read-only for
  // verification in stage; indexes need fresh inodes before fingerprint edit.
  linkTree(assertRepoPath(repo,BANK+'/events','dir'),path.join(finalStage,'events'));
  const originalIndex=fs.readFileSync(assertRepoPath(repo,BANK+'/events/index.json'));
  if(!originalIndex.equals(fs.readFileSync(assertRepoPath(repo,BANK+'/voice-pools.json'))))fail('Original event indexes differ');
  const updatedIndex=replaceFingerprint(originalIndex,oldPlan.fingerprint,plan.fingerprint);
  fs.unlinkSync(path.join(finalStage,'events/index.json'));fs.writeFileSync(path.join(finalStage,'events/index.json'),updatedIndex);
  fs.writeFileSync(path.join(finalStage,'voice-pools.json'),updatedIndex);
  fs.writeFileSync(path.join(finalStage,'stress-provenance.json'),asJson(updatedProv));
  fs.unlinkSync(path.join(finalStage,'DELTA-SHA256SUMS.txt')); // not a runtime bank file
  console.log('Verify combined 3355/3354 bank and all 369 event placements...');
  const after=await verifyDuty(plan,finalStage);if(!summaryEq(after,{segments:3355,clips:3354,eventWavs:369}))fail('Combined bank verification count mismatch');
  const verifier=createVoiceBank({manifestPath:path.join(finalStage,'voice-bank.json'),packPath:finalStage});
  for(const e of rows){const clip=await verifier.render(e.renderText);if(!clip||sha(readPCM16(clip).pcm)!==newMeta.find(x=>x.id===e.audioId).pcmSha256)fail('New challenge does not render exact PCM '+e.audioId);}
  // Only after every validation, check HEAD/working tree once more and write
  // the approved six JSON files and append-only new shard(s). Existing audio
  // files and catalog never enter the change set. No push/commit in this tool.
  checkHead(repo);
  const changes=new Map([[BASE_MANIFEST,fs.readFileSync(newSource)],[OVERRIDES,overrideBytes],
   ...['voice-bank.json','stress-provenance.json','events/index.json','voice-pools.json'].map(f=>[BANK+'/'+f,fs.readFileSync(path.join(finalStage,f))]),
   ...next.shards.slice(283).map(s=>[BANK+'/'+s.file,fs.readFileSync(path.join(finalStage,s.file))])]);
  const original=new Map();const appendedNames=new Set(next.shards.slice(283).map(s=>BANK+'/'+s.file));
  for(const [rel,bytes] of changes){if(appendedNames.has(rel)){assertRepoPath(repo,rel,'missing');original.set(rel,null);}else{original.set(rel,fs.readFileSync(assertRepoPath(repo,rel)));if(original.get(rel).equals(bytes))fail('Expected changed JSON '+rel);}}
  const written=[];
  try{
   for(const [rel,bytes] of changes){const dst=path.join(repo,rel);if(appendedNames.has(rel))fs.writeFileSync(dst,bytes,{flag:'wx'});else writeAtomic(dst,bytes);written.push(rel);}
   const installedPlan=loadPlan(sourceFile,catalogFile);if(installedPlan.fingerprint!==plan.fingerprint)fail('Installed source differs from stage');
   const installed=await verifyDuty(installedPlan,bankDir);if(!summaryEq(installed,after))fail('Installed bank differs from stage');
   for(const {file,sha:expected} of oldShardProof)if(sha(fs.readFileSync(path.join(bankDir,file)))!==expected)fail('Frozen shard modified on install');
   if(stageGit){
    git(repo,'add','--',...changes.keys());
    const staged=git(repo,'diff','--cached','--name-status').split('\n').filter(Boolean).map(line=>line.split('\t'));
    if(staged.length!==changes.size||staged.some(([status,rel,...rest])=>rest.length||!changes.has(rel)||status!==(appendedNames.has(rel)?'A':'M')))fail('Unexpected staged diff; refusing');
   }
  }catch(e){
   if(stageGit){try{git(repo,'reset','HEAD','--',...written);}catch{/* caller can inspect; no force */}}
   for(const rel of written.reverse()){
    const dst=path.join(repo,rel),now=fs.existsSync(dst)?fs.readFileSync(dst):null;
    if(!now||!now.equals(changes.get(rel)))continue; // do not clobber foreign concurrent changes
    if(original.get(rel)===null)fs.unlinkSync(dst);else writeAtomic(dst,original.get(rel));
   }
   throw e;
  }
  const result={before,after,sourceFingerprint:plan.fingerprint,overridesSha256:combinedInputs.overridesSha256,inputManifestHash:updatedProv.inputManifestHash,engineHash:prov.engineHash,added:rows.map(e=>e.audioId),oldShards:283,newShards:next.shards.length-283,staged:stageGit,paths:[...changes.keys()]};
  console.log(JSON.stringify(result,null,2));return result;
 }finally{fs.rmSync(work,{recursive:true,force:true});}
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const {values:v}=parseArgs({options:{repo:{type:'string'},'wav-dir':{type:'string'},inputs:{type:'string'},extension:{type:'string'},proof:{type:'string'},stage:{type:'boolean',default:false},'no-stage':{type:'boolean',default:false}},strict:true});
 for(const k of ['repo','wav-dir','inputs','extension'])if(!v[k])fail('Required --'+k);
 if(v.stage&&v['no-stage'])fail('Conflicting stage flags');
 await appendWinter({repo:v.repo,wavDir:v['wav-dir'],inputsFile:v.inputs,extensionFile:v.extension,proofFile:v.proof,stageGit:!v['no-stage']});
}
