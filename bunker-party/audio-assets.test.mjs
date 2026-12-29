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
 assert.equal(Object.keys(effects).length,20);assert.equal(AUDIO_MANIFEST.sfx.length,18);assert.equal(hashes.size,18);assert(!AUDIO_MANIFEST.sfx.includes('ability-denied'));assert(!AUDIO_MANIFEST.sfx.includes('tick'));assert.equal(readdirSync(new URL('audio/',root)).filter(f=>f.startsWith('sfx-')).length,18);
 const tension=manifest.tracks.find(t=>t.runtime_file.includes('tension'));assert(tension.runtime_boundary_step_dBFS<-45);
 for(const id of Object.keys(manifest.scenario_to_score))for(const phase of ['lobby','rules','intro','round','reveal','discussion','vote','runoff','defense','elimination','threat','final']){
  const x=sceneAudio({phase,scenario:{id},introBeat:'catastrophe'},AUDIO_MANIFEST);assert(files.has(x.music),`${phase}:${id}:${x.music}`);assert.equal(x.ambience,null);
 }
});
