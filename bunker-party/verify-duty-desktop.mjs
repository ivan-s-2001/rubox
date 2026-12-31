// Exercise the exact bundled server and packaged verified bank before NSIS.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readPCM16} from './voice-bank.mjs';
const require=createRequire(import.meta.url),desktop=fileURLToPath(new URL('../desktop/',import.meta.url));
const app=require(desktop+'server.cjs'),voiceBank=app.loadVerifiedDutyBank(desktop+'voicebank');
const srv=await app.startServer({port:0,root:desktop+'web',voiceBank,narratorSelector:null});
try{
 const base=`http://127.0.0.1:${srv.port}`;
 assert.equal((await fetch(base+'/tv')).status,200);
 const client=screen=>{let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status);return r.json();};};
 const tv=client('tv'),p=Array.from({length:4},()=>client('mobile'));const send=async(i,type,x={},status=200)=>p[i]({type,phaseId:(await p[i]()).phaseId,...x},status);
 assert.equal((await tv()).narration.source,'built-in');
 for(let i=0;i<4;i++)await send(i,'join',{avatar:i+1,value:'Участник '+i});await send(0,'audio-preview');const preview=await fetch(base+'/tts-preview',{headers:{'X-Screen':'tv'}});assert.equal(preview.status,200);assert.equal(readPCM16(Buffer.from(await preview.arrayBuffer())).rate,24000);assert.equal((await fetch(base+'/tts-preview',{headers:{'X-Screen':'mobile'}})).status,404);await send(0,'settings',{value:{rulesGuide:false}});for(let i=0;i<4;i++)await send(i,'ready',{value:true});await send(0,'start',{scenarioId:'05'});
 let q=await tv();for(let i=0;i<300&&!q.narration?.mediaId;i++){await new Promise(r=>setTimeout(r,20));q=await tv();}assert.equal(q.narrator.cue.cueKey,'bunker.intro.catastrophe');assert(q.narration.mediaId,'No actual bank media');const media=q.narration.mediaId;assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'mobile'}})).status,404);const wav=await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}});assert.equal(wav.status,200);const audio=readPCM16(Buffer.from(await wav.arrayBuffer()));assert.equal(audio.rate,24000);assert(!(await p[1]()).narration);const ack=event=>fetch(base+'/tts-playback',{method:'POST',headers:{'X-Screen':'tv',Origin:base,'Content-Type':'application/json'},body:JSON.stringify({event,mediaId:media,cueId:q.narration.cueId,phaseId:q.narration.phaseId,playbackId:'desktop-smoke'})});assert.equal((await ack('started')).status,204);await send(0,'advance',{},400);const speed=q.narration.playbackRate;assert.equal(speed,1.24,'bundled default voice tempo');const ms=audio.pcm.length/audio.rate/2*1000/speed;assert(ms>0&&ms<=120000);assert.equal((await ack('ended')).status,409,'early end must not release speech');await new Promise(r=>setTimeout(r,ms+100));assert.equal((await ack('ended')).status,204,'natural accelerated end');await send(0,'advance');assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}})).status,404);console.log('Bundled desktop HTTP smoke: verified 24k dry narrator media, phone privacy');
}finally{await srv.close()}
