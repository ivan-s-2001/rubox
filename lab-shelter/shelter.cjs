"use strict";
const MAX=10,MIN=4;
const DOMAINS={water:"Вода и санитария",power:"Энергия и ремонт",care:"Медицина и питание"};
const jobs=[
 ["Гидролог","water","Полевые анализы воды"],["Фельдшер","care","Первая помощь"],["Электромеханик","power","Ремонт распределителя"],["Санитарный инженер","water","Очистка резервуаров"],["Повар экспедиции","care","Рационы из запасов"],["Техник связи","power","Наладка аппаратуры"],["Лаборант","water","Контроль качества воды"],["Ветеринар","care","Гигиена и обработка ран"],
 ["Геодезист","power","Чтение технических схем"],["Садовод","care","Сохранение урожая"],["Мастер сантехники","water","Замена фильтров"],["Смотритель музея","power","Консервация оборудования"],["Координатор экспедиции","care","Распределение задач и смен"],["Начальник ремонтной смены","power","Организация ремонта"],["Начальник службы снабжения","water","Учёт и логистика резервуаров"]];
const skills=[
 ["Первая помощь","care"],["Ремонт мелких приборов","power"],["Санитарная подготовка","water"],["Учет запасов","care"],["Сборка простых устройств","power"],["Уход за растениями","water"],["Составление меню","care"],["Чтение схем","power"],["Контроль герметичности","water"],["Переносная связь","power"],["Планирование смен","care"],["Проверка водосбора","water"],["Учет оборудования","power"],["Ведение сменного журнала","care"],["Учет санитайзеров","water"]];
const quirks=["Записывает всё в блокнот","Не любит менять планы","Упрямо чинит даже списанное","Спорит с инструкцией","Боится импровизации","Старается всем помочь","Хранит вещи на потом","Любит делегировать","Нуждается в тишине","Часто передумывает","Доводит задачи до конца","Слишком осторожен"];
const inventory=["Фонарь и запас батареек","Катушка кабеля","Механический таймер","Папка с инструкциями","Набор ключей","Термометр","Компас","Ручной насос","Карта тоннелей","Рация"];
const experiences=["Год работы на полярной станции","Руководил маленькой экспедицией","Вёл ночные дежурства","Участвовал в ремонте музея","Организовывал склад","Учился в полевых условиях","Координировал волонтёров","Работал под землёй","Готовил автономную стоянку","Организовал сменный график"];
const disasters=[
 {title:"Молчание маяка",story:"Солнечная буря вывела связь из строя. Подземная станция автономна, но запасы ограничены.",focus:"power"},
 {title:"Соль над городом",story:"Долгая засуха оставила систему водоснабжения без подпитки. Станция доживает до прибытия экспедиции.",focus:"water"},
 {title:"Длинная белая ночь",story:"Неожиданный мороз остановил транспорт. Пункт эвакуации ждёт окна погоды.",focus:"care"},
 {title:"Туманная долина",story:"Неизвестный природный феномен закрыл дороги. Станция должна выдержать до открытия безопасного маршрута.",focus:"water"}
];
const events=[
 {title:"Ночной обход",text:"Система потребовала срочной диагностики резервного питания.",domain:"power"},
 {title:"Сорванная пломба",text:"Команда обнаружила протечку в санитарном отсеке.",domain:"water"},
 {title:"Пересчёт запасов",text:"В журнале недостача продуктов. Нужно пересмотреть пайки.",domain:"care"},
 {title:"Сбой связи",text:"Радиомаяк перестал выходить на связь. Нужен ремонт.",domain:"power"},
 {title:"Запасной резервуар",text:"Очистка резервуара займёт больше времени.",domain:"water"},
 {title:"Доставка задерживается",text:"Грузовой рейс отложен. Рационы надо распределить заново.",domain:"care"}];
