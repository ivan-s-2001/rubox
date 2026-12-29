import {resolve,isAbsolute} from 'node:path';
import {stat,readFile} from 'node:fs/promises';
import {createLocalTTS,validateConfig} from './local-tts.mjs';
import {createBankTTS} from './voice-bank.mjs';

// Fixed local installation layout only. No path, executable, arguments, or
// text can be injected by a LAN user. The worker independently verifies model.
export async function discoverVoiceRuntime(root){
 if(typeof root!=='string'||!isAbsolute(root))return null;
 const executable=resolve(root,'python','python.exe'),worker=resolve(root,'worker.py'),model=resolve(root,'model.pt');
 try{const marker=JSON.parse(await readFile(resolve(root,'runtime-version.json'),'utf8'));if(marker.format!==1||marker.voiceId!=='silero-cis-alexandr-deep-dry-v1'||marker.modelSha256!=='ba41b18f6a707ad93605a162998865e7c087153d2e010a26dd02229dab0e672a'||marker.speaker!=='ru_alexandr')return null;for(const p of [executable,worker,model])if(!(await stat(p)).isFile())return null;
 return validateConfig({executable,args:[worker,'--model',model,'--speaker','ru_alexandr'],modelId:'silero-cis-alexandr-deep-dry-v1',settings:{},threads:2,startupMs:60000,synthMs:60000,cacheBytes:24*1024*1024});}catch{return null;}
}
// Prefer actual online-to-the-local-worker generation after warm-up; exact cache
// is available before readiness/failure. One source owns each cue to prevent
// double playback. Stale results never become current after clear/scene change.
export function createHybridTTS({bank,config,local=createLocalTTS({config}),fallback=createBankTTS({bank})}){
 let enabled=false,closed=false,revision=0,active=null;
 const preferLive=()=>local.readyForSpeech(),readyCache=()=>fallback.readyForSpeech();
 const canCache=text=>typeof text==="string"&&Boolean(bank?.split(text));
 function clear(){active=null;local.clear();fallback.clear();revision++;}
 function setEnabled(on,isHost){if(isHost!==true||typeof on!=='boolean')throw Error('Только ведущий');if(closed)return false;enabled=on;clear();local.setEnabled(on,true);fallback.setEnabled(on,true);revision++;return true;}
 function offer(cue){
  if(!enabled||closed||!cue||typeof cue.text!=='string')return false;if(active?.cue.id===cue.id&&active.cue.phaseId===cue.phaseId)return false;
  clear();const fallbackText=canCache(cue.text)?cue.text:canCache(cue.fallbackText)?cue.fallbackText:null;const useLive=preferLive()||!fallbackText;const selected=useLive?local:fallback;active={cue,selected,fallbackText};return selected.offer(useLive?cue:{...cue,text:fallbackText});
 }
 function selectedStatus(tv){
  if(!active)return {source:preferLive()?'local':'built-in',status:(preferLive()?local:fallback).status({tv})};
  let s=active.selected.status({tv});
  if(active.selected===local&&s.state==='error'&&readyCache()&&active.fallbackText){
    const cue=active.cue;local.clear();active.selected=fallback;fallback.offer({...cue,text:active.fallbackText});revision++;s=fallback.status({tv});
  }
  return {source:active.selected===local?'local':'built-in',status:s};
 }
 function status({tv=false}={}){const q=selectedStatus(tv);return {...q.status,source:q.source,configuredSource:'hybrid',dynamicState:local.status().state,dynamicReady:preferLive(),available:local.status().available||fallback.status().available,enabled,revision:revision+local.status().revision+fallback.status().revision};}
 function media(id,{tv=false}={}){if(!tv||!active||!enabled)return null;return active.selected.media(id,{tv:true});}
 return {setEnabled,offer,clear,status,media,preload:async()=>Promise.all([local.preload(),fallback.preload()]),readyForSpeech:()=>enabled&&!closed&&(preferLive()||readyCache()),supportsText:text=>preferLive()||canCache(text),close(){closed=true;enabled=false;clear();local.close();fallback.close();revision++;}};
}
