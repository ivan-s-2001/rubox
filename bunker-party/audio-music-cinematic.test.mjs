import test from 'node:test';
import assert from 'node:assert/strict';
import {audioLevels,sceneAudio,DEFAULT_AUDIO,createAudioMixer,voiceRoomMix,VOICE_CORE_GAIN} from './public/audio-mixer.js';
import {AUDIO_MANIFEST} from './public/audio-manifest.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const expected={lobby:['cosmic',8],rules:['cosmic',8],shelter:['climate',16],round:['climate',16],reveal:['climate',16],discussion:['mystery',32],defense:['mystery',32],vote:['tension',0],runoff:['tension',0],elimination:['cosmic',68],threat:['conflict',54],final:['technology',12]};
function view(phase){return {tv:true,gameId:'test',phase:phase==='shelter'?'intro':phase,phaseId:phase,...(phase==='shelter'?{introBeat:'shelter'}:{})};}
test('cinematic routes all phases to licensed full-loop files and preserves every seasonal disaster route',()=>{
 assert.equal(AUDIO_MANIFEST.phaseProfile,'v2');assert.equal(AUDIO_MANIFEST.musicProfile,'cinematic');
 for(const [phase,[key,offset]] of Object.entries(expected)){
  const s=sceneAudio(view(phase),AUDIO_MANIFEST);assert.equal(s.music,'/audio/music-'+key+'.ogg',phase);assert.equal(s.musicStartSec,offset,phase);assert.equal(s.ambience,null);assert(s.musicMix);
 }
 for(const [id,key] of Object.entries(AUDIO_MANIFEST.scenarioMusic)){
  const v={phase:'intro',introBeat:'catastrophe',scenario:{id}};
  assert.equal(sceneAudio(v,AUDIO_MANIFEST).music,'/audio/music-'+key+'.ogg');assert.equal(sceneAudio(v,AUDIO_MANIFEST).musicStartSec,0);
  assert.equal(sceneAudio({...v,winterCatalog:{scenarios:{[id]:{music:'climate'}}}},AUDIO_MANIFEST).music,'/audio/music-climate.ogg');
 }
 const unknown={phase:'intro',introBeat:'catastrophe',scenario:{id:'unknown'}};assert.equal(sceneAudio(unknown,AUDIO_MANIFEST).music,'/audio/music-climate.ogg');
 const prev={...AUDIO_MANIFEST,musicProfile:'authored'};assert.equal(sceneAudio({phase:'lobby'},prev).music,'/audio/music-lobby-airlock.ogg');
 const legacy={...prev,musicProfile:'legacy',phaseProfile:'legacy'};assert.equal(sceneAudio({phase:'lobby'},legacy).music,'/audio/music-climate.ogg');
 assert.equal(sceneAudio({phase:'lobby'},{...AUDIO_MANIFEST,phaseProfile:'legacy'}).music,'/audio/music-cosmic.ogg','music selection independent of voice profile');
});
test('cinematic music gain separate from voice/SFX, discussion receives deliberate audible gain rather than stacked ducking',()=>{
 const s=DEFAULT_AUDIO;
 const lobby=sceneAudio({phase:'lobby'},AUDIO_MANIFEST),dis=sceneAudio({phase:'discussion'},AUDIO_MANIFEST),def=sceneAudio({phase:'defense'},AUDIO_MANIFEST);
 near(audioLevels(s,lobby).music,.443891056240613);near(audioLevels(s,{...lobby,speaking:true}).music,.12510549762494932);
 near(audioLevels(s,dis).music,.2276545814449496);near(audioLevels(s,{...dis,speaking:true}).music,.0949022250111534);near(audioLevels(s,def).music,.19154745880105098);
 const intro=sceneAudio({phase:'intro',introBeat:'catastrophe',scenario:{id:'03'}},AUDIO_MANIFEST);near(audioLevels(s,{...intro,speaking:true}).music,.10526315789473685);
 assert(audioLevels(s,dis).music>audioLevels(s,{conversation:true}).music*1.8);
 for(const phase of Object.keys(expected))for(const speaking of [true,false])for(const paused of [true,false]){
  const cur=sceneAudio(view(phase),AUDIO_MANIFEST),a=audioLevels(s,{...cur,speaking,paused}),b=audioLevels(s,{...cur,musicMix:null,speaking,paused});
  for(const name of ['voice','sfx','master','ambience'])near(a[name],b[name]);
  assert(a.music>=0&&a.music<=.65);
  if(speaking){near(a.voice,.95);if(!paused)near(a.sfx,.156);}
  if(paused)assert.equal(a.sfx,0);
 }
 assert.equal(voiceRoomMix(66,'v2').dry,.75);assert.equal(VOICE_CORE_GAIN,.88);assert.equal(audioLevels({...s,music:0},lobby).music,0);
 assert.equal(audioLevels({...s,muted:true},lobby).master,0);
});
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(r=>setImmediate(r));};
function fixture({defer=false}={}){
 const starts=[],fetched=[],pending=[];const param=()=>({value:0,cancelAndHoldAtTime(){},linearRampToValueAtTime(v){this.value=v}});const gain=()=>({gain:param(),connect(){},disconnect(){}});
 class Context{constructor(){this.sampleRate=32000;this.state='running';this.destination={};this.currentTime=0}createGain(){return gain()}createDynamicsCompressor(){return Object.assign(gain(),{threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()})}
 async decodeAudioData(bin){return {path:bin.path,sampleRate:32000,duration:bin.path.includes('tension')?25.263:102.4,length:100,numberOfChannels:1,getChannelData:()=>Float32Array.from({length:100},()=>.06)}}
 createBufferSource(){return {...gain(),loop:false,start(...args){starts.push({path:this.buffer.path,offset:args[1]??0,loop:this.loop});},stop(){this.onended?.()}}}
 async close(){this.state='closed'} }
 const response=path=>({ok:true,headers:{get:()=> 'audio/ogg'},arrayBuffer:async()=>({path,byteLength:32})});
 const m=createAudioMixer({Context,makeAudio:()=>{},wait:async()=>{},manifest:{...AUDIO_MANIFEST,sfxEnabled:false},fetchAudio:path=>{fetched.push(path);return defer?new Promise(r=>pending.push(()=>r(response(path)))):Promise.resolve(response(path));}});
 return{m,starts,fetched,pending};
}
test('full-loop offsets only on first/new cue, same track transport survives phase changes',async()=>{
 const f=fixture();
 for(const phase of ['lobby','rules','shelter','round','reveal','discussion','defense','vote','runoff','elimination','threat','final']){await f.m.sync(view(phase));await settle();}
 assert.deepEqual(f.starts, [['cosmic',8],['climate',16],['mystery',32],['tension',0],['cosmic',68],['conflict',54],['technology',12]].map(([key,offset])=>({path:'/audio/music-'+key+'.ogg',offset,loop:true})));
 assert(f.fetched.every(x=>x.startsWith('/audio/music-')));f.m.close();
});
test('same disaster track transitions into shelter without re-starting, but new scene gain applies',async()=>{
 const f=fixture();await f.m.sync({tv:true,gameId:'test',phase:'intro',phaseId:'c',introBeat:'catastrophe',scenario:{id:'05'}});await settle();
 near(f.m.state().levels.music,.3956183203036255);await f.m.sync(view('shelter'));await settle();near(f.m.state().levels.music,.36080819636468464);
 assert.deepEqual(f.starts,[{path:'/audio/music-climate.ogg',offset:0,loop:true}]);f.m.close();
});
test('cold decode coalescing uses latest desired offset rather than stale offset',async()=>{
 const f=fixture({defer:true});await f.m.sync(view('lobby'));await settle();assert.equal(f.pending.length,1);
 await f.m.sync(view('shelter'));await f.m.sync(view('discussion'));assert.equal(f.pending.length,1);f.pending.shift()();await settle();assert.equal(f.pending.length,1);f.pending.shift()();await settle();
 assert.deepEqual(f.starts,[{path:'/audio/music-mystery.ogg',offset:32,loop:true}]);f.m.close();
});

