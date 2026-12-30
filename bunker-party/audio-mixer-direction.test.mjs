import test from 'node:test';import assert from 'node:assert/strict';import {createAudioMixer,createSfxPicker,stagedSfx,smoothLoopSeam,assetGain,MUSIC_TRIM_DB,VOICE_CORE_GAIN,voiceRoomMix,abilityPresentationMs} from './public/audio-mixer.js';
import {AUDIO_MANIFEST} from './public/audio-manifest.js';
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
const manifest={enabled:true,phaseMusic:{lobby:'climate',discussion:'anomaly',vote:'tension',elimination:'cosmic'},sfxEnabled:true,sfx:['ballot-close','eliminated','ability-change','rules','round','discussion','shelter','door','dossier','profession'],sfxVariants:{'ballot-close':['sfx-ballot-close-v1.ogg','sfx-ballot-close-v2.ogg','sfx-ballot-close-v3.ogg'],'eliminated':['sfx-eliminated-v1.ogg'],'ability-change':['sfx-ability-change-v1.ogg'],'rules':['sfx-rules-v1.ogg'],'discussion':['sfx-discussion-v1.ogg'],'profession':['sfx-profession-v1.ogg','../../x.ogg','sfx-eliminated-v1.ogg']}};
function fixture({defer=false,m=manifest,missing=()=>false}={}){
 const sources=[],medias=[],starts=[],fetched=[],pending=[],audios=[],active=new Set(),nodes=[];
 const param=()=>({value:0,cancelAndHoldAtTime(){},linearRampToValueAtTime(v){this.value=v}});
 const gain=()=>{const n={gain:param(),connect(){},disconnectCount:0,disconnect(){this.disconnectCount++},frequency:param(),Q:param(),delayTime:param(),normalize:true};nodes.push(n);return n};
 class Context{constructor(){this.sampleRate=32000;this.state='running';this.destination={};this.currentTime=0}createGain(){return gain()}createDynamicsCompressor(){return Object.assign(gain(),{threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})}createMediaElementSource(a){assert(!medias.some(x=>x.a===a),'MediaElementSource may bind once');const n=gain();medias.push({a,n});return n}createConvolver(){return gain()}createBiquadFilter(){return gain()}createDelay(){return gain()}createBuffer(){return {copyToChannel(){}}}
 async decodeAudioData(bin){return {path:bin.path,sampleRate:32000,duration:bin.path.includes('/music-')?20:.6,length:100,numberOfChannels:1,getChannelData:()=>Float32Array.from({length:100},()=>.06)}}
 createBufferSource(){const n={...gain(),loop:false,start(){starts.push({path:this.buffer.path,loop:this.loop});active.add(n)},stop(){active.delete(n);this.onended?.()},finish(){active.delete(n);this.onended?.()}};sources.push(n);return n}
 async close(){this.state='closed'}
 }
 function makeAudio(){const ev=new Map(),a={paused:true,ended:false,pauseCount:0,async play(){this.paused=false;this.ended=false},pause(){this.paused=true;this.pauseCount++},addEventListener(k,f){ev.set(k,f)},emit(k){if(k==='ended')this.ended=true;ev.get(k)?.()}};audios.push(a);return a}
 const response=path=>({ok:!missing(path),headers:{get:()=> 'audio/ogg'},arrayBuffer:async()=>({path,byteLength:32})});
 const mixer=createAudioMixer({Context,makeAudio,wait:async()=>{},random:()=>.1,manifest:m,fetchAudio:path=>{fetched.push(path);return defer?new Promise(r=>pending.push(()=>r(response(path)))):Promise.resolve(response(path));}});
 return {mixer,sources,medias,starts,audios,fetched,pending,active,nodes};
}
test('real logical manifest: shuffle bags avoid immediate repeats and reject unsafe/wrong category variants',()=>{
 const pick=createSfxPicker(manifest,()=>.9),paths=Array.from({length:12},()=>pick('ballot-close'));
 for(let i=0;i<paths.length;i+=3)assert.equal(new Set(paths.slice(i,i+3)).size,3);
 for(let i=1;i<paths.length;i++)assert.notEqual(paths[i],paths[i-1]);
 assert.equal(pick('profession'),'/audio/sfx-profession-v1.ogg');assert.equal(pick('dossier'),'/audio/sfx-dossier.ogg');assert.equal(pick('../escape'),null);
});
test('sequential visible composed cues, new scene cues only if available',()=>{
 const old={gameId:'g',phase:'vote',phaseId:'v'},v={...old,phase:'elimination',phaseId:'e'};
 assert.deepEqual(stagedSfx(old,v,{effectKind:'swap'},manifest),['ballot-close','eliminated','ability-change']);
 assert.deepEqual(stagedSfx(old,{...v,phase:'discussion'},null,manifest),['discussion']);
 assert.deepEqual(stagedSfx(old,{...v,phase:'discussion'},null,{sfx:['dossier']}),[]);
 assert.deepEqual(stagedSfx(old,{...v,paused:true},{effectKind:'swap'},manifest),[]);
 assert.deepEqual(stagedSfx(old,{...v,phase:'defense'},{effectKind:'swap'},manifest),[]);
});
test('calibrated music trim replaces RMS normalization; authored variants retain intentional levels',()=>{
 const buf=amp=>({numberOfChannels:1,getChannelData:()=>Float32Array.of(amp,-amp)});
 assert.deepEqual(MUSIC_TRIM_DB,{anomaly:-5.7,climate:-1,conflict:-2.2,cosmic:1.7,mystery:-.7,technology:-3.8,tension:-.1,'lobby-airlock':0,'shelter-roster':0,'discussion-watch':0,'vote-countdown':0});
 assert.ok(Math.abs(assetGain(buf(.2),'music','/audio/music-anomaly.ogg')-Math.pow(10,-5.7/20))<1e-8);
 assert.equal(assetGain(buf(.02),'sfx','/audio/sfx-profession-v1.ogg'),1);
 assert.ok(assetGain(buf(.8),'sfx','/audio/sfx-profession-v1.ogg')*.8<=.560001);
 assert.ok(assetGain(buf(.02),'sfx')>1);

});
test('approved Control 13 and v2 are distinct selectable room presets',async()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
 const legacy=voiceRoomMix(66),v2=voiceRoomMix(66,'v2');
 assert.deepEqual(legacy,voiceRoomMix(66,'legacy'));
 for(const [k,v] of Object.entries({dry:.54,band:.46,wet:.255,reflection:.0714}))near(legacy[k],v);
 for(const [k,v] of Object.entries({dry:.75,band:.25,wet:.16,reflection:.0352}))near(v2[k],v);
 for(const profile of ['legacy','v2']){
  assert.deepEqual(voiceRoomMix(0,profile),{dry:1,band:0,wet:0,reflection:0});
  assert.deepEqual(voiceRoomMix(200,profile),voiceRoomMix(100,profile));
  const f=fixture({m:{...manifest,phaseProfile:profile}}),a=f.mixer.createVoiceElement();await a.play();
  const i=f.nodes.indexOf(f.medias[0].n);const values=voiceRoomMix(66,profile);
  near(f.nodes[i+1].gain.value,values.dry);near(f.nodes[i+2].gain.value,profile==='v2'?VOICE_CORE_GAIN:1);
  near(f.nodes[i+6].gain.value,values.band);near(f.nodes[i+10].gain.value,values.wet);near(f.nodes[i+14].gain.value,values.reflection);
  f.mixer.close();
 }
});
test('circular seam bridge preserves loop length and removes discontinuity without touching interior',()=>{
 const d=new Float32Array(96000);d.fill(.1);d.fill(-.15,95000);const mid=d[48000],before=Math.abs(d[0]-d.at(-1)),buf={length:d.length,sampleRate:32000,numberOfChannels:1,getChannelData:()=>d};
 assert.equal(smoothLoopSeam(buf),true);assert.equal(d.length,96000);assert.equal(d[48000],mid);assert(Math.abs(d[0]-d.at(-1))<before/100);
 assert.equal(smoothLoopSeam(buf),false);
});
test('voice replacement retires natural tail, same element replay binds once, close retires current audio',async()=>{
 const f=fixture(),a=f.mixer.createVoiceElement();await a.play();a.emit('ended');
 const b=f.mixer.createVoiceElement();await b.play();assert.equal(a.pauseCount,1);assert.equal(f.medias[0].n.disconnectCount,1);assert.equal(f.mixer.state().levels.voice,.95);assert.ok(Math.abs(f.mixer.state().levels.music-.0672)<1e-8);
 b.pause();await b.play();assert.equal(f.medias.length,2,'no new MediaElementSource for replay');
 f.mixer.close();assert.equal(b.pauseCount,2);assert.equal(f.medias[1].n.disconnectCount,2);
});
test('rapid music cuts coalesce cold decodes and start only latest phase',async()=>{
 const f=fixture({defer:true}),base={tv:true,gameId:'g'};
 await f.mixer.sync({...base,phase:'lobby',phaseId:'l'});await settle();
 assert.deepEqual(f.fetched,['/audio/music-climate.ogg']);
 await f.mixer.sync({...base,phase:'discussion',phaseId:'d'});await f.mixer.sync({...base,phase:'vote',phaseId:'v'});
 // scene cues can load independently; music only must be serialized.
 assert.equal(f.fetched.filter(p=>p.includes('/music-')).length,1);
 f.pending.shift()();await settle();
 assert.equal(f.fetched.filter(p=>p.includes('/music-')).at(-1),'/audio/music-tension.ogg');
 while(f.pending.length){f.pending.shift()();await settle();}
 await settle();assert.deepEqual(f.starts.filter(x=>x.loop).map(x=>x.path),['/audio/music-tension.ogg']);
 f.mixer.close();
});
test('ballot tail finishes before eliminated cue; mute cancels pending composed effects',async()=>{
 const f=fixture({m:{...manifest,enabled:false}}),old={tv:true,gameId:'g',phase:'vote',phaseId:'v'},v={...old,phase:'elimination',phaseId:'e'};
 await f.mixer.sync(old);await f.mixer.sync(v);await settle();
 assert.equal(f.starts.length,1);assert(f.starts[0].path.includes('ballot-close'));
 f.sources[0].finish();await settle();assert.equal(f.starts.length,2);assert(f.starts[1].path.includes('eliminated'));assert.equal(f.active.size,1);
 f.mixer.setSettings({muted:true});await settle();assert.equal(f.active.size,0);
 f.mixer.close();
});


