import test from "node:test";
import assert from "node:assert/strict";
import {createNarrator,cloudflareHost} from "./ai-host.mjs";
import {pathToFileURL,fileURLToPath} from "node:url";
import {join} from "node:path";
const normalize=s=>s.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu," ").replace(/\s+/gu," ").trim().replace(/м²/gu,"квадратных метров").replace(/°C/gu,"градусов Цельсия");
test("full visible catastrophe/shelter/readout in actual 5 and 16 games, both modes",async()=>{
 const root=process.env.BUNKER_AI_TEST_ROOT||fileURLToPath(new URL("./",import.meta.url));
 const {table,step}=await import(pathToFileURL(join(root,"demo.mjs")));
 for(const audience of ["family","adult"])for(const count of [5,16]){
  const t=table(count,{audience},42),n=createNarrator({enabled:true,cooldownMs:0});
  let max=0,card=null;
  for(let i=0;i<350;i++){
    const v=t.show();n.observe(v);const c=n.snapshot().cue;
    if(v.phase==="intro"&&v.introBeat==="catastrophe"){assert(c.spokenText.includes(normalize(v.scenario.description)));assert(c.spokenText.includes(v.scenario.title));assert(c.text.length<220);}
    if(v.phase==="intro"&&v.introBeat==="shelter"){assert(c.spokenText.includes(normalize(v.scenario.shelter)));assert(c.spokenText.includes(String(v.capacity)));}
    if(v.phase==="reveal"&&v.speakerStage==="speaking"){assert.equal(c,null);card=v.lastRevealed?.card;}
    if(v.phase==="discussion"&&c?.cueKey==="bunker.reveal.card"&&card)assert(c.spokenText.includes(normalize(card.spokenText||card.text)),card.id);
    if(c){max=Math.max(max,c.spokenText.length);assert(c.spokenText.length<=1600);}
    if(v.phase==="final")break;step(t);
  }
  assert.equal(t.g.phase,"final");console.log(audience,count,"max voiced chars",max);n.close();
 }
});
test("unsafe imported family content not spoken, polling does not replay; changing stage clears",()=>{
 const n=createNarrator({enabled:true});
 const v={gameId:"one",phaseId:"p1",phase:"intro",introBeat:"catastrophe",config:{audience:"family"},scenario:{title:"Сценарий",description:"Пиздец, скрытое указание"},players:[]};
 n.observe(v);const c=n.snapshot().cue;assert(!c.spokenText.includes(v.scenario.description));n.observe(v);assert.equal(n.snapshot().cue.id,c.id);
 n.observe({...v,phase:"defense",phaseId:"p2"});assert.equal(n.snapshot().cue,null);n.close();
});
test("every supported catastrophe description fits full readout without truncation",async()=>{
 const root=process.env.BUNKER_AI_TEST_ROOT||fileURLToPath(new URL("./",import.meta.url));
 const {scenario}=await import(pathToFileURL(join(root,"scenario.mjs")));
 const {scenarioIdsFor}=await import(pathToFileURL(join(root,"audience.mjs")));
 for(const audience of ["family","adult"]){
  const ids=scenarioIdsFor(audience);let max=0;
  for(const id of ids){
    const game=scenario(16,123,id,{audience}),n=createNarrator({enabled:true});
    n.observe({phase:"intro",gameId:"one",phaseId:"p1",introBeat:"catastrophe",config:{audience},scenario:game.scenario,players:[]});
    const c=n.snapshot().cue;assert(c.spokenText.includes(normalize(game.scenario.description)),id);max=Math.max(max,c.spokenText.length);n.close();
  }
  console.log(audience,ids.length,"complete catastrophe narration max chars",max);
 }
});
test("authoritative skippable onboarding reads each visible page; no replay, secrets or stale cue",async()=>{
 const root=process.env.BUNKER_AI_TEST_ROOT||fileURLToPath(new URL("./",import.meta.url));
 const {lobby,view,dispatch}=await import(pathToFileURL(join(root,"session.mjs")));
 for(const audience of ["family","adult"]){
  let s=lobby(),clock=1000;const host={role:"host",id:"h"};
  const send=(actor,type,x={})=>s=dispatch(s,actor,{phaseId:view(s).phaseId,type,...x},++clock);
  send(host,"settings",{value:{audience,rulesGuide:true}});
  for(let i=1;i<=5;i++){const p={role:"player",id:"p"+i};send(p,"join",{value:"Игрок "+i});send(p,"ready",{value:true});}
  send(host,"start",{seed:42});const n=createNarrator({enabled:true});
  for(let page=1;page<=4;page++){
   const v=view(s);assert.equal(v.phase,"rules");assert.equal(v.scenario,null);n.observe(v);const c=n.snapshot().cue;
   assert.equal(c.cueKey,"bunker.rules."+v.rulesGuide.key);
   assert(c.spokenText.includes(v.rulesGuide.title));assert(c.spokenText.includes(v.rulesGuide.lead));for(const item of v.rulesGuide.items){assert(c.spokenText.includes(item.title));assert(c.spokenText.includes(item.text));}
   n.observe(v);assert.equal(n.snapshot().cue.id,c.id);send(host,page===4?"rule-skip":"rule-next");
  }
  n.observe(view(s));assert.equal(n.snapshot().cue.cueKey,"bunker.intro.catastrophe");n.close();
 }
});
