// Verify every packed segment through the production loader, not merely manifest counts.
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createVoiceBank,readPCM16} from './voice-bank.mjs';
const [planPath,dir,compiledPath]=process.argv.slice(2);if(!planPath||!dir)throw Error('plan/bank required');
const plan=JSON.parse(readFileSync(planPath,'utf8')),manifestPath=join(dir,'voice-bank.json'),index=JSON.parse(readFileSync(manifestPath,'utf8'));
if(index.clips.length!==plan.renders.length||index.segments.length!==plan.segments.length)throw Error('Pack count mismatch');
const bank=createVoiceBank({manifestPath,packPath:dir}),clips=new Map(index.clips.map(c=>[c.id,c]));
if(clips.size!==plan.renders.length)throw Error('Duplicate clip');
for(const r of plan.renders)if(!clips.has(r.id))throw Error('Missing clip');
for(const s of plan.segments){const entries=bank.split(s.text);if(entries?.length!==1||entries[0].id!==s.id)throw Error('Lookup mismatch');const wav=await bank.render(s.text);const {rate,pcm}=readPCM16(wav);if(rate!==index.sampleRate||pcm.length!==clips.get(s.audioId).pcmBytes||createHash('sha256').update(pcm).digest('hex')!==clips.get(s.audioId).sha256)throw Error('Packed clip checksum');}
console.log('Verified runtime playback for',index.segments.length,'exact segments and',index.clips.length,'clips');

if(compiledPath){
 const sourceCommit=process.env.GITHUB_SHA;if(!/^[a-f0-9]{40}$/.test(sourceCommit||''))throw Error('Missing exact source commit');
 const shaFile=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
 const ref=JSON.parse(readFileSync(new URL('./content/voice-reference/profile.json',import.meta.url),'utf8'));
 const report=JSON.parse(readFileSync(join(dir,'render-report.json'),'utf8')),p=report.provenance;
 if(p?.modelId!==ref.modelId||p?.modelRevision!==ref.modelRevision||p?.referenceSha256!==ref.referenceSha256||p?.profile!==ref.profile||!['bf16','fp32'].includes(p?.dtype)||report.count!==index.clips.length||report.segments!==index.segments.length||report.rate!==24000||report.rate!==index.sampleRate||report.planSha256!==shaFile(planPath))throw Error('Dry Qwen render provenance mismatch');
 if(Object.keys(report.clipAttempts||{}).length!==index.clips.length||index.clips.some(c=>!Number.isInteger(report.clipAttempts[c.id])||report.clipAttempts[c.id]<0||report.clipAttempts[c.id]>2))throw Error('Missing deterministic attempt audit');
 const profile={format:'shlyuz-duty-qwen-rustress-dry',version:1,voice:ref.voice,profile:ref.profile,modelId:ref.modelId,modelRevision:ref.modelRevision,referenceSha256:ref.referenceSha256,workerSha256:p.worker,normalizationSha256:p.normalization,dtype:p.dtype,planSha256:shaFile(planPath),compiledSha256:shaFile(compiledPath),bankIndexSha256:shaFile(manifestPath),count:index.clips.length,rate:index.sampleRate,sourceCommit,verified:true};
 const path=join(dir,'runtime-profile.json');writeFileSync(path+'.tmp',JSON.stringify(profile,null,2)+'\n');renameSync(path+'.tmp',path);
}
