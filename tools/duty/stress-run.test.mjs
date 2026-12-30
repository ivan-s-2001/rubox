import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {cacheStatus,packStress,canonicalHash} from './stress-run.mjs';
import {loadPlan,sha} from './duty-catalog.mjs';
import {wavPCM16} from './voice-bank.mjs';
// Synthetic unit-test audio only, never persisted in a deliverable or published.
test('exact RU-Stress identity; partial reject; pack and verify; reject different or altered inputs',async()=>{
 const root=fs.mkdtempSync(join(tmpdir(),'stress-qa-'));
 try{
  const x={text:'Замок.',renderText:'Замок.',pauseMs:220,id:sha('Замок.'),audioId:sha('Замок.')};
  const y={text:'Обсудите карты.',renderText:'Обсудите карты.',pauseMs:220,id:sha('Обсудите карты.'),audioId:sha('Обсудите карты.')};
  fs.writeFileSync(join(root,'base.json'),JSON.stringify({segments:[x]}));fs.writeFileSync(join(root,'pools.json'),JSON.stringify({version:1,pools:{'bunker.discussion.open':{family:[y],adult:[]}}}));
  const plan=loadPlan(join(root,'base.json'),join(root,'pools.json'));
  const config={model:'siriusfreak/qwen3-tts-12hz-1.7b-ru-stress-cf',revision:'c16b3af3db3095120efc1ebb73f6522442bcb3b1',sourceFingerprint:plan.fingerprint,overridesSha256:sha('test'),referenceSha256:sha('test reference'),seed:42,device:'cpu',dtype:'bfloat16'};
  const entries=[x,y].map((s,i)=>{const stressInput=i?'Обсуди́те ка́рты.':'Замо́к.';return {audioId:s.audioId,renderText:s.renderText,stressInput,stressInputSha256:sha(stressInput),source:'manual',seed:(parseInt(s.audioId.slice(0,8),16)+42)>>>0}});
  const inputs={config,entries,integrity:canonicalHash({config,entries})};const {sourceFingerprint,overridesSha256,...engine}=config;const descriptor={cache:root,engine};
  const pcm=Buffer.alloc(12000);for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE(Math.round(1000*Math.sin(i/10)),i*2);
  const wav=wavPCM16(pcm,24000);
  const save=e=>{fs.writeFileSync(join(root,e.audioId+'.wav'),wav);fs.writeFileSync(join(root,e.audioId+'.json'),JSON.stringify({entry:e,engine,wavSha256:sha(wav),wavInfo:{rate:24000,frames:6000}}));};
  save(entries[0]);assert.equal(cacheStatus(plan,inputs,descriptor).size,1);await assert.rejects(packStress(plan,inputs,descriptor,join(root,'bank')),/Неполный/);
  save(entries[1]);assert.equal(cacheStatus(plan,inputs,descriptor).size,2);
  assert.deepEqual(await packStress(plan,inputs,descriptor,join(root,'bank')),{segments:2,clips:2,eventWavs:1});
  assert.deepEqual(await packStress(plan,inputs,descriptor,join(root,'bank')),{segments:2,clips:2,eventWavs:1});
  const provenance=JSON.parse(fs.readFileSync(join(root,'bank','stress-provenance.json'),'utf8'));
  assert.equal(provenance.clips.length,2);
  assert.equal(provenance.model,config.model);
  const {verifyDuty}=await import('./verify-duty.mjs');
  fs.writeFileSync(join(root,'bank','stress-provenance.json'),JSON.stringify({...provenance,model:'other'}));
  await assert.rejects(verifyDuty(plan,join(root,'bank')),/Неверные данные происхождения/);
  fs.writeFileSync(join(root,'bank','stress-provenance.json'),JSON.stringify(provenance));
  assert.throws(()=>cacheStatus(plan,{...inputs,integrity:'broken'},descriptor),/Повреждён/);
  assert.throws(()=>cacheStatus(plan,inputs,{...descriptor,engine:{...engine,model:'other'}}),/Кэш другой/);
  fs.writeFileSync(join(root,entries[0].audioId+'.wav'),Buffer.alloc(80));
  assert.equal(cacheStatus(plan,inputs,descriptor).size,1);await assert.rejects(packStress(plan,inputs,descriptor,join(root,'bank')),/Неполный/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
