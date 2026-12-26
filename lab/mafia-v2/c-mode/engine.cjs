"use strict";
// Original abstract district-control party game. No real-world actions, no I/O.
// Open teams; identical sealed plan form for each participant.
const TEAMS=["city","syndicate"],DIST=["Порт","Театральный квартал","Вокзал","Ярмарка"];
const SKILLS=[
 {id:"refund",city:"Координатор",syndicate:"Главарь",desc:"При точной ничьей в выбранном районе возвращает один из своих потраченных жетонов."},
 {id:"scan",city:"Наблюдатель",syndicate:"Связной",desc:"После хода узнаёт точное количество жетонов соперника в выбранном районе."},
 {id:"shield",city:"Хранитель",syndicate:"Защитник",desc:"При ничьей добавляет один шаг поддержки выбранному району; при проигрыше сокращает потерю на один. Две одновременные поддержки в ничьей взаимно гасятся."},
 {id:"courier",city:"Курьер",syndicate:"Посыльный",desc:"При вложении хотя бы двух жетонов переносит один из уже выделенных жетонов в соседний район по часовой стрелке, до конечного подсчёта."},
 {id:"intel",city:"Аналитик",syndicate:"Стратег",desc:"После хода узнаёт число участников соперника, реально вложивших хотя бы один жетон в каждый район."}
];
const CRISES=[
 {id:"supply",name:"Сбой снабжения",desc:"Полный контроль при вложении хотя бы одного жетона возвращает команде один потраченный жетон в этом районе.",bonus:1},
 {id:"forum",name:"Городской форум",desc:"Полный контроль этого района приносит два дополнительных очка доверия в текущем раунде.",bonus:2},
 {id:"signal",name:"Отключение линии",desc:"Для двухступенчатого сдвига в этом районе необходим перевес не меньше четырёх жетонов вместо трёх.",bonus:1},
 {id:"market",name:"Биржа",desc:"Если обе команды вложили одинаковое положительное число жетонов в этот район, каждая возвращает один жетон.",bonus:1}
];
const RULES={reserve:22,roundCap:6,personalRequest:3,specialUses:5,maxRounds:6,targetScore:10,briefing:15,plan:28,reveal:12};
const VARIANTS={sticky:{name:"Липкий контроль",target:10},supply:{name:"Удержание требует присутствия",target:10},capture:{name:"Очки за новые захваты",target:8}};
function er(m){const e=new Error(m);e.code="INVALID_ACTION";throw e}
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hash(v){let h=2166136261;for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296}
function shuffle(s,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng(s)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function phase(s,f,t){s.phase=f;s.phaseId=s.key+"-"+(++s.turn);s.startedAt=t;s.deadline=f==="complete"?null:t+RULES[f]*1000;s.plans=[]}
function teamSign(t){return t==="city"?1:-1}
function teamAt(x){return x===2?"city":x===-2?"syndicate":null}
function splitTeams(p,s){const mix=shuffle(s,p),large=Math.floor(p.length/2)+(p.length%2&&rng(s)<.5?1:0),side=mix.slice(0,large).map(p=>p.id);return p.map(x=>({...x,team:side.includes(x.id)?"city":"syndicate",skills:[],reports:[]}))}
function init(players,seed,now,config={}){
 if(!Array.isArray(players)||players.length<4||players.length>10||new Set(players.map(x=>x.id)).size!==players.length||players.some(x=>typeof x.id!=="string"||!x.id||typeof x.name!=="string"||!x.name.trim())||!Number.isFinite(now)||now<0)er("Нужно от 4 до 10 разных игроков и корректное время");
 const variant=Object.hasOwn(VARIANTS,config.variant)?config.variant:"supply",specialBudget=config.specialBudget===2?2:RULES.specialUses;
 const s={schema:1,game:"district-c",variant,equalSlots:config.equalSlots!==false,asymmetric:config.asymmetric===true,specialBudget,skillMode:config.skillMode==="composite"?"composite":"shared",key:"c-"+now.toString(36)+"-"+hash(players.map(p=>p.id).join("|")).toString(36),rng:hash(seed),round:1,turn:0,clock:now,phase:null,plans:[],players:[],map:DIST.slice(0,players.length>=7?4:3).map((name,i)=>({id:i,name,control:0})),crisisDeck:[],crisis:null,teams:{city:{reserve:RULES.reserve,score:0,specialLeft:specialBudget,used:[]},syndicate:{reserve:RULES.reserve,score:0,specialLeft:specialBudget,used:[]}},journal:[],winner:null,priority:null,replayIndex:-1};
 s.players=splitTeams(players.map(x=>({id:x.id,name:x.name.trim().slice(0,40),bot:!!x.bot})),s);
 if(config.swapTeams)s.players.forEach(p=>p.team=p.team==="city"?"syndicate":"city");
 for(const team of TEAMS){
  const group=s.players.filter(p=>p.team===team);
  // Same five total capabilities for each faction, even if team sizes differ.
  if(s.skillMode==="shared"){
   group.forEach((p,i)=>p.skills.push(SKILLS[i].id));
   s.teams[team].shared=SKILLS.slice(group.length).map(x=>x.id);
  }else SKILLS.forEach((skill,i)=>group[i%group.length].skills.push(skill.id));
  group.forEach((p,i)=>{p.seat=i;p.character=SKILLS[i][team]});
 }
 s.priority=TEAMS[Math.floor(rng(s)*2)];if(config.swapTeams)s.priority=s.priority==="city"?"syndicate":"city";phase(s,"briefing",now);return s;
}
function startRound(s,at){
 if(!s.crisisDeck.length){s.crisisDeck=shuffle(s,s.map.map(d=>d.id));if(s.crisisDeck.length>1&&s.crisisDeck[0]===s.crisis){const first=s.crisisDeck.shift();s.crisisDeck.push(first)}}
 s.crisis=s.crisisDeck.shift();phase(s,"plan",at);
}
// Hamilton allocation, stable seat order with rotating tie priority. Never depends on actions arriving order.
function allocation(requests,cap,round){
 const total=requests.reduce((a,x)=>a+x.amount,0);if(total<=cap)return requests.map(x=>({...x,allocated:x.amount}));
 const n=requests.length,rows=requests.map(x=>{const numerator=x.amount*cap;return {...x,allocated:Math.floor(numerator/total),remainder:numerator%total}});
 let left=cap-rows.reduce((a,x)=>a+x.allocated,0);
 const priority=rows.slice().sort((a,b)=>b.remainder-a.remainder||((a.seat-round%n+n)%n)-((b.seat-round%n+n)%n));
 for(let i=0;i<priority.length&&left>0;i++)if(priority[i].allocated<priority[i].amount){priority[i].allocated++;left--}
 return rows;
}
function influence(old,a,b,shieldTeam,variant,crisis=null,boostTeam=null){
 const net=a-b,threshold=crisis==="signal"?4:3;let delta=net===0?0:Math.sign(net)*(Math.abs(net)>=threshold?2:1);
 if(boostTeam&&Math.sign(delta)===teamSign(boostTeam)&&Math.abs(net)===2&&Math.abs(delta)===1)delta=Math.sign(delta)*2;
 if(shieldTeam&&shieldTeam!=="both"){if(delta===0)delta=teamSign(shieldTeam);else if(teamSign(shieldTeam)!==Math.sign(delta))delta-=Math.sign(delta);}
 let next=clamp(old+delta,-2,2);
 // If a fully held district wasn't supported at all, its grip slips before scoring.
 if(variant==="supply"){if(next===2&&a===0)next=1;if(next===-2&&b===0)next=-1;}
 return next;
}
function award(old,next,crisis,variant){
 const gains={city:0,syndicate:0},owner=teamAt(next),oldOwner=teamAt(old);
 if(owner){
  if(variant!=="capture"||owner!==oldOwner)gains[owner]++;
  if(crisis)gains[owner]+=crisis.bonus;
 }
 return gains;
}
function resolveRound(s,at){
 const completePlans=s.players.map(p=>{
  const plan=s.plans.find(x=>x.id===p.id);return {id:p.id,team:p.team,seat:p.seat,district:plan?.district??null,amount:plan?.amount??0,secondary:plan?.secondary??null,secondaryAmount:plan?.secondaryAmount??0,skill:plan?.skill??null,submitted:!!plan};
 });
 let allocated=[];
 for(const t of TEAMS){const group=completePlans.filter(x=>x.team===t);allocated.push(...allocation(group,Math.min(RULES.roundCap,s.teams[t].reserve),s.round-1))}
 const effects=[],chosen={},refunds={city:0,syndicate:0};
 for(const x of allocated){x.split=x.amount>0?Math.floor(x.allocated*x.secondaryAmount/x.amount):0;x.primaryAllocated=x.allocated-x.split}
 for(const t of TEAMS){
  const stats=s.teams[t],group=allocated.filter(x=>x.team===t);
  const candidates=group.filter(x=>x.skill&&x.primaryAllocated>0&&!stats.used.includes(x.skill)).sort((a,b)=>((a.seat-(s.round-1)%group.length+group.length)%group.length)-((b.seat-(s.round-1)%group.length+group.length)%group.length));
  if(stats.specialLeft>0&&candidates.length)chosen[t]=candidates[0];
 }
 const amounts=s.map.map(d=>({id:d.id,city:0,syndicate:0,players:{city:new Set(),syndicate:new Set()}}));
 // Actual chip placement, then courier redirect. Special never creates additional chips.
 for(const x of allocated)if(x.allocated>0){if(x.primaryAllocated>0){amounts[x.district][x.team]+=x.primaryAllocated;amounts[x.district].players[x.team].add(x.id)}if(x.split>0){amounts[x.secondary][x.team]+=x.split;amounts[x.secondary].players[x.team].add(x.id)}}
 function used(x,extra){const t=s.teams[x.team];t.specialLeft--;t.used.push(x.skill);effects.push({team:x.team,id:x.id,skill:x.skill,...extra});}
 for(const t of TEAMS){const x=chosen[t];if(x?.skill==="courier"&&x.primaryAllocated>=2){const next=(x.district+(s.asymmetric&&t==="syndicate"?s.map.length-1:1))%s.map.length;amounts[x.district][t]--;amounts[next][t]++;amounts[next].players[t].add(x.id);x.redirect=next;used(x,{from:x.district,to:next});}}
 const shieldByDistrict={},boostByDistrict={};
 for(const t of TEAMS){const x=chosen[t];if(x?.skill==="shield"){const a=amounts[x.district];const net=a.city-a.syndicate;const crisis=x.district===s.crisis?CRISES[x.district].id:null,old=s.map[x.district].control,base=influence(old,a.city,a.syndicate,null,s.variant,crisis);
 if(s.asymmetric&&t==="syndicate"){if(influence(old,a.city,a.syndicate,null,s.variant,crisis,t)!==base){boostByDistrict[x.district]=t;used(x,{district:x.district,boost:true});}}
 else if(influence(old,a.city,a.syndicate,t,s.variant,crisis)!==base){shieldByDistrict[x.district]=shieldByDistrict[x.district]?"both":t;used(x,{district:x.district});}}}
 const transitions=[];
 for(const d of s.map){const a=amounts[d.id],old=d.control,crisis=d.id===s.crisis?CRISES[d.id]:null,next=influence(old,a.city,a.syndicate,shieldByDistrict[d.id]??null,s.variant,crisis?.id??null,boostByDistrict[d.id]??null),g=award(old,next,crisis,s.variant);
  transitions.push({id:d.id,old,next,points:g,city:a.city,syndicate:a.syndicate,shield:shieldByDistrict[d.id]??null,boost:boostByDistrict[d.id]??null,crisis:crisis?.id??null});d.control=next;
  for(const t of TEAMS)s.teams[t].score+=g[t];
 }
 for(const t of TEAMS){const x=chosen[t];if(!x)continue;const opponent=t==="city"?"syndicate":"city";
  if(x.skill==="refund"){const a=amounts[x.district];if(s.asymmetric&&t==="syndicate"?a.syndicate-a.city===1:a.city===a.syndicate){refunds[t]+=1;used(x,{district:x.district,refund:1});}}
  if(x.skill==="scan"){s.players.find(p=>p.id===x.id).reports.push({round:s.round,skill:"scan",district:s.asymmetric&&t==="syndicate"?(x.district+1)%s.map.length:x.district,opposing:amounts[s.asymmetric&&t==="syndicate"?(x.district+1)%s.map.length:x.district][opponent]});used(x,{district:x.district});}
  if(x.skill==="intel"){s.players.find(p=>p.id===x.id).reports.push({round:s.round,skill:"intel",...(s.asymmetric&&t==="syndicate"?{largest:amounts.filter(a=>a[opponent]===Math.max(...amounts.map(b=>b[opponent]))).map(a=>({district:a.id,amount:a[opponent]}))}:{visitors:amounts.map(a=>({district:a.id,count:a.players[opponent].size}))})});used(x,{});}
 }
 const focus=transitions[s.crisis];if(CRISES[s.crisis].id==="market"&&focus.city===focus.syndicate&&focus.city>0){refunds.city++;refunds.syndicate++;}
 if(CRISES[s.crisis].id==="supply"){const hold=teamAt(focus.next);if(hold&&focus[hold]>0)refunds[hold]++;}
 const metrics={requested:completePlans.reduce((t,x)=>t+x.amount,0),allocated:allocated.reduce((t,x)=>t+x.allocated,0),starved:allocated.filter(x=>x.amount>0&&x.allocated===0).length,
  acted:allocated.filter(x=>x.amount>0).length,useful:0,noMovement:transitions.every(t=>t.old===t.next),specialRequests:allocated.filter(x=>x.skill!==null).length,specialEffects:effects.length};
 // Marginal local effect proxy: remove person's actual placed chips, keeping other placements fixed.
 for(const x of allocated.filter(x=>x.allocated>0)){
  let affects=false;const placements=[{id:x.district,k:x.primaryAllocated-(x.redirect!==undefined?1:0)},...(x.split>0?[{id:x.secondary,k:x.split}]:[]),...(x.redirect!==undefined?[{id:x.redirect,k:1}]:[])];
  for(const place of placements){if(place.k<=0)continue;const tr=transitions[place.id],ca=tr.city-(x.team==="city"?place.k:0),sy=tr.syndicate-(x.team==="syndicate"?place.k:0);
   if(influence(tr.old,ca,sy,tr.shield,s.variant,tr.crisis,tr.boost)!==tr.next)affects=true;}
  if(affects||effects.some(e=>e.id===x.id))metrics.useful++;
 }
 const spent=Object.fromEntries(TEAMS.map(t=>[t,allocated.filter(x=>x.team===t).reduce((a,x)=>a+x.allocated,0)]));
 for(const e of effects){
  if(e.skill==="scan"||e.skill==="intel")e.impact="information";
  else if(e.skill==="shield")e.impact=transitions[e.district].shield==="both"?"counter":"control";
  else if(e.skill==="refund"){
   const focus=transitions[s.crisis],bonus=(CRISES[s.crisis].id==="market"&&focus.city===focus.syndicate&&focus.city>0)||(CRISES[s.crisis].id==="supply"&&teamAt(focus.next)===e.team&&focus[e.team]>0)?1:0;
   e.impact=spent[e.team]>bonus?"resource":"none";
  }else if(e.skill==="courier"){
   // Local counterfactual: restore the transferred chip and leave other plans/effects unchanged.
   const a=transitions[e.from],b=transitions[e.to];
   const rec=(tr,change)=>influence(tr.old,tr.city+(e.team==="city"?change:0),tr.syndicate+(e.team==="syndicate"?change:0),tr.shield,s.variant,tr.crisis,tr.boost);
   e.impact=(rec(a,1)!==a.next||rec(b,-1)!==b.next)?"control":"none";
  }
 }
 for(const t of TEAMS){refunds[t]=Math.min(refunds[t],spent[t]);s.teams[t].reserve-=spent[t]-refunds[t];}
 s.journal.push({round:s.round,crisis:s.crisis,plans:allocated,effects,transitions,spent,refunds,score:Object.fromEntries(TEAMS.map(t=>[t,s.teams[t].score])),reserve:Object.fromEntries(TEAMS.map(t=>[t,s.teams[t].reserve])),metrics});
 phase(s,"reveal",at);
}
function decideWinner(s){
 const a=s.teams.city.score,b=s.teams.syndicate.score,goal=VARIANTS[s.variant].target;
 if(a!==b&&Math.max(a,b)>=goal)return {team:a>b?"city":"syndicate",reason:"Целевой счёт"};
 if(s.round<RULES.maxRounds)return null;
 if(a!==b)return {team:a>b?"city":"syndicate",reason:"Итоговый счёт"};
 const mapNet=s.map.reduce((acc,d)=>acc+d.control,0);
 if(mapNet!==0)return {team:mapNet>0?"city":"syndicate",reason:"Суммарный контроль карты"};
 const reserves=s.teams.city.reserve-s.teams.syndicate.reserve;
 if(reserves!==0)return {team:reserves>0?"city":"syndicate",reason:"Сохранённые жетоны"};
 return {team:s.priority,reason:"Заранее объявленный жребий при полном равенстве"};
}
function advance(s,at){if(s.phase==="briefing")startRound(s,at);else if(s.phase==="plan")resolveRound(s,at);else if(s.phase==="reveal"){const w=decideWinner(s);if(w){s.winner=w;phase(s,"complete",at)}else{s.round++;startRound(s,at)}}}
function tick(old,now){if(!Number.isFinite(now)||now<old.clock)er("Неверное время");if(old.phase==="complete")return old;const s=clone(old);s.clock=now;while(s.deadline!==null&&s.deadline<=now)advance(s,s.deadline);return s}
function optionsFor(s,p){
 const all=s.teams[p.team].shared??[],used=s.teams[p.team].used;
 const shared=Array.from({length:all.length},(_,i)=>all[(s.round-1+i)%all.length]).find(k=>!used.includes(k));
 return [...p.skills,...(shared?[shared]:[])];
}
function extraSlot(s,p){const group=s.players.filter(q=>q.team===p.team);return s.equalSlots&&group.length*2<s.players.length&&p.seat===(s.round-1)%group.length;}
function act(old,id,action,payload,now){
 if(!payload||typeof payload!=="object")er("Некорректное действие");
 const s=clone(tick(old,now)),p=s.players.find(x=>x.id===id);if(!p||payload.phaseId!==s.phaseId)er("Этап завершён");
 if(s.phase==="complete"){
  if(action!=="replay"||id!==s.players[0].id||!Number.isInteger(payload.index)||payload.index< -1||payload.index>=s.journal.length||payload.index===s.replayIndex)er("Действие недоступно");
  s.replayIndex=payload.index;s.phaseId=s.key+"-"+(++s.turn);return s;
 }
 if(s.phase==="briefing"&&action==="ready"){if(s.plans.some(x=>x.id===id))er("Уже записано");s.plans.push({id});if(s.plans.length===s.players.length)advance(s,now);return s;}
 if(s.phase!=="plan"||action!=="plan"||s.plans.some(x=>x.id===id))er("План недоступен или записан");
 const {district,amount,skill=null,secondary=null,secondaryAmount=0}=payload;
 if(!Number.isInteger(district)||district<0||district>=s.map.length||!Number.isInteger(amount)||amount<0||amount>RULES.personalRequest||skill!==null&&!optionsFor(s,p).includes(skill)||skill!==null&&amount===0)er("Некорректный план");
 if(!Number.isInteger(secondaryAmount)||secondaryAmount<0||secondaryAmount>Math.max(0,amount-1)||(secondaryAmount>0&&(!extraSlot(s,p)||!Number.isInteger(secondary)||secondary<0||secondary>=s.map.length||secondary===district))||(secondaryAmount===0&&secondary!==null))er("Недопустимый дополнительный приказ");
 // An exhausted skill is disabled by the private view and rejected server-side.
 if(skill!==null&&(s.teams[p.team].specialLeft<=0||s.teams[p.team].used.includes(skill)))er("Командный спецприём уже израсходован");
 s.plans.push({id,district,amount,skill,secondary,secondaryAmount}); // No early resolve, irrespective of how quickly either faction acts.
 return s;
}
function publicRound(r){return {round:r.round,crisis:r.crisis,transitions:r.transitions.map(x=>({id:x.id,old:x.old,next:x.next,points:{...x.points}})),score:{...r.score},reserve:{...r.reserve}}}
function view(s,id=null){
 const p=s.players.find(x=>x.id===id),v={game:s.game,variant:s.variant,equalSlots:s.equalSlots,asymmetric:s.asymmetric,skillMode:s.skillMode,phase:s.phase,phaseId:s.phaseId,round:s.round,deadline:s.deadline,startedAt:s.startedAt,crisis:s.crisis,crisisInfo:s.crisis===null?null:clone(CRISES[s.crisis]),map:clone(s.map),priority:s.priority,teams:Object.fromEntries(TEAMS.map(t=>[t,{reserve:s.teams[t].reserve,score:s.teams[t].score,specialLeft:s.teams[t].specialLeft,size:s.players.filter(p=>p.team===t).length}])),players:s.players.map(x=>({id:x.id,name:x.name,team:x.team,character:x.character})),history:s.journal.map(publicRound),rules:{reserve:RULES.reserve,roundCap:RULES.roundCap,personalRequest:RULES.personalRequest,target:VARIANTS[s.variant].target,maxRounds:RULES.maxRounds,specialBudget:s.specialBudget,skillMode:s.skillMode},winner:s.winner?{...s.winner}:null};
 if(p){const done=s.plans.find(x=>x.id===id),stats=s.teams[p.team];v.me={id:p.id,team:p.team,character:p.character,seat:p.seat,skills:optionsFor(s,p).map(k=>({id:k,source:p.skills.includes(k)?"personal":"shared",desc:s.asymmetric&&p.team==="syndicate"?({refund:"Возврат одного жетона, если свой перевес в выбранном районе ровно один.",scan:"Узнай количество жетонов соперника в следующем районе по часовой стрелке.",shield:"Если свой перевес ровно два, усили сдвиг с одного до двух пунктов.",courier:"Перенеси один выделенный жетон в соседний район против часовой стрелки.",intel:"Узнай, в каких районах соперник вложил наибольшее число жетонов и сколько."}[k]):SKILLS.find(x=>x.id===k).desc,available:stats.specialLeft>0&&!stats.used.includes(k)})),reports:clone(p.reports),action:s.phase==="plan"?{done:!!done,selected:done?{district:done.district,amount:done.amount,skill:done.skill,secondary:done.secondary,secondaryAmount:done.secondaryAmount}:null,districts:s.map.map(d=>d.id),maxAmount:RULES.personalRequest,extraSlot:extraSlot(s,p)}:null,lastOwn:s.journal.at(-1)?.plans.find(x=>x.id===p.id)?clone(s.journal.at(-1).plans.find(x=>x.id===p.id)):null}}
 if(s.phase==="complete"){v.reconstruction=clone(s.journal);v.replayIndex=s.replayIndex}
 return v;
}
module.exports={init,act,tick,view,allocation,influence,award,SKILLS,RULES,VARIANTS,CRISES};
