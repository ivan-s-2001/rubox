import test from "node:test";
import assert from "node:assert/strict";
import {createNarrator,localOllama} from "./ai-host.mjs";
import {pathToFileURL,fileURLToPath} from "node:url";
import {join} from "node:path";
const yieldTurn=()=>new Promise(r=>setImmediate(r));
const naughty=/пизд|ху[йея]|бля|дерьм|хрен|хрень|ч[её]рт|охрен|\bмат\b/iu;
test("strict audience source; all family and adult event palettes on actual public game, no stale card during next choose; compact provider requests",async()=>{
 const root=process.env.BUNKER_AI_TEST_ROOT||fileURLToPath(new URL("./",import.meta.url));
 const {table,step}=await import(pathToFileURL(join(root,"demo.mjs")));
 for(const audience of ["family","adult"]){
   const t=table(5,{audience},7),events=[],prompts=[];
   const local=localOllama({fetcher:async(_url,options)=>{
     const req=JSON.parse(options.body),msg=req.messages;const data=JSON.parse(msg[1].content);prompts.push({event:data.event,chars:[...msg.map(x=>x.content).join("")].length,bytes:Buffer.byteLength(msg.map(x=>x.content).join("")),data,system:msg[0].content});
     return new Response(JSON.stringify({message:{content:'{"choice":0}'}}));
   }});
   const selector={label:"ollama",select:(event,signal)=>{events.push(event);return local.select(event,signal)}};
   let now=0;const n=createNarrator({enabled:true,selector,cooldownMs:0,now:()=>now+=5000});
   for(let i=0;i<350;i++){
     const v=t.show();assert.equal(v.config.audience,audience);
     n.observe(v);await yieldTurn();await yieldTurn();const cue=n.snapshot().cue;
     if(v.speakerStage==="speaking"&&v.phase==="reveal")assert.equal(cue,null);
     if(v.phase==="reveal"&&v.speakerStage==="choose")assert.notEqual(cue?.cueKey,"bunker.reveal.card");
     if(cue?.cueKey==="bunker.reveal.card")assert.equal(v.phase,"discussion");
     if(v.phase==="final")break;step(t);
   }
   assert(t.g.phase==="final");assert(events.every(e=>e.mode===audience));assert(events.every(e=>e.quips.length>=1&&e.quips.length<=3));
   assert(events.every(e=>!e.fact.includes("номер")));assert(prompts.every(p=>p.data.mode===audience&&p.data.cueKey.startsWith("bunker.")));
   if(audience==="family"){assert(events.every(e=>e.quips.every(q=>!naughty.test(q))));assert(prompts.every(p=>p.system.includes("строго без мата")));}
   else {assert(events.some(e=>e.quips.some(q=>naughty.test(q))));assert(prompts.every(p=>p.system.includes("18+")));}
   for(const p of prompts){const text=JSON.stringify(p.data);assert(!text.includes("Участник 1"));assert(!text.includes("speaker-seat"));assert(!text.includes("eliminated-seat"));assert(p.chars<1200);}
   const rows=prompts.reduce((a,p)=>{a[p.event]=Math.max(a[p.event]||0,p.chars);return a;},{});
   console.log(audience,events.length+" events; input chars "+Math.min(...prompts.map(p=>p.chars))+"–"+Math.max(...prompts.map(p=>p.chars))+", UTF-8 bytes "+Math.min(...prompts.map(p=>p.bytes))+"–"+Math.max(...prompts.map(p=>p.bytes))+"; by scene "+JSON.stringify(rows));
   n.close();
 }
});
test("top-level audience ignored; omitted invalid mode falls back to family",()=>{
 for(const config of [undefined,{}, {audience:"anything"}]){
 const n=createNarrator({enabled:true});
 n.observe({phase:"intro",gameId:"one",phaseId:"p1",introBeat:"catastrophe",audience:"adult",config,players:[]});
 assert(!naughty.test(n.snapshot().cue.text));n.close();
 }
});
test("ability, all-ready, runoff and elimination mode banks; family stays clean and private targets omitted",async()=>{
 for(const audience of ["family","adult"]){
  const events=[];let now=0;
  const n=createNarrator({enabled:true,selector:{label:"ollama",select:e=>{events.push(e);return 0;}},cooldownMs:0,now:()=>now+=5000});
  const base={gameId:"one",round:2,rounds:5,capacity:3,config:{audience},players:[{id:"private-id",name:"Непубличное имя",alive:true,revealed:[]}],eligible:2,submitted:0,hasVote:true};
  const go=async x=>{n.observe({...base,...x});await yieldTurn();};
  await go({phase:"discussion",phaseId:"p1"});
  await go({phase:"discussion",phaseId:"p2",lastAbility:{id:"ability1",kind:"peekOther",round:2,targetId:"SECRET_TARGET"}});
  await go({phase:"discussion",phaseId:"p2",lastAbility:{id:"ability1",kind:"peekOther",round:2,targetId:"SECRET_TARGET"},submitted:2});
  await go({phase:"defense",phaseId:"p3"});
  assert.equal(n.snapshot().cue,null);
  await go({phase:"runoff",phaseId:"p4",ballot:2});
  await go({phase:"elimination",phaseId:"p5",result:{eliminatedId:"private-id",method:"draw",counts:{"private-id":2,second:2}}});
  assert.deepEqual(events.map(x=>x.kind),["discussion","ability","ready","runoff","elimination"]);
  assert(events.every(e=>e.mode===audience));assert(!JSON.stringify(events).includes("SECRET_TARGET"));assert(!JSON.stringify(events).includes("Непубличное имя"));assert(!JSON.stringify(events).includes("private-id"));
  assert.equal(events.at(-1).fields["decision-method"],"draw");
  if(audience==="family")assert(events.every(e=>e.quips.every(q=>!naughty.test(q))));
  else assert(events.some(e=>e.quips.some(q=>naughty.test(q))));
  n.close();
 }
});

// An actual public special event ID is a playback binding, not model context.
test("new special-card titles and public event IDs; future discovery not spoken as current",async()=>{
 const {createNarrator}=await import("./ai-host.mjs");const {abilityMeta}=await import("./ability-catalog.ts");let input;const q=createNarrator({enabled:true,cooldownMs:0,selector:{label:"ollama",select:async e=>{input=e;return 0;}}});
 const base={gameId:"semantic-power",phase:"discussion",phaseId:"discussion1",round:1,rounds:5,players:[{id:"a",alive:true,revealed:[]}],config:{audience:"family"},eligible:1,submitted:0};q.observe(base);await new Promise(r=>setTimeout(r,5));
 for(const [kind,m] of Object.entries(abilityMeta)){const id="semantic-power:ability:"+kind;q.observe({...base,lastAbility:{id,kind,round:1}});await new Promise(r=>setTimeout(r,5));const cue=q.snapshot().cue;assert.equal(cue.publicEventId,id);assert(cue.spokenText.includes(m.title));assert.equal(input.fields["ability-kind"],kind);}
 q.observe({...base,phase:"round",phaseId:"round1",discoveryEntries:[{round:1,text:"Текущий отчёт"},{round:5,text:"Будущий отчёт"}],discoveries:["Текущий отчёт","Будущий отчёт"]});await new Promise(r=>setTimeout(r,5));assert(q.snapshot().cue.spokenText.includes("Текущий отчёт"));assert(!q.snapshot().cue.spokenText.includes("Будущий отчёт"));q.close();
});
