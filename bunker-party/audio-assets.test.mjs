import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import manifest from './audio-source/manifest.json' with {type:'json'};
import {AUDIO_MANIFEST} from './public/audio-manifest.js';
import {sceneAudio} from './public/audio-mixer.js';
const root=new URL('./public/',import.meta.url);
test('Seven verified CC0 local music loops and every disaster/phase route; no rejected ambience',()=>{
 const files=new Set();for(const t of manifest.tracks){assert.equal(t.license,'CC0-1.0');assert.equal(t.sha256,t.source_sha256_expected);const b=readFileSync(new URL(t.runtime_file,root));assert.equal(b.subarray(0,4).toString(),'OggS');assert.equal(b.length,t.runtime_bytes);assert.equal(createHash('sha256').update(b).digest('hex'),t.runtime_sha256);assert(t.runtime_peak_dBFS<0);files.add('/'+t.runtime_file);}
 assert.equal(files.size,7);assert.equal(readdirSync(new URL('audio/',root)).filter(f=>f.startsWith('amb-')).length,0);
 const effects=JSON.parse(readFileSync(new URL('./audio-source/effects-manifest.json',import.meta.url),'utf8')).events;
 const hashes=new Set();for(const [name,m] of Object.entries(effects)){if(!m.included_in_tv)continue;const b=readFileSync(new URL('audio/'+m.runtime_file,root));assert.equal(b.subarray(0,4).toString(),'OggS');assert.equal(b.length,m.runtime_bytes);assert.equal(createHash('sha256').update(b).digest('hex'),m.sha256);assert(m.duration_s<=2.3);assert(m.peak_dBFS<0);assert(Array.isArray(m.notes)&&m.notes.length>=2);if(m.supporting_foley)assert(m.supporting_foley.source.sources.every(x=>x.license==='CC0-1.0'));assert(AUDIO_MANIFEST.sfx.includes(name));hashes.add(m.sha256);}
 assert.equal(Object.keys(effects).length,20);assert.equal(AUDIO_MANIFEST.sfx.length,22);assert.equal(hashes.size,18);assert(!AUDIO_MANIFEST.sfx.includes('ability-denied'));assert(!AUDIO_MANIFEST.sfx.includes('tick'));assert.equal(readdirSync(new URL('audio/',root)).filter(f=>f.startsWith('sfx-')&&!/-v\d+\.ogg$/.test(f)).length,18);
 const tension=manifest.tracks.find(t=>t.runtime_file.includes('tension'));assert(tension.runtime_boundary_step_dBFS<-45);
 for(const id of Object.keys(manifest.scenario_to_score))for(const phase of ['lobby','rules','intro','round','reveal','discussion','vote','runoff','defense','elimination','threat','final']){
  const x=sceneAudio({phase,scenario:{id},introBeat:'catastrophe'},{...AUDIO_MANIFEST,phaseProfile:'legacy',musicProfile:'legacy'});assert(files.has(x.music),`${phase}:${id}:${x.music}`);assert.equal(x.ambience,null);
 }
});

