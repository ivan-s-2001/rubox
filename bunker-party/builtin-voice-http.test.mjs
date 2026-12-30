import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';import {startServer} from './runtime.mjs';import {scenario} from './scenario.mjs';import {voiceBankStaticLines} from './ai-host.mjs';import {createVoiceBank} from './voice-bank.mjs';
import compiled from './content/studio/compiled.json' with {type:'json'};
const sha=x=>createHash('sha256').update(x).digest('hex');
test('Old voice files ignored by default; explicitly injected future voice preserves privacy and playback',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'shlyuz-bank-http-'));const root=join(dir,'public'),bankDir=join(dir,'voicebank');mkdirSync(root);mkdirSync(bankDir);
 const story=scenario(4,1,'05',{audience:'family'}).scenario,sentence=x=>/[.!?…]$/u.test(x)?x:x+'.', text=[sentence(story.title),sentence(story.description),...voiceBankStaticLines(),...compiled.extras.narrator.flatMap(({value})=>value.records.map(r=>r.spokenText))].map(s=>s.normalize('NFC').replace(/\s+/gu,' ').trim());
 const pcm=Buffer.alloc(8000);for(let n=0;n<pcm.length/2;n++)pcm.writeInt16LE((n%20-10)*150,n*2);const zipped=gzipSync(pcm),audioId=sha('fixture-only');writeFileSync(join(bankDir,'voice-0000.bin'),zipped);
 // The fixture uses identical artificial PCM only to verify transport wiring,
 // never presented as a narrator recording or shipped in the application.
 const index={version:1,codec:'gzip-pcm16le-mono-shards',sampleRate:16000,shards:[{file:'voice-0000.bin',bytes:zipped.length}],segments:[...new Set(text)].map(text=>({id:sha(text),text,audioId,renderText:'fixture-only',pauseMs:80})),clips:[{id:audioId,parts:[{file:'voice-0000.bin',offset:0,length:zipped.length}],length:zipped.length,pcmBytes:pcm.length,sha256:sha(pcm)}]};writeFileSync(join(bankDir,'voice-bank.json'),JSON.stringify(index));
 let disabled;const keys=['SHLYUZ_VOICE_BANK','SHLYUZ_DUTY_ONLY','RUBOX_TTS_CONFIG'],before=keys.map(k=>process.env[k]);
 try{
  process.env.SHLYUZ_VOICE_BANK=bankDir;process.env.SHLYUZ_DUTY_ONLY='1';process.env.RUBOX_TTS_CONFIG=join(dir,'old-tts.json');
  writeFileSync(process.env.RUBOX_TTS_CONFIG,JSON.stringify({executable:process.execPath,args:[],modelId:'old'}));
  disabled=await startServer({port:0,root,narratorSelector:null});
  const base='http://127.0.0.1:'+disabled.port;
  const tv=()=>fetch(base+'/api',{headers:{'X-Screen':'tv'}}).then(r=>r.json());
  const q=await tv();assert.equal(q.narrator.enabled,false);assert.equal(q.narration.available,false);assert.equal(q.narration.enabled,false);assert(!q.voiceGate.active);
  assert.equal((await fetch(base+'/tts-audio/00000000-0000-0000-0000-000000000000',{headers:{'X-Screen':'tv'}})).status,404);
 }finally{await disabled?.close();keys.forEach((k,i)=>{if(before[i]===undefined)delete process.env[k];else process.env[k]=before[i]});}
 let srv;try{srv=await startServer({port:0,root,narratorSelector:null,voiceBank:createVoiceBank({manifestPath:join(bankDir,'voice-bank.json'),packPath:bankDir})});const base=`http://127.0.0.1:${srv.port}`;
  const client=screen=>{let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status);return r.json();};};
  const tv=client('tv'),p=Array.from({length:4},()=>client('mobile'));const send=async(i,type,x={},status=200)=>p[i]({type,phaseId:(await p[i]()).phaseId,...(["advance","rule-next"].includes(type)?{skipNarration:true}:{}),...x},status);
  assert.equal((await tv()).narrator.enabled,true);assert.equal((await tv()).narration.source,'built-in');
  for(let i=0;i<4;i++)await send(i,'join',{avatar:i+1,value:'Участник '+i});const settings=(await p[0]()).narratorSettings;assert(settings.enabled&&settings.voiceAvailable&&!settings.nicknamesSupported);assert.equal(settings.voiceSource,'built-in');await send(0,'narration-nicknames',{value:true},400);
  await send(0,'settings',{value:{rulesGuide:false}});for(let i=0;i<4;i++)await send(i,'ready',{value:true});await send(0,'start',{scenarioId:'05'});
  let q=await tv();for(let i=0;i<100&&!q.narration?.mediaId;i++){await new Promise(r=>setTimeout(r,15));q=await tv();}assert.equal(q.narrator.cue.cueKey,'bunker.intro.catastrophe');assert(q.narration.mediaId,JSON.stringify(q.narration));assert.equal(q.narrator.cue.spokenText,q.narration.captionText);assert(q.narrator.cue.text.startsWith(q.narration.captionText.slice(0,80)));assert.equal(q.narrator.cue.fallbackText,undefined,"authoritative studio speech must not be replaced by old fallback");const playerView=await p[1]();assert(!playerView.narration&&!playerView.narrator);const hostView=await p[0]();assert(!hostView.narration&&!hostView.narrator);const media=q.narration.mediaId;assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'mobile'}})).status,404);const wav=await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}});assert.equal(wav.status,200);assert.equal(Buffer.from(await wav.arrayBuffer()).subarray(0,4).toString(),'RIFF');await send(0,'advance');assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}})).status,404);
 }finally{await srv?.close();rmSync(dir,{recursive:true,force:true});}
});
