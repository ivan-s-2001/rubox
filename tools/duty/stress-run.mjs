import fs from 'node:fs';
import path from 'node:path';
import {spawnSync,spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {loadPlan,exportEvents,sha} from './duty-catalog.mjs';
import {readPCM16} from './voice-bank.mjs';
import {verifyDuty} from './verify-duty.mjs';
import {publishDuty} from './publish-duty.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,x)=>{const t=p+'.tmp';fs.writeFileSync(t,JSON.stringify(x,null,2)+'\n');fs.renameSync(t,p);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export const canonicalHash=x=>sha(JSON.stringify(canonical(x)));
export function cacheStatus(plan,inputs,descriptor,overrides={}){
 if(overrides.version===2&&(overrides.sourceFingerprint!==plan.fingerprint||Object.keys(overrides.prepared).length!==new Set(plan.segments.map(x=>x.audioId)).size))throw Error('Подготовленные ударения не соответствуют текущему банку');
 if(inputs.integrity!==canonicalHash({config:inputs.config,entries:inputs.entries}))throw Error('Повреждён манифест ударений');
 const required=new Map(plan.segments.map(s=>[s.audioId,s.renderText]));
 if(inputs.entries.length!==required.size||inputs.config.sourceFingerprint!==plan.fingerprint||inputs.config.model!=='siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf'||inputs.config.revision!=='c16b3af3db3095120efc1ebb73f6522442bcb3b1')throw Error('Иная модель или сценарий');
 const {sourceFingerprint,overridesSha256,...engine}=inputs.config;
 if(!same(engine,descriptor.engine))throw Error('Кэш другой модели/конфигурации');
 const valid=new Map();
 for(const x of inputs.entries){
   const {audioId,renderText,stressInput,stressInputSha256}=x;
   const source=required.get(audioId);
   if(source!==renderText||sha(renderText)!==audioId||sha(stressInput)!==stressInputSha256)throw Error('Неверная привязка акцентов');
   const speech=overrides.speech?.[renderText]??renderText;
   if((x.speechText??renderText)!==speech||(overrides.prepared&&overrides.prepared[audioId]!==stressInput)|| /[0-9A-Za-z/%°×]/u.test(speech))throw Error('Неожиданный текст диктора: '+renderText);
   const actual=stressInput.replace(/\u0301/gu,'');
   if(actual.length!==speech.length||[...actual].some((c,i)=>c!==speech[i]&&!(c==='ё'&&speech[i]==='е')&&!(c==='Ё'&&speech[i]==='Е'))||[...stressInput].some((c,i)=>c==='\u0301'&&!/[аеёиоуыэюя]/iu.test(stressInput[i-1]??''))||stressInput.includes('+'))throw Error('Стресс изменил исходный текст: '+renderText);
   if(x.seed!==((parseInt(audioId.slice(0,8),16)+inputs.config.seed)>>>0))throw Error('Неверный seed');
   required.delete(audioId);
   try {
    const wav=fs.readFileSync(path.join(descriptor.cache,audioId+'.wav')),meta=json(path.join(descriptor.cache,audioId+'.json')),{rate,pcm}=readPCM16(wav);
    if(!same(meta.entry,x)||!same(meta.engine,engine)||meta.wavSha256!==sha(wav)||meta.wavInfo.rate!==rate||meta.wavInfo.frames!==pcm.length/2||rate!==24000)continue;
    valid.set(audioId,meta);
   }catch{}
 }
 if(required.size)throw Error('Неполный список акцентов');
 return valid;
}
function writeProvenance(plan,inputs,desc,valid,dir){
 const {model,revision,referenceSha256,seed,device,dtype,threads,qwenTts,torch,ruaccent,accentModel,overridesSha256}=inputs.config;
 const clips=[...valid].map(([id,m])=>{
   const pcm=readPCM16(fs.readFileSync(path.join(desc.cache,id+'.wav'))).pcm;
   return {id,inputSha256:m.entry.stressInputSha256,wavSha256:m.wavSha256,pcmSha256:sha(pcm),sampleRate:m.wavInfo.rate,frames:m.wavInfo.frames};
 }).sort((a,b)=>a.id.localeCompare(b.id,'en'));
 write(path.join(dir,'stress-provenance.json'),{version:1,model,revision,sourceFingerprint:plan.fingerprint,inputManifestHash:inputs.integrity,overridesSha256,referenceSha256,seed,device,dtype,threads,qwenTts,torch,ruaccent,accentModel,clips});
}
export async function packStress(plan,inputs,desc,bank,overrides={}){
 const valid=cacheStatus(plan,inputs,desc,overrides),renders=[...new Map(plan.segments.map(x=>[x.audioId,x.renderText]))].map(([id,text])=>({id,text}));
 if(valid.size!==renders.length)throw Error('Неполный банк: '+valid.size+'/'+renders.length);
 if(fs.existsSync(bank)){
   const result=await verifyDuty(plan,bank);
   const index=json(path.join(bank,'voice-bank.json')),clips=new Map(index.clips.map(x=>[x.id,x]));
   for(const id of valid.keys()){const {pcm}=readPCM16(fs.readFileSync(path.join(desc.cache,id+'.wav')));if(clips.get(id)?.sha256!==sha(pcm))throw Error('Готовый банк не соответствует текущему RU-Stress кэшу');}
   writeProvenance(plan,inputs,desc,valid,bank);
   return await verifyDuty(plan,bank);
 }
 const stage=fs.mkdtempSync(path.join(path.dirname(bank),'pack-')),planFile=path.join(stage,'plan.json');
 write(planFile,{segments:plan.segments,renders});
 const cmd=spawnSync(process.execPath,[path.join(here,'pack-voice-bank.mjs'),planFile,desc.cache,stage],{encoding:'utf8'});
 if(cmd.status!==0)throw Error(cmd.stderr||cmd.error?.message||'Ошибка упаковки');
 exportEvents(plan,desc.cache,stage);fs.unlinkSync(planFile);
 writeProvenance(plan,inputs,desc,valid,stage);
 const result=await verifyDuty(plan,stage);
 fs.renameSync(stage,bank);return result;
}
function sampleIds(plan,overrides){
 const xs=[],add=x=>{if(x&&!xs.includes(x.audioId))xs.push(x.audioId);};
 for(const text of ['Все на местах. Теперь можно начинать.','Убежище рассчитано на четыре из восьми участников.','Таможни больше нет, а багаж проверяем.'])add(plan.segments.find(x=>x.renderText===text));
 for(const text of Object.keys(overrides.phrases)){if(xs.length>=5)break;add(plan.segments.find(x=>x.renderText===text));}
 for(const cue of ['bunker.discussion.open','bunker.vote.open','bunker.intro.briefing']){const p=plan.pools[cue];if(p)for(const mode of ['family','adult']){if(xs.length>=8)break;add(p[mode][0]);}}
 for(const s of plan.segments){if(xs.length>=8)break;add(s);}
 return xs.slice(0,8);
}
function invokePython(args){
 let executable=process.env.SHLYUZ_PYTHON_EXE||(process.platform==='win32'?'py':'python3'),prefix=process.platform==='win32'&&!process.env.SHLYUZ_PYTHON_EXE?['-3.12']:[];
 const probe=spawnSync(executable,[...prefix,'-c','import sys,struct;assert sys.version_info[:2]==(3,12) and struct.calcsize("P")==8'],{stdio:'ignore'});
 if(probe.status!==0&&process.platform==='win32'&&!process.env.SHLYUZ_PYTHON_EXE){executable='python.exe';prefix=[];}else if(probe.status!==0)throw Error('Python 3.12 x64 не найден или не запускается.');
 const r=spawnSync(executable,[...prefix,path.join(here,'stress-bootstrap.py'),...args],{cwd:here,stdio:'inherit',env:{...process.env,PYTHONUTF8:'1'}});
 if(r.status!==0)throw Error('Python 3.12 RU-Stress завершился с ошибкой. WAV в кэше сохранены.');
}
async function main(){
 process.chdir(here);const mode=process.argv[2];
 if(!['plan','test','full','push','play'].includes(mode))throw Error('Режим: plan/test/full/push/play');
 const {values:v}=parseArgs({args:process.argv.slice(3),options:{cpu:{type:'boolean'},fp32:{type:'boolean'},seed:{type:'string',default:'2027'},threads:{type:'string',default:'6'},limit:{type:'string'}}});
 if(!/^\d+$/.test(v.seed)||Number(v.seed)>0xffffffff||!/^\d+$/.test(v.threads)||Number(v.threads)<1||Number(v.threads)>64||(v.limit!==undefined&&(!/^\d+$/.test(v.limit)||Number(v.limit)<1)))throw Error('Некорректные seed/threads/limit');
 const plan=loadPlan('voicebank/voice-bank.json','voicebank/event-pools.json'),overrides=json('stress-overrides.json'),reference=json('dispatcher.json').sealed;
 const overridesHash=sha(fs.readFileSync('stress-overrides.json'));
 const checkedInputs=p=>{const x=json(p);if(x.config.overridesSha256!==overridesHash)throw Error('Манифест ударений изменился');return x;};
 const ref=path.resolve('voicebank/dispatcher/sealed.wav');if(sha(fs.readFileSync(ref))!==reference.sha256)throw Error('Изменён образец');
 const root=path.resolve('data-ru-stress-v1'),configKey=sha(JSON.stringify({plan:plan.fingerprint,overrides:sha(fs.readFileSync('stress-overrides.json')),cpu:!!v.cpu,fp32:!!v.fp32,seed:v.seed,threads:v.threads})).slice(0,20);
 const dir=path.join(root,configKey),bank=path.join(dir,'bank'),inputsPath=path.join(dir,'stress-inputs.json'),descriptor=path.join(dir,'stress-cache.json'),source=path.join(dir,'stress-source.json'),samples=path.join(dir,'stress-sample-ids.json'),repo=path.resolve('rubox-duty-publish');
 fs.mkdirSync(dir,{recursive:true});write(source,{plan,referenceText:reference.text,referenceSha256:reference.sha256});write(samples,sampleIds(plan,overrides));
 const opts=['--source',source,'--inputs',inputsPath,'--overrides',path.resolve('stress-overrides.json'),'--reference',ref,'--cache',path.join(root,'cache'),'--seed',v.seed,'--threads',v.threads,...(v.cpu?['--cpu']:[]),...(v.fp32?['--fp32']:[])];
 if(mode==='push'||mode==='play'){
   await packStress(plan,checkedInputs(inputsPath),json(descriptor),bank,overrides);
   if(mode==='push'){console.log(await publishDuty(plan,bank,repo));return}
   const entry=path.join(repo,'bunker-party/server.mjs');if(!fs.existsSync(entry)||!fs.existsSync(path.join(repo,'bunker-party/duty-pools.mjs')))throw Error('Нужна актуальная копия игры; выполните STRESS-PUSH.cmd');
   const child=spawn(process.execPath,[entry],{cwd:repo,env:{...process.env,SHLYUZ_VOICE_BANK:bank,SHLYUZ_DUTY_ONLY:'1'},stdio:'inherit'});
   await new Promise((ok,fail)=>{child.once('error',fail);child.once('exit',code=>code===0?ok():fail(Error('Сервер завершился: '+code)));});return;
 }
 invokePython(['prepare',...opts]);
 if(mode==='plan'){console.log('Проверьте ударения в '+inputsPath);return;}
 const inputs=checkedInputs(inputsPath),ids=json(samples);
 if(mode==='full'){
   const old=json(path.join(dir,'sample-proof.json'));
   const valid=cacheStatus(plan,inputs,json(descriptor),overrides);
   if(old.integrity!==inputs.integrity||!ids.every(id=>valid.has(id)&&old.clips[id]===valid.get(id).wavSha256))throw Error('Сначала сделайте STRESS-TEST.cmd и прослушайте пробы');
 }
 invokePython(['render',...opts,...(mode==='test'?['--sample-ids',samples]:[]),...(mode==='full'&&v.limit?['--limit',v.limit]:[])]);
 const desc=json(descriptor),valid=cacheStatus(plan,inputs,desc,overrides);
 if(mode==='test'){
   if(!ids.every(id=>valid.has(id)))throw Error('Не хватает проверенных проб');
   const dst=path.join(dir,'samples');fs.mkdirSync(dst,{recursive:true});
   const info=[];
   ids.forEach((id,i)=>{const e=inputs.entries.find(x=>x.audioId===id);const file=String(i+1).padStart(2,'0')+'.wav';fs.copyFileSync(path.join(desc.cache,id+'.wav'),path.join(dst,file));info.push(file+' — '+e.stressInput);});
   fs.copyFileSync(ref,path.join(dst,'00-original.wav'));fs.writeFileSync(path.join(dst,'text.txt'),info.join('\r\n'));
   write(path.join(dir,'sample-proof.json'),{integrity:inputs.integrity,clips:Object.fromEntries(ids.map(id=>[id,valid.get(id).wavSha256]))});
   console.log('Прослушайте 8 проб: '+dst+' (ничего не отправлено).');return;
 }
 if(valid.size!==inputs.entries.length){const message='Сохранено '+valid.size+'/'+inputs.entries.length+'. Повторите START.cmd; ничего не отправлено.';if(v.limit!==undefined){console.log(message);return;}throw Error(message);}
 console.log(await packStress(plan,inputs,desc,bank,overrides));console.log(await publishDuty(plan,bank,repo));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main().catch(e=>{console.error(e.message);process.exitCode=1;});
