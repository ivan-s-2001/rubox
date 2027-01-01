import test from "node:test";
import assert from "node:assert/strict";
import {createBotController} from "./bot-controller.mjs";
import {pathToFileURL,fileURLToPath} from "node:url";
import {join} from "node:path";
const root=process.env.BUNKER_BOT_TEST_ROOT||fileURLToPath(new URL("./",import.meta.url));
test("normal full game 1 human + 3/4/15 bots; no host actions/read private human data",async()=>{
 const {lobby,view,dispatch}=await import(pathToFileURL(join(root,"session.mjs")));
 for(const n of [4,5,16])for(const audience of ["family","adult"]){
  const host={role:"host",id:"h"};let s=lobby(),now=1000,botCalls=0,stale=0,failed=0;
  const send=(actor,type,x={})=>s=dispatch(s,actor,{phaseId:view(s).phaseId,type,...x},now);
  send(host,"settings",{value:{audience,rulesGuide:true,storyMode:false}});
  for(let i=0;i<n;i++){const id=i===0?"human":"bot-"+i,p={role:"player",id};send(p,"join",{value:i===0?"Человек":"Бот "+i});if(i)s.roster.at(-1).bot=true;send(p,"ready",{value:true});}
  send(host,"start",{seed:42});const b=createBotController({fast:true});
  const botActions=new Set();
  for(let i=0;i<5000;i++){
   now+=150;let v=view(s);
   if(v.phase==="final")break;
   b.tick({publicView:()=>view(s),viewFor:id=>{assert(id.startsWith("bot-"));return view(s,id)},send:(id,a,at)=>{assert(id.startsWith("bot-"));assert(!["advance","start","tick","pause","resume","rule-next","rule-skip"].includes(a.type));if(a.phaseId!==view(s).phaseId)stale++;const prior=s;try{s=dispatch(s,{role:"player",id},a,at);}catch(error){failed++;throw error;}assert.notEqual(s,prior);botCalls++;botActions.add(a.type);},now});
   v=view(s);if(v.phase==="final")break;
   const h=view(s,"human"),me=h.me;
   if(v.phase==="rules"){send(host,"rule-next");continue;}
   if(v.phase==="reveal"){
    if(me.canReveal){const c=me.cards.find(x=>!x.revealed&&(v.round!==1||x.categoryId==="profession"));send({role:"player",id:"human"},"reveal",{cardId:c.id});}
    else if(me.canDone)send({role:"player",id:"human"},"done");
   }else if(v.phase==="discussion"){
    if(me.canReady&&!v.players.find(p=>p.id==="human").ready)send({role:"player",id:"human"},"ready",{value:true});
    else if(v.eligible>0&&v.submitted===v.eligible)send(host,"advance");
   }else if(["vote","runoff"].includes(v.phase)){
    if(me.canVote)send({role:"player",id:"human"},"vote",{targetId:v.candidates.find(x=>x!=="human")});
    else if(v.deadline&&now>=v.deadline)send(host,"tick");
   }else if(v.phase==="threat"){
    if(me.canAdvise)send({role:"player",id:"human"},"advice",{value:"Соберём запасы"});
    else if(v.submitted===v.eligible)send(host,"advance");
   }else send(host,"advance");
  }
  assert.equal(view(s).phase,"final",n+" "+audience);assert.equal(view(s).survivors.length,Math.floor(n/2));assert.equal(stale,0);assert.equal(failed,0);assert(botCalls>10);if(n===16)assert(botActions.has("ability")&&botActions.has("ask")&&botActions.has("forecast"));assert(botActions.has("reveal")&&botActions.has("done")&&botActions.has("vote")&&botActions.has("advice"));b.close();
  console.log(n,"total",audience,botCalls,"bot actions", [...botActions].join(","));
 }
});
test("stale phase, pause, closed and non-bot never emit",()=>{
 const b=createBotController({fast:true});let v={phase:"reveal",phaseId:"old",roster:[{id:"bot-1",bot:true},{id:"human"}]};let sends=0;
 const input=now=>({now,publicView:()=>v,viewFor:id=>{assert.equal(id,"bot-1");return {...v,me:{id,canDone:true}}},send:()=>sends++});
 b.tick(input(0));v={...v,phaseId:"new",paused:true};b.tick(input(9999));assert.equal(sends,0);v={...v,paused:false};b.tick(input(10000));assert.equal(sends,0);b.tick(input(20000));assert.equal(sends,1);b.close();b.tick(input(30000));assert.equal(sends,1);
});
test("bots ready in lobby after configuration reset; humans never auto-ready",()=>{
 const b=createBotController({fast:true});let v={phase:"lobby",phaseId:"l1",roster:[{id:"b",bot:true,ready:false},{id:"human",ready:false}]};let calls=0;
 const inp=now=>({now,publicView:()=>v,viewFor:()=>assert.fail("no private lobby read"),send:(id,a)=>{assert.equal(id,"b");assert.equal(a.type,"ready");calls++;v.roster[0].ready=true;}});
 b.tick(inp(0));b.tick(inp(1000));assert.equal(calls,1);assert.equal(v.roster[1].ready,false);
 v={...v,phaseId:"l2"};v.roster[0].ready=false;b.tick(inp(2000));b.tick(inp(3000));assert.equal(calls,2);b.close();
});
test("new multiple-ability projection selects an available own abilityId and excludes queued",()=>{
 const id=Array.from({length:20},(_,i)=>"bot-"+i);
 const b=createBotController({fast:true,maxPerTick:16});let actions=[];
 const v={phase:"discussion",phaseId:"p",round:3,roster:id.map(x=>({id:x,bot:true})),players:id.map(x=>({id:x,alive:true,ready:false}))};
 const input=now=>({now,publicView:()=>v,viewFor:bot=>({...v,me:{id:bot,alive:true,canReady:true,abilities:[{id:"old",used:true,canUse:true,options:[{}]},{id:"queued",pending:true,canUse:true,options:[{}]},{id:"fresh",timing:"now",canUse:true,options:[{targetId:bot,categoryId:"health",cardId:"legal-id",privateValue:"ignored"}]}]}}),send:(bot,a)=>actions.push({bot,a})});
 b.tick(input(0));b.tick(input(5000));const selected=actions.filter(x=>x.a.type==="ability");
 assert(selected.length>0);assert(selected.every(x=>x.a.abilityId==="fresh"&&x.a.targetId===x.bot&&x.a.cardId==="legal-id"&&x.a.privateValue===undefined&&x.a.confirm===true));b.close();
});
test("ability reset within same discussion phase re-readies bots",()=>{
 const b=createBotController({fast:true});let v={phase:"discussion",phaseId:"same",round:3,roster:[{id:"b",bot:true}],players:[{id:"b",alive:true,ready:false}]};let calls=0;
 const inp=now=>({now,publicView:()=>v,viewFor:id=>({...v,me:{id,alive:true,canReady:true,cards:[]}}),send:(id,a)=>{assert.equal(id,"b");assert.equal(a.type,"ready");calls++;v.players[0].ready=true;}});
 b.tick(inp(0));b.tick(inp(1000));assert.equal(calls,1);
 v.players[0].ready=false; // power clears readiness, but phaseId remains same
 b.tick(inp(2000));b.tick(inp(3000));assert.equal(calls,2);b.close();
});

test("do not project private hands for host-only scenes, silent listeners or submitted ballots",()=>{
 const b=createBotController({fast:true});const ids=Array.from({length:15},(_,i)=>'b'+i);
 const roster=ids.map(id=>({id,bot:true}));let reads=[],sent=[];
 let v={phase:'intro',phaseId:'intro',roster,players:ids.map(id=>({id,alive:true}))};
 const tick=now=>b.tick({now,publicView:()=>v,viewFor:id=>{reads.push(id);return {...v,me:{id,canReveal:true,cards:[{id:'p',categoryId:'profession'}]}}},send:(id,a)=>sent.push([id,a])});
 tick(0);assert.deepEqual(reads,[]);
 v={...v,phase:'reveal',phaseId:'choose',activeId:ids[3],speakerStage:'choose',round:1};tick(1000);
 assert.deepEqual(reads,[ids[3]]);tick(2000);assert.deepEqual(sent.map(x=>x[0]),[ids[3]]);
 reads=[];v={...v,phase:'vote',phaseId:'vote',players:ids.map((id,i)=>({id,alive:true,ballotState:i<14?'submitted':'pending'}))};
 tick(3000);assert.deepEqual(reads,[ids[14]]);
 b.close();
});
