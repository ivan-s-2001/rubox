import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {generateStudioPlan} from './studio-voice-plan.mjs';
import {readPCM16} from './voice-bank.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
/** The bank can survive code/visual-only releases, never a changed voice plan. */
export function assertDutyPlanCompatibility(plan,index){
 if(!Array.isArray(plan?.segments)||!Array.isArray(plan?.renders)||!Array.isArray(index?.segments)||!Array.isArray(index?.clips))throw Error('Неверный формат плана Дежурного');
 const segments=new Map(index.segments.map(x=>[x.id,x])),clips=new Map(index.clips.map(x=>[x.id,x]));
 if(segments.size!==plan.segments.length||segments.size!==index.segments.length||clips.size!==plan.renders.length||clips.size!==index.clips.length)throw Error('Каталог реплик изменился: требуется новый голосовой банк');
 for(const row of plan.segments){const old=segments.get(row.id);if(!old||['text','audioId','renderText','pauseMs'].some(k=>old[k]!==row[k]))throw Error('Изменилась реплика Дежурного: требуется новый банк');}
 for(const row of plan.renders)if(!clips.has(row.id)||sha(row.text)!==row.id)throw Error('Отсутствует запись Дежурного');
 return true;
}
export async function verifyReusedDutyBank({dir,sourceRoot,checked,expectedSource}){
 if(!/^[a-f0-9]{40}$/.test(expectedSource||'')||checked.profile.sourceCommit!==expectedSource)throw Error('Не подтверждён исходный коммит голосового банка');
 const plan=await generateStudioPlan(sourceRoot),index=JSON.parse(readFileSync(join(dir,'voice-bank.json'),'utf8'));
 assertDutyPlanCompatibility(plan,index);
 // Recheck actual playback bytes, not just the previous build's manifest.
 const clips=new Map(index.clips.map(c=>[c.id,c]));
 for(const row of plan.segments){const wav=await checked.bank.render(row.text);if(!wav)throw Error('Не воспроизвелась реплика Дежурного');const {rate,pcm}=readPCM16(wav),clip=clips.get(row.audioId);if(rate!==index.sampleRate||pcm.length!==clip.pcmBytes||sha(pcm)!==clip.sha256)throw Error('Повреждена запись Дежурного');}
 console.log('Verified reusable dry Duty bank:',index.segments.length,'exact segments and',index.clips.length,'clips');
}
