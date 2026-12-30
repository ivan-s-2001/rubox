import test from 'node:test';import assert from 'node:assert/strict';import {audioLevels,validatedAudioPatch,DEFAULT_AUDIO,BUS_MAX,DUCK,VOICE_CORE_GAIN,ATTACK_MS,RELEASE_MS,sceneAudio,createAudioMixer} from './public/audio-mixer.js';import {AUDIO_MANIFEST} from './public/audio-manifest.js';
test('gain policy: bounded maximum instantaneous sum; voice receives headroom',()=>{
  let s={...DEFAULT_AUDIO,master:100},l=audioLevels(s);
  assert.ok(l.music*.65+l.sfx*.78<=.85);
  l=audioLevels(s,{speaking:true});
  assert.ok(l.music*.65+l.sfx*.78+l.voice*VOICE_CORE_GAIN<=1.05);
  assert.equal(l.voice,BUS_MAX.voice);
  assert.ok(l.music*.65<=.05&&l.ambience<=.034&&l.sfx*.78<=.125);
  assert.equal(ATTACK_MS,65);assert.ok(RELEASE_MS>=400);
  assert.equal(audioLevels({...s,muted:true},{speaking:true}).master,0);
  assert(audioLevels(s,{playerSpeaking:true}).sfx*.78<=.13);assert.equal(audioLevels(s,{conversation:true,speaking:true}).sfx,l.sfx);assert(audioLevels(s,{conversation:true}).music<audioLevels(s).music);
  assert.equal(audioLevels(s,{paused:true}).sfx,0);
});
test('LAN audio settings whitelist, no unknown field/injection',()=>{
 assert.deepEqual(validatedAudioPatch({master:0,muted:true}),{master:0,muted:true});
 for(const x of [{voice:101},{music:-1},{music:50.5},{music:'100'},{muted:0},{track:'https://example.invalid'},{constructor:1},{},[],null])assert.throws(()=>validatedAudioPatch(x));
});
test('all 30 scenarios mapped to local CC0 score, distinct phases, no continuous noise',()=>{
 for(let i=1;i<=30;i++){const id=String(i).padStart(2,'0'),v={phase:'intro',introBeat:'catastrophe',scenario:{id}};const x=sceneAudio(v,AUDIO_MANIFEST);assert.equal(x.music,'/audio/music-'+AUDIO_MANIFEST.scenarioMusic[id]+'.ogg');assert.equal(x.ambience,null);}
 assert.equal(sceneAudio({phase:'vote'},AUDIO_MANIFEST).music,'/audio/music-vote-countdown.ogg');assert.equal(sceneAudio({phase:'vote'},{...AUDIO_MANIFEST,phaseProfile:'legacy'}).music,'/audio/music-tension.ogg');assert.equal(sceneAudio({phase:'reveal',speakerStage:'speaking'},AUDIO_MANIFEST).playerSpeaking,true);assert.equal(sceneAudio({phase:'reveal',speakerStage:'announcing'},AUDIO_MANIFEST).playerSpeaking,false);
 assert.equal(sceneAudio({phase:'lobby'},AUDIO_MANIFEST).music,'/audio/music-lobby-airlock.ogg');assert.equal(sceneAudio({phase:'lobby'},{...AUDIO_MANIFEST,phaseProfile:'legacy'}).music,'/audio/music-climate.ogg');assert.equal(sceneAudio({phase:'final'},AUDIO_MANIFEST).music,'/audio/music-technology.ogg');
 assert.equal(new Set(["lobby","reveal","discussion","vote","final"].map(phase=>sceneAudio({phase},AUDIO_MANIFEST).music)).size,5);assert.equal(DEFAULT_AUDIO.ambience,0);assert(DEFAULT_AUDIO.music<100);
});
test('mobile projection never constructs AudioContext nor fetches',async()=>{
 let made=0;const m=createAudioMixer({Context:class{constructor(){made++}},fetchAudio:async()=>{throw Error('fetch prohibited')}});
 await m.sync({tv:false,phase:'vote',audioSettings:DEFAULT_AUDIO});assert.equal(made,0);m.close();
});
