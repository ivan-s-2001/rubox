"use strict";
function hash(v){let h=2166136261;for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function pick(k,a){return a[hash(k)%a.length]}
function choose(v,policy="react",salt=""){
 if(!v.me?.action||v.me.action.done)return null;
 const me=v.me,side=me.team,opponent=side==="city"?"syndicate":"city",sign=side==="city"?1:-1,k=v.round+":"+me.id+":"+salt;
 const own=v.teams[side],other=v.teams[opponent],n=own.size;
 if(policy==="timeout"&&hash(k+":miss")%3===0)return null;
 const map=v.map,available=own.reserve;
 const late=v.round>=4,behind=own.score+2<other.score;
 const ranked=[...map].sort((a,b)=>{
  const rank=d=> (d.id===v.crisis?4:0)+Math.max(0,2-Math.abs(2-d.control*sign))+(d.control*sign<0?2:0)+(d.control*sign===2&&v.variant==="supply"?1:0);
  return rank(b)-rank(a)||a.id-b.id;
 }).map(d=>d.id);
 let district,amount,secondary=null,secondaryAmount=0;
 // Same intended team spend in deterministic policies, regardless of team size.
 const share=desired=>Math.min(3,Math.floor(desired/n)+((((me.seat-(v.round-1)%n+n)%n)<desired%n)?1:0));
 if(policy==="hold"){district=v.crisis;amount=0}
 else if(policy==="random"){district=pick(k+":zone",map.map(d=>d.id));amount=hash(k+":amount")%4;}
 else if(policy==="focus"){district=v.crisis;amount=share(6)}
 else if(policy==="spread"){district=map[(me.seat+v.round-1)%map.length].id;amount=share(late?6:4)}
 else if(policy==="risk"){district=late||behind?ranked[me.seat%ranked.length]:ranked[(me.seat+1)%ranked.length];amount=share(late||behind?6:2)}
 else if(policy==="counter"){
   // Mixed response to real public pressure, not hidden opponent plans. Choose near capture or deny opponent's held zone.
   const groupKey=v.players.filter(p=>p.team===side).map(p=>p.id).sort().join("|");
   const last=v.history.at(-1),rankedMixed=[...map].sort((a,b)=>{
     const value=d=>{const relative=d.control*sign,prev=last?.transitions.find(x=>x.id===d.id),threat=prev?(prev.next-prev.old)*sign:0;
       return (d.id===v.crisis?2:0)+(relative===1?4:relative===0?3:relative===-1?2:relative===-2&&behind?3:relative===2&&v.variant==="supply"?1:0)+(threat<0?2:0)+((hash(v.round+":"+groupKey+":"+salt+":"+d.id)%3)-1)};
     return value(b)-value(a)||a.id-b.id;
   });
   district=rankedMixed[me.seat%rankedMixed.length].id;
   const runway=Math.max(1,v.rules.maxRounds-v.round+1),goal=behind?6:Math.min(6,Math.max(3,Math.ceil(own.reserve/runway)));
   amount=share(goal);
 } else {district=ranked[me.seat%ranked.length];amount=share(behind||late?6:4)}
 if(available===0)amount=0;
 // Rotate split opportunity to match the other side's number of independent orders.
 if(me.action.extraSlot&&amount>=2&&!["focus","hold"].includes(policy)){
   const remaining=ranked.filter(x=>x!==district),candidate=remaining[(me.seat+n-1)%remaining.length];
   // Split only to sustain an already favorable primary and seed a plausible second district, not blindly.
   if(map[district].control*sign>=1&&map[candidate].control*sign>=0){secondary=candidate;secondaryAmount=1;}
 }
 let skill=null;if(amount>0&&own.specialLeft&&policy!=="hold"){
  const viable=me.skills.filter(x=>x.available).map(x=>x.id);
  if(["react","timeout","risk","counter"].includes(policy)){
   if(viable.includes("shield")&&sign*map[district].control<=1&&(((v.history.at(-1)?.transitions.find(x=>x.id===district)?.next??0)-(v.history.at(-1)?.transitions.find(x=>x.id===district)?.old??0))*sign<0||(district===v.crisis&&own.score<=other.score)))skill="shield";
   else if(viable.includes("courier")&&amount-secondaryAmount>=2&&map.length>2)skill="courier";
   else if(viable.includes("refund")&&district===v.crisis)skill="refund";
   else if(viable.includes("scan")&&v.round<=5)skill="scan";
   else if(viable.includes("intel")&&v.round<=5)skill="intel";
  }else if(viable.length&&hash(k+":special")%3===0)skill=pick(k+":skill",viable);
 }
 return {action:"plan",payload:{phaseId:v.phaseId,district,amount,skill,secondary,secondaryAmount}};
}
module.exports={choose};
