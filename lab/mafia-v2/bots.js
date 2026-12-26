(function(root,factory){const game=factory();if(typeof module==="object"&&module.exports)module.exports=game;else root.MafiaBots=game;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
function hash(v){let h=2166136261;for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function pick(key,a){return a.length?a[hash(key)%a.length]:null}
function where(v,id){return v.mode==="district"?String(v.players.find(p=>p.id===id)?.district):id;}
function claims(v,id){return v.claims.find(x=>x.id===id);}
function suspicions(v){
 const me=v.me,score=new Map(),add=(id,n)=>{if(id&&id!==me.id&&!me.allies.includes(id))score.set(id,(score.get(id)||0)+n)};
 const c=v.claims, pub=v.public, audit=v.audit;
 // Hard contradictions from actual own observations, quoted statements, and public audit.
 for(const report of me.reports.filter(r=>r.day===v.day)){
  if((report.kind==="photo"||report.kind==="reporter")&&report.id){
   const statement=claims(v,report.id);
   if(statement?.submitted&&(statement.target===null||where(v,statement.target)!==report.scope))add(report.id,8);
  }
  if(report.kind==="exact-route"){const statement=claims(v,report.target);if(statement?.submitted&&(!report.submitted||statement.target!==report.route))add(report.target,9)}
  if(report.kind==="private-audit"&&!report.matches)add(report.target,9)
  if(report.kind==="mutual"){const statement=claims(v,report.target);if(statement?.submitted&&(!report.submitted||(statement.target===me.id)!==report.reciprocal))add(report.target,8)}
  if(report.kind==="reporter"&&report.id)add(report.id,9)
 }
 if(audit&&audit.matches===false)add(audit.id,10);
 // A true visit to the crime scene is only an opportunity, never proof.
 if(pub?.kind==="marker"||pub?.kind==="missing"){
  const onScene=x=>x.target!==null&&(pub.incident!==null?x.target===pub.incident:pub.mode==="district"?String(v.players.find(p=>p.id===x.target)?.district)===pub.scope:where(v,x.target)===pub.scope);
  const conflict=v.conflict?.incident??v.conflict;
  for(const x of c)if(x.submitted&&onScene(x))add(x.id,conflict?.kind==="under"?0:2);
  if(conflict?.kind==="under")for(const x of c)if(x.submitted&&!onScene(x))add(x.id,3);
 }
 return score;
}
function choose(v,policy="evidence",salt=""){
 if(!v.me?.action||v.me.action.done)return null;
 const me=v.me,a=me.action,k=v.phaseId+me.id+salt,maf=me.team==="syndicate"&&me.alive;
 if(policy==="missing"&&hash(k+":miss")%5===0)return null;
 const targets=a.targets,own=me.id,others=targets.filter(x=>x!==own);
 let target=null,decline=false;
 if(a.action==="ready")return {action:a.action,payload:{phaseId:v.phaseId}};
 if(a.action==="visit"){
  if(policy==="home-city"&&!maf||policy==="home-mafia"&&maf)return null;
  else if(maf){const usable=targets.filter(id=>id!==own&&!me.allies.includes(id));target=pick(v.phaseId+":crime"+salt,usable.length?usable:targets)}
  else target=pick(k+":route",targets);
 }else if(a.action==="claim"){
  const actual=me.lastRoute?.target??null;
  if(!me.lastRoute?.recorded){decline=true}
  else if(maf&&policy!=="honest"&&actual!==null&&v.public?.scope===(v.public.mode==="district"?String(v.players.find(p=>p.id===actual)?.district):actual)&&hash(k+":bluff")%3!==0){
    const plausible=targets.filter(id=>(v.public.mode==="district"?String(v.players.find(p=>p.id===id)?.district):id)!==v.public.scope);
    target=pick(k+":lie",plausible.length?plausible:targets);
  }else target=actual;
 }else if(a.action==="audit"||a.action==="vote"){
  const eligible=targets.filter(id=>id!==own&&(!maf||!me.allies.includes(id)));
  const scores=policy==="random"?new Map():suspicions(v);
  const max=Math.max(0,...eligible.map(id=>scores.get(id)||0));
  const top=eligible.filter(id=>(scores.get(id)||0)===max);
  if(maf)target=pick(v.phaseId+":deflect"+salt,top.length?top:eligible);
  else target=pick(k+":target",top.length?top:eligible);
 }
 return {action:a.action,payload:{phaseId:v.phaseId,target,...(decline?{decline:true}:{})}};
}
return {choose,suspicions};
});
