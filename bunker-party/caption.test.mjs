import test from "node:test";
import assert from "node:assert/strict";
import {createNarrator} from "./ai-host.mjs";
const v=(over={})=>({gameId:"one",phase:"discussion",phaseId:"same",round:2,rounds:5,capacity:2,players:[{id:"p1",name:"Тест",alive:true,revealed:[]}],config:{audience:"family"},eligible:4,submitted:0,hasVote:true,...over});
test("unavailable voice immediately completes but preserves visual caption before GET",()=>{
 let n;const seen=[];n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,onCue:c=>{seen.push(c);n.completeCue(c.id,{retainCaption:true});}});
 n.observe(v({phase:"intro",phaseId:"cat",introBeat:"catastrophe",scenario:{title:"Сценарий",description:"Тестовое описание."}}));const c=n.snapshot().cue;
 assert(c);assert.equal(c.cueKey,"bunker.intro.catastrophe");assert(c.spokenText.includes("Тестовое описание"));
 assert(!n.completeCue(c.id,{retainCaption:true}));n.observe(v({phase:"discussion",phaseId:"d"}));assert.equal(n.snapshot().cue.cueKey,"bunker.discussion.open");
 n.close();
});
test("retained caption never blocks later same-shot ability and readiness",()=>{
 let n;n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,onCue:c=>n.completeCue(c.id,{retainCaption:true})});
 n.observe(v());const first=n.snapshot().cue;
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2}}));assert.equal(n.snapshot().cue.cueKey,"bunker.ability.used");assert.notEqual(n.snapshot().cue.id,first.id);
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2},submitted:4}));assert.equal(n.snapshot().cue.cueKey,"bunker.discussion.ready");
 n.observe(v({phase:"reveal",phaseId:"speaking",speakerStage:"speaking"}));assert.equal(n.snapshot().cue,null);n.close();
});
test("voice completion with retained caption drains queued active events first",()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});n.observe(v());const first=n.snapshot().cue;
 n.observe(v({lastAbility:{id:"a1",kind:"revealOwn",round:2}}));assert.equal(n.snapshot().cue.id,first.id);
 n.completeCue(first.id,{retainCaption:true});const next=n.snapshot().cue;assert.equal(next.cueKey,"bunker.ability.used");
 n.completeCue(next.id,{retainCaption:true});assert.equal(n.snapshot().cue.id,next.id);n.close();
});
