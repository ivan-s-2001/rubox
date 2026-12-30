import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { table,step } from './demo.mjs';
import { applyGameAction,validatePack } from './rules.ts';
import { createNarrator } from './ai-host.mjs';
import { familyPack } from './audience.mjs';
import classic from './classic.json' with {type:'json'};
import { createBotController } from './bot-controller.mjs';
import { startServer } from './runtime.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
const fixture=fileURLToPath(new URL('./fixture-worker.mjs',import.meta.url));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const host={role:'host',id:'tv'};
const actor=id=>({role:'player',id});
// The two authored slash alternatives are deliberately expanded for natural Russian speech.
const spokenProfession=text=>({'Медсестра / медбрат':'Медсестра или медбрат','Швея / портной':'Швея или портной'})[text]??text;
test('all 60 family professions retain exact caption and deliberate spoken normalization, including both slash alternatives',()=>{
 const cards=validatePack(familyPack(classic)).categories.find(c=>c.id==='profession').cards;assert.equal(cards.length,60);let expanded=0;
 for(const source of cards){const card={...source,title:'Профессия',categoryId:'profession',revealed:true};const n=createNarrator({enabled:true,natural:true,nicknames:true,cooldownMs:0});
  try{n.observe({gameId:'test',phase:'reveal',phaseId:'open',speakerStage:'announcing',round:1,rounds:5,activeId:'p1',players:[{id:'p1',name:'Север',alive:true,revealed:[card]}],lastRevealed:{playerId:'p1',card},config:{audience:'family'}});const cue=n.snapshot().cue;assert.equal(cue.cueKey,'bunker.reveal.card-open');assert(cue.text.includes(card.text),card.text);const expected=spokenProfession(card.text);assert(cue.spokenText.includes(expected),JSON.stringify({card:card.text,expected,actual:cue.spokenText}));assert(cue.spokenText.includes('Север'),card.text);if(expected!==card.text){assert(!cue.spokenText.includes(card.text));expanded++;}}finally{n.close();}
 }assert.equal(expanded,2);
});
function revealCard(g){return g.players.find(p=>p.id===g.activeId).cards.find(c=>!c.revealed&&(g.round!==1||c.categoryId==='profession'));}
for(const n of [4,5,16])test(`deterministic full ${n}-player game with optional spoken card beat`,()=>{
 const t=table(n,{specialMode:'off'},42,'05');let announced=0,begun=0,hostAuto=0;
 for(let k=0;k<500&&t.g.phase!=='final';k++){
   const g=t.g;
   if(g.phase==='reveal'&&g.speakerStage==='choose'){
     const card=revealCard(g),id=g.activeId,old=g.phaseId;
     // Once exercise confirmed host autorereveal; other cards opened by their owner.
     if(!hostAuto){t.send(null,'advance',{confirm:true,announceCard:true});hostAuto++;}
     else t.send(id,'reveal',{cardId:card.id,announceCard:true});
     assert.equal(t.g.speakerStage,'announcing');assert.equal(t.g.deadline,null);assert.notEqual(t.g.phaseId,old);
     assert.equal(t.g.lastRevealed.card.id,card.id);assert.equal(t.g.lastRevealed.playerId,id);assert.equal(t.g.activeId,id);
     assert.equal(t.show().me,undefined);assert.equal(t.show(id).me.canBeginSpeech,true);assert.equal(t.show(id).me.canDone,false);
     const other=g.players.find(p=>p.id!==id).id;assert.equal(t.show(other).me.canBeginSpeech,false);
     assert.throws(()=>applyGameAction(t.g,actor(other),{type:'begin-speech',phaseId:t.g.phaseId},t.now));
     assert.throws(()=>applyGameAction(t.g,actor(id),{type:'begin-speech',phaseId:old},t.now));
     assert.throws(()=>applyGameAction(t.g,actor(id),{type:'done',phaseId:t.g.phaseId},t.now));
     assert.throws(()=>applyGameAction(t.g,host,{type:'advance',phaseId:t.g.phaseId},t.now));
     announced++;
   }else if(g.phase==='reveal'&&g.speakerStage==='announcing'){
     if(!begun)t.send(null,'advance',{confirm:true});else t.send(g.activeId,'begin-speech');
     assert.equal(t.g.speakerStage,'speaking');assert.notEqual(t.g.phaseId,g.phaseId);assert.equal(t.g.lastRevealed.card.id,g.lastRevealed.card.id);assert.equal(t.g.activeId,g.activeId);assert.equal(t.g.deadline,null);
     assert.equal(t.show(g.activeId).me.canBeginSpeech,false);assert.equal(t.show(g.activeId).me.canDone,true);
     assert.throws(()=>applyGameAction(t.g,actor(g.activeId),{type:'begin-speech',phaseId:g.phaseId},t.now));begun++;
   }else step(t);
 }
 assert.equal(t.g.phase,'final');assert.equal(t.g.players.filter(p=>p.alive).length,Math.floor(n/2));assert.equal(announced,begun);assert.ok(announced>=n);
 console.log(`${n}: ${announced} announced/released cards; complete final`);
});
test('no voice default preserves direct speaking, no extra click',()=>{
 const t=table(4,{specialMode:'off'},42,'05');while(t.g.phase!=='reveal')step(t);
 const id=t.g.activeId;t.send(id,'reveal',{cardId:revealCard(t.g).id});assert.equal(t.g.speakerStage,'speaking');assert.equal(t.show(id).me.canBeginSpeech,false);assert.equal(t.show(id).me.canDone,true);
});
test('bots use normal begin-speech action without private data leakage or host shortcuts',()=>{
 const t=table(4,{specialMode:'off'},42,'05');while(t.g.phase!=='reveal')step(t);const id=t.g.activeId;t.send(id,'reveal',{cardId:revealCard(t.g).id,announceCard:true});
 const controller=createBotController({fast:true});const v=t.show();v.roster=v.roster.map(p=>({...p,bot:p.id===id}));let sent=[];
 const args={publicView:()=>v,viewFor:who=>t.show(who),send:(who,action)=>sent.push({who,action}),now:0};controller.tick(args);controller.tick({...args,now:1000});controller.close();
 assert.deepEqual(sent,[{who:id,action:{type:'begin-speech',phaseId:t.g.phaseId}}]);
});
async function httpCase(mode,enable){
 const cfg=mode===null?null:{executable:process.execPath,args:[fixture,mode],modelId:'fixture-only',startupMs:5000,synthMs:5000};
 const srv=await startServer({port:0,root,voiceConfig:cfg,narratorSelector:null});const base=`http://127.0.0.1:${srv.port}`;
 function client(screen='mobile'){let cookie='';return async(a,status=200)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;assert.equal(r.status,status);return r.json();};}
 const clients=Array.from({length:4},()=>client()), tv=client('tv');
 const act=async(i,type,x={},status=200)=>clients[i]({type,phaseId:(await clients[i]()).phaseId,...(["advance","rule-next"].includes(type)?{skipNarration:true}:{}),...x},status);
 try{
   const nicknames=['Север','Ветер','Маяк','Кедр'];for(let i=0;i<4;i++)await act(i,'join',{avatar:i+1,value:nicknames[i]});
   assert.equal((await clients[0]()).narratorSettings.nicknames,false);await act(1,'narration-nicknames',{value:true},400);await act(0,'narration-nicknames',{value:true},cfg?200:400);assert.equal((await clients[0]()).narratorSettings.nicknames,!!cfg);assert.equal((await clients[1]()).narratorSettings,undefined);
   if(enable)await act(0,'narration',{value:true});
   for(let i=0;i<4;i++)await act(i,'ready',{value:true});await act(0,'start',{scenarioId:'05'});await act(0,'rule-skip');await act(0,'narration-nicknames',{value:false},400);
   if(enable&&cfg){let state;for(let i=0;i<200;i++){state=(await clients[0]()).narratorSettings.voiceState;if(state==='ready'||state==='error')break;await wait(30);}if(mode==='ok')assert.equal(state,'ready','fixture voice must be ready before authoritative speech policy check');}
   for(let i=0;i<4;i++)await act(0,'advance');
   let v=await tv();assert.equal(v.phase,'reveal');assert.equal(v.speakerStage,'choose');
   const ids=await Promise.all(clients.map(async c=>(await c()).mine));let idx=ids.indexOf(v.activeId);const p=await clients[idx]();const card=p.me.cards.find(c=>c.categoryId==='profession');
   const expected=mode==='ok'&&enable?'announcing':'speaking';
   // Try to override trusted policy in both directions. Neither changes server decision.
   await act(idx,'reveal',{cardId:card.id,announceCard:expected!=='announcing'});v=await tv();assert.equal(v.speakerStage,expected);assert.equal(v.deadline,null);assert.equal(v.lastRevealed.card.id,card.id);
   if(expected==='announcing'){
     const q=await clients[idx]();assert.equal(q.me.canBeginSpeech,true);assert.equal(q.me.canDone,false);assert.equal(q.narration,undefined);
     const other=(idx+1)%clients.length;assert.equal((await clients[other]()).me.canBeginSpeech,false);await act(other,'begin-speech',{},400);await act(idx,'done',{},400);await act(0,'advance',{},400);
     for(let i=0;i<100&&!v.narration?.mediaId;i++){await wait(15);v=await tv();}
     assert.equal(v.narrator.cue.cueKey,'bunker.reveal.card-open');assert(v.narrator.cue.text.includes(card.text),card.text);assert(v.narrator.cue.spokenText.includes(card.spokenText||spokenProfession(card.text)),JSON.stringify({card:card.text,expected:card.spokenText||spokenProfession(card.text),actual:v.narrator.cue.spokenText}));assert(v.narrator.cue.spokenText.includes(nicknames[idx]));assert(v.narration.mediaId);const oldMedia=v.narration.mediaId;assert.equal((await fetch(base+'/tts-audio/'+oldMedia,{headers:{'X-Screen':'tv'}})).status,200);
     const before=v.phaseId;await act(idx,'begin-speech');v=await tv();assert.equal(v.speakerStage,'speaking');assert.notEqual(v.phaseId,before);assert.equal(v.activeId,q.activeId);assert.equal(v.narrator.cue,null);assert.equal(v.narration.mediaId,undefined);assert.equal((await fetch(base+'/tts-audio/'+oldMedia,{headers:{'X-Screen':'tv'}})).status,404);await clients[idx]({type:'begin-speech',phaseId:before},400);
     // A second card validates confirmed host beginning someone else's speech.
     await act(idx,'done');v=await tv();assert.equal(v.speakerStage,'choose');idx=ids.indexOf(v.activeId);
     await act(0,'advance',{confirm:true,announceCard:false});v=await tv();assert.equal(v.speakerStage,'announcing');await act(0,'advance',{confirm:true});assert.equal((await tv()).speakerStage,'speaking');
   }
 }finally{await srv.close();}
}
for(const [mode,enable] of [[null,true],['ok',false],['bad',true],['ok',true]])test(`HTTP authoritative card beat ${mode} enabled=${enable}`,{timeout:20000},()=>httpCase(mode,enable));
