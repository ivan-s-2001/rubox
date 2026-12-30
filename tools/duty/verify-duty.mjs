import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {sha,verifyEvents} from './duty-catalog.mjs';
import {createVoiceBank,readPCM16} from './voice-bank.mjs';
export async function verifyDuty(plan,bank){
 const manifest=join(bank,'voice-bank.json'),actual=JSON.parse(readFileSync(manifest,'utf8'));
 if(JSON.stringify(actual.segments)!==JSON.stringify(plan.segments))throw Error('Неполный/устаревший банк');
 const b=createVoiceBank({manifestPath:manifest,packPath:bank});
 const seen=new Set();
 for(const x of plan.segments){
  const parts=b.split(x.text);if(parts?.length!==1||parts[0].audioId!==x.audioId)throw Error('Неверная привязка '+x.text);
  if(!seen.has(x.audioId)){const wav=await b.render(x.text);if(!wav||!readPCM16(wav).pcm.length)throw Error('Не читается '+x.text);seen.add(x.audioId);}
 }
 const eventWavs=verifyEvents(plan,bank),clips=new Map(actual.clips.map(x=>[x.id,x]));
 for(const modes of Object.values(plan.pools))for(const entries of Object.values(modes))for(const x of entries){
  const {pcm}=readPCM16(readFileSync(join(bank,'events',x.file)));if(sha(pcm)!==clips.get(x.audioId)?.sha256)throw Error('Аудио события не совпадает с игровым банком: '+x.file);
 }
 const provenancePath=join(bank,'stress-provenance.json');
 if(existsSync(provenancePath)){
  const p=JSON.parse(readFileSync(provenancePath,'utf8'));
  const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
  if(p.version!==1||p.model!=='siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf'||p.revision!=='c16b3af3db3095120efc1ebb73f6522442bcb3b1'||p.sourceFingerprint!==plan.fingerprint||!hex(p.inputManifestHash)||!hex(p.referenceSha256)||!Array.isArray(p.clips)||p.clips.length!==seen.size)throw Error('Неверные данные происхождения RU-Stress');
  const ids=new Set();
  for(const x of p.clips){
   const c=clips.get(x.id);
   if(ids.has(x.id)||!c||!hex(x.inputSha256)||!hex(x.wavSha256)||x.pcmSha256!==c.sha256||x.sampleRate!==actual.sampleRate||x.frames*2!==c.pcmBytes)throw Error('Данные RU-Stress не совпадают с аудио '+x.id);
   ids.add(x.id);
  }
 }
 return {segments:plan.segments.length,clips:seen.size,eventWavs};
}
