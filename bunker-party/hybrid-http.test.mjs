import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';import {checkedWav} from './local-tts.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url)),fixture=fileURLToPath(new URL('./fixture-worker.mjs',import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('actual hybrid LAN: startup cache, local warm readout nickname, actor cancel and TV-only audio',{timeout:90000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'hybrid-http-')),path=join(dir,'voice.json'),old=process.env.RUBOX_TTS_CONFIG;
 const real=process.env.RUBOX_REAL_DYNAMIC_CONFIG;writeFileSync(path,JSON.stringify({executable:process.execPath,args:[fixture,'ok'],modelId:'fixture-only',startupMs:6000,synthMs:6000}));process.env.RUBOX_TTS_CONFIG=real||path;
 let srv;try{const start=performance.now(),live=process.env.RUBOX_LIVE_BASE;if(!live)srv=await startServer({port:0,root,narratorSelector:null});const base=live||`http://127.0.0.1:${srv.port}`;
  const client=screen=>{let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status);return r.json();};};
  const tv=client('tv'),p=Array.from({length:4},()=>client('mobile'));const send=async(i,type,x={},status=200)=>p[i]({type,phaseId:(await p[i]()).phaseId,...(["advance","rule-next"].includes(type)?{skipNarration:true}:{}),...x},status);
  assert.equal((await tv()).narration.configuredSource,'hybrid');assert.equal((await tv()).narrator.enabled,true);
  const names=['Искра','Север','Маяк','Кедр'];for(let i=0;i<4;i++)await send(i,'join',{avatar:i+1,value:names[i]});assert((await p[0]()).narratorSettings.nicknamesSupported);await send(1,'narration-nicknames',{value:true},400);await send(0,'narration-nicknames',{value:true});
  let q=await tv();for(let i=0;i<600&&!q.narration.dynamicReady;i++){await sleep(50);q=await tv();}assert(q.narration.dynamicReady,JSON.stringify(q.narration));console.log('hybrid live ready ms',Math.round(performance.now()-start));
  await send(0,'settings',{value:{rulesGuide:false}});for(let i=0;i<4;i++)await send(i,'ready',{value:true});await send(0,'start',{scenarioId:'05'});
  for(let i=0;i<4;i++)await send(0,'advance');q=await tv();assert.equal(q.speakerStage,'choose');const ids=await Promise.all(p.map(async x=>(await x()).mine));const idx=ids.indexOf(q.activeId),card=(await p[idx]()).me.cards.find(x=>x.categoryId==='profession');const then=performance.now();await send(idx,'reveal',{cardId:card.id});
  q=await tv();assert.equal(q.speakerStage,'announcing');assert.equal(q.narrator.cue.cueKey,'bunker.reveal.card-open');assert(q.narrator.cue.spokenText.includes(names[idx])&&q.narrator.cue.spokenText.includes(card.text));
  for(let i=0;i<600&&!q.narration.mediaId;i++){await sleep(50);q=await tv();}assert.equal(q.narration.source,'local');assert(q.narration.mediaId,JSON.stringify(q.narration));console.log('hybrid actual live card ms',Math.round(performance.now()-then),real||live?'real':'fixture');const media=q.narration.mediaId;assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'mobile'}})).status,404);const wav=Buffer.from(await (await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}})).arrayBuffer());assert(checkedWav(wav.toString('base64')).length>44);await send(idx,'begin-speech');assert.equal((await fetch(base+'/tts-audio/'+media,{headers:{'X-Screen':'tv'}})).status,404);assert.equal((await tv()).narrator.cue,null);
 }finally{await srv?.close();if(old===undefined)delete process.env.RUBOX_TTS_CONFIG;else process.env.RUBOX_TTS_CONFIG=old;rmSync(dir,{recursive:true,force:true});}
});