test('regression: failed ballot asset should not suppress valid consequence cue',async()=>{
 const f=fixture({m:{...manifest,enabled:false},missing:p=>p.includes('ballot-close')}),old={tv:true,gameId:'g',phase:'vote',phaseId:'v'},v={...old,phase:'elimination',phaseId:'e'};
 await f.mixer.sync(old);await f.mixer.sync(v);await settle();
 assert.deepEqual(f.fetched.slice(0,2),['/audio/sfx-ballot-close-v2.ogg','/audio/sfx-ballot-close.ogg']);
 f.mixer.close();assert(f.starts.some(x=>x.path.includes('eliminated')),'valid eliminated cue must still play');
});
test('regression: card revealed immediately then explicit begin-speech while SFX is decoding',async()=>{
 const f=fixture({m:{...manifest,enabled:false},defer:true}),base={tv:true,gameId:'g',phase:'reveal',phaseId:'r',activeId:'p'},old={...base,speakerStage:'choose'},v={...base,speakerStage:'announcing',lastRevealed:{playerId:'p',card:{id:'profession-1',categoryId:'profession',revealed:true}}};
 await f.mixer.sync(old);await f.mixer.sync(v);await settle();assert.equal(f.pending.length,1);
 await f.mixer.sync({...v,speakerStage:'speaking'});f.pending.shift()();await settle();
 assert.equal(f.mixer.state().levels.sfx,.65*.25);f.mixer.close();assert(f.starts.some(x=>x.path.includes('profession')),'actual reveal sound must survive announcing-to-speaking transition');
});