test('return to still-playing track while a new cold track loads does not restart music',async()=>{
 const f=fixture({defer:true});
 await f.m.sync(view('lobby'));await settle();f.pending.shift()();await settle();
 assert.deepEqual(f.starts,[{path:'/audio/music-cosmic.ogg',offset:8,loop:true}]);
 await f.m.sync(view('shelter'));await settle();assert.equal(f.pending.length,1);
 await f.m.sync(view('lobby'));f.pending.shift()();await settle();
 assert.deepEqual(f.starts,[{path:'/audio/music-cosmic.ogg',offset:8,loop:true}]);f.m.close();
});
test('cinematic music conservatively leaves foreground narrator headroom at maximum sliders',()=>{
 const s={...DEFAULT_AUDIO,master:100,music:100,sfx:100,voice:100,ambience:100};
 for(const phase of [...Object.keys(expected),'catastrophe']){
  const viewData=phase==='catastrophe'?{phase:'intro',introBeat:'catastrophe',scenario:{id:'03'}}:view(phase);
  const c=sceneAudio(viewData,AUDIO_MANIFEST),q=audioLevels(s,{...c,speaking:true,effectEmphasis:true}),peak=q.music*.65+q.sfx*.78+q.voice*.84*VOICE_CORE_GAIN;
  assert(peak<.95,`${phase} estimated foreground peak ${peak}`);near(q.voice,.95);near(q.sfx,.156);
 }
});
