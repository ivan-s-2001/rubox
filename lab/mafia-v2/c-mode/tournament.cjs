"use strict";
const C=require("./engine.cjs"),P=require("./policies.cjs");
const nRuns=Number(process.argv[2]||10),strategies=["random","focus","spread","react","risk","timeout","counter"];
const players=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
for(const n of [4,5,7,10])for(const a of strategies)for(const b of strategies){
 let wins=0,comeback=0,ties=0,rounds=0,nMatches=0;
 for(let seed=0;seed<nRuns;seed++)for(const swap of [false,true]){
  const side=swap?"syndicate":"city",start=1+seed*1000;let s=C.init(players(n),seed+401,start,{variant:"supply",equalSlots:true,swapTeams:swap,specialBudget:2,skillMode:"composite"});
  while(s.phase!=="complete"){
   if(s.phase==="plan")for(const p of s.players){const action=P.choose(C.view(s,p.id),p.team===side?a:b,":"+seed);if(action)s=C.act(s,p.id,action.action,action.payload,s.startedAt+1)}
   s=C.tick(s,s.deadline);
  }
  nMatches++;wins+=s.winner.team===side?1:0;rounds+=s.journal.length;ties+=s.winner.reason.startsWith("Заранее")?1:0;
  if(s.journal.slice(0,-1).some(r=>r.score[s.winner.team]+2<=r.score[s.winner.team==="city"?"syndicate":"city"]))comeback++;
 }
 console.log(JSON.stringify({n,a,b,nMatches,wins,rounds,ties,comeback}));
}
