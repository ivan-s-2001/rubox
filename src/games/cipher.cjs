"use strict";
// Original bank, no dependencies. Server-only; expose view(), never raw state.
const BANK=[
 ["маяк","берег","свет","туман","сигнал"],["архив","папка","документ","пыль","полка"],["комета","хвост","космос","орбита","небо"],
 ["фонтан","струя","площадь","брызги","вода"],["кисть","художник","краска","холст","мазок"],["термос","чай","тепло","сосуд","поход"],
 ["медуза","щупальце","море","прозрачность","ожог"],["лифт","кабина","этаж","кнопка","шахта"],["рамка","фотография","край","портрет","стена"],
 ["скрипка","смычок","струна","концерт","музыка"],["сова","ночь","перо","лес","мудрость"],["замок","ключ","дверь","скважина","защита"],
 ["магнит","полюс","железо","притяжение","холодильник"],["сапог","обувь","лужа","подошва","голенище"],["спутник","орбита","связь","антенна","космос"],
 ["парус","ветер","мачта","яхта","плавание"],["лампа","свет","абажур","провод","темнота"],["мост","переправа","берег","река","опора"],
 ["билет","касса","проезд","место","сеанс"],["часы","стрелка","циферблат","время","минута"],["бумага","лист","письмо","чернила","тетрадь"],
 ["груша","фрукт","сладость","дерево","сад"],["снегирь","птица","зима","грудка","ветка"],["калейдоскоп","узор","стекло","зеркало","цвет"],
 ["кран","труба","вода","вентиль","капля"],["облако","небо","дождь","тень","ветер"],["черепаха","панцирь","рептилия","медлительность","пруд"],
 ["карта","маршрут","координата","север","масштаб"],["пирамида","вершина","Египет","грань","основание"],["печать","штамп","документ","чернила","оттиск"],
 ["зонт","дождь","спицы","капли","ручка"],["глобус","планета","экватор","ось","материк"],["конверт","марка","письмо","почта","адрес"],
 ["зеркало","отражение","стекло","рама","взгляд"],["скворечник","птица","домик","дерево","весна"],["барабан","ритм","палочка","звук","кожа"],
 ["мельница","мука","зерно","жернов","крыло"],["свитер","вязание","шерсть","тепло","нитка"],["тележка","колесо","магазин","груз","ручка"],
 ["подушка","сон","перья","кровать","мягкость"],["вулкан","лава","кратер","пепел","извержение"],["улитка","раковина","сад","медленно","усики"],
 ["светофор","цвет","перекрёсток","машина","стоп"],["аквариум","рыбка","стекло","вода","пузырёк"],["карусель","круг","лошадка","парк","вращение"],
 ["перчатка","рука","пальцы","зима","кожа"],["кактус","иголка","пустыня","горшок","растение"],["сирень","куст","весна","цветок","аромат"]
].map(([word,...clues])=>({word,clues}));
const TEAM_IDS=["amber","violet"],TEAM_NAMES={amber:"Янтарные",violet:"Фиолетовые"},MAX_ROUNDS=6;
const TIME={intro:4500,clue:45000,decode:30000,intercept:26000,reveal:8500,tiebreak:30000,tieReveal:6000};
const PAIRS=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>[i+1,j+1]).filter(x=>x[0]!==x[1])).flat();
const other=t=>TEAM_IDS.find(x=>x!==t),own=(o,k)=>Object.hasOwn(o,k);
const fail=(msg,status=400)=>{throw Object.assign(new Error(msg),{status});};
const rngFor=seed=>{let n=2166136261;for(const c of String(seed))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return()=>{n+=0x6d2b79f5;let z=n;z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);return((z^z>>>14)>>>0)/4294967296;}};
const int=(r,min,max)=>min+Math.floor(r()*(max-min+1)),pick=(r,items)=>items[Math.floor(r()*items.length)];
function shuffle(r,items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=int(r,0,i);[a[i],a[j]]=[a[j],a[i]];}return a;}
const normalized=s=>String(s??"").normalize("NFKC").toLowerCase().replace(/ё/g,"е").replace(/[^\p{L}\s-]/gu," ").replace(/\s+/g," ").trim();
const tokens=s=>normalized(s).split(/[\s-]+/).filter(Boolean);
const codeEq=(a,b)=>Array.isArray(a)&&a.length===2&&a[0]===b[0]&&a[1]===b[1];
const getTeam=(s,id)=>s.teams.find(t=>t.members.includes(id)),getPlayer=(s,id)=>s.players.find(p=>p.id===id),clone=v=>JSON.parse(JSON.stringify(v));
function phase(s,name,now){s.phase=name;s.turn++;s.rev++;s.phaseStarted=now;s.deadline=name==="complete"?null:now+TIME[name];return s;}
function roles(team,round){const a=team.members,n=a.length,i=(round-1)%n;return {captain:a[i],decoder:a[(i+1)%n],interceptor:a[(i+(n===2?1:2))%n]};}
function makePairPlan(r){return shuffle(r,[[1,2],[1,3],[1,4],[2,3],[2,4],[3,4]].map(([a,b])=>r()<.5?[a,b]:[b,a]));}
function prepare(s,now){const data=Object.create(null);for(const team of s.teams){const t=team.id;data[t]={roles:roles(team,s.round),code:[...s.secret[t].codes[s.round-1]],clues:null,decode:null,intercept:null,clueDone:false,decodeDone:false,interceptDone:false};}s.current=data;s.result=null;return phase(s,"intro",now);}
function init(players,seed="cipher",now=Date.now()){
 if(!Array.isArray(players)||players.length<4||players.length>10)fail("Для шифровальщиков нужны 4–10 игроков.");if(!Number.isFinite(now))fail("Неверное время.");
 const ids=new Set(),safe=players.map(p=>{if(!p||typeof p.id!=="string"||!p.id||p.id.length>120||ids.has(p.id))fail("Некорректный идентификатор игрока.");ids.add(p.id);const name=String(p.name??"").trim().slice(0,40);if(!name||/[\u0000-\u001f]/u.test(name))fail("Некорректное имя игрока.");return{id:p.id,name,bot:p.bot===true};});
 const r=rngFor(seed+":teams"),order=shuffle(r,safe.map(p=>p.id)),size=Math.floor(order.length/2);
 const teams=TEAM_IDS.map((id,i)=>({id,name:TEAM_NAMES[id],members:i===0?order.slice(0,size):order.slice(size),score:0,decoded:0,intercepted:0,timeoutPoints:0}));
 const deck=shuffle(rngFor(seed+":words"),BANK),secret=Object.create(null);
 TEAM_IDS.forEach((id,i)=>{secret[id]={words:deck.slice(i*4,i*4+4).map(x=>x.word),hints:deck.slice(i*4,i*4+4).map(x=>[...x.clues]),codes:makePairPlan(rngFor(seed+":codes:"+id))};});
 return prepare({game:"cipher",seed:String(seed),players:safe,teams,secret,round:1,rounds:MAX_ROUNDS,phase:null,turn:0,rev:0,phaseStarted:now,deadline:null,history:[],current:null,result:null,tie:null,winner:null},now);
}
function validateClues(s,t,value){
 if(!Array.isArray(value)||value.length!==2)fail("Нужны две подсказки.");
 const forbidden=new Set([...s.secret[t].words.flatMap(tokens),"один","два","три","четыре","первый","второй","третий","четвертый","первая","вторая","третья","четвертая","номер","код","позиция"]);
 const clues=value.map(clue=>{if(typeof clue!=="string"||clue.trim().length<2||clue.length>42||! /^[\p{L}\s-]+$/u.test(clue))fail("Подсказка: 2–42 буквы, без цифр и спецсимволов.");const words=tokens(clue);if(!words.length||words.some(w=>forbidden.has(w)))fail("Не называйте секретное слово, номер или позицию.");return clue.trim().replace(/\s+/g," ");});
 if(normalized(clues[0])===normalized(clues[1]))fail("Подсказки должны различаться.");return clues;
}
function validateCode(v){if(!Array.isArray(v)||v.length!==2||!v.every(x=>Number.isInteger(x)&&x>=1&&x<=4)||v[0]===v[1])fail("Выберите две разные цифры от 1 до 4, в правильном порядке.");return [...v];}
function settleRound(s,now){
 const entries=[];
 for(const team of s.teams){const t=team.id,d=s.current[t],o=s.current[other(t)],decoded=!!d.clueDone&&codeEq(d.decode,d.code),intercepted=!!o.clueDone&&codeEq(d.intercept,o.code),timeoutBonus=o.clueDone?0:1,delta=(decoded?2:0)+(intercepted?2:0)+timeoutBonus;
 team.score+=delta;team.decoded+=decoded?1:0;team.intercepted+=intercepted?1:0;team.timeoutPoints+=timeoutBonus;
 entries.push({team:t,clues:d.clues?[...d.clues]:null,code:[...d.code],decode:d.decode?[...d.decode]:null,intercept:d.intercept?[...d.intercept]:null,decoded,intercepted,timeoutBonus,delta,total:team.score});}
 s.result={round:s.round,entries};s.history.push({round:s.round,teams:entries.map(x=>({team:x.team,clues:x.clues,code:x.clues?x.code:null}))});return phase(s,"reveal",now);
}
function beginTie(s,now){
 const attempt=(s.tie?.attempt??0)+1,r=rngFor(s.seed+":tiebreak:"+attempt),side=Math.min(10,4+Math.floor((attempt-1)/2)),count=Math.min(side*side,side+2+attempt);
 const grid=Array.from({length:side*side},(_,i)=>({id:i,row:Math.floor(i/side)+1,col:i%side+1,value:int(r,1,9)})),selected=shuffle(r,grid).slice(0,count),path=selected.map(x=>x.id),target=selected.reduce((sum,x)=>sum+x.value,0);
 const submitters=Object.fromEntries(s.teams.map(t=>[t.id,t.members[(s.rounds+attempt-1)%t.members.length]]));
 s.tie={attempt,grid,path,target,side,submitters,answers:Object.create(null),result:null,max:9*count};return phase(s,"tiebreak",now);
}
function settleTie(s,now){const t=s.tie,rows=TEAM_IDS.map(team=>({team,value:own(t.answers,team)?t.answers[team]:null,distance:own(t.answers,team)?Math.abs(t.answers[team]-t.target):null})),distances=rows.filter(x=>x.distance!==null).map(x=>x.distance),best=distances.length?Math.min(...distances):null,winners=best===null?[]:rows.filter(x=>x.distance===best);t.result={target:t.target,rows,winner:winners.length===1?winners[0].team:null};return phase(s,"tieReveal",now);}
function afterReveal(s,now){if(s.round<s.rounds){s.round++;return prepare(s,now);}const [a,b]=s.teams;if(a.score!==b.score){s.winner=a.score>b.score?a.id:b.id;return phase(s,"complete",now);}return beginTie(s,now);}
function completed(s,now){if(s.tie.result.winner){s.winner=s.tie.result.winner;return phase(s,"complete",now);}return beginTie(s,now);}
const allClues=s=>TEAM_IDS.every(t=>s.current[t].clueDone),allDecoded=s=>TEAM_IDS.every(t=>s.current[t].decodeDone||!s.current[t].clueDone),allIntercepted=s=>TEAM_IDS.every(t=>s.current[t].interceptDone||!s.current[other(t)].clueDone);
function tick(s,now=Date.now()){
 if(!Number.isFinite(now))fail("Неверное время.");
 for(let guard=0;guard<8;guard++){const expired=s.deadline!==null&&now>=s.deadline;
 if(s.phase==="intro"&&expired){phase(s,"clue",now);continue;}if(s.phase==="clue"&&(expired||allClues(s))){phase(s,"decode",now);continue;}if(s.phase==="decode"&&(expired||allDecoded(s))){phase(s,"intercept",now);continue;}if(s.phase==="intercept"&&(expired||allIntercepted(s))){settleRound(s,now);continue;}if(s.phase==="reveal"&&expired){afterReveal(s,now);continue;}if(s.phase==="tiebreak"&&(expired||TEAM_IDS.every(t=>own(s.tie.answers,t)))){settleTie(s,now);continue;}if(s.phase==="tieReveal"&&expired){completed(s,now);continue;}break;}return s;
}
function act(s,id,action,payload={},now=Date.now()){
 tick(s,now);const p=getPlayer(s,id),team=getTeam(s,id);if(!p||!team)fail("Игрок не найден.",403);if(!payload||typeof payload!=="object"||payload.turn!==s.turn)fail("Этот ход уже завершился.",409);if(s.phase!==action||s.deadline===null||now>=s.deadline)fail("Сейчас другое задание.",409);const t=team.id,d=s.current[t];
 switch(action){
 case "clue":if(d.roles.captain!==id)fail("Подсказки отправляет капитан.",403);if(d.clueDone)fail("Подсказки уже переданы.",409);d.clues=validateClues(s,t,payload.clues);d.clueDone=true;break;
 case "decode":if(d.roles.decoder!==id)fail("Ваш код вводит расшифровщик.",403);if(!d.clueDone)fail("Подсказки не переданы.",409);if(d.decodeDone)fail("Ответ уже записан.",409);d.decode=validateCode(payload.code);d.decodeDone=true;break;
 case "intercept":if(d.roles.interceptor!==id)fail("Код соперника перехватывает назначенный игрок.",403);if(!s.current[other(t)].clueDone)fail("Соперник не передал подсказки.",409);if(d.interceptDone)fail("Ответ уже записан.",409);d.intercept=validateCode(payload.code);d.interceptDone=true;break;
 case "tiebreak":if(s.tie.submitters[t]!==id)fail("В тай-брейке отвечает назначенный игрок.",403);if(own(s.tie.answers,t))fail("Ответ уже записан.",409);if(!Number.isInteger(payload.value)||payload.value<0||payload.value>s.tie.max)fail("Введите целое число в указанном диапазоне.");s.tie.answers[t]=payload.value;break;
 default:fail("На этом экране нет игровых действий.",409);}
 s.rev++;return tick(s,now);
}
function view(s,id=null){
 const player=getPlayer(s,id),t=player?getTeam(s,id)?.id:null;
 const teamView=s.teams.map(x=>({id:x.id,name:x.name,members:[...x.members],score:x.score,decoded:x.decoded,intercepted:x.intercepted,timeoutPoints:x.timeoutPoints}));
 const publicTeams=TEAM_IDS.map(team=>{const d=s.current[team];return{team,roles:{...d.roles},clueDone:d.clueDone,decoded:d.decodeDone,intercepted:d.interceptDone,clues:["decode","intercept","reveal"].includes(s.phase)&&d.clues?[...d.clues]:null};});
 const me=player?{id:player.id,name:player.name,bot:player.bot,team:t,role:null,canAct:false,submitted:false}:null;
 if(me&&t){const d=s.current[t];if(s.phase==="clue"){me.role=d.roles.captain===id?"captain":"waiting";me.submitted=d.roles.captain===id&&d.clueDone;me.canAct=me.role==="captain"&&!me.submitted;if(me.role==="captain"){me.words=[...s.secret[t].words];me.code=[...d.code];}}
 else if(s.phase==="decode"){me.role=d.roles.decoder===id?"decoder":"waiting";me.submitted=me.role==="decoder"&&d.decodeDone;me.canAct=me.role==="decoder"&&d.clueDone&&!me.submitted;if(me.role==="decoder"){me.words=[...s.secret[t].words];me.clues=d.clues?[...d.clues]:null;}}
 else if(s.phase==="intercept"){me.role=d.roles.interceptor===id?"interceptor":"waiting";me.submitted=me.role==="interceptor"&&d.interceptDone;me.canAct=me.role==="interceptor"&&s.current[other(t)].clueDone&&!me.submitted;if(me.role==="interceptor"){me.opponent=other(t);me.clues=s.current[other(t)].clues?[...s.current[other(t)].clues]:null;}}
 else if(s.phase==="tiebreak"){me.role=s.tie.submitters[t]===id?"tie":"waiting";me.submitted=me.role==="tie"&&own(s.tie.answers,t);me.canAct=me.role==="tie"&&!me.submitted;}}
 const tie=s.tie&&["tiebreak","tieReveal","complete"].includes(s.phase)?{attempt:s.tie.attempt,grid:clone(s.tie.grid),path:[...s.tie.path],side:s.tie.side,max:s.tie.max,submitters:{...s.tie.submitters},submitted:Object.fromEntries(TEAM_IDS.map(t=>[t,own(s.tie.answers,t)])),result:["tieReveal","complete"].includes(s.phase)?clone(s.tie.result):null}:null;
 return{game:s.game,phase:s.phase,turn:s.turn,rev:s.rev,phaseStarted:s.phaseStarted,deadline:s.deadline,round:s.round,rounds:s.rounds,players:s.players.map(x=>({...x})),teams:teamView,transmissions:publicTeams,me,history:clone(s.history),result:s.phase==="reveal"||s.phase==="complete"?clone(s.result):null,tie,winner:s.winner};
}
function similarity(a,b){const x=tokens(a),y=tokens(b);let score=0;for(const i of x)for(const j of y){if(i===j)score+=4;else if(i.length>=4&&j.length>=4&&i.slice(0,4)===j.slice(0,4))score+=2;}return score;}
function guessFrom(r,clues,evidence,skill){if(r()>skill)return [...pick(r,PAIRS)];const options=PAIRS.map(code=>({code,score:code.reduce((v,pos,i)=>v+Math.max(0,...evidence[pos-1].map(text=>similarity(clues[i],text))),0)})),best=Math.max(...options.map(x=>x.score));return [...pick(r,options.filter(x=>x.score===best)).code];}
function bot(s,id,now=Date.now()){
 tick(s,now);const p=getPlayer(s,id),team=getTeam(s,id);if(!p?.bot||!team)return false;const t=team.id,d=s.current[t];
 if(s.phase==="clue"?(d.roles.captain!==id||d.clueDone):s.phase==="decode"?(d.roles.decoder!==id||!d.clueDone||d.decodeDone):s.phase==="intercept"?(d.roles.interceptor!==id||!s.current[other(t)].clueDone||d.interceptDone):s.phase==="tiebreak"?(s.tie.submitters[t]!==id||own(s.tie.answers,t)):true)return false;
 const r=rngFor(s.seed+":bot:"+s.turn+":"+id),due=s.phaseStarted+int(r,1000,4300);if(now<due)return false;const visible=view(s,id),me=visible.me;if(!me?.canAct)return false;let payload={turn:s.turn},action=s.phase;
 if(action==="clue"){const hints=me.words.map(word=>BANK.find(x=>x.word===word)?.clues??[]),used=new Set();payload.clues=me.code.map(n=>{const list=shuffle(r,hints[n-1]).filter(x=>!used.has(normalized(x))&&!me.words.some(w=>normalized(w)===normalized(x)));const chosen=list[0]??"ассоциация";used.add(normalized(chosen));return chosen;});}
 else if(action==="decode"){const evidence=me.words.map(word=>[word,...(BANK.find(x=>x.word===word)?.clues??[])]);payload.code=guessFrom(r,me.clues,evidence,.68);}
 else if(action==="intercept"){const evidence=Array.from({length:4},()=>[]);for(const round of visible.history){const x=round.teams.find(x=>x.team===me.opponent);if(x?.clues)x.code.forEach((n,i)=>evidence[n-1].push(x.clues[i]));}payload.code=guessFrom(r,me.clues,evidence,.74);}
 else if(action==="tiebreak"){const sum=visible.tie.path.reduce((v,id)=>v+visible.tie.grid.find(x=>x.id===id).value,0);payload.value=Math.max(0,Math.min(visible.tie.max,sum+(r()<.55?0:pick(r,[-3,-2,-1,1,2,3]))));}else return false;
 act(s,id,action,payload,now);return true;
}
module.exports={init,act,tick,view,bot};
