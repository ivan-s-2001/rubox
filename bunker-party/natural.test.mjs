import test from "node:test";
import assert from "node:assert/strict";
import {createNarrator} from "./ai-host.mjs";
import {familyTextAllowed} from "./audience.mjs";
import {table,step} from "./demo.mjs";
const v=(over={})=>({gameId:"one",phase:"discussion",phaseId:"same",round:2,rounds:5,capacity:2,players:[{id:"p1",name:"Лунный Кот",alive:true,revealed:[]}],config:{audience:"family"},eligible:4,submitted:0,hasVote:true,...over});
test("same-shot discussion/ability/all-ready do not cut audio; exact acknowledgement drains priority order",()=>{
 const cues=[],clears=[];const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,onCue:x=>cues.push(x.id),onClear:()=>clears.push("clear")});
 n.observe(v());const first=n.snapshot().cue;assert.equal(first.cueKey,"bunker.discussion.open");
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2}}));
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2},submitted:4}));
 assert.equal(n.snapshot().cue.id,first.id);assert.equal(clears.length,0);assert.equal(cues.length,1);
 assert.equal(n.completeCue("wrong"),false);assert.equal(n.completeCue(first.id),true);
 const second=n.snapshot().cue;assert.equal(second.cueKey,"bunker.ability.used");assert.equal(clears.length,1);
 assert.equal(n.completeCue(first.id),false);assert.equal(n.completeCue(second.id),true);
 const third=n.snapshot().cue;assert.equal(third.cueKey,"bunker.discussion.ready");assert(n.completeCue(third.id));assert.equal(n.snapshot().cue,null);assert.equal(clears.length,3);n.close();
});
test("explicit scene change or player speech cancels active and discards queued stale comments",()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});
 n.observe(v());const first=n.snapshot().cue;
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2}}));
 n.observe(v({phase:"vote",phaseId:"vote"}));assert.equal(n.snapshot().cue.cueKey,"bunker.vote.open");
 assert(!n.completeCue(first.id));n.completeCue(n.snapshot().cue.id);assert.equal(n.snapshot().cue,null);
 n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});
test("natural card readout exact value, no duplicate prefix, optional quoted nickname, old fallback retained",()=>{
 const n=createNarrator({enabled:true,natural:true,nicknames:true,cooldownMs:0}),card={id:"card",title:"Профессия",categoryId:"profession",text:"Инженер-механик",revealed:true};
 n.observe(v({phase:"reveal",phaseId:"open",speakerStage:"announcing",activeId:"p1",players:[{id:"p1",name:"Лунный Кот",alive:true,revealed:[card]}],lastRevealed:{playerId:"p1",card}}));
 const c=n.snapshot().cue;assert.match(c.spokenText,/Досье игрока «Лунный Кот»\. Профессия — Инженер-механик/);assert(!c.spokenText.includes("Характеристика:"));assert(c.fallbackText.includes("Характеристика: Профессия."));assert(!c.fallbackText.includes("Лунный Кот"));assert(familyTextAllowed(c.spokenText));
 n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});
test("actual 5/16-player games both modes, completion ack no interruption, full public facts and clean family speech",()=>{
 for(const size of [5,16])for(const audience of ["family","adult"]){
  const t=table(size,{audience},42),n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});let cues=0;
  for(let i=0;i<500;i++){
   const p=t.show();n.observe(p);const c=n.snapshot().cue;
   if(p.phase==="reveal"&&p.speakerStage==="speaking")assert.equal(c,null);
   if(c){assert(c.spokenText);assert(c.fallbackText);if(audience==="family")assert(familyTextAllowed(c.spokenText));if(p.phase==="intro"&&p.introBeat==="catastrophe")assert(c.spokenText.includes(p.scenario.description));if(p.phase==="intro"&&p.introBeat==="shelter")assert(c.spokenText.includes("Изоляция")&&c.spokenText.includes("Еда на всех"));n.completeCue(c.id);cues++;}
   if(p.phase==="final")break;
   if(t.g.phase==="reveal"&&t.g.speakerStage==="choose"){
      const own=t.show(t.g.activeId).me,card=own.cards.find(c=>!c.revealed&&(t.g.round!==1||c.categoryId==="profession"));
      t.send(t.g.activeId,"reveal",{cardId:card.id,announceCard:true});
   }else step(t);
  }
  assert.equal(t.g.phase,"final");console.log("natural",size,audience,cues,"completed cues");n.close();
 }
});
test("completion-driven production skips redundant turn speech, then speaks actual card before player",()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});
 n.observe(v({phase:"reveal",phaseId:"choose",speakerStage:"choose",activeId:"p1"}));assert.equal(n.snapshot().cue,null);
 const card={id:"card",title:"Профессия",categoryId:"profession",text:"Диджей",revealed:true};
 n.observe(v({phase:"reveal",phaseId:"open",speakerStage:"announcing",activeId:"p1",players:[{id:"p1",alive:true,revealed:[card]}],lastRevealed:{playerId:"p1",card}}));assert.match(n.snapshot().cue.spokenText,/Диджей/);
 n.completeCue(n.snapshot().cue.id);n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});
