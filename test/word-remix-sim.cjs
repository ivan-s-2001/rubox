"use strict";
const E=require("../src/games/word-remix/engine.cjs"),assert=require("node:assert/strict");
const count=Number(process.argv[2]||25);
const ps=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
for(let n=4;n<=10;n++){
 let flips=0,avgEarly=0,avgFinal=0,caps=0,cast=0,empty=0,maxEarly=0,maxFinal=0,duels=0,maxShare=0;
 for(let seed=0;seed<count;seed++){
  let s=E.init(ps(n),seed,0),guard=0;
  while(s.phase!=="complete"&&++guard<300){const before=s.phaseId,now=Math.max(s.clock,Math.min(s.deadline-1,s.startedAt+3000));for(let pass=0;pass<2;pass++)for(const p of s.players){if(seed%7===0&&p.id==="p1")continue;const a=E.botAction(s,p.id,now);if(a)s=E.act(s,p.id,a.action,a.payload,now);}if(s.phaseId===before&&s.deadline!==null)s=E.tick(s,s.deadline);}
  assert.equal(s.phase,"complete");assert.equal(s.journal.length,3);assert.equal(s.journal[0].duels.length,n);assert.equal(s.journal[1].duels.length,n);assert.equal(s.journal[2].duels.length,2);assert(s.winner);assert(s.journal.some(j=>j.duels.some(d=>d.answers.length>0&&d.cast>0)),"simulation must actually play");assert.equal(E.view(s).ranking[0].id,s.winner.id);
  const prior=[...s.journal[1].score].sort((a,b)=>b.score-a.score||s.priority.indexOf(a.id)-s.priority.indexOf(b.id));if(prior[0].id!==s.winner.id)flips++;
  for(const p of s.players){let sum=0;for(const j of s.journal){const bonus=j.duels.flatMap(d=>d.bonuses).filter(x=>x.id===p.id).reduce((a,b)=>a+b.points,0);assert(bonus<=30);const points=j.duels.flatMap(d=>d.answers).filter(a=>a.id===p.id).reduce((a,b)=>a+b.points,0)+bonus;sum+=points;if(j.round<=2){avgEarly+=points;maxEarly=Math.max(maxEarly,points);}else{avgFinal+=points;maxFinal=Math.max(maxFinal,points);}}
   assert.equal(p.score,sum);
  }
  for(const j of s.journal)for(const d of j.duels){duels++;cast+=d.cast;if(!d.answers.length)empty++;assert.equal(d.cast,d.answers.reduce((a,b)=>a+b.votes,0));assert(d.cast<=(d.isReport?n:n-2));for(const a of d.answers){assert(a.share<=(d.isReport?420:d.pool));if(a.share===420)caps++;maxShare=Math.max(maxShare,a.share);}}
 }
 console.log(JSON.stringify({n,matches:count,leaderChanges:flips,earlyAvg:Math.round(avgEarly/(count*n*2)),finalAvg:Math.round(avgFinal/(count*n)),earlyMax:maxEarly,finalMax:maxFinal,capHits:caps,maxShare,empty,duels,cast}));
}
