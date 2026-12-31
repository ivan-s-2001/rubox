import test from "node:test";
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {fileURLToPath,pathToFileURL} from "node:url";
import {join} from "node:path";
import {createNarrator,cloudflareHost} from "./ai-host.mjs";
import {PHRASES,ADULT_EXTRA,paletteFor,contextualPhrases} from "./voice-phrases.mjs";
import {familyTextAllowed} from "./audience.mjs";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
const root=process.env.BUNKER_AI_TEST_ROOT??fileURLToPath(new URL(".",import.meta.url));
test("12 frequent cue banks: 30 unique family variants each, distinct adult additions, profanity guard",()=>{
 assert.equal(Object.keys(PHRASES).length,12);
 for(const [key,bank] of Object.entries(PHRASES)){
  assert(bank.length>=30,key);assert.equal(new Set(bank).size,bank.length,key);assert(bank.every(familyTextAllowed),key);
  const adult=paletteFor(key,"adult");assert(adult.length>bank.length,key);assert(ADULT_EXTRA[key].length>=4,key);
 }
 assert(contextualPhrases({category:"occupation",fields:{"revealed-card":"Врач-терапевт"}})[0].includes("медицинским"));
});
const turn=(i,gameId="room-A")=>({gameId,phase:"reveal",phaseId:"turn"+i,round:Math.floor(i/16)+1,rounds:5,speakerStage:"choose",activeId:"p"+i,players:[{id:"p"+i,name:"Лунный Кот",alive:true,revealed:[]}],config:{audience:"family"}});
test("30 unique turns, instant no model, poll stability, isolated rooms reset",()=>{
 const a=createNarrator({enabled:true,cooldownMs:0}),used=new Set();
 const start=performance.now();
 for(let i=0;i<30;i++){const v=turn(i);a.observe(v);const c=a.snapshot().cue;assert(c);assert(!used.has(c.text));used.add(c.text);a.observe(v);assert.equal(a.snapshot().cue.id,c.id);}
 const elapsed=performance.now()-start;console.log("30 immediate selections (incl. assertions/poll): "+elapsed.toFixed(2)+" ms");
 const b=createNarrator({enabled:true,cooldownMs:0});b.observe(turn(0));const first=b.snapshot().cue.text;
 a.observe({phase:"lobby"});a.observe(turn(0));assert.equal(a.snapshot().cue.text,first);a.close();b.close();
});
test("announcement reads actual visible profession/value, contextual tag, silence when speech begins; local names opt-in and sanitized",()=>{
 const a=createNarrator({enabled:true,cooldownMs:0});assert.equal(a.snapshot().nicknames,false);assert.throws(()=>a.setNicknames(true,false));
 let v=turn(0),card={id:"card",title:"Профессия",categoryId:"profession",text:"Врач-терапевт",revealed:true};
 const shown={...v,phaseId:"open",speakerStage:"announcing",players:[{...v.players[0],revealed:[card]}],lastRevealed:{playerId:"p0",card}};
 a.observe(shown);let c=a.snapshot().cue;assert.equal(c.cueKey,"bunker.reveal.card-open");assert(c.spokenText.includes(card.text));assert(/медицинск|организаци|оборудован/.test(c.spokenText));assert(!c.spokenText.includes("Лунный Кот"));
 a.observe({...shown,phaseId:"speak",speakerStage:"speaking"});assert.equal(a.snapshot().cue,null);
 a.setNicknames(true,true);a.observe(turn(1));assert(a.snapshot().cue.spokenText.includes("Лунный Кот"));
 a.observe({...turn(2),players:[{id:"p2",name:"Пиздец",alive:true,revealed:[]}]});assert(!a.snapshot().cue.spokenText.includes("Пиздец"));
 a.close();
});
test("opt-in nickname never enters actual cloud request contract (mocked network)",async()=>{
 const d=mkdtempSync(join(tmpdir(),"voice-variety-"));let payload="";
 try{
  const c=cloudflareHost({accountId:"a".repeat(32),apiToken:"fake-token-only",consent:true,freeTierConfirmed:true,budgetPath:join(d,"budget"),fetcher:async(_url,options)=>{payload=options.body;return new Response(JSON.stringify({choices:[{message:{content:'{"choice":0}'}}]}));}});
  const a=createNarrator({enabled:true,nicknames:true,selector:c});a.observe(turn(0));await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
  assert(payload&&!payload.includes("Лунный Кот"));assert(a.snapshot().cue.spokenText.includes("Лунный Кот"));a.close();
 }finally{rmSync(d,{recursive:true,force:true});}
});
test("complete actual 5/16 games offline, no voice while player speaking and no adjacent repeated line",async()=>{
 const {table,step}=await import(pathToFileURL(join(root,"demo.mjs")));
 for(const audience of ["family","adult"])for(const n of [5,16]){
  const t=table(n,{audience},42),a=createNarrator({enabled:true,cooldownMs:0});let last="",count=0,prevId="";
  for(let i=0;i<500;i++){const v=t.show();a.observe(v);const cue=a.snapshot().cue;
   if(v.phase==="reveal"&&v.speakerStage==="speaking")assert.equal(cue,null);
   if(cue&&cue.id!==prevId){assert.notEqual(cue.text,last);last=cue.text;prevId=cue.id;count++;}
   if(v.phase==="final")break;step(t);
  }
  assert.equal(t.g.phase,"final");console.log(n,audience,count,"offline cues");a.close();
 }
});