test('new phase or different reveal cancels cold card effect; mute does not leak stale queued consequences',async()=>{
 const m={...manifest,enabled:false};const base={tv:true,gameId:'g',phase:'reveal',phaseId:'r',activeId:'p'},old={...base,speakerStage:'choose'},v={...base,speakerStage:'announcing',lastRevealed:{playerId:'p',card:{id:'card-1',categoryId:'profession',revealed:true}}};
 for (const next of [{...v,speakerStage:'speaking',lastRevealed:{...v.lastRevealed,card:{...v.lastRevealed.card,id:'other'}}},{...v,speakerStage:'speaking',paused:true},{...v,phase:'defense',phaseId:'d'}]){
  const f=fixture({m,defer:true});await f.mixer.sync(old);await f.mixer.sync(v);await settle();await f.mixer.sync(next);f.pending.shift()();await settle();assert.equal(f.starts.length,0);f.mixer.close();
 }
 const f=fixture({m,defer:true,missing:p=>p.includes('ballot-close')}),vote={tv:true,gameId:'g',phase:'vote',phaseId:'v'};await f.mixer.sync(vote);await f.mixer.sync({...vote,phase:'elimination',phaseId:'e'});await settle();f.mixer.setSettings({muted:true});f.pending.shift()();await settle();assert.equal(f.starts.length,0);assert.equal(f.fetched.length,1);f.mixer.close();
});
test('already playing card cue survives same card begin-speech and voice remains on foreground',async()=>{
 const f=fixture({m:{...manifest,enabled:false}}),base={tv:true,gameId:'g',phase:'reveal',phaseId:'r',activeId:'p'},old={...base,speakerStage:'choose'},v={...base,speakerStage:'announcing',lastRevealed:{playerId:'p',card:{id:'profession-1',categoryId:'profession',revealed:true}}};
 await f.mixer.sync(old);await f.mixer.sync(v);await settle();assert.equal(f.active.size,1);
 const a=f.mixer.createVoiceElement();await a.play();assert.equal(f.mixer.state().levels.voice,.95);assert.equal(f.mixer.state().levels.sfx,.65*.24);
 await f.mixer.sync({...v,speakerStage:'speaking',phaseId:'speech'});await settle();assert.equal(f.active.size,1);assert.equal(f.starts.length,1);
 f.sources[0].finish();await settle();assert.equal(f.active.size,0);a.pause();f.mixer.close();
});
test('missing first two of composed ballot/ability sequence still plays valid last ability',async()=>{
 const f=fixture({m:{...manifest,enabled:false},missing:p=>p.includes('ballot-close')||p.includes('eliminated')}),old={tv:true,gameId:'g',phase:'vote',phaseId:'v'},event={id:'ability-1',effectKind:'swap'};
 await f.mixer.sync(old);await f.mixer.sync({...old,phase:'elimination',phaseId:'e',abilityEvents:[event]},event.id);await settle();
 assert.equal(f.starts.length,1);assert.equal(f.starts[0].path,'/audio/sfx-ability-change-v1.ogg');
 assert.equal(f.fetched.length,5);f.mixer.close();
});

