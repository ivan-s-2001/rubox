const M=require("./engine.js"),B=require("./bots.js");
const assert=require("node:assert/strict");
const P=n=>Array.from({length:n},(_,i)=>({id:"p"+i,name:"Игрок "+i,bot:true}));
const policies=["random","honest","evidence","missing","home-city","home-mafia"];
const runs=Number(process.argv[2]||25),which=process.argv[3]||"all";
const combos=which==="all"?policies:which.split(",");
let out=[];
for(const mode of ["address","district"])for(let n=4;n<=10;n++)for(const policy of combos){
 const record={mode,n,policy,runs,city:0,syndicate:0,nights:0,visits:0,manualVisits:0,autoVisits:0,coVisits:0,known:0,roleEligible:{},roleEffective:{},publicConflicts:0,audits:0,caught:0,claims:0,lies:0,opened:0,allQuiet:0};
 for(let seed=0;seed<runs;seed++){
  const now=1000+seed*1701,salt=":"+seed;let s=M.init(P(n),seed+32,now,{mode}),steps=0;
  while(s.phase!=="complete"&&steps++<90){
   const at=s.startedAt+1,phase=s.phaseId;for(const p of s.players){const action=B.choose(M.view(s,p.id),policy,salt);if(action)s=M.act(s,p.id,action.action,action.payload,at);if(s.phaseId!==phase)break;}
   if(s.phaseId===phase&&s.phase!=="complete"&&s.deadline!==null)s=M.tick(s,s.deadline);
  }
  assert.equal(s.phase,"complete","hang");assert.ok(["city","syndicate"].includes(s.winner));
  record[s.winner]++;record.nights+=s.privateLog.length;
  if(s.privateLog.slice(1).length>0&&s.privateLog.slice(1).every(x=>!x.removed))record.allQuiet++;
  for(const c of s.privateLog){
   const visits=c.visits.filter(x=>x.recorded&&x.target!==null);record.visits+=visits.length;record.manualVisits+=visits.filter(x=>x.source==="choice").length;record.autoVisits+=visits.filter(x=>x.source==="default").length;
   for(const v of visits){const p=s.players.find(x=>x.id===v.id);const sc=id=>mode==="district"?s.players.find(x=>x.id===id).district:id;
    if(v.alive)record.roleEligible[p.role]=(record.roleEligible[p.role]||0)+1;
    if(visits.some(q=>q.id!==v.id&&sc(q.target)===sc(v.target)))record.coVisits++;
   }
   for(const e of c.effects){const p=s.players.find(x=>x.id===e.actor);record.roleEffective[p.role]=(record.roleEffective[p.role]||0)+1;}
   if(c.public.kind==="marker")record.opened++;
   if(c.conflict?.kind==="over"||c.conflict?.kind==="under")record.publicConflicts++;
   if(c.claims.length){record.claims+=c.claims.filter(x=>x.submitted).length;record.lies+=c.claims.filter(x=>{const a=c.visits.find(v=>v.id===x.id);return x.submitted&&(!a.recorded||a.target!==x.target)}).length;}
   if(c.audit){record.audits++;if(c.audit.matches===false)record.caught++;}
  }
 }
 out.push(record);console.log(JSON.stringify(record));
}
module.exports=out;