const drills=[
 {q:"На складе 12 ящиков. В каждом четвёртом лежит аварийный запас, остальные обычные. Сколько обычных ящиков?",a:["9","3","8"],correct:0},
 {q:"В журнале три записи: «проверка в 09:00», «передача ключа на час позже», «осмотр за полчаса до передачи». Во сколько осмотр?",a:["10:30","09:30","08:30"],correct:1},
 {q:"Код двери записан как 2, 5, 9, 14, … . Какое число должно быть следующим?",a:["18","21","20"],correct:2},
 {q:"Три дежурства: Аня раньше Бориса, Борис раньше Веры. Кто пришёл вторым?",a:["Борис","Аня","Вера"],correct:0},
 {q:"Из 15 одинаковых жетонов 4 уже выдали. Остаток делят поровну между тремя людьми. Сколько останется после деления?",a:["0","2","1"],correct:1},
 {q:"На складе есть 5 зелёных, 3 белых и 2 красных коробки. Сколько коробок не белые?",a:["5","8","7"],correct:2},
 {q:"В таблице комнаты обозначены Р, С, Т. Р находится между С и Т, С — слева от Т. Что стоит слева от Р?",a:["С","Т","Р"],correct:0},
 {q:"Таймер показывает остаток 18 минут. После первой операции прошло 7 минут, после второй ещё 5. Сколько осталось?",a:["7","6","5"],correct:1}
];
const own=(o,k)=>Object.hasOwn(o,k),obj=()=>Object.create(null),fail=(msg,code="invalid")=>{throw Object.assign(new Error(msg),{code});};
function rand(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng;}
function shuffle(s,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=rand(s)%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function phase(s,name,now,seconds){s.phase=name;s.phaseId++;s.deadline=seconds===null?null:now+seconds*1000;}
const active=s=>s.players.filter(p=>s.alive.includes(p.id));
const all=(players,dict)=>players.every(p=>own(dict,p.id));
const find=(s,id)=>s.players.find(p=>p.id===id);
const resources=()=>({water:0,power:0,care:0});
function init(players,seed=1,now=Date.now()){
 if(!Array.isArray(players)||players.length<MIN||players.length>MAX)fail("Для «Убежища» нужно 4–10 игроков.");
 if(players.some(p=>!p||typeof p.id!=="string"||!p.id||p.id.length>120||typeof p.name!=="string"||!p.name.trim())||new Set(players.map(p=>p.id)).size!==players.length)fail("Игроки должны иметь разные идентификаторы.");
 const s={rng:Number(seed)>>>0,players:players.map(p=>({id:p.id,name:p.name,bot:p.bot===true})),hostId:players.find(p=>!p.bot)?.id??players[0].id,phaseId:0,phase:"",deadline:null,alive:players.map(p=>p.id),capacity:Math.ceil(players.length/2),roundIndex:0,roles:obj(),revealed:obj(),scores:obj(),archive:[],round:null,tie:[],result:null,seed:Number(seed)>>>0};
 s.disaster=shuffle(s,disasters)[0];s.eventPlan=shuffle(s,events);s.drillPlan=shuffle(s,drills);s.tie=shuffle(s,s.alive);
 const domainJobs=Object.keys(DOMAINS).map(d=>shuffle(s,jobs.filter(x=>x[1]===d))[0]);
 const pool=shuffle(s,[...domainJobs,...shuffle(s,jobs.filter(j=>!domainJobs.includes(j))).slice(0,players.length-3)]);
 const q=shuffle(s,quirks),skillPool=shuffle(s,skills);
 s.players.forEach((p,i)=>{
  const j=pool[i],k=skillPool.findIndex(x=>x[1]!==j[1]),a=skillPool.splice(Math.max(0,k),1)[0];
  s.roles[p.id]={cards:[{id:"job",label:j[0],detail:j[2],domain:j[1]},{id:"skill",label:a[0],detail:"Дополнительная подготовка",domain:a[1]},{id:"trait",label:q[i],detail:"Особенность вымышленного персонажа",domain:null},{id:"tool",label:inventory[i],detail:"Личный предмет: аргумент в обсуждении",domain:null},{id:"mission",label:experiences[i],detail:"Вымышленный опыт: аргумент в обсуждении",domain:null}]};
  s.revealed[p.id]=[];s.scores[p.id]=0;
 });
 begin(s,now);return s;
}
function begin(s,now){
 s.round={event:s.eventPlan[s.roundIndex],drill:s.drillPlan[s.roundIndex],reveals:obj(),plans:obj(),arguments:obj(),votes:obj(),drills:obj(),result:null};phase(s,"brief",now,null);
}
function availableCards(s,id){return s.roles[id].cards.filter(c=>!s.revealed[id].some(x=>x.id===c.id));}
function collectReveals(s,now){
 for(const p of active(s))if(own(s.round.reveals,p.id))s.revealed[p.id].push(s.roles[p.id].cards.find(c=>c.id===s.round.reveals[p.id]));
 phase(s,"event",now,null);
}
function collectPlans(s,now){
 for(const p of s.players)if(s.round.drills[p.id]===s.round.drill.correct)s.scores[p.id]+=2;
 phase(s,"discussion",now,null);
}
function aggregateVotes(s,now){
 const eligible=s.alive,counts=Object.fromEntries(eligible.map(id=>[id,0]));
 for(const target of Object.values(s.round.votes))if(own(counts,target))counts[target]++;
 const max=Math.max(...Object.values(counts)),tied=eligible.filter(id=>counts[id]===max),removed=s.tie.find(id=>tied.includes(id));
 s.alive=s.alive.filter(id=>id!==removed);
 const plans=resources();
 for(const id of s.alive){const domain=s.round.plans[id];if(domain&&own(plans,domain))plans[domain]+=1;}
 const result={removed,votes:counts,tied:tied.length>1,tieReason:max===0?"Ни одного голоса — резервная жеребьёвка.":tied.length>1?"Равенство голосов — заранее назначенная жеребьёвка.":null,plans,drillAnswer:s.round.drill.correct,drillCorrect:s.players.filter(p=>s.round.drills[p.id]===s.round.drill.correct).map(p=>p.id)};
 s.round.result=result;
 s.archive.push({index:s.roundIndex+1,event:s.round.event.title,...result});
 phase(s,"review",now,null);
}
function beginFinal(s,now){s.finalDrill=s.drillPlan[s.roundIndex+1];s.finalAnswers=obj();phase(s,"final-task",now,35);}
function needs(s,revealEvent=true){
 const base=s.capacity-1,needed={water:base,power:base,care:base};needed[s.disaster.focus]=base+1;
 if(s.players.length<=5){for(const d of Object.keys(needed))needed[d]=d===s.disaster.focus?(s.players.length===4?2:3):1;}
 for(const e of s.eventPlan.slice(0,s.roundIndex+(revealEvent?1:0)))needed[e.domain]++;
 return needed;
}
function reserve(s){const totals=resources();for(const rec of s.archive)for(const d of Object.keys(totals))if(rec.plans[d]>0)totals[d]++;return totals;}
function visibleCrewPotential(s){const totals=resources();for(const id of s.alive)for(const c of s.revealed[id])if(c.domain)totals[c.domain]++;return totals;}
function final(s,now){
 for(const p of s.players)if(s.finalAnswers[p.id]===s.finalDrill.correct)s.scores[p.id]+=3;
 const supply=resources();
 for(const id of s.alive){const cards=s.roles[id].cards;supply[cards[0].domain]++;if(s.revealed[id].some(x=>x.id==="skill"))supply[cards[1].domain]++;}
 for(const [d,amount] of Object.entries(reserve(s)))supply[d]+=amount;
 const needed=needs(s),gaps=Object.keys(needed).filter(d=>supply[d]<needed[d]);
 const ranked=[...s.players].sort((a,b)=>s.scores[b.id]-s.scores[a.id]||Number(s.finalAnswers[b.id]===s.finalDrill.correct)-Number(s.finalAnswers[a.id]===s.finalDrill.correct)||s.tie.indexOf(a.id)-s.tie.indexOf(b.id));
 s.result={teamWin:gaps.length===0,supply,needed,gaps,crew:[...s.alive],winner:ranked[0].id,ranking:ranked.map(p=>({id:p.id,points:s.scores[p.id]})),finalAnswer:s.finalDrill.correct,individualTie:ranked.length>1&&s.scores[ranked[0].id]===s.scores[ranked[1].id],allRoles:s.alive.map(id=>({id,cards:[...s.roles[id].cards]}))};
 phase(s,"final",now,null);
}
function act(s,id,action,payload={},now=Date.now()){
 const p=find(s,id);if(!p)fail("Игрок не найден.","forbidden");
 if(payload===null||typeof payload!=="object"||Array.isArray(payload))fail("Неверные данные.");
 if(payload.phaseId!==s.phaseId)fail("Этот этап закончился.","stale");
 if(s.deadline!==null&&now>=s.deadline)fail("Время закончилось.","timeout");
 const alive=s.alive.includes(id),r=s.round;
 if(action==="advance"){
  if(id!==s.hostId)fail("Режиссёрский пульт доступен только ведущему.","forbidden");
  if(s.phase==="brief")phase(s,"reveal",now,35);
  else if(s.phase==="event")phase(s,"planning",now,40);
  else if(s.phase==="discussion")phase(s,"argument",now,40);
  else if(s.phase==="ballot-brief")phase(s,"vote",now,35);
  else if(s.phase==="review"){if(s.alive.length<=s.capacity)beginFinal(s,now);else{s.roundIndex++;begin(s,now);}}
  else fail("Подождите завершения этапа.","phase");
  return s;
 }
 if(action==="reveal"&&s.phase==="reveal"){
  if(!alive)fail("Роль уже выведена из отбора.","forbidden");
  if(own(r.reveals,id))fail("Карта уже раскрыта.","duplicate");
  if(typeof payload.card!=="string"||!availableCards(s,id).some(c=>c.id===payload.card))fail("Эта карта недоступна.");
  r.reveals[id]=payload.card;if(all(active(s),r.reveals))collectReveals(s,now);
 }else if(action==="drill"&&s.phase==="planning"){
  if(own(r.drills,id))fail("Ответ уже записан.","duplicate");
  if(!Number.isInteger(payload.value)||payload.value<0||payload.value>=r.drill.a.length)fail("Выберите ответ из списка.");
  r.drills[id]=payload.value;if(all(s.players,r.drills)&&all(active(s),r.plans))collectPlans(s,now);
 }else if(action==="plan"&&s.phase==="planning"){
  if(!alive)fail("Решения по ресурсам принимают кандидаты.","forbidden");
  if(own(r.plans,id))fail("Ваш план уже принят.","duplicate");
  if(typeof payload.domain!=="string"||!own(DOMAINS,payload.domain))fail("Выберите ресурс.");
  r.plans[id]=payload.domain;if(all(s.players,r.drills)&&all(active(s),r.plans))collectPlans(s,now);
 }else if(action==="argument"&&s.phase==="argument"){
  if(!alive)fail("Аргументы в отборе принадлежат кандидатам.","forbidden");
  if(own(r.arguments,id))fail("Аргумент уже записан.","duplicate");
  if(typeof payload.text!=="string"||payload.text.trim().length<1||payload.text.trim().length>180||/[\u0000-\u001f]/u.test(payload.text))fail("Аргумент: от 1 до 180 символов.");
  r.arguments[id]=payload.text.trim();if(all(active(s),r.arguments))phase(s,"ballot-brief",now,null);
 }else if(action==="vote"&&s.phase==="vote"){
  if(!alive)fail("Голосуют только кандидаты.","forbidden");
  if(own(r.votes,id))fail("Голос уже принят.","duplicate");
  if(typeof payload.target!=="string"||payload.target===id||!s.alive.includes(payload.target))fail("Выберите другого кандидата.");
  r.votes[id]=payload.target;if(all(active(s),r.votes))aggregateVotes(s,now);
 }else if(action==="final-answer"&&s.phase==="final-task"){
  if(own(s.finalAnswers,id))fail("Ответ уже принят.","duplicate");
  if(!Number.isInteger(payload.value)||payload.value<0||payload.value>=s.finalDrill.a.length)fail("Выберите ответ из списка.");
  s.finalAnswers[id]=payload.value;if(all(s.players,s.finalAnswers))final(s,now);
 }else fail("Действие недоступно на этом этапе.","phase");
 return s;
}
function tick(s,now=Date.now()){
 if(s.deadline===null||now<s.deadline)return s;
 if(s.phase==="reveal")collectReveals(s,now);else if(s.phase==="planning")collectPlans(s,now);else if(s.phase==="argument")phase(s,"ballot-brief",now,null);else if(s.phase==="vote")aggregateVotes(s,now);else if(s.phase==="final-task")final(s,now);return s;
}
const publicDrill=d=>({q:d.q,a:[...d.a]});
function view(s,id=null){
 const p=id===null?null:find(s,id);if(id!==null&&!p)fail("Игрок не найден.","forbidden");
 const r=s.round,alive=p&&s.alive.includes(id),showArgs=["ballot-brief","vote","review","final-task","final"].includes(s.phase),showEvent=!["brief","reveal"].includes(s.phase);
 return {
  phase:s.phase,phaseId:s.phaseId,deadline:s.deadline,round:s.roundIndex+1,totalRounds:s.players.length-s.capacity,capacity:s.capacity,disaster:{...s.disaster},domains:{...DOMAINS},
  players:s.players.map(x=>({id:x.id,name:x.name,bot:x.bot,alive:s.alive.includes(x.id),points:s.scores[x.id],revealed:s.revealed[x.id].map(c=>({...c})),...(showArgs?{argument:r.arguments[x.id]??null}:{})})),
  ledger:{needed:needs(s,showEvent),prepared:reserve(s),revealedPotential:visibleCrewPotential(s)},
  event:showEvent?{...r.event}:null,drill:s.phase==="planning"?publicDrill(r.drill):s.phase==="final-task"?publicDrill(s.finalDrill):null,
  progress:{reveal:Object.keys(r.reveals).length,planning:Object.keys(r.plans).length,drill:Object.keys(r.drills).length,argument:Object.keys(r.arguments).length,vote:Object.keys(r.votes).length,final:Object.keys(s.finalAnswers??{}).length},
  result:s.phase==="review"?structuredClone(r.result):s.phase==="final"?structuredClone(s.result):null,
  archive:s.archive.map(x=>structuredClone(x)),
  you:p?{id,host:id===s.hostId,alive,role:s.roles[id].cards.map(c=>({...c})),available:availableCards(s,id).map(c=>({...c})),voted:own(r.votes,id),revealed:own(r.reveals,id),planned:own(r.plans,id),argued:own(r.arguments,id),drilled:own(r.drills,id),finalAnswered:own(s.finalAnswers??{},id)}:null
 };
}
function bot(s,id,now=Date.now()){
 const p=find(s,id);if(!p||!p.bot)fail("Бот не найден.","forbidden");
 const pid=s.phaseId,alive=s.alive.includes(id),r=s.round,go=(a,v)=>act(s,id,a,{phaseId:pid,...v},now);
 if(s.deadline!==null&&now>=s.deadline)return tick(s,now);
 if(s.phase==="reveal"&&alive&&!own(r.reveals,id)){const choices=availableCards(s,id);if(choices.length)go("reveal",{card:choices.find(c=>c.id==="job")?.id??choices[0].id});}
 else if(s.phase==="planning"){
  if(!own(r.drills,id))go("drill",{value:rand(s)%3===0?rand(s)%r.drill.a.length:r.drill.correct});
  if(s.phaseId===pid&&alive&&!own(r.plans,id))go("plan",{domain:rand(s)%3===0?Object.keys(DOMAINS)[rand(s)%3]:r.event.domain});
 }else if(s.phase==="argument"&&alive&&!own(r.arguments,id))go("argument",{text:"Готов работать по расписанию и взять на себя "+DOMAINS[r.event.domain].toLowerCase()+"."});
 else if(s.phase==="vote"&&alive&&!own(r.votes,id)){const others=active(s).filter(x=>x.id!==id);go("vote",{target:others[rand(s)%others.length].id});}
 else if(s.phase==="final-task"&&!own(s.finalAnswers,id))go("final-answer",{value:rand(s)%3===0?rand(s)%s.finalDrill.a.length:s.finalDrill.correct});
 return s;
}
module.exports={init,act,tick,view,bot};
