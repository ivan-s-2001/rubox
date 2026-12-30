import test from 'node:test';import assert from 'node:assert/strict';import {createAudioMixer,createSfxPicker,stagedSfx,smoothLoopSeam,assetGain,MUSIC_TRIM_DB,VOICE_CORE_GAIN,voiceRoomMix} from './public/audio-mixer.js';
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
const manifest={enabled:true,phaseMusic:{lobby:'climate',discussion:'anomaly',vote:'tension',elimination:'cosmic'},sfxEnabled:true,sfx:['ballot-close','eliminated','ability-change','rules','round','discussion','shelter','door','dossier','profession'],sfxVariants:{'ballot-close':['sfx-ballot-close-v1.ogg','sfx-ballot-close-v2.ogg','sfx-ballot-close-v3.ogg'],'eliminated':['sfx-eliminated-v1.ogg'],'ability-change':['sfx-ability-change-v1.ogg'],'rules':['sfx-rules-v1.ogg'],'discussion':['sfx-discussion-v1.ogg'],'profession':['sfx-profession-v1.ogg','../../x.ogg','sfx-eliminated-v1.ogg']}};
function fixture({defer=false,m=manifest}={}){
 const sources=[],medias=[],starts=[],fetched=[],pending=[],audios=[],active=new Set(),nodes=[];
 const param=()=>({value:0,cancelAndHoldAtTime(){},linearRampToValueAtTime(v){this.value=v}});
 const gain=()=>{const n={gain:param(),connect(){},disconnectCount:0,disconnect(){this.disconnectCount++},frequency:param(),Q:param(),delayTime:param(),normalize:true};nodes.push(n);return n};
 class Context{constructor(){this.sampleRate=32000;this.state='running';this.destination={};this.currentTime=0}createGain(){return gain()}createDynamicsCompressor(){return Object.assign(gain(),{threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})}createMediaElementSource(a){assert(!medias.some(x=>x.a===a),'MediaElementSource may bind once');const n=gain();medias.push({a,n});return n}createConvolver(){return gain()}createBiquadFilter(){return gain()}createDelay(){return gain()}createBuffer(){return {copyToChannel(){}}}
 async decodeAudioData(bin){return {path:bin.path,sampleRate:32000,duration:bin.path.includes('/music-')?20:.6,length:100,numberOfChannels:1,getChannelData:()=>Float32Array.from({length:100},()=>.06)}}
 createBufferSource(){const n={...gain(),loop:false,start(){starts.push({path:this.buffer.path,loop:this.loop});active.add(n)},stop(){active.delete(n);this.onended?.()},finish(){active.delete(n);this.onended?.()}};sources.push(n);return n}
 async close(){this.state='closed'}
 }
 function makeAudio(){const ev=new Map(),a={paused:true,ended:false,pauseCount:0,async play(){this.paused=false;this.ended=false},pause(){this.paused=true;this.pauseCount++},addEventListener(k,f){ev.set(k,f)},emit(k){if(k==='ended')this.ended=true;ev.get(k)?.()}};audios.push(a);return a}
 const response=path=>({ok:true,headers:{get:()=> 'audio/ogg'},arrayBuffer:async()=>({path,byteLength:32})});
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