test('66 authored variations and four alternative phase beds match exact byte hashes and registry',()=>{
 const foley=JSON.parse(readFileSync(new URL('./audio-source/foley-variants.json',import.meta.url),'utf8'));
 assert.equal(foley.version,1);assert.equal(Object.keys(foley.sfxVariants).length,22);
 assert.deepEqual(AUDIO_MANIFEST.sfxVariants,foley.sfxVariants);assert.deepEqual(AUDIO_MANIFEST.sfxDurationSec,foley.sfxDurationSec);
 const names=new Set(),hashes=new Set();
 for(const [key,files] of Object.entries(foley.sfxVariants)){
  assert(AUDIO_MANIFEST.sfx.includes(key));assert.equal(files.length,3);
  files.forEach((name,i)=>{assert.equal(name,'sfx-'+key+'-v'+(i+1)+'.ogg');const m=foley.assets[name],b=readFileSync(new URL('audio/'+name,root));
   assert.equal(b.subarray(0,4).toString(),'OggS');assert.equal(b.length,m.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),m.sha256);
   assert.equal(m.event,key);assert.equal(m.variant,i+1);assert.equal(m.duration_s,foley.sfxDurationSec[name]);assert(m.duration_s>0&&m.duration_s<=2.3);assert(m.decoded_peak_dBFS<0);names.add(name);hashes.add(m.sha256);});
 }
 assert.equal(names.size,66);assert.equal(hashes.size,66);assert.equal(Object.keys(foley.assets).length,66);
 assert.equal(readdirSync(new URL('audio/',root)).filter(f=>f.startsWith('sfx-')).length,99);
 const score=JSON.parse(readFileSync(new URL('./audio-source/score-manifest.json',import.meta.url),'utf8')),keys=new Set();
 for(const track of score.tracks){
  const b=readFileSync(new URL('audio/'+track.file,root));assert.equal(b.subarray(0,4).toString(),'OggS');assert.equal(b.length,track.size);assert.equal(createHash('sha256').update(b).digest('hex'),track.sha256);assert(track.truePeakDBTP<0);assert(Math.abs(track.lufs+20)<.3);keys.add(track.id);
 }
 assert.equal(keys.size,4);assert.equal(readdirSync(new URL('audio/',root)).filter(f=>f.startsWith('music-')).length,11);
 const alt={...AUDIO_MANIFEST,phaseProfile:'v2',musicProfile:'authored'};
 for(const phase of ['lobby','rules','round','reveal','discussion','defense','vote','runoff']){
  const name=sceneAudio({phase},alt).music?.slice('/audio/music-'.length,-4);assert(keys.has(name),phase);
 }
 assert(keys.has(sceneAudio({phase:'intro',introBeat:'shelter'},alt).music.slice('/audio/music-'.length,-4)));
 for(const id of Object.keys(AUDIO_MANIFEST.scenarioMusic))assert.equal(sceneAudio({phase:'intro',introBeat:'catastrophe',scenario:{id}},alt).music,sceneAudio({phase:'intro',introBeat:'catastrophe',scenario:{id}},AUDIO_MANIFEST).music);
});

test('15 source-backed physical V3 effects have exact audited bytes, distinct edited action and CC0 source provenance',()=>{
 const hybrid=JSON.parse(readFileSync(new URL('./audio-source/hybrid-D-manifest.json',import.meta.url),'utf8'));
 assert.equal(AUDIO_MANIFEST.effectProfile,'v3');assert.deepEqual(AUDIO_MANIFEST.sfxVariantsV3,hybrid.sfxVariants);assert.deepEqual(AUDIO_MANIFEST.sfxDurationSecV3,hybrid.sfxDurationSec);
 const names=new Set(),hashes=new Set();
 for(const [key,pool] of Object.entries(hybrid.sfxVariants)){
  assert(AUDIO_MANIFEST.sfx.includes(key));assert.equal(pool.length,3);assert(hybrid.quality[key].maxWithinEventXcorr<.7);
  for(const [index,name] of pool.entries()){
   assert.equal(name,'sfx-'+key+'-v'+(index+4)+'.ogg');
   const m=hybrid.assets[name],b=readFileSync(new URL('audio/'+name,root));
   assert.equal(b.subarray(0,4).toString(),'OggS');assert.equal(b.length,m.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),m.sha256);
   assert.equal(m.event,key);assert.equal(m.variant,index+4);assert(m.duration_s>0&&m.duration_s<=2.3);assert.equal(m.duration_s,hybrid.sfxDurationSec[name]);assert(m.decoded_peak_dBFS< -6);assert(m.sourceStemEnergyFraction>=.7);assert(m.tail10ms_rms_dBFS< -42);names.add(name);hashes.add(m.sha256);
  }
 }
 assert.equal(names.size,15);assert.equal(hashes.size,15);
 for(const [name,m] of Object.entries(hybrid.sources)){
  const b=readFileSync(new URL('./audio-source/physical-v3/hybrid/sources/'+name,import.meta.url));assert.equal(m.license,'CC0-1.0');assert.equal(createHash('sha256').update(b).digest('hex'),m.source_sha256);
 }
});
