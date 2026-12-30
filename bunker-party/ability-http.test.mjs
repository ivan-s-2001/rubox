import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
import {loadStudioPack,createActiveStudioRecord} from './content/studio/catalog.mjs';
const legacyPack=await loadStudioPack();legacyPack.files['special-cards/templates.json'].mode='draft';const legacyRecord=createActiveStudioRecord(legacyPack,{approveFamily:true});
const ROOT=fileURLToPath(new URL('./public/',import.meta.url));
function client(base,screen='mobile'){
 let cookie='';return async (a)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return {status:r.status,...await r.json()};};
}
for(const n of [5,16])test(`HTTP simultaneous ${n} special cards, retry and privacy`,{timeout:30000},async t=>{
 const srv=await startServer({port:0,root:ROOT,voiceConfig:null,narratorSelector:null,studioRecord:legacyRecord});t.after(()=>srv.close());
 const base=`http://127.0.0.1:${srv.port}`,tv=client(base,'tv'),p=Array.from({length:n},()=>client(base));let v=await tv();
 const call=async(i,type,x={})=>{const r=await p[i]({type,phaseId:v.phaseId,...x});assert.equal(r.status,200,JSON.stringify(r));v=await tv();return r;};
 for(let i=0;i<n;i++)await call(i,'join',{avatar:i+1,value:`Игрок ${i+1}`});
 await call(0,'settings',{value:{rulesGuide:false,specialMode:'abilities'}});
 for(let i=0;i<n;i++)await call(i,'ready',{value:true});
 await call(0,'start',{scenarioId:'05'});await call(0,'advance');await call(0,'advance');
 const hands=await Promise.all(p.map(c=>c()));assert(hands.every(h=>h.me.abilities.length===2));
 assert.equal(new Set(hands.flatMap(h=>h.me.abilities.map(a=>a.id))).size,2*n);
 assert.ok(!JSON.stringify(v).includes('inspectedCards'));
 await call(0,'advance');await call(0,'advance');
 while(v.phase==='reveal'){
  const i=hands.findIndex(h=>h.mine===v.activeId);assert(i>=0);
  if(v.speakerStage==='choose')await call(i,'reveal',{cardId:(await p[i]()).me.cards.find(c=>c.categoryId==='profession'&&!c.revealed).id});
  else await call(i,'done');
 }
 assert.equal(v.phase,'discussion');const before=await Promise.all(p.map(c=>c()));
 const commands=before.map(h=>{const a=h.me.abilities.find(x=>x.canUse&&x.options.length);assert(a,`No legal first-round ability for ${h.mine}`);const {targetId,categoryId}=a.options[0];return {type:'ability',phaseId:v.phaseId,abilityId:a.id,targetId,categoryId,confirm:true};});
 const invalid={...commands[0],targetId:'no-such-player'}; const oldEvents=v.abilityEvents.length;
 const no=await p[0](invalid);assert.equal(no.status,400);assert(no.error);assert.equal((await tv()).abilityEvents.length,oldEvents);assert.equal((await p[0]()).me.abilities.find(a=>a.id===invalid.abilityId).used,false);
 const phase=v.phaseId;const results=await Promise.all(p.map((c,i)=>c(commands[i])));v=await tv();assert.equal(v.phaseId,phase,'concurrent actions must not invalidate unrelated commands');
 const success=results.filter(x=>x.status===200);assert(success.length>0);for(const r of results.filter(x=>x.status!==200))assert(!/этап завершён|неверный этап/i.test(r.error||''),r.error);
 const after=await Promise.all(p.map(c=>c()));const committed=v.abilityEvents.length-oldEvents;const consumed=after.reduce((s,h)=>s+h.me.abilities.filter(a=>a.used).length,0);assert.equal(committed,consumed);assert.equal(new Set(v.abilityEvents.map(e=>e.id)).size,v.abilityEvents.length);
 const accepted=[],incompatible=[];
 for(let i=0;i<n;i++){
  const a=after[i].me.abilities.find(x=>x.id===commands[i].abilityId);
  if(results[i].status===200&&(a.used||a.pending)){accepted.push(i);continue;}
  assert(!a.used&&!a.pending);
  if(results[i].status===200){
   assert.equal(a.notice,'Выбранное сочетание карт несовместимо. Спецкарта не потрачена.');
   incompatible.push(i);
  }
 }
 assert(accepted.length>0,'At least one concurrent action must be actually accepted');
 assert.equal(committed,accepted.filter(i=>after[i].me.abilities.find(a=>a.id===commands[i].abilityId).used).length,'Rejected combinations must not emit public ability events');
 assert(!JSON.stringify(v).includes('Выбранное сочетание карт несовместимо'),'A private rejection must not be visible on TV');
 for(const i of incompatible){
  for(const [j,h] of after.entries())if(i!==j)assert(!h.me.abilities.some(a=>a.id===commands[i].abilityId),'Other phones must not see the rejected ability');
 }
 const duplicate=accepted[0];const again=await p[duplicate](commands[duplicate]);assert.equal(again.status,400);assert.equal((await tv()).abilityEvents.length,v.abilityEvents.length);
 assert.equal(v.me,undefined);assert(v.players.every(x=>!x.abilities&&!x.ability&&!x.notice));assert(!JSON.stringify(v).includes('inspectedCards'));
 const privateKinds=/peek|reserve|reroll|swap/i;
 for(const e of v.abilityEvents)if(privateKinds.test(e.kind)){assert.equal(e.targetId,undefined);assert.equal(e.categoryId,undefined);assert.equal(e.affectedIds,undefined);}
 console.log(`${n} simultaneous: ${accepted.length} accepted, ${committed} applied, ${incompatible.length} private incompatibility notices, ${n-success.length} HTTP conflicts`);
});
