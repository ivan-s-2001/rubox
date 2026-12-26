"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),C=require("./engine.cjs"),P=require("./policies.cjs");
const players=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const next=s=>C.tick(s,s.deadline);
const start=(n,seed=1,config={})=>next(C.init(players(n),seed,1000,{specialBudget:2,skillMode:"composite",...config}));
const send=(s,p,district,amount,skill=null,secondary=null,secondaryAmount=0)=>C.act(s,p.id,"plan",{phaseId:s.phaseId,district,amount,skill,secondary,secondaryAmount},s.startedAt+1);
test("4–10: balanced teams, equal shared budgets, skill suite and total order slots",()=>{
 for(let n=4;n<=10;n++)for(let seed=0;seed<8;seed++){
  const s=start(n,seed);
  for(const t of ["city","syndicate"]){
   const ps=s.players.filter(p=>p.team===t);assert.equal(s.teams[t].reserve,C.RULES.reserve);assert.equal(s.teams[t].specialLeft,2);
   assert.deepEqual(ps.flatMap(x=>x.skills).sort(),C.SKILLS.map(x=>x.id).sort());assert.equal(new Set(ps.map(x=>x.character)).size,ps.length);
   assert.equal(ps.length+ps.filter(x=>C.view(s,x.id).me.action.extraSlot).length,Math.ceil(n/2));
  }
  assert.ok(Math.abs(s.players.filter(x=>x.team==="city").length-s.players.filter(x=>x.team==="syndicate").length)<=1);
 }
 assert.throws(()=>C.init(players(3),1,0));assert.throws(()=>C.init(players(11),1,0));
});
test("sealed plans, immutable, no early resolve, stale/repeated and validation",()=>{
 let s=start(5),p=s.players[0],old=JSON.stringify(s),phase=s.phaseId;
 assert.throws(()=>send(s,p,99,1));assert.throws(()=>send(s,p,0,4));assert.throws(()=>send(s,p,0,1.2));assert.throws(()=>send(s,p,0,0,p.skills[0]));
 s=send(s,p,0,3);assert.equal(JSON.stringify(start(5)),old);
 assert.equal(C.view(s,p.id).me.action.done,true);assert.equal(C.view(s,s.players[1].id).me.action.done,false);
 const pub=JSON.stringify(C.view(s));assert.ok(!pub.includes('"plans"')&&!pub.includes('"allocated"')&&!pub.includes('"reports"'));
 assert.throws(()=>send(s,p,0,1));
 for(const q of s.players.slice(1))s=send(s,q,1,1);
 assert.equal(s.phase,"plan");const deadline=s.deadline;s=next(s);assert.equal(s.phase,"reveal");assert.equal(s.startedAt,deadline);
 assert.throws(()=>C.act(s,p.id,"plan",{phaseId:phase,district:0,amount:1},s.clock+1));
});
test("deterministic pro rata, order independent, rotating allocation ties",()=>{
 const a=[{id:"A",seat:0,amount:3},{id:"B",seat:1,amount:3},{id:"C",seat:2,amount:3}];
 for(let r=0;r<3;r++){const result=C.allocation(a,4,r),reverse=C.allocation([...a].reverse(),4,r);assert.deepEqual(result.map(x=>[x.id,x.allocated]).sort(),reverse.map(x=>[x.id,x.allocated]).sort());assert.equal(result.reduce((n,x)=>n+x.allocated,0),4);assert.equal(result[r].allocated,2);}
});
test("equal slots split validated and preserves finite team budget",()=>{
 let s=start(5),extra=s.players.find(p=>C.view(s,p.id).me.action.extraSlot);assert.ok(extra);
 const normal=s.players.find(p=>p.id!==extra.id&&!C.view(s,p.id).me.action.extraSlot);
 assert.throws(()=>send(s,normal,0,3,null,1,1));assert.throws(()=>send(s,extra,0,3,null,0,1));assert.throws(()=>send(s,extra,0,3,null,1,3));
 s=send(s,extra,0,3,null,1,1);for(const p of s.players.filter(p=>p.id!==extra.id))s=send(s,p,1,3);s=next(s);
 const r=s.journal[0],plan=r.plans.find(x=>x.id===extra.id);assert.equal(plan.primaryAllocated+plan.split,plan.allocated);assert.ok(plan.split>=0);
 for(const t of ["city","syndicate"]){assert.equal(r.spent[t],6);assert.ok(s.teams[t].reserve<=22)}
});
test("symmetric input permutation produces identical resolution, mirrored factions invert it",()=>{
 for(let n=4;n<=10;n++){
  let a=start(n,4,{variant:"supply"}),b=start(n,4,{variant:"supply"}),c=start(n,4,{variant:"supply",swapTeams:true});
  for(const p of a.players){const action=P.choose(C.view(a,p.id),"react","same");a=C.act(a,p.id,action.action,action.payload,a.startedAt+1)}
  for(const p of [...b.players].reverse()){const action=P.choose(C.view(b,p.id),"react","same");b=C.act(b,p.id,action.action,action.payload,b.startedAt+1)}
  for(const p of c.players){const orig=a.plans.find(x=>x.id===p.id);c=send(c,p,orig.district,orig.amount,orig.skill,orig.secondary,orig.secondaryAmount)}
  a=next(a);b=next(b);c=next(c);
  assert.deepEqual(a.map,b.map);assert.deepEqual(a.teams,b.teams);assert.deepEqual(a.journal,b.journal);
  assert.deepEqual(a.map.map(d=>d.control),c.map.map(d=>d.control===0?0:-d.control));assert.equal(a.teams.city.score,c.teams.syndicate.score);assert.equal(a.teams.city.reserve,c.teams.syndicate.reserve);
 }
});
test("role counters, crisis threshold, control decay, capture scoring",()=>{
 assert.equal(C.influence(0,0,3,null,"sticky"),-2);
 assert.equal(C.influence(0,0,3,"city","sticky"),-1);assert.equal(C.influence(0,0,1,"city","sticky"),0);assert.equal(C.influence(0,2,2,"city","sticky"),1);assert.equal(C.influence(0,2,2,"both","sticky"),0);
 assert.equal(C.influence(0,0,3,null,"sticky","signal"),-1);
 assert.equal(C.influence(0,0,4,null,"sticky","signal"),-2);
 assert.equal(C.influence(0,0,2,null,"sticky",null,"syndicate"),-2);
 assert.equal(C.influence(2,0,0,null,"sticky"),2);
 assert.equal(C.influence(2,0,0,null,"supply"),1);
 assert.equal(C.award(2,2,null,"capture").city,0);
 assert.equal(C.award(1,2,null,"capture").city,1);
 assert.equal(C.award(2,2,{bonus:2},"capture").city,2);
 // A courier cannot fabricate chips, scout privately sees opponent pressure.
 let s=start(6),courier=s.players.find(p=>p.team==="city"&&p.skills.includes("courier")),observer=s.players.find(p=>p.team==="syndicate"&&p.skills.includes("scan"));
 s=send(s,courier,0,3,"courier");s=send(s,observer,0,3,"scan");s=next(s);
 const r=s.journal[0];assert.equal(r.transitions.reduce((a,x)=>a+x.city,0),3);assert.equal(r.transitions.reduce((a,x)=>a+x.syndicate,0),3);
 assert.ok(r.effects.some(x=>x.skill==="courier"));assert.equal(C.view(s,observer.id).me.reports[0].opposing,2);assert.ok(!JSON.stringify(C.view(s)).includes('"opposing"'));
});
test("timeouts preserve reserve, all-pass tie has exactly one winner, final-only replay",()=>{
 let s=start(5);s=next(s);assert.equal(s.teams.city.reserve,22);assert.equal(s.teams.syndicate.reserve,22);assert.equal(s.winner,null);
 s=C.tick(s,10**9);assert.equal(s.phase,"complete");assert.equal(s.round,6);assert.equal(s.winner.team,s.priority);
 const t=C.act(s,s.players[0].id,"replay",{phaseId:s.phaseId,index:0},s.clock+1);assert.equal(C.view(t).replayIndex,0);assert.equal(t.winner.team,s.winner.team);
 assert.throws(()=>C.act(s,s.players[1].id,"replay",{phaseId:s.phaseId,index:0},s.clock+1));
});
test("optional five-skill budget: one successful skill per faction per round, no skill repeated or token minting",()=>{
 for(let n=4;n<=10;n++){
  let s=C.init(players(n),77,1000,{variant:"supply",specialBudget:5}),steps=0;
  while(s.phase!=="complete"&&steps++<25){
   if(s.phase==="plan")for(const p of s.players){const a=P.choose(C.view(s,p.id),"counter");if(a)s=C.act(s,p.id,a.action,a.payload,s.startedAt+1)}
   s=next(s);
  }
  assert.equal(s.phase,"complete");assert.equal(C.view(s).rules.specialBudget,5);
  for(const team of ["city","syndicate"]){
   const effects=s.journal.flatMap(r=>r.effects.filter(e=>e.team===team));
   assert.ok(effects.length<=5);assert.equal(new Set(effects.map(e=>e.skill)).size,effects.length);
   for(const r of s.journal){assert.ok(r.effects.filter(e=>e.team===team).length<=1);assert.ok(r.refunds[team]<=r.spent[team]);}
  }
 }
});
test("recommended defaults shared+5: every persona has one personal skill, shared options equal without overload",()=>{
 for(let n=4;n<=10;n++){
  let s=next(C.init(players(n),87,1000));assert.equal(s.specialBudget,5);assert.equal(s.skillMode,"shared");
  for(const team of ["city","syndicate"]){
   const ps=s.players.filter(p=>p.team===team);
   assert.ok(ps.every(p=>p.skills.length===1));
   assert.deepEqual([...ps.flatMap(x=>x.skills),...s.teams[team].shared].sort(),C.SKILLS.map(x=>x.id).sort());
   const visible=ps.map(p=>C.view(s,p.id).me.skills);assert.ok(visible.every(x=>x.length<=2));assert.equal(new Set(visible.map(x=>x.length)).size,1);
   const p=ps[0],choices=visible[0],shared=choices.find(x=>x.source==="shared");
   if(shared){
    const impossible=s.teams[team].shared.find(x=>x!==shared.id);
    if(impossible)assert.throws(()=>send(s,p,0,2,impossible));
    assert.ok(visible.every(x=>x.some(k=>k.id===shared.id)));
   }
  }
 }
});
test("504 strategy matches across every size and variant stay bounded; team chips, control, winner invariants",()=>{
 const policies=["random","focus","spread","react","risk","timeout","hold"];
 for(const variant of Object.keys(C.VARIANTS))for(let n=4;n<=10;n++)for(let seed=0;seed<12;seed++)for(const equalSlots of [true,false]){
  let s=C.init(players(n),seed+321,1000,{variant,equalSlots,asymmetric:seed%2===0,specialBudget:seed%2?2:5,skillMode:seed%2?"composite":"shared"}),steps=0;
  while(s.phase!=="complete"&&steps++<25){
   if(s.phase==="plan")for(const p of s.players){const policy=policies[(seed+(p.team==="city"?0:2))%policies.length],action=P.choose(C.view(s,p.id),policy,":"+seed);if(action)s=C.act(s,p.id,action.action,action.payload,s.startedAt+1);}
   s=next(s);
   for(const t of ["city","syndicate"])assert.ok(s.teams[t].reserve>=0&&s.teams[t].reserve<=22&&s.teams[t].specialLeft>=0&&s.teams[t].specialLeft<=s.specialBudget);
   assert.ok(s.map.every(d=>Number.isInteger(d.control)&&Math.abs(d.control)<=2));
  }
  assert.equal(s.phase,"complete");assert.ok(["city","syndicate"].includes(s.winner.team));assert.ok(s.journal.length<=6);
  for(const r of s.journal)for(const t of ["city","syndicate"]){assert.ok(r.spent[t]<=6);assert.ok(r.refunds[t]<=r.spent[t]);assert.equal(r.transitions.reduce((a,x)=>a+x[t],0),r.spent[t]);}
 }
});
