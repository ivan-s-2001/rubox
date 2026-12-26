"use strict";
const C=require("./engine.cjs"),P=require("./policies.cjs");
const count=Number(process.argv[2]||25),players=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const empty=()=>({available:0,selected:0,successful:0,control:0,resource:0,information:0,counter:0,none:0});
for(const n of [4,5,6,10]){
 const summary={n,matches:0,roles:{},people:0,activePeople:0,rounds:0,city:0,syndicate:0,requests:0,actorTurns:0};
 for(let seed=0;seed<count;seed++)for(const swap of [false,true]){
  const side=swap?"syndicate":"city";let s=C.init(players(n),seed+1030,1000+seed,{swapTeams:swap});const activated=new Set();
  while(s.phase!=="complete"){
   if(s.phase==="plan"){
    const sources=new Map();
    for(const p of s.players){
     const v=C.view(s,p.id);summary.actorTurns++;
     for(const k of v.me.skills.filter(k=>k.available)){const key=k.id+":"+k.source;(summary.roles[key]??=empty()).available++;sources.set(p.id+"|"+k.id,k.source)}
     const policies=["counter","spread","focus","risk","random","react"];const a=P.choose(v,p.team===side?policies[seed%policies.length]:policies[(seed+2)%policies.length],":"+seed);
     if(a){if(a.payload.skill){const key=a.payload.skill+":"+sources.get(p.id+"|"+a.payload.skill);summary.roles[key].selected++;summary.requests++;}s=C.act(s,p.id,a.action,a.payload,s.startedAt+1)}
    }
    s=C.tick(s,s.deadline);const record=s.journal.at(-1);
    for(const e of record.effects){const key=e.skill+":"+sources.get(e.id+"|"+e.skill),r=summary.roles[key];r.successful++;r[e.impact]++;activated.add(e.id);}
   }else s=C.tick(s,s.deadline)
  }
  summary.matches++;summary.people+=n;summary.activePeople+=activated.size;summary.rounds+=s.journal.length;summary[s.winner.team]++;
 }
 console.log(JSON.stringify(summary));
}
