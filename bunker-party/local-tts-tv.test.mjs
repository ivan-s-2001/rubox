import {test} from 'node:test';import assert from 'node:assert/strict';import {createTVNarration} from './public/local-tts-tv.js';
const ids=['30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002'];
const state=(i)=>({enabled:true,state:'ready',mediaId:ids[i],cueId:'cue-'+i,phaseId:'phase-'+i});
function fixture(mode='ok'){
 let audios=[],reports=[],timers=new Map(),seq=0,run=0,revoked=[];
 const createAudio=()=>{let handlers=new Map(),a={pauseCount:0,src:'',play:async()=>{if(mode==='play-error')throw Error('play failed');a.emit('playing')},pause(){a.pauseCount++},load(){},removeAttribute(){},addEventListener(k,f){handlers.set(k,f)},emit(k){handlers.get(k)?.()}};audios.push(a);return a};
 const player=createTVNarration({createAudio,fetchAudio:async()=>({ok:mode!=='http-error',headers:{get:()=> 'audio/wav'},blob:async()=>new Blob([new Uint8Array(128)])}),urls:{createObjectURL:()=> 'blob:test',revokeObjectURL:u=>revoked.push(u)},reportPlayback:x=>reports.push(x),newPlaybackId:()=>"playback-"+(++run),setTimer:f=>{timers.set(++seq,f);return seq},clearTimer:id=>timers.delete(id)});
 return {player,audios,reports,timers,revoked,fire(){for(const [id,f] of [...timers]){timers.delete(id);f()}}};
}
test('natural end retains tail and exact end once', async()=>{const f=fixture();await f.player.sync(state(0));assert.deepEqual(f.reports,[{event:'started',mediaId:ids[0],cueId:'cue-0',phaseId:'phase-0',playbackId:'playback-1'}]);f.audios[0].emit('ended');assert.equal(f.audios[0].pauseCount,0);assert.equal(f.reports.length,1);await f.player.sync(state(0));f.fire();assert.equal(f.reports[1].event,'ended');assert.equal(f.reports[1].playbackId,f.reports[0].playbackId);assert.equal(f.audios[0].pauseCount,1);f.audios[0].emit('ended');f.fire();assert.equal(f.reports.length,2)});
test('explicit skip cancels natural tail and never acknowledges stale ended', async()=>{let f=fixture();await f.player.sync(state(0));f.audios[0].emit('ended');await f.player.sync(null);assert.equal(f.audios[0].pauseCount,1);f.fire();assert.equal(f.reports.length,1);await f.player.sync(state(1));assert.equal(f.reports[1].mediaId,ids[1]);assert.notEqual(f.reports[1].playbackId,f.reports[0].playbackId);f.audios[0].emit('ended');f.fire();assert.equal(f.reports.length,2)});
test('new id cancels stale audio and ignores stale error',async()=>{let f=fixture();await f.player.sync(state(0));await f.player.sync(state(1));f.audios[0].emit('error');assert.equal(f.reports.length,2);f.audios[1].emit('ended');f.fire();assert.equal(f.reports[2].mediaId,ids[1]);assert.equal(f.reports[2].event,'ended')});
test('fetch error report exact media/cue/phase once',async()=>{let f=fixture('http-error');await f.player.sync(state(0));assert.deepEqual(f.reports,[{event:'error',mediaId:ids[0],cueId:'cue-0',phaseId:'phase-0',playbackId:'playback-1'}]);await f.player.sync(state(0));assert.equal(f.reports.length,1)});
test('play rejection reports error once without false started',async()=>{let f=fixture('play-error');await f.player.sync(state(0));assert.equal(f.reports[0].event,'error');f.audios[0].emit('error');assert.equal(f.reports.length,1)});

test('only soft obsolete voice fades, next voice waits without stale receipt; natural new cue still ends',async()=>{
 const f=fixture();await f.player.sync(state(0));const old=f.audios[0];let resolve,fadeMs=0;
 old.fadeOut=ms=>{fadeMs=ms;return new Promise(r=>resolve=r)};
 await f.player.sync(null,{soft:true});await Promise.resolve();assert.equal(fadeMs,120);assert.equal(old.pauseCount,0);
 const next=f.player.sync(state(1));await new Promise(r=>setImmediate(r));assert.equal(f.audios.length,1);
 old.emit('ended');f.fire();assert.equal(f.reports.length,1);resolve();await next;
 assert.equal(old.pauseCount,1);assert.equal(f.audios.length,2);assert.equal(f.reports[1].event,'started');assert.equal(f.reports[1].mediaId,ids[1]);
 f.audios[1].emit('ended');f.fire();assert.equal(f.reports[2].event,'ended');assert.equal(f.reports[2].mediaId,ids[1]);
});
test('closing TV interrupts pending obsolete fade safely, no stale playback receipt or URL leak',async()=>{
 const f=fixture();await f.player.sync(state(0));let resolve;const old=f.audios[0];old.fadeOut=()=>new Promise(r=>resolve=r);
 await f.player.sync(null,{soft:true});await Promise.resolve();f.player.close();assert.equal(old.pauseCount,1);assert.equal(f.revoked.length,1);resolve();await Promise.resolve();old.emit('ended');f.fire();assert.equal(f.reports.length,1);assert.equal(old.pauseCount,1);
});
