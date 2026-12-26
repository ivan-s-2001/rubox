/* Original experimental deduction engine, A/B routes. No I/O. Browser + CommonJS. */
(function(root,factory){const game=factory();if(typeof module==="object"&&module.exports)module.exports=game;else root.MafiaV2=game;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const D={briefing:15,night:22,dawn:6,claim:18,audit:14,"audit-result":6,discussion:35,vote:18,verdict:7,maxDays:5};
const R={
 shadow:{team:"syndicate",name:"Тень",uses:1,desc:"Ночной визит определяет цель синдиката. Один раз маскируешь своё имя в мягкой фотоулике или репортаже. Точные журналы никогда не меняются."},
 capo:{team:"syndicate",name:"Главарь",uses:1,desc:"Ночной визит определяет цель синдиката. Один раз твой выбор решает ничью между целями. При отсутствии разногласий право не расходуется."},
 photo:{team:"city",name:"Фотограф",uses:1,desc:"Однажды за игру замечаешь имя одного другого реального посетителя выбранного места. Если посетителей нет, заряд сохраняется."},
 doctor:{team:"city",name:"Доктор",uses:1,desc:"Первый визит после пролога защищает адресата. На вступительной ночи защита не расходуется."},
 bartender:{team:"city",name:"Бармен",uses:null,desc:"Узнаёшь, посещал ли владелец выбранного адреса именно твой адрес. Названное алиби может противоречить этому."},
 phone:{team:"city",name:"Телефонистка",uses:null,desc:"Узнаёшь число визитов не только в выбранном месте, но и на собственном точном адресе."},
 detective:{team:"city",name:"Сыщик",uses:1,desc:"Однажды узнаёшь точный фактический маршрут владельца выбранного чужого адреса. Не его фракцию. При отсутствии маршрута проверка сохраняется."},
 archivist:{team:"city",name:"Архивариус",uses:1,desc:"После фиксации алиби узнаёшь, совпало ли показание выбранного человека с журналом. Точный маршрут не раскрывается. Нет показания — заряд сохраняется."},
 reporter:{team:"city",name:"Репортёр",uses:1,desc:"После фиксации алиби можешь увидеть одно реальное имя посетителя выбранного места, заявившего другой маршрут. Пустое множество не расходует способность."},
 map:{team:"city",name:"Картограф",uses:null,desc:"Дополнительно узнаёшь точное число визитов в каждом районе, без имён посетителей. Сверяй с опубликованными показаниями."}
};
const CITY=["photo","doctor","bartender","phone","detective","archivist","reporter","map"];
const SETS={
 3:[["photo","doctor","bartender"],["photo","doctor","phone"],["doctor","bartender","detective"]],
 4:[["photo","doctor","bartender","phone"],["photo","doctor","phone","archivist"],["bartender","doctor","phone","detective"]],
 5:[["photo","doctor","bartender","phone","detective"],["photo","doctor","phone","archivist","map"],["photo","doctor","bartender","archivist","reporter"]],
 6:[["photo","doctor","bartender","phone","detective","map"],["photo","doctor","bartender","phone","archivist","reporter"],["doctor","bartender","phone","detective","reporter","map"]],
 7:[CITY.filter(x=>x!=="reporter"),CITY.filter(x=>x!=="detective"),CITY.filter(x=>x!=="archivist")],
 8:[CITY]
};
const DIST=["Порт","Театральный квартал","Вокзал","Складской район"];
const TEXT={briefing:"Ознакомьтесь со своим личным делом.",night:"Все выбирают один из предоставленных адресов. Ночной выбор тайный.",dawn:"Публичный отчёт патруля. Личные наблюдения доступны на телефонах.",claim:"Одновременно заявите, где были. Можно сказать правду, соврать или умолчать.",audit:"Все показания опубликованы. Выберите, чей маршрут сверить с журналом.","audit-result":"Проверка показания. Ошибка не равна принадлежности к синдикату.",discussion:"Обсудите факты, личные наблюдения и противоречия.",vote:"Выберите другого живого игрока или воздержитесь. Голоса открываются после фиксации.",verdict:"Голосование закрыто. Роли не открываются.",complete:"Дело закрыто. Реконструкция теперь доступна целиком."};
const clone=x=>JSON.parse(JSON.stringify(x));
function bad(msg){const e=new Error(msg);e.code="INVALID_ACTION";throw e}
function hash(v){let h=2166136261;for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rand(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296}
function shuffled(s,list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand(s)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function pick(s,a){return a.length?a[Math.floor(rand(s)*a.length)]:null}
function person(s,id){return s.players.find(p=>p.id===id)}
function live(s){return s.players.filter(p=>p.alive)}
function team(p){return R[p.role].team}
function set(s,phase,at){s.phase=phase;s.phaseId=s.key+"-"+(++s.turn);s.startedAt=at;s.deadline=phase==="complete"?null:at+D[phase]*1000;s.actions=[]}
function setup(players,seed,now,config={}){
 if(!Array.isArray(players)||players.length<4||players.length>10||new Set(players.map(p=>p.id)).size!==players.length||players.some(p=>typeof p.id!=="string"||!p.id||typeof p.name!=="string"||!p.name.trim()))bad("Нужно 4–10 разных игроков.");
 if(!Number.isFinite(now)||now<0)bad("Неверное время.");
 const n=players.length,synd=n<=6?1:2;
 // Ordered capped information budget. No random role pool combination; only assignment shuffled.
 const compatible=SETS[n-synd];
 const s={schema:2,game:"mafia-v2",mode:config.mode==="district"?"district":"address",seed:hash(seed),rng:hash(seed),key:"case-"+now.toString(36)+"-"+hash(players.map(p=>p.id).join("|")).toString(36),turn:0,day:1,clock:now,phase:null,startedAt:now,deadline:null,players:[],actions:[],case:null,journal:[],privateLog:[],peaceful:0,winner:null,replayIndex:-1};
 const roster=[...(synd===1?["shadow"]:["shadow","capo"]),...pick(s,compatible)];
 const roles=shuffled(s,roster),districts=n>=8?4:3;
 s.players=players.map((p,i)=>({id:p.id,name:p.name.trim().slice(0,40),bot:!!p.bot,role:roles[i],district:i%districts,alive:true,charges:R[roles[i]].uses,reports:[],removed:null}));
 set(s,"briefing",now);return s;
}
function win(s){const c=live(s).filter(p=>team(p)==="city").length,b=live(s).length-c;if(b===0)return "city";if(b>=c)return "syndicate";return null}
function complete(s,w,why,at){s.winner=w;s.winReason=why;set(s,"complete",at)}
function addr(s,id){return person(s,id)?.district}
function scope(s,target){return s.mode==="district"?String(addr(s,target)):target}
function nightVisits(s,c){return c.visits.filter(v=>v.target!==null&&v.recorded)}
function matching(s,c,target){const k=scope(s,target);return nightVisits(s,c).filter(v=>scope(s,v.target)===k)}
function actual(c,id){return c.visits.find(v=>v.id===id)}
function countExact(c,target){return c.visits.filter(v=>v.recorded&&v.target===target).length}
function claimOf(c,id){return c.claims?.find(x=>x.id===id)}
function mismatch(c,id){const statement=claimOf(c,id),visit=actual(c,id);return !!statement?.submitted&&(!visit?.recorded||statement.target!==visit.target)}
function decide(s,votes,prefer=null){
 const tally=Object.create(null);for(const x of votes){if(x.target!==null)tally[x.target]=(tally[x.target]||0)+1}
 const hi=Math.max(0,...Object.values(tally)),top=Object.keys(tally).filter(k=>tally[k]===hi&&hi>0).sort();
 if(prefer&&top.length>1&&top.includes(prefer))return {target:prefer,tie:true,preferred:true};
 return {target:pick(s,top),tie:top.length>1,preferred:false};
}
function softIdentity(s,c,observer,visitor,source){
 if(!visitor)return null;
 const x=person(s,visitor);
 // Only a soft identity is hidden. Facts, counts, actual visits and hard audits are unaffected.
 if(x.role==="shadow"&&x.alive&&x.charges>0){x.charges--;c.effects.push({kind:"mask",actor:x.id,observer,source});return {id:null,obscured:true}}
 return {id:visitor,obscured:false};
}
function note(p,day,data){p.reports.push({day,...data})}
function beginNight(s,at){
 const targetIds=live(s).map(p=>p.id);
 // Same number of privately assigned, role-independent route offers; no prearranged mandatory route.
 const offerCount=Math.min(s.players.length<=6?2:3,Math.max(1,targetIds.length-1));
 const offers=s.players.map(p=>({id:p.id,targets:shuffled(s,targetIds.filter(id=>id!==p.id)).slice(0,offerCount)}));
 s.case={day:s.day,targets:targetIds,offers,opening:s.day===1,visits:[],claims:[],auditVotes:[],audit:null,public:null,effects:[]};set(s,"night",at)
}
function closeNight(s,at){
 const c=s.case,active=new Set(c.targets);
 c.visits=s.players.map(p=>{const x=s.actions.find(a=>a.id===p.id),fallback=c.offers.find(q=>q.id===p.id).targets[0]??null,target=x?.target??fallback;return {id:p.id,target,submitted:!!x,recorded:target!==null,source:x?"choice":"default",alive:active.has(p.id)}});
 const maf=nightVisits(s,c).filter(x=>x.alive&&team(person(s,x.id))==="syndicate"&&(c.opening||team(person(s,x.target))!=="syndicate"));
 const capo=s.players.find(p=>p.role==="capo"&&p.alive&&p.charges>0);
 const priority=capo?maf.find(x=>x.id===capo.id)?.target:null;
 const choice=decide(s,maf,priority);if(choice.preferred){capo.charges--;c.effects.push({kind:"capo",actor:capo.id,target:choice.target})}
 c.plannedTarget=choice.target;c.openingMarker=c.opening?choice.target:null;
 const doctor=!c.opening?nightVisits(s,c).find(x=>x.alive&&person(s,x.id).role==="doctor"&&person(s,x.id).charges>0):null;
 if(doctor){const p=person(s,doctor.id);p.charges--;c.effects.push({kind:"protect",actor:p.id,target:doctor.target});note(p,c.day,{kind:"protection",target:doctor.target});}
 c.saved=!!doctor&&choice.target===doctor.target&&!c.opening;
 c.removed=c.opening||c.saved?null:choice.target;
 // Derive hard public location facts. Opening intrusion may be staged at ANY address, even an ally's.
 const candidates=c.targets.map(id=>({id,total:matching(s,c,id).length}));let marker=c.openingMarker??c.removed;
 if(marker===null){const hi=Math.max(0,...candidates.map(x=>x.total));marker=hi?candidates.filter(x=>x.total===hi).sort((a,b)=>a.id.localeCompare(b.id))[0].id:null;}
 const incident=c.opening?null:c.removed;
 // Opening only exposes a broad district trace in both experiments, not the planted exact address.
 const publicMode=c.opening?"district":s.mode;
 const traceScope=id=>publicMode==="district"?String(addr(s,id)):id;
 const publicScope=marker===null?null:traceScope(marker),publicCount=marker===null?0:nightVisits(s,c).filter(x=>traceScope(x.target)===publicScope).length;
 c.public={day:c.day,kind:c.openingMarker?"marker":c.removed?"missing":"quiet",removed:c.removed,scope:publicScope,count:publicCount,mode:publicMode,incident:incident??null,incidentCount:incident===null?null:countExact(c,incident)};
 if(!c.opening)s.peaceful=c.removed?0:s.peaceful+1;
 // First resolve and record all observations while actors are still present.
 for(const x of c.visits){
  const p=person(s,x.id);
  if(!x.recorded||x.target===null)continue;
  const others=matching(s,c,x.target).filter(q=>q.id!==p.id);
  note(p,c.day,{kind:"count",target:x.target,scope:scope(s,x.target),other:others.length});
  // Witnesses who already left the active council retain basic route observations and audit influence.
  if(!x.alive)continue;
  if(p.role==="photo"&&p.charges>0&&others.length){
   const observed=pick(s,others.map(q=>q.id).sort());p.charges--;note(p,c.day,{kind:"photo",target:x.target,scope:scope(s,x.target),...softIdentity(s,c,p.id,observed,"photo")});c.effects.push({kind:"photo",actor:p.id,target:observed});
  }
  if(p.role==="phone"&&(x.target!==p.id||s.mode==="district")){note(p,c.day,{kind:"phone",target:x.target,ownCount:countExact(c,p.id)});c.effects.push({kind:"phone",actor:p.id});}
  if(p.role==="bartender"&&x.target!==p.id){
   const v=actual(c,x.target);note(p,c.day,{kind:"mutual",target:x.target,reciprocal:!!v?.recorded&&v.target===p.id,submitted:!!v?.recorded});c.effects.push({kind:"mutual",actor:p.id});
  }
  if(p.role==="detective"&&p.charges>0&&x.target!==p.id){
   const v=actual(c,x.target);p.charges--;note(p,c.day,{kind:"exact-route",target:x.target,route:v?.target??null,submitted:!!v?.recorded});c.effects.push({kind:"exact-route",actor:p.id,target:x.target});
  }
  if(p.role==="map"){
   note(p,c.day,{kind:"map",districtCounts:DIST.slice(0,s.players.length>=8?4:3).map((_,i)=>({district:i,count:nightVisits(s,c).filter(v=>addr(s,v.target)===i).length}))});c.effects.push({kind:"map",actor:p.id});
  }
 }
 if(c.removed){const p=person(s,c.removed);p.alive=false;p.removed={source:"night",day:s.day};}
 set(s,"dawn",at);
}
function closeClaims(s,at){
 const c=s.case;
 c.claims=s.players.map(p=>{const x=s.actions.find(a=>a.id===p.id);return {id:p.id,target:x?.target??null,submitted:!!x&&!x.declined,declined:!!x?.declined}});
 // A missing statement is neither a proven lie nor a claim. A claimed home != omitted night route.
 const claimed=c.public.scope===null?c.claims.filter(x=>x.submitted&&x.target!==null).length:c.claims.filter(x=>x.submitted&&x.target!==null&&(c.public.mode==="district"?String(addr(s,x.target)):x.target)===c.public.scope).length;
 const count=c.public.count;const actualIncident=c.public.incidentCount,claimedIncident=c.public.incident===null?null:c.claims.filter(x=>x.submitted&&x.target===c.public.incident).length;
 c.conflict={actual:count,claimed,missing:c.claims.filter(x=>!x.submitted).length,kind:claimed>count?"over":claimed<count?"under":"equal",incident:actualIncident===null?null:{actual:actualIncident,claimed:claimedIncident,kind:claimedIncident>actualIncident?"over":claimedIncident<actualIncident?"under":"equal"}};
 // Deferred one-use professional evidence; still never identifies a faction.
 for(const x of c.visits){
  const p=person(s,x.id);if(!x.alive||!x.recorded||x.target===null||p.charges<=0)continue;
  if(p.role==="archivist"&&x.target!==p.id&&claimOf(c,x.target)?.submitted){
   p.charges--;note(p,c.day,{kind:"private-audit",target:x.target,matches:!mismatch(c,x.target)});c.effects.push({kind:"private-audit",actor:p.id,target:x.target});
  }
  if(p.role==="reporter"){
   const falseVisitors=matching(s,c,x.target).filter(v=>v.id!==p.id&&mismatch(c,v.id));
   if(falseVisitors.length){const id=pick(s,falseVisitors.map(v=>v.id).sort());p.charges--;note(p,c.day,{kind:"reporter",target:x.target,scope:scope(s,x.target),...softIdentity(s,c,p.id,id,"reporter")});c.effects.push({kind:"reporter",actor:p.id,target:id});}
  }
 }
 set(s,"audit",at);
}
function closeAudit(s,at){
 const c=s.case;c.auditVotes=s.actions.map(a=>({...a}));const choice=decide(s,c.auditVotes);
 if(choice.target){const id=choice.target,v=actual(c,id),statement=claimOf(c,id);
 c.audit={id,claim:statement?.target??null,actual:v?.target??null,recorded:!!v?.recorded,hasClaim:!!statement?.submitted,matches:statement?.submitted?!mismatch(c,id):null,tie:choice.tie};}
 else c.audit=null;
 set(s,"audit-result",at);
}
function closeVote(s,at){
 const c=s.case,tally=live(s).map(p=>({id:p.id,count:s.actions.filter(x=>x.target===p.id).length})),max=Math.max(0,...tally.map(x=>x.count));
 const top=tally.filter(x=>max>0&&x.count===max);const removed=top.length===1?top[0].id:null;
 if(removed){const p=person(s,removed);p.alive=false;p.removed={source:"vote",day:s.day};}
 c.verdict={removed,tie:top.length>1,counts:tally,ballots:live(s).concat(removed?[person(s,removed)]:[]).map(p=>({id:p.id,target:s.actions.find(x=>x.id===p.id)?.target??null}))};
 s.journal.push(publicCase(s,c));s.privateLog.push(clone(c));set(s,"verdict",at);
}
function endOrContinue(s,at,after){
 const w=win(s);if(w){if(after==="dawn"){s.journal.push(publicCase(s,s.case));s.privateLog.push(clone(s.case));}complete(s,w,w==="city"?"Все участники синдиката отстранены.":"Синдикат получил численное равенство или большинство.",at);return}
 if(after==="dawn"&&s.peaceful>=2){s.journal.push(publicCase(s,s.case));s.privateLog.push(clone(s.case));complete(s,"city","Две обычные ночи подряд без исчезновений: город взял улицы под контроль.",at);return}
 if(after==="verdict"){if(s.day>=D.maxDays){complete(s,"syndicate","Срок расследования истёк.",at);return}s.day++;beginNight(s,at);}
 else set(s,"claim",at);
}
function advance(s,at){
 switch(s.phase){case"briefing":beginNight(s,at);break;case"night":closeNight(s,at);break;case"dawn":endOrContinue(s,at,"dawn");break;case"claim":closeClaims(s,at);break;case"audit":closeAudit(s,at);break;case"audit-result":set(s,"discussion",at);break;case"discussion":set(s,"vote",at);break;case"vote":closeVote(s,at);break;case"verdict":endOrContinue(s,at,"verdict");break;}
}
function tick(old,now){if(!Number.isFinite(now)||now<old.clock)bad("Неверное время");if(old.phase==="complete")return old;const s=clone(old);s.clock=now;while(s.deadline!==null&&s.deadline<=now)advance(s,s.deadline);return s}
function actionOf(s,p){
 if(s.phase==="briefing"||s.phase==="discussion")return p.alive?"ready":null;
 if(s.phase==="night")return "visit";
 if(s.phase==="claim")return "claim";
 if(s.phase==="audit")return "audit";
 if(s.phase==="vote")return p.alive?"vote":null;
 return null;
}
function targets(s,p,a){
 if(a==="visit")return [...s.case.offers.find(x=>x.id===p.id).targets];
 if(a==="claim")return [...s.case.targets];
 if(a==="audit")return s.players.map(x=>x.id);
 if(a==="vote")return live(s).filter(q=>q.id!==p.id).map(q=>q.id);
 return [];
}
function act(old,id,action,payload,now){
 if(!payload||typeof payload!=="object"||Array.isArray(payload))bad("Некорректное действие");
 const s=clone(tick(old,now)),p=person(s,id);
 if(!p||payload.phaseId!==s.phaseId)bad("Этап завершён");
 if(s.phase==="complete"){
  if(action!=="replay"||id!==s.players[0].id||!Number.isInteger(payload.index)||payload.index< -1||payload.index>=s.privateLog.length||payload.index===s.replayIndex)bad("Действие недоступно");
  s.replayIndex=payload.index;s.phaseId=s.key+"-"+(++s.turn);s.clock=now;return s;
 }
 if(actionOf(s,p)!==action||s.actions.some(x=>x.id===id))bad("Действие недоступно или уже записано");
 let target=null;if(action!=="ready"){target=payload.target;if(((action==="visit"||action==="claim"&&payload.decline!==true)&&target===null)||(target!==null&&!targets(s,p,action).includes(target)))bad("Недопустимый выбор");}
 s.actions.push({id,target,...(action==="claim"&&payload.decline===true?{declined:true,target:null}:{})});
 // Night/claims/audit fixed: never expose player count/timing; testimony laid out simultaneously.
 if(["briefing","discussion","vote"].includes(s.phase)&&live(s).every(q=>s.actions.some(x=>x.id===q.id)))advance(s,now);
 return s;
}
function publicCase(s,c){
 if(!c||!c.public)return null;
 return {day:c.day,public:clone(c.public),claims:c.claims?.length?clone(c.claims):[],conflict:c.conflict?clone(c.conflict):null,audit:c.audit?clone(c.audit):null,verdict:c.verdict?clone(c.verdict):null};
}
function view(s,id=null){
 const p=person(s,id),c=s.case,showCase=!["briefing","night"].includes(s.phase),showClaims=["audit","audit-result","discussion","vote","verdict","complete"].includes(s.phase);
 const publicData=showCase&&c?.public?{...clone(c.public)}:null;
 const v={schema:2,game:"mafia-v2",mode:s.mode,peaceful:s.peaceful,phase:s.phase,phaseId:s.phaseId,day:s.day,deadline:s.deadline,startedAt:s.startedAt,instruction:TEXT[s.phase],districts:DIST.slice(0,s.players.length>=8?4:3),
 players:s.players.map(x=>({id:x.id,name:x.name,alive:x.alive,bot:x.bot,district:x.district,removed:x.removed?clone(x.removed):null})),public:publicData,claims:showClaims?clone(c?.claims??[]):[],conflict:showClaims?clone(c?.conflict??null):null,audit:["audit-result","discussion","vote","verdict","complete"].includes(s.phase)?clone(c?.audit??null):null,verdict:["verdict","complete"].includes(s.phase)?clone(c?.verdict??null):null,
 journal:clone(s.journal),rules:{maxDays:D.maxDays,teamCounts:{syndicate:s.players.length<=6?1:2,city:s.players.length-(s.players.length<=6?1:2)},possibleRoles:Object.keys(R).map(k=>({id:k,name:R[k].name,team:R[k].team,description:R[k].desc}))},winner:null};
 if(s.phase==="complete"){v.winner={team:s.winner,reason:s.winReason,roles:s.players.map(x=>({id:x.id,role:x.role,team:team(x),winner:team(x)===s.winner}))};v.reconstruction=clone(s.privateLog);v.replayIndex=s.replayIndex}
 if(p){const a=actionOf(s,p),already=s.actions.find(x=>x.id===id);v.me={id:p.id,role:p.role,roleName:R[p.role].name,description:R[p.role].desc,team:team(p),charges:p.charges,allies:team(p)==="syndicate"?s.players.filter(x=>x.id!==id&&team(x)==="syndicate").map(x=>x.id):[],alive:p.alive,reports:clone(p.reports),lastRoute:s.phase==="claim"||showClaims?clone(actual(c??{visits:[]},id)??null):null,action:a?{action:a,done:!!already,selected:already?.target??null,targets:targets(s,p,a),allowPass:a!=="ready"&&a!=="visit"&&a!=="claim",...(a==="claim"?{allowDecline:true}:{}),...(a==="visit"?{defaultTarget:targets(s,p,a)[0]}:{}),declined:!!already?.declined}:null}}
 return v;
}
return {init:setup,act,tick,view,ROLES:R,RULES:D,DISTRICTS:DIST};
});
