import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url)),fixture=fileURLToPath(new URL('./fixture-worker.mjs',import.meta.url));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(get,ok,limit=4000){const t=Date.now();let q;do{q=await get();if(ok(q))return q;await wait(30);}while(Date.now()-t<limit);throw Error('Timeout '+JSON.stringify(q.voiceGate??{}));}
async function setup({mode='long',voiceGateOptions}={}){
 const srv=await startServer({port:0,root,voiceConfig:{executable:process.execPath,args:[fixture,mode],modelId:'fixture-only',startupMs:6000,synthMs:6000},narratorSelector:null,voiceGateOptions});const base=`http://127.0.0.1:${srv.port}`;
 const client=screen=>{let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status,await r.clone().text());return r.json();};};
 const tv=client('tv'),p=Array.from({length:4},()=>client('mobile'));const send=async(i,type,x={},status=200)=>p[i]({type,phaseId:(await p[i]()).phaseId,...x},status);
 const ack=(v,event,screen='tv',origin=base,other={})=>fetch(base+'/tts-playback',{method:'POST',headers:{'X-Screen':screen,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({event,mediaId:v.narration.mediaId,cueId:v.narration.cueId,phaseId:v.narration.phaseId,...other})});
 for(let i=0;i<4;i++)await send(i,'join',{avatar:i+1,value:'Участник '+i});await send(0,'narration',{value:true});await until(()=>p[0](),v=>v.narratorSettings.voiceState==='ready');await send(0,'settings',{value:{rulesGuide:false}});for(let i=0;i<4;i++)await send(i,'ready',{value:true});await send(0,'start',{scenarioId:'05'});
 return {srv,base,tv,p,send,ack,ids:await Promise.all(p.map(async x=>(await x()).mine))};
}
async function chooseTurn(t){let v=await t.tv();assert.equal(v.phase,'reveal');assert.equal(v.speakerStage,'choose');const idx=t.ids.indexOf(v.activeId),me=(await t.p[idx]()).me;assert(me.canReveal);const card=me.cards.find(x=>!x.revealed&&(v.round!==1||x.categoryId==='profession'));assert(card);await t.send(idx,'reveal',{cardId:card.id});return {idx,card};}
test('current TV natural playback auto releases actor; host skip intentional, early/stale/mobile denied',{timeout:15000},async()=>{
 const t=await setup();try{
  await t.send(0,'advance',{},400);for(let i=0;i<4;i++)await t.send(0,'advance',{skipNarration:true});const {idx,card}=await chooseTurn(t);
  let v=await until(t.tv,q=>q.narration.mediaId&&q.narrator.cue?.cueKey==='bunker.reveal.card-open');assert.equal(v.speakerStage,'announcing');assert(v.narrator.cue.spokenText.includes(card.spokenText||card.text)&&v.narrator.cue.text.includes(card.text));assert(v.voiceGate.active);assert.equal((await t.ack(v,'started','mobile')).status,403);assert.equal((await t.ack(v,'started','tv','http://untrusted')).status,403);assert.equal((await t.ack(v,'started','tv',t.base,{phaseId:'old'})).status,409);assert.equal((await t.ack(v,'started')).status,204);assert.equal((await t.ack(v,'ended')).status,409);assert.equal((await t.p[idx]()).voiceGate.state,'playing');
  await wait(2100);assert.equal((await t.tv()).speakerStage,'announcing');const old=v.narration.mediaId;assert.equal((await t.ack(v,'ended')).status,204);v=await until(t.tv,q=>q.speakerStage==='speaking');assert.equal(v.narrator.cue,null);assert((await t.p[idx]()).me.canDone);assert.equal((await fetch(t.base+'/tts-audio/'+old,{headers:{'X-Screen':'tv'}})).status,404);await t.send(idx,'done');
  const second=await chooseTurn(t);v=await until(t.tv,q=>q.narration.mediaId&&q.speakerStage==='announcing');assert.equal((await t.ack(v,'started')).status,204);await t.send(second.idx,'begin-speech',{skipNarration:true});assert.equal((await t.tv()).speakerStage,'speaking');assert.equal((await t.ack(v,'ended')).status,409);
 }finally{await t.srv.close();}
});
test('no TV playback acknowledges; bounded fallback releases player without another tap',{timeout:8000},async()=>{
 const t=await setup({voiceGateOptions:{loadTimeoutMs:500,startTimeoutMs:250}});try{for(let i=0;i<4;i++)await t.send(0,'advance',{skipNarration:true});const {idx}=await chooseTurn(t);await until(t.tv,q=>q.speakerStage==='speaking',5000);assert((await t.p[idx]()).me.canDone);}finally{await t.srv.close();}
});
test('all story ballots commit during current announcement, only exact natural end advances phase',{timeout:15000},async()=>{
 const t=await setup();try{
  for(let i=0;i<4;i++)await t.send(0,'advance',{skipNarration:true});
  let v=await t.tv();while(v.phase==='reveal'){
   const idx=t.ids.indexOf(v.activeId);
   if(v.speakerStage==='choose')await chooseTurn(t);
   else if(v.speakerStage==='announcing')await t.send(idx,'begin-speech',{skipNarration:true});
   else await t.send(idx,'done');
   v=await t.tv();
  }
  assert.equal(v.phase,'discussion');await t.send(0,'advance',{confirm:true,skipNarration:true});v=await t.tv();if(v.phase==='story-prepare')await t.send(0,'advance',{confirm:true,skipNarration:true});
  v=await until(t.tv,q=>q.phase==='story-vote'&&q.narration.mediaId&&q.voiceGate.active);const phase=v.phaseId;
  assert.equal((await t.ack(v,'started')).status,204);
  for(let i=0;i<4;i++)await t.send(i,'story-vote',{targetId:v.story.ballot.options[0].id,holdPresentation:false});
  const held=await t.tv();assert.equal(held.phaseId,phase);assert.equal(held.story.ballot.submitted,4);assert.equal(held.story.result,null);
  await t.send(0,'pause');const paused=await t.tv();assert(paused.paused);assert.equal(paused.narrator.cue.id,v.narrator.cue.id);assert.equal(paused.narration.mediaId,v.narration.mediaId);
  assert.equal((await t.ack(v,'ended')).status,409);await wait(2100);
  assert.equal((await t.ack(v,'ended')).status,204);assert.equal((await t.tv()).phaseId,phase);await t.send(0,'resume');const result=await until(t.tv,q=>q.phase==='story-result');assert.equal(result.story.result.counts[v.story.ballot.options[0].id],4);
 }finally{await t.srv.close();}
});
