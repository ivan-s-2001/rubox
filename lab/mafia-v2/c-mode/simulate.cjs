"use strict";
const C=require("./engine.cjs"),P=require("./policies.cjs"),assert=require("node:assert/strict");
const roster=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const policies=["random","focus","spread","react","risk","timeout","hold"];
const runs=Number(process.argv[2]||25),which=process.argv[3]||"baseline";
const experiments=which==="slots"?[{variant:"supply",equalSlots:false,asymmetric:false},{variant:"supply",equalSlots:true,asymmetric:false}]:which==="asym"?[{variant:"supply",equalSlots:true,asymmetric:false},{variant:"supply",equalSlots:true,asymmetric:true}]:Object.keys(C.VARIANTS).map(variant=>({variant,equalSlots:true,asymmetric:false}));
for(const config of experiments)for(let n=4;n<=10;n++)for(const policy of policies){
 const stat={...config,n,policy,runs:runs*2,wins:0,losses:0,cityWins:0,syndicateWins:0,smallWins:0,largeWins:0,rounds:0,seconds:0,comebacks:0,down2:0,deadRounds:0,tiePriority:0,acted:0,useful:0,starved:0,specialRequests:0,specialEffects:0,requested:0,allocated:0};
 for(let seed=0;seed<runs;seed++)for(const swap of [false,true]){
  const side=swap?"syndicate":"city",opponent=side==="city"?"syndicate":"city";
  const start=1000+seed*1000,salt=":"+seed;let s=C.init(roster(n),seed+32,start,{...config,swapTeams:swap,specialBudget:2,skillMode:"composite"}),steps=0;
  while(s.phase!=="complete"&&steps++<25){
   if(s.phase==="plan")for(const p of s.players){const action=P.choose(C.view(s,p.id),p.team===side?policy:"react",salt);if(action)s=C.act(s,p.id,action.action,action.payload,s.startedAt+1);}
   s=C.tick(s,s.deadline);
  }
  assert.equal(s.phase,"complete","hang");assert.ok(["city","syndicate"].includes(s.winner.team));stat[s.winner.team+"Wins"]++;if(s.winner.team===side)stat.wins++;else stat.losses++;
  if(n%2){const size=s.players.filter(p=>p.team===s.winner.team).length;if(size*2<n)stat.smallWins++;else stat.largeWins++;}
  stat.rounds+=s.journal.length;stat.seconds+=(s.startedAt-start)/1000;
  if(s.winner.reason.startsWith("Заранее"))stat.tiePriority++;
  const loser=s.winner.team==="city"?"syndicate":"city";
  if(s.journal.some((r,i)=>i<s.journal.length-1&&r.score[s.winner.team]+2<=r.score[loser]))stat.comebacks++;
  if(s.journal.some(r=>Math.abs(r.score.city-r.score.syndicate)>=2))stat.down2++;
  for(const r of s.journal){const m=r.metrics;if(m.noMovement)stat.deadRounds++;for(const k of ["acted","useful","starved","specialRequests","specialEffects","requested","allocated"])stat[k]+=m[k];}
 }
 console.log(JSON.stringify(stat));
}
