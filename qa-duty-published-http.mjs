import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {startServer} from './bunker-party/runtime.mjs';
import {readPCM16} from './bunker-party/voice-bank.mjs';
import legacy from './bunker-party/dispatcher.json' with {type:'json'};
const old=new Set(Object.values(legacy).map(x=>x.sha256));
if(process.env.SHLYUZ_VOICE_BANK||process.env.SHLYUZ_DUTY_ONLY)throw Error('QA requires published default');
for(const audience of ['family','adult'])for(const winter of [false,true]){
  const server=await startServer({port:0,root:resolve('bunker-party/public'),recordedOnly:true,narratorSelector:null});try{
  const base=`http://127.0.0.1:${server.port}`;
  const client=screen=>{let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status,a?.type);return r.json();};};
  const tv=client('tv'),p=Array.from({length:5},()=>client('mobile'));const send=async(i,type,x={},status=200)=>p[i]({type,phaseId:(await p[i]()).phaseId,...(['advance','rule-next'].includes(type)?{skipNarration:true}:{}),...x},status);
  const read=async expected=>{let q=await tv();for(let i=0;i<100&&!q.narration?.mediaId;i++){await new Promise(r=>setTimeout(r,15));q=await tv()};assert.equal(q.narrator.cue?.cueKey,expected);assert.ok(q.narration.mediaId,JSON.stringify(q.narration));const media=q.narration.mediaId;assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'mobile'}})).status,404);const r=await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}});assert.equal(r.status,200);const wav=Buffer.from(await r.arrayBuffer()),parsed=readPCM16(wav);assert.equal(parsed.rate,24000);assert.ok(!old.has(createHash('sha256').update(wav).digest('hex')),expected+' legacy WAV');console.log('HTTP',audience,winter,expected,parsed.pcm.length/48000,q.narration.captionText.slice(0,200));return q;};
  assert.equal((await tv()).narrator.enabled,true);assert.equal((await tv()).narration.source,'built-in');
  for(let i=0;i<5;i++)await send(i,'join',{avatar:i+1,value:'Участник '+i});await send(0,'settings',{value:{rulesGuide:false,audience,newYear:winter}});for(let i=0;i<5;i++)await send(i,'ready',{value:true});await send(0,'start',{scenarioId:winter?'ny01':'05'});
  await read('bunker.intro.catastrophe');await send(0,'advance');await read('bunker.intro.shelter');await send(0,'advance');await read('bunker.intro.briefing');
  }finally{await server.close()}
}
