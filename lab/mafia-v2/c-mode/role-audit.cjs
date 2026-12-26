"use strict";
const C=require("./engine.cjs"),P=require("./policies.cjs");
const count=Number(process.argv[2]||20);
const players=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const style=process.argv[3]||"composite";
for(const budget of [2,5])for(let n=4;n<=10;n++){
 const stat={budget,style,n,matches:0,rounds:0,teamCity:0,teamSyndicate:0,smallWins:0,largeWins:0,activatedPeople:0,players:0,requests:{},effects:{},impact:{control:0,resource:0,information:0,counter:0,none:0},roundsWithSpecial:0,teamRoundWithSpecial:0,actorTurns:0,requestedActors:0,ties:0,dead:0};
 for(let seed=0;seed<count;seed++)for(const swap of [false,true]){
  const side=swap?"syndicate":"city";let s=C.init(players(n),seed+1030,1000+seed,{variant:"supply",equalSlots:true,swapTeams:swap,specialBudget:budget,skillMode:style});
  while(s.phase!=="complete"){
   if(s.phase==="plan")for(const p of s.players){const action=P.choose(C.view(s,p.id),p.team===side?"counter":"react",":"+seed);if(action)s=C.act(s,p.id,action.action,action.payload,s.startedAt+1)}
   s=C.tick(s,s.deadline);
  }
  stat.matches++;stat.rounds+=s.journal.length;stat.players+=n;stat[s.winner.team==="city"?"teamCity":"teamSyndicate"]++;
  if(n%2){const size=s.players.filter(p=>p.team===s.winner.team).length;if(size*2<n)stat.smallWins++;else stat.largeWins++;}
  const people=new Set();
  for(const r of s.journal){
   stat.actorTurns+=n;stat.requestedActors+=r.plans.filter(x=>x.skill).length;
   if(r.effects.length)stat.roundsWithSpecial++;stat.teamRoundWithSpecial+=new Set(r.effects.map(x=>x.team)).size;
   for(const x of r.plans.filter(x=>x.skill))stat.requests[x.skill]=(stat.requests[x.skill]||0)+1;
   for(const e of r.effects){people.add(e.id);stat.effects[e.skill]=(stat.effects[e.skill]||0)+1;stat.impact[e.impact]=(stat.impact[e.impact]||0)+1;}
   if(r.metrics.noMovement)stat.dead++;
  }
  stat.activatedPeople+=people.size;stat.ties+=s.winner.reason.startsWith("Заранее")?1:0;
 }
 console.log(JSON.stringify(stat));
}
