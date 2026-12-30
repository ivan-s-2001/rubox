import {readFileSync} from 'node:fs';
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
 return {segments:plan.segments.length,clips:seen.size,eventWavs};
}
