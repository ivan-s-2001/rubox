"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),M=require("./engine.js"),B=require("./bots.js");
const P=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const next=s=>M.tick(s,s.deadline);
const act=(s,p,action,target,extra={})=>M.act(s,p.id,action,{phaseId:s.phaseId,target,...extra},s.startedAt+1);
const scope=(s,id,mode)=>mode==="district"?String(s.players.find(p=>p.id===id).district):id;
test("4–10 compatible unique roles, equal-private offers, hidden role allocation",()=>{
 for(let n=4;n<=10;n++)for(const mode of ["address","district"]){
  const s=next(M.init(P(n),10,0,{mode})),v=M.view(s);
  assert.equal(new Set(s.players.map(p=>p.role)).size,n);assert.equal(v.rules.teamCounts.syndicate,n<=6?1:2);
  assert.ok(v.players.every(p=>!Object.hasOwn(p,"role")));assert.ok(!JSON.stringify(v).includes('"offers"'));
  const lens=s.players.map(p=>M.view(s,p.id).me.action.targets.length);assert.equal(new Set(lens).size,1);assert.equal(lens[0],n<=6?2:3);
  assert.ok(s.players.every(p=>!M.view(s,p.id).me.action.targets.includes(p.id)));
 }
});
test("fixed night, honest default when absent, sealed own choices and reconnect",()=>{
 let s=next(M.init(P(5),11,0,{mode:"district"})),p=s.players[0],a=M.view(s,p.id).me.action;
 let t=act(s,p,"visit",a.targets[1]);assert.equal(t.phase,"night");assert.equal(t.deadline,s.deadline);assert.equal(s.actions.length,0);
 assert.throws(()=>act(t,p,"visit",a.targets[0]));
 assert.throws(()=>act(s,p,"visit",p.id));
 const serialized=JSON.stringify(t);t=JSON.parse(serialized);assert.equal(M.view(t,p.id).me.action.selected,a.targets[1]);assert.equal(M.view(t).public,null);
 t=next(t);assert.equal(t.phase,"dawn");const c=t.case;
 assert.equal(c.visits.length,5);assert.equal(c.visits.filter(x=>x.source==="default").length,4);assert.ok(c.visits.every(x=>x.recorded));assert.equal(c.removed,null);
 assert.equal(c.public.mode,"district");assert.equal(c.public.incident,null);assert.equal(c.public.count,c.visits.filter(x=>scope(t,x.target,"district")===c.public.scope).length);
});
test("true statement/false statement/decline and exact audit; no faction revealed",()=>{
 let s=next(M.init(P(5),12,0));s=next(s);s=next(s);assert.equal(s.phase,"claim");
 const [a,b,c]=s.players;
 const trueRoute=s.case.visits.find(x=>x.id===a.id).target,falseRoute=s.case.targets.find(id=>id!==s.case.visits.find(x=>x.id===b.id).target);
 s=act(s,a,"claim",trueRoute);s=act(s,b,"claim",falseRoute);s=act(s,c,"claim",null,{decline:true});
 assert.equal(M.view(s).claims.length,0);s=next(s);assert.equal(M.view(s).claims.length,5);
 assert.equal(s.case.conflict.claimed,s.case.claims.filter(x=>x.submitted&&scope(s,x.target,s.case.public.mode)===s.case.public.scope).length);
 for(const p of s.players)s=act(s,p,"audit",b.id);s=next(s);const v=M.view(s);assert.equal(v.audit.matches,false);assert.equal(v.audit.id,b.id);assert.equal(v.audit.claim,falseRoute);assert.notEqual(v.audit.actual,falseRoute);assert.equal(v.winner,null);
 assert.ok(v.players.every(x=>!Object.hasOwn(x,"team")));
});
test("all can verify a missing statement; absence is not marked as a lie",()=>{
 let s=next(M.init(P(4),13,0));s=next(next(next(s)));assert.equal(s.phase,"audit");const target=s.players[0];for(const p of s.players)s=act(s,p,"audit",target.id);s=next(s);assert.equal(s.case.audit.matches,null);assert.equal(s.case.audit.hasClaim,false);assert.equal(s.case.audit.recorded,true);
});
test("every hard private clue is true and masked clue alters no actual route",()=>{
 for(let seed=0;seed<20;seed++)for(const mode of ["address","district"]){
  let s=next(M.init(P(10),seed,0,{mode}));for(const p of s.players){const a=M.view(s,p.id).me.action;s=act(s,p,"visit",a.targets[seed%a.targets.length]);}
  s=next(s);const c=s.case;
  for(const p of s.players)for(const r of p.reports){
   if(r.kind==="count")assert.equal(r.other,c.visits.filter(x=>x.id!==p.id&&scope(s,x.target,mode)===r.scope).length);
   if(r.kind==="photo"&&!r.obscured)assert.ok(c.visits.some(x=>x.id===r.id&&scope(s,x.target,mode)===r.scope));
   if(r.kind==="exact-route")assert.equal(r.route,c.visits.find(x=>x.id===r.target).target);
   if(r.kind==="mutual")assert.equal(r.reciprocal,c.visits.find(x=>x.id===r.target).target===p.id);
   if(r.kind==="map")assert.equal(r.districtCounts.reduce((a,x)=>a+x.count,0),c.visits.length);
  }
  assert.equal(c.visits.length,10);
 }
});
test("4–10 A/B multiple strategies, deadline, final reconstruction only at end",()=>{
 for(const mode of ["address","district"])for(let n=4;n<=10;n++)for(let seed=0;seed<6;seed++){
  const policy=["random","honest","evidence","missing","home-city","home-mafia"][seed];let s=M.init(P(n),seed+32,1000,{mode}),steps=0;
  while(s.phase!=="complete"&&steps++<90){
   const phase=s.phaseId,at=s.startedAt+1;for(const p of s.players){const a=B.choose(M.view(s,p.id),policy,":"+seed);if(a)s=M.act(s,p.id,a.action,a.payload,at);if(s.phaseId!==phase)break}
   if(s.phase!=="complete"&&s.phaseId===phase)s=next(s);
   if(s.phase!=="complete"){const v=M.view(s);assert.ok(!Object.hasOwn(v,"reconstruction"));assert.ok(!JSON.stringify(v).includes('"effects"'));}
  }
  assert.equal(s.phase,"complete");assert.ok(["city","syndicate"].includes(s.winner));assert.ok(M.view(s).reconstruction.length>0);
 }
});