test('ability overlay includes actual authored and fallback durations plus bounded cold-decode margin',()=>{
 const effects={reveal:['ability-reveal',1.68],discover:['ability-reveal',1.68],peek:['ability-private',1.09],reserve:['ability-private',1.09],reroll:['ability-change',1.47],swap:['ability-change',1.47],voteBoost:['ability-vote',1.28],voteShield:['ability-vote',1.28],voteDeflect:['ability-vote',1.28],voteCancelBoost:['ability-vote',1.28],voteBanBoost:['ability-vote',1.28],heal:['ability-change',1.47],removePhobia:['ability-change',1.47],stealInventory:['ability-change',1.47],voteBan:['ability-vote',1.28],grantSpecial:['ability-private',1.09],cancelSpecial:['ability-vote',1.28],discoverSecret:['ability-reveal',1.68],supplies:['ability-change',1.47],roomRepair:['ability-change',1.47],roomBreak:['ability-change',1.47]};
 for(const [effectKind,[key,legacy]] of Object.entries(effects)){
  const v={effectKind},paths=AUDIO_MANIFEST.sfxVariants[key],maxMs=Math.ceil(1000*Math.max(legacy,...paths.map(p=>AUDIO_MANIFEST.sfxDurationSec[p])));
  {
   assert(abilityPresentationMs(v,AUDIO_MANIFEST)>=maxMs+750);
   assert(abilityPresentationMs(v,{})>=Math.ceil(legacy*1000)+750);
   assert(abilityPresentationMs(v,AUDIO_MANIFEST)<=3100);
  }
 }
 assert.equal(abilityPresentationMs({effectKind:'unknown'},AUDIO_MANIFEST),1450);
});

