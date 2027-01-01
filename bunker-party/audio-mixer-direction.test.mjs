import test from 'node:test';import assert from 'node:assert/strict';import {accentPCM,stageAccent,createAudioMixer,createSfxPicker,stagedSfx,smoothLoopSeam,assetGain,MUSIC_TRIM_DB,VOICE_CORE_GAIN,voiceRoomMix,abilityPresentationMs} from './public/audio-mixer.js';
import {AUDIO_MANIFEST} from './public/audio-manifest.js';
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
const manifest={enabled:true,phaseMusic:{lobby:'climate',discussion:'anomaly',vote:'tension',elimination:'cosmic'},sfxEnabled:true,sfx:['ballot-close','eliminated','ability-change','rules','round','discussion','shelter','door','dossier','profession'],sfxVariants:{'ballot-close':['sfx-ballot-close-v1.ogg','sfx-ballot-close-v2.ogg','sfx-ballot-close-v3.ogg'],'eliminated':['sfx-eliminated-v1.ogg'],'ability-change':['sfx-ability-change-v1.ogg'],'rules':['sfx-rules-v1.ogg'],'discussion':['sfx-discussion-v1.ogg'],'profession':['sfx-profession-v1.ogg','../../x.ogg','sfx-eliminated-v1.ogg']}};
function fixture({defer=false,m=manifest,missing=()=>false}={}){
 const sources=[],medias=[],starts=[],fetched=[],pending=[],audios=[],active=new Set(),nodes=[];
 const param=()=>({value:0,cancelAndHoldAtTime(){},linearRampToValueAtTime(v){this.value=v}});
 const gain=()=>{const n={gain:param(),connect(to){this.output=to},disconnectCount:0,disconnect(){this.disconnectCount++},frequency:param(),Q:param(),delayTime:param(),normalize:true};nodes.push(n);return n};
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
test('legacy, v2 and new default service robot room presets are distinct',async()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
 const legacy=voiceRoomMix(66),v2=voiceRoomMix(66,'v2');
 assert.deepEqual(legacy,voiceRoomMix(66,'legacy'));
 for(const [k,v] of Object.entries({dry:.54,band:.46,wet:.255,reflection:.0714}))near(legacy[k],v);
 for(const [k,v] of Object.entries({dry:.75,band:.25,wet:.16,reflection:.0352}))near(v2[k],v);
 for(const profile of ['legacy','v2','service']){
  assert.deepEqual(voiceRoomMix(0,profile,0),{dry:1,band:0,wet:0,reflection:0});
  assert.deepEqual(voiceRoomMix(200,profile),voiceRoomMix(100,profile));
  const f=fixture({m:{...manifest,voiceProfile:profile}}),a=f.mixer.createVoiceElement();await a.play();
  const i=f.nodes.indexOf(f.medias[0].n);const values=voiceRoomMix(66,profile);
  near(f.nodes[i+1].gain.value,values.dry);near(f.nodes[i+2].gain.value,profile==='legacy'?1:VOICE_CORE_GAIN);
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
 const i=f.nodes.indexOf(f.medias[0].n);near(f.nodes[i+2].gain.value,VOICE_CORE_GAIN);near(f.nodes[i+6].gain.value,voiceRoomMix(66,'service').band);near(f.nodes[i+10].gain.value,voiceRoomMix(66,'service').wet);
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

test('actual new public effects select matching existing material and conservative fallback durations',()=>{
 const old={gameId:'g',phase:'discussion',phaseId:'d',eligible:16,submitted:0};
 const routes={heal:'health',removePhobia:'ready',stealInventory:'inventory',supplies:'inventory',discoverSecret:'shelter',roomRepair:'shelter',roomBreak:'ballot-close'};
 for(const [effectKind,want] of Object.entries(routes)){
  const e={id:effectKind,effectKind};
  assert.deepEqual(stagedSfx(old,old,e,AUDIO_MANIFEST),[want],effectKind);
  const variants=AUDIO_MANIFEST.sfxVariants[want];
  assert(variants.length>=3, want);
  assert(abilityPresentationMs(e,AUDIO_MANIFEST)>=Math.ceil(Math.max(...variants.map(x=>AUDIO_MANIFEST.sfxDurationSec[x]))*1000)+750);
  const legacy={...AUDIO_MANIFEST,sfx:AUDIO_MANIFEST.sfx.filter(k=>k!==want)};
  assert(stagedSfx(old,old,e,legacy)[0]?.startsWith('ability-'),effectKind+' older installation');
 }
});
test('new story beats select quiet deliberation and hatch; public map consequences only on actual status changes',()=>{
 const d={tv:true,gameId:'g',phase:'discussion',phaseId:'d'},prepare={...d,phase:'story-prepare',phaseId:'p'},vote={...d,phase:'story-vote',phaseId:'v',story:{rooms:[{id:'p',status:'available'},{id:'r',status:'disabled'},{id:'locked',status:'locked'}]}};
 const result=(rooms,kind='event')=>({...vote,phase:'story-result',phaseId:'r',story:{result:{kind},rooms}});
 assert.deepEqual(stagedSfx(d,prepare,null,AUDIO_MANIFEST),['discussion']);
 assert.deepEqual(stagedSfx(prepare,vote,null,AUDIO_MANIFEST),['vote']);
 assert.deepEqual(stagedSfx(vote,result(vote.story.rooms,'secret'),null,AUDIO_MANIFEST),['shelter']);
 assert.deepEqual(stagedSfx(vote,result(vote.story.rooms),null,AUDIO_MANIFEST),['tally']);
 assert.deepEqual(stagedSfx(vote,result([{id:'p',status:'damaged'}]),null,AUDIO_MANIFEST),['tally','ballot-close']);
 assert.deepEqual(stagedSfx(vote,result([{id:'r',status:'available'}]),null,AUDIO_MANIFEST),['tally','shelter']);
 assert.deepEqual(stagedSfx(vote,result([{id:'unknown',status:'damaged'}]),null,AUDIO_MANIFEST),['tally']);
});
test('visible ability waits through actual player speech, defense and pause; FIFO audio plays exactly once',async()=>{
 const m={...manifest,enabled:false,sfx:['ability-change','ability-private']};
 const f=fixture({m}),speaking={tv:true,gameId:'g',phase:'reveal',phaseId:'s',activeId:'p',speakerStage:'speaking'};
 const a={id:'a',effectKind:'swap'},b={id:'b',effectKind:'peek'};
 await f.mixer.sync(speaking);
 await f.mixer.sync({...speaking,abilityEvents:[a]},a.id);
 await f.mixer.sync({...speaking,abilityEvents:[a,b]},b.id);
 await f.mixer.sync({...speaking,phase:'defense',phaseId:'def',abilityEvents:[a,b]},a.id);
 await f.mixer.sync({...speaking,phase:'discussion',phaseId:'d',paused:true,abilityEvents:[a,b]},b.id);
 await settle();assert.equal(f.starts.length,0);assert.equal(f.fetched.length,0);
 const d={...speaking,phase:'discussion',phaseId:'d',paused:false,abilityEvents:[a,b]};
 await f.mixer.sync(d);await settle();assert.equal(f.starts.length,1);assert.match(f.starts[0].path,/ability-change/);
 for(let i=0;i<3;i++){await f.mixer.sync(d,a.id);await f.mixer.sync(d,b.id);}
 assert.equal(f.starts.length,1,'no repeat or interruption while queued');
 f.sources[0].finish();await settle();assert.equal(f.starts.length,2);assert.match(f.starts[1].path,/ability-private/);
 f.sources[1].finish();await settle();await f.mixer.sync(d,b.id);await settle();assert.equal(f.starts.length,2);
 f.mixer.close();
});
test('cold public cue cancelled before playback requeues once; new game/mute discard old pending',async()=>{
 const m={...manifest,enabled:false,sfx:['ability-change']},d={tv:true,gameId:'g',phase:'discussion',phaseId:'d'},event={id:'a',effectKind:'swap'},a={...d,abilityEvents:[event]};
 const f=fixture({m,defer:true});await f.mixer.sync(d);await f.mixer.sync(a,event.id);await settle();assert.equal(f.pending.length,1);
 await f.mixer.sync({...a,phase:'defense',phaseId:'def'});f.pending.shift()();await settle();assert.equal(f.starts.length,0);
 await f.mixer.sync({...a,phase:'round',phaseId:'r'});await settle();assert.equal(f.starts.length,1);
 await f.mixer.sync({...a,phase:'round',phaseId:'r'},event.id);await settle();assert.equal(f.starts.length,1);f.mixer.close();
 for(const cancel of ['mute','new-game']){
  const z=fixture({m,defer:true});await z.mixer.sync(d);await z.mixer.sync(a,event.id);await settle();
  if(cancel==='mute')z.mixer.setSettings({muted:true});else await z.mixer.sync({...d,gameId:'new'});
  z.pending.shift()();await settle();assert.equal(z.starts.length,0);
  if(cancel==='mute'){z.mixer.setSettings({muted:false});await z.mixer.sync(a,event.id);}
  else await z.mixer.sync({...d,gameId:'new'});
  await settle();assert.equal(z.starts.length,0);z.mixer.close();
 }
});
test('a visible ability with a shared ordinary-card sound still defers during speech',async()=>{
 const m={...AUDIO_MANIFEST,enabled:false,sfx:['health']},f=fixture({m});
 const a={tv:true,gameId:'g',phase:'reveal',phaseId:'s',activeId:'p',speakerStage:'speaking'},e={id:'heal-1',effectKind:'heal'};
 await f.mixer.sync(a);await f.mixer.sync({...a,abilityEvents:[e]},e.id);await settle();assert.equal(f.starts.length,0);
 await f.mixer.sync({...a,phase:'discussion',phaseId:'d',abilityEvents:[e]});await settle();assert.equal(f.starts.length,1);assert.match(f.starts[0].path,/sfx-health/);f.mixer.close();
});
test('catastrophe starts with one physical announcement cue, not a generic dossier or poll repeat',()=>{
 const old={gameId:'g',phase:'rules',phaseId:'4'},c={...old,phase:'intro',introBeat:'catastrophe',phaseId:'c'};
 assert.deepEqual(stagedSfx(old,c,null,AUDIO_MANIFEST),['door']);
 assert.deepEqual(stagedSfx(c,c,null,AUDIO_MANIFEST),[]);
 assert.deepEqual(stagedSfx(c,{...c,introBeat:'shelter',phaseId:'s'},null,AUDIO_MANIFEST),['shelter']);
 assert.equal(abilityPresentationMs({effectKind:'constructor'},AUDIO_MANIFEST),1450);
});

test('service preview uses fixed sample and real narration always takes priority',async()=>{const f=fixture();assert.equal(await f.mixer.previewVoice(),true);assert.equal(f.audios[0].src,'/tts-preview');const voice=f.mixer.createVoiceElement();await voice.play();assert.equal(f.audios[0].paused,true);assert.equal(await f.mixer.previewVoice(),false);f.mixer.stopVoicePreview();assert.equal(voice.paused,false);voice.pause();assert.equal(await f.mixer.previewVoice(),true);const preview=f.audios.at(-1);f.mixer.stopVoicePreview();assert.equal(preview.paused,true);await f.mixer.sync({tv:true,gameId:'g',phase:'defense',phaseId:'d'});assert.equal(await f.mixer.previewVoice(),false);f.mixer.close();});
 test('service adjustments apply in live graph; dry settings disable every branch without replacing voice',async()=>{const f=fixture({m:{...manifest,phaseProfile:'v2'}}),a=f.mixer.createVoiceElement();await a.play();const i=f.nodes.indexOf(f.medias[0].n);const before=f.nodes.length;assert.equal(f.nodes[i+15].gain.value,1);f.mixer.setSettings({voiceSpace:0,voiceMetal:0,voicePresence:0});assert.equal(f.nodes[i+1].gain.value,1);for(const offset of [6,10,14,15])assert.equal(f.nodes[i+offset].gain.value,0);assert.equal(f.nodes.length,before);assert.equal(a.paused,false);f.mixer.setSettings({voiceSpace:80,voiceMetal:70,voicePresence:100});assert.equal(f.nodes[i+15].gain.value,2.5);assert.equal(f.nodes[i+6].gain.value,.18*.7);assert.equal(f.nodes[i+10].gain.value,.105*.8);f.mixer.close();});

test('Stage accents use only public deltas and never identify a vote or replay an initial snapshot',()=>{
 const lobby={phase:'lobby',phaseId:'g:lobby:0',roster:[]},first={...lobby,roster:[{id:'p',ready:false}]};
 assert.equal(stageAccent(null,first),null);
 assert.equal(stageAccent(lobby,first),'join');
 assert.equal(stageAccent(first,{...first,roster:[{id:'p',ready:true}]}),'switch');
 assert.equal(stageAccent(first,first),null);
 const reveal={gameId:'g',phase:'reveal',order:['p'],activeId:'p',speakerStage:'announcing'};
 assert.equal(stageAccent(reveal,{...reveal,speakerStage:'speaking'}),'mic');
 for(const phase of ['vote','runoff','story-vote']){
   const base={gameId:'g',phase,phaseId:'v',submitted:0};
   const vote={...base,submitted:1};
   assert.equal(stageAccent(base,{...vote,anonymousVote:true}),'slip');
   assert.equal(stageAccent(base,{...vote,anonymousVote:false,players:[{ballotTargetId:'q'}]}),'slip');
   assert.equal(stageAccent(vote,vote),null);
   assert.equal(stageAccent({...base,paused:true},vote),null);
   assert.equal(stageAccent(base,{...vote,phaseId:'next'}),null);
 }
});
test('Mechanical sounds stay short, taper at both ends, vary, and leave peak headroom',()=>{
 for(const rate of [32000,44100,48000])for(const kind of ['interlock','release','replug','join','switch','mic','radio','slip','tick','last']){
   const pcm=accentPCM(kind,rate,387);
   assert.equal(pcm[0],0);
   assert.ok(pcm.at(-1)===0);
   assert.ok(pcm.length<=rate*.66);
   const peak=pcm.reduce((a,x)=>Math.max(a,Math.abs(x)),0);
   assert.ok(peak>.08&&peak<.61,kind);
   assert.notDeepEqual(pcm,accentPCM(kind,rate,388));
 }
});
test('Clock accepts each live second once and yields to pause, mute, foreground voice and shutdown',async()=>{
 const f=fixture(),m=f.mixer,v={tv:true,phase:'vote',phaseId:'g:1',gameId:'g',deadline:11000,submitted:0};
 await m.sync(v);await settle();
 const clicks=()=>f.starts.filter(s=>!s.loop).length;
 m.countdown(v,6);m.countdown(v,5);assert.equal(clicks(),1);
 f.sources.at(-1).finish();
 m.countdown(v,5);m.countdown({...v,phaseId:'old'},4);m.countdown({...v,paused:true},4);
 assert.equal(clicks(),1);
 m.setSettings({muted:true});m.countdown(v,4);m.setSettings({muted:false});m.countdown(v,4);
 const line=m.createVoiceElement();await line.play();m.countdown(v,3);line.emit('ended');
 m.countdown(v,3);assert.equal(clicks(),1);
 line.pause(); // stop the natural 280 ms room tail before the next virtual second
 m.countdown(v,2);assert.equal(clicks(),2);
 m.close();m.countdown(v,1);assert.equal(clicks(),2);
});

test('A handoff may start under the natural room tail, never under an unfinished line',async()=>{
 for(const ended of [true,false]){
   const f=fixture(),m=f.mixer,v={tv:true,phase:'reveal',phaseId:'g:1',gameId:'g',activeId:'p',order:['p'],speakerStage:'announcing'};
   await m.sync(v);
   const line=m.createVoiceElement();await line.play();
   if(ended)line.emit('ended');
   await m.sync({...v,phaseId:'g:2',speakerStage:'speaking'});
   assert.equal(f.starts.filter(s=>!s.loop).length,Number(ended));
   assert.equal(line.pauseCount,0);
   m.close();
 }
});
test('Lobby contact closes exactly once for an online quorum, missed pulses never replay',()=>{
 const lobby=roster=>({tv:true,phase:'lobby',phaseId:'l',roster});
 const all=Array.from({length:5},(_,id)=>({id,online:true,ready:true}));
 const pending=all.map((p,i)=>i===4?{...p,ready:false}:p);
 const offline=all.map((p,i)=>i===3?{...p,online:false}:p);
 assert.equal(stageAccent(lobby(pending),lobby(all)),'interlock');
 assert.equal(stageAccent(lobby(all),lobby(all)),null);
 assert.equal(stageAccent(lobby(all),lobby(pending)),'release');
 assert.equal(stageAccent(lobby(all),lobby(offline)),'release');
 assert.equal(stageAccent(lobby(offline),lobby(all)),'interlock');
 assert.equal(stageAccent(lobby(offline),lobby(pending)),'replug');
 assert.notEqual(stageAccent(lobby(pending),lobby(offline)),'interlock');
 assert.notEqual(stageAccent(lobby(pending),lobby(all.slice(0,3))),'interlock');
 assert.equal(stageAccent(null,lobby(all)),null);
});
test('One speech EQ follows narrator, speaker and discussion only on the music bus',async()=>{
 const f=fixture(), sync=async(phase,extra={})=>f.mixer.sync({tv:true,gameId:'g',phaseId:phase,phase,...extra});
 await sync('lobby');
 const eq=f.nodes.find(n=>n.type==='peaking'&&n.frequency.value===2450);
 assert.equal(eq.gain.value,0);assert.equal(eq.output,f.nodes[0]);
 assert.equal(f.nodes.filter(n=>n.output===eq).length,1);
 assert.equal(f.nodes[2].output,eq);
 await sync('discussion');assert.equal(eq.gain.value,-2);
 await sync('reveal',{speakerStage:'speaking'});assert.equal(eq.gain.value,-3);
 const a=f.mixer.createVoiceElement();await a.play();assert.equal(eq.gain.value,-4);
 a.pause();await sync('vote');await new Promise(r=>setTimeout(r,1100));
 assert.equal(eq.gain.value,0);f.mixer.close();
});

test('one radio click per speech, no replay on support, change, acceptance or reconnection',()=>{
 const turn={gameId:'g',phaseId:'g:2',phase:'reveal',speakerStage:'speaking',activeId:'p1'};
 const live={...turn,floor:{id:0,support:1,locked:false}};
 assert.equal(stageAccent(turn,live),'radio');
 assert.equal(stageAccent(null,live),null);
 assert.equal(stageAccent({...turn,phaseId:'g:1'},live),null);
 for(const floor of [live.floor,{id:1,support:2,locked:false},{id:1,support:2,locked:true}])
   assert.equal(stageAccent(live,{...live,floor}),null);
});
