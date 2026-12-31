import test from "node:test";import assert from "node:assert/strict";import {eventSfx,sceneAudio} from "./public/audio-mixer.js";import {AUDIO_MANIFEST} from "./public/audio-manifest.js";
const old={gameId:"game",phase:"reveal",phaseId:"choose",speakerStage:"choose",activeId:"p"};
test("distinct category sounds only once on actual reveal and optional announcing→speech does not replay",()=>{
 const categories=["profession","biology","health","hobby","inventory","fact"];
 for(const c of categories){const v={...old,phaseId:"open",speakerStage:"announcing",lastRevealed:{playerId:"p",card:{id:"x",categoryId:c,revealed:true}}};assert.equal(eventSfx(old,v),c);assert.equal(eventSfx(v,{...v,phaseId:"speech",speakerStage:"speaking"}),null);assert.equal(eventSfx(v,v),null);assert.equal(eventSfx(old,{...v,lastRevealed:{...v.lastRevealed,playerId:"other"}}),null);assert.equal(eventSfx(old,{...v,speakerStage:"speaking"}),c);assert(AUDIO_MANIFEST.sfx.includes(c));}
 assert.equal(new Set(categories.map(c=>eventSfx(old,{...old,phaseId:"open",speakerStage:"announcing",lastRevealed:{playerId:"p",card:{categoryId:c,revealed:true}}}))).size,6);
});
test("safe public ability cues only from actual displayed event receipt, public vote transition priority",()=>{
 const d={gameId:"g",phase:"discussion",phaseId:"d",eligible:5,submitted:2};
 for(const [op,key] of Object.entries({reveal:"ability-reveal",peek:"ability-private",reserve:"ability-private",reroll:"ability-change",swap:"ability-change",voteBoost:"ability-vote",voteShield:"ability-vote",voteDeflect:"ability-vote",voteCancelBoost:"ability-vote",voteBanBoost:"ability-vote",discover:"ability-reveal"}))assert.equal(eventSfx(d,d,{id:"e",effectKind:op}),key);
 assert.equal(eventSfx(d,{...d,lastAbility:{id:"never-displayed",effectKind:"peek"}}),null);
 assert.equal(eventSfx(d,{...d,submitted:5}),"ready");assert.equal(eventSfx(d,{...d,phase:"vote",phaseId:"v"},{effectKind:"peek"}),"vote");assert.equal(eventSfx({...d,phase:"vote"},{...d,phase:"elimination",phaseId:"e"},{effectKind:"swap"}),"ballot-close");assert.equal(eventSfx(d,{...d,phase:"defense",phaseId:"def"},{effectKind:"reveal"}),null);assert.equal(eventSfx(d,{...d,paused:true},{effectKind:"reveal"}),null);assert(!AUDIO_MANIFEST.sfx.includes("ability-denied"));
});

test('public all-ready edge is exactly once; initial refresh/identical or invalid state never replay',()=>{
 const d={gameId:'g',phase:'discussion',phaseId:'d',eligible:16,submitted:15},ready={...d,submitted:16};
 assert.equal(eventSfx(d,ready),'ready');assert.equal(eventSfx(ready,ready),null);assert.equal(eventSfx(null,ready),null);assert.equal(eventSfx(ready,{...ready,paused:true}),null);assert.equal(eventSfx(d,{...d,eligible:0,submitted:0}),null);assert.equal(eventSfx(d,{...ready,phase:'defense'}),null);
 // A real new readiness cycle after a committed action may be celebrated again.
 assert.equal(eventSfx({...ready,submitted:0},ready),'ready');
});
test('new category groups have closest physical foley, not a generic dossier collapse',()=>{
 const old={gameId:'g',phase:'reveal',phaseId:'c',activeId:'p',speakerStage:'choose'};
 for(const [categoryId,want] of Object.entries({body:'biology',skill:'hobby',phobia:'fact',personality:'dossier'})){
  const v={...old,phaseId:'open',speakerStage:'announcing',lastRevealed:{playerId:'p',card:{id:'x',categoryId,revealed:true}}};
  assert.equal(eventSfx(old,v),want);assert(AUDIO_MANIFEST.sfx.includes(want));
  assert.equal(eventSfx(v,{...v,phaseId:'speech',speakerStage:'speaking'}),null);
 }
});