test('opt-in v3: active discussion effect lifts only SFX, voice stays exact with natural tail and effect completion',async()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`),base={tv:true,gameId:'g',phase:'discussion',phaseId:'d'},event={id:'a',effectKind:'swap'};
 const f=fixture({m:{...manifest,enabled:false,phaseProfile:'v2',effectProfile:'v3'}});
 await f.mixer.sync(base);const idle=f.mixer.state().levels;near(idle.sfx,.65*.25);near(f.nodes[4].gain.value,idle.sfx);
 await f.mixer.sync({...base,abilityEvents:[event]},event.id);await settle();const lifted=f.mixer.state().levels;
 near(lifted.sfx,.65*.25*10**(.2));near(f.nodes[4].gain.value,lifted.sfx);
 for(const k of ['master','music','ambience','voice'])near(lifted[k],idle[k]);
 const a=f.mixer.createVoiceElement();await a.play();const speaking=f.mixer.state().levels;
 near(speaking.sfx,.65*.24);near(f.nodes[4].gain.value,speaking.sfx);near(speaking.voice,.95);near(speaking.music,.42*.8*.20);
 const i=f.nodes.indexOf(f.medias[0].n);near(f.nodes[i+2].gain.value,VOICE_CORE_GAIN);near(f.nodes[i+6].gain.value,.25);near(f.nodes[i+10].gain.value,.16);
 a.emit('ended');near(f.mixer.state().levels.sfx,speaking.sfx);await new Promise(r=>setTimeout(r,1100));near(f.mixer.state().levels.sfx,lifted.sfx);near(f.nodes[4].gain.value,lifted.sfx);
 f.sources[0].finish();near(f.mixer.state().levels.sfx,idle.sfx);near(f.nodes[4].gain.value,idle.sfx);f.mixer.close();
});
test('v3 pending/failed/stale cue never boosts; mute, phase change, private/ready and default profile restore baseline',async()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`),base={tv:true,gameId:'g',phase:'discussion',phaseId:'d'},event={id:'a',effectKind:'swap'},m={...manifest,enabled:false,phaseProfile:'v2',effectProfile:'v3'},idle=.65*.25;
 const f=fixture({m,defer:true});await f.mixer.sync(base);await f.mixer.sync({...base,abilityEvents:[event]},event.id);await settle();near(f.mixer.state().levels.sfx,idle);
 f.mixer.setSettings({muted:true});f.pending.shift()();await settle();assert.equal(f.starts.length,0);near(f.mixer.state().levels.sfx,idle);assert.equal(f.mixer.state().levels.master,0);
 f.mixer.setSettings({muted:false});near(f.mixer.state().levels.sfx,idle);f.mixer.close();
 for(const profile of [undefined,'v3']){
  const z=fixture({m:{...m,effectProfile:profile,sfx:[...m.sfx,'ability-private','ready']}});await z.mixer.sync({...base,eligible:2,submitted:0});
  const privateEvent={id:'p',effectKind:'peek'};await z.mixer.sync({...base,abilityEvents:[privateEvent],eligible:2,submitted:0},privateEvent.id);await settle();near(z.mixer.state().levels.sfx,idle);z.sources[0].finish();
  await z.mixer.sync({...base,eligible:2,submitted:2});await settle();near(z.mixer.state().levels.sfx,idle);z.sources[1].finish();
  await z.mixer.sync({...base,abilityEvents:[event],eligible:2,submitted:2},event.id);await settle();near(z.mixer.state().levels.sfx,idle*(profile==='v3'?10**(.2):1));
  await z.mixer.sync({...base,phase:'defense',phaseId:'b'});near(z.mixer.state().levels.sfx,idle);assert.equal(z.active.size,0);z.mixer.close();
 }
});

test('physical V3 chooses only new distinct material for covered cues, while previous profiles and other categories retain original pool',()=>{
 const a=createSfxPicker(AUDIO_MANIFEST,()=>.9);
 const physical=Array.from({length:6},()=>a('ability-reveal'));
 assert.equal(new Set(physical.slice(0,3)).size,3);
 assert(physical.every(x=>/v[456]\.ogg$/.test(x)));
 for(let i=1;i<physical.length;i++)assert.notEqual(physical[i],physical[i-1]);
 assert.match(a('health'),/v[123]\.ogg$/);
 const old=createSfxPicker({...AUDIO_MANIFEST,effectProfile:'v2'},()=>.9);assert.match(old('ability-reveal'),/v[123]\.ogg$/);
 assert(abilityPresentationMs({effectKind:'reveal'},AUDIO_MANIFEST,false)>=2450);
});
