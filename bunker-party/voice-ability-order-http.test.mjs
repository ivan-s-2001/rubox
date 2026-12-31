import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
import {loadStudioPack,createActiveStudioRecord} from './content/studio/catalog.mjs';
import {abilityMeta} from './ability-catalog.ts';
// Deliberate *transport* fixture: the worker emits two seconds of synthetic PCM,
// not a narrator voice. All HTTP auth, game actions, public journal and receipts
// are the actual server. A 36-kind card-only catalogue deals 32, guaranteeing
// at least five read-only peek/reserve powers without depending on random hands.
const pack=await loadStudioPack();pack.files['special-cards/templates.json'].mode='draft';
const permitted=new Set(['reveal','reroll','swap','peek','reserve']);
for(const row of pack.files['special-cards/abilities.json'].records)row.enabled=permitted.has(abilityMeta[row.effectId].op);
const record=createActiveStudioRecord(pack,{approveFamily:true});
const root=fileURLToPath(new URL('./public/',import.meta.url)),worker=fileURLToPath(new URL('./fixture-worker.mjs',import.meta.url));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(get,predicate,limit=6000){const t=Date.now();let state;do{state=await get();if(predicate(state))return state;await wait(35);}while(Date.now()-t<limit);throw Error('Waited for wrong presentation: '+JSON.stringify({phase:state?.phase,gate:state?.voiceGate,cue:state?.narrator?.cue}));}
function client(base,screen){let cookie='';return async(action,status=200)=>{const r=await fetch(base+'/api',{method:action?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie,'Content-Type':'application/json'},body:action?JSON.stringify(action):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;const j=await r.json();assert.equal(r.status,status,JSON.stringify({action,status:r.status,error:j.error}));return j;};}
test('five real simultaneous special cards narrate once in committed order, hold all-ready transition until natural ACKs',{timeout:40000},async t=>{
 const srv=await startServer({port:0,root,studioRecord:record,voiceConfig:{executable:process.execPath,args:[worker,'long'],modelId:'transport-only',startupMs:6000,synthMs:6000},narratorSelector:null});t.after(()=>srv.close());
 const base='http://127.0.0.1:'+srv.port,tv=client(base,'tv'),phones=Array.from({length:16},()=>client(base,'mobile'));
 const send=async(i,type,extra={},status=200,phaseId)=>phones[i]({type,phaseId:phaseId??(await tv()).phaseId,...extra},status);
 const ack=(v,event,extra={},screen='tv')=>fetch(base+'/tts-playback',{method:'POST',headers:{'X-Screen':screen,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({event,cueId:v.narration.cueId,mediaId:v.narration.mediaId,phaseId:v.narration.phaseId,playbackId:'instance-'+v.narration.cueId,...extra})});
 const natural=async v=>{assert.equal((await ack(v,'started')).status,204);await wait(2100);assert.equal((await ack(v,'ended')).status,204);};
 for(let i=0;i<16;i++)await send(i,'join',{value:'Участник '+(i+1),avatar:i+1});
 await send(0,'settings',{value:{rulesGuide:false,storyMode:false,specialMode:'abilities',pace:'fast'}});await send(0,'narration',{value:true});
 await until(()=>phones[0](),v=>v.narratorSettings.voiceState==='ready');for(let i=0;i<16;i++)await send(i,'ready',{value:true});await send(0,'start',{scenarioId:'05'});
 const ids=await Promise.all(phones.map(async c=>(await c()).mine));
 for(let i=0;i<4;i++)await send(0,'advance',{skipNarration:true});
 let v=await tv();while(v.phase==='reveal'){
  const i=ids.indexOf(v.activeId);assert(i>=0);
  if(v.speakerStage==='choose'){const m=(await phones[i]()).me,c=m.cards.find(x=>x.categoryId==='profession'&&!x.revealed);assert(c);await send(i,'reveal',{cardId:c.id});}
  else if(v.speakerStage==='announcing')await send(i,'begin-speech',{skipNarration:true});
  else await send(i,'done');v=await tv();
 }
 assert.equal(v.phase,'discussion');assert.equal(v.round,1);const discussionId=v.phaseId;
 // Settle initial discussion/reveal commentary normally before the burst.
 v=await until(tv,q=>q.narration.mediaId&&q.voiceGate.active);await natural(v);
 v=await until(tv,q=>!q.voiceGate.active&&!q.narrator.cue);assert.equal(v.phaseId,discussionId);
 const hands=await Promise.all(phones.map(c=>c()));
 const readOnly=hands.flatMap((h,i)=>h.me.abilities.filter(a=>a.canUse&&a.timing==='now'&&a.options.length&&['peek','reserve'].includes(abilityMeta[a.kind].op)).map(a=>({i,a,option:a.options[0]})));
 assert(readOnly.length>=5,`Read-only legal count ${readOnly.length}`);
 const chosen=readOnly.slice(0,5),commands=chosen.map(({a,option:o})=>({type:'ability',phaseId:discussionId,abilityId:a.id,targetId:o.targetId,categoryId:o.categoryId,cardId:o.cardId,confirm:true}));
 await Promise.all(chosen.map((x,i)=>phones[x.i](commands[i])));v=await tv();assert.equal(v.phaseId,discussionId);assert.equal(v.abilityEvents.length,5);
 const journal=v.abilityEvents.map(e=>e.id);assert.equal(new Set(journal).size,5);assert(v.abilityEvents.every(e=>!e.targetId&&!e.categoryId&&!e.revealed&&!e.inspectedCards));
 const after=await Promise.all(phones.map(c=>c()));let inspected=0;const privateIds=new Set();
 for(const {i,a} of chosen){const own=after[i].me.abilities.find(x=>x.id===a.id);assert(own.used);assert(own.inspectedCards?.length);for(const x of own.inspectedCards){assert(x.card.revealed===false);privateIds.add(x.card.id);inspected++;}}
 assert(inspected>=5);const noLeak=projection=>{const body=JSON.stringify(projection);assert(!Object.hasOwn(projection,'me'));assert(!body.includes('inspectedCards'));for(const id of privateIds)assert(!body.includes('"'+id+'"'),'private inspection ID leaked to TV');};
 noLeak(v);const seen=[],played=[],first=await until(tv,q=>q.narration.mediaId&&q.narrator.cue?.publicEventId===journal[0]);
 // Concurrent ready inputs commit even while narration is running; the ordinary
 // discussion's grace deadline will expire long before the five WAVs finish.
 await Promise.all(phones.map(c=>c({type:'ready',phaseId:discussionId,value:true})));v=await tv();assert.equal(v.submitted,16);assert.equal(v.eligible,16);assert.equal(v.phaseId,discussionId);
 const firstGate=v.voiceGate.cueId;await send(0,'advance',{confirm:true},400,discussionId);assert.equal((await tv()).voiceGate.cueId,firstGate);
 for(let k=0;k<journal.length;k++){
   const q=await until(tv,x=>x.narration.mediaId&&x.narrator.cue?.publicEventId===journal[k]&&x.voiceGate.active);assert.equal(q.phaseId,discussionId);assert.equal(q.narrator.cue.cueKey,'bunker.ability.used');noLeak(q);
   assert(!seen.includes(q.narrator.cue.publicEventId));seen.push(q.narrator.cue.publicEventId);assert(!played.includes(q.narration.mediaId));played.push(q.narration.mediaId);
   assert.equal((await ack(q,'started',{},'mobile')).status,403);assert.equal((await ack(q,'started',{phaseId:'stale'})).status,409);
   assert.equal((await ack(q,'started')).status,204);assert.equal((await ack(q,'started')).status,204); // idempotent duplicate start, no second cue
   assert.equal((await ack(q,'ended')).status,409); // cannot finish before actual PCM duration
   await wait(2100);const still=await tv();assert.equal(still.phaseId,discussionId);assert.equal(still.narrator.cue.publicEventId,journal[k]);assert.equal(still.voiceGate.state,'playing');
   await send(0,'advance',{confirm:true},400,discussionId);assert.equal((await ack(q,'ended')).status,204);
   assert.equal((await ack(q,'ended')).status,409);assert.equal((await ack(q,'started')).status,409); // stale receipts never consume next cue
 }
 assert.deepEqual(seen,journal);const ready=await until(tv,q=>q.narration.mediaId&&q.narrator.cue?.cueKey==='bunker.discussion.ready');assert.equal(ready.phaseId,discussionId);assert.equal(ready.submitted,16);await natural(ready);
 v=await until(tv,q=>q.phaseId!==discussionId);assert.equal(v.phase,'round');assert.equal(v.round,2);assert.deepEqual(v.abilityEvents.map(e=>e.id),journal);assert.equal(v.players.filter(p=>p.alive).length,16);
 console.log('Five actual chronological public events:',seen.length,'distinct media',played.length,'private inspected cards',inspected,'phase remained held through all five and readiness cue');
});
