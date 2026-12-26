"use strict";
const DURATION=30_000,TIE_DURATION=20_000,ROUND_COUNT=6,MIN=4,MAX=10;
const own=(o,k)=>Object.hasOwn(o,k),obj=()=>Object.create(null);
const fail=(message,code="invalid")=>{throw Object.assign(new Error(message),{code});};
const author=(id,prompt,answers)=>({id,prompt,source:{kind:"editorial",title:"Авторский игровой рейтинг"},answers:answers.map(([label,aliases=[]])=>({label,aliases}))});
const bank=[
 author("bag","Что чаще всего забывают взять, выходя из дома?",[["Ключи",["ключ","ключи от дома"]],["Телефон",["мобильник","смартфон","тел","телефончик"]],["Кошелёк",["кошелек","портмоне"]],["Документы",["паспорт"]],["Наушники",["гарнитура"]],["Зонт",["зонтик"]]]),
 author("queue","Чем люди занимаются, пока стоят в длинной очереди?",[["Смотрят в телефон",["телефон","сидят в телефоне","листают телефон","листают соцсети","смотрят телефон"]],["Разговаривают",["болтают","общаются"]],["Жалуются",["возмущаются","ругаются"]],["Смотрят на часы",["проверяют время","часы"]],["Слушают музыку",["музыка","наушники"]],["Молча ждут",["ждут","стоят","ничего"]]]),
 author("guest","Что гость может принести к чаю?",[["Торт",["тортик"]],["Конфеты",["конфета","шоколад"]],["Печенье",["печенюшки"]],["Пирог",["пирожок","пироги"]],["Фрукты",["яблоки","мандарины"]],["Варенье",["джем"]]]),
 author("fridge","Что бывает на дверце холодильника?",[["Магниты",["магнит","магнитики"]],["Записки",["записка","список покупок"]],["Фотографии",["фото","фотки"]],["Календарь",["календарик"]],["Детские рисунки",["рисунки","рисунок"]],["Наклейки",["стикеры","наклейка"]]]),
 author("vacation","Что люди делают первым делом, приехав на отдых?",[["Заселяются",["заселение","едут в отель","в отель","отель"]],["Разбирают вещи",["разбирают чемодан","распаковывают чемодан"]],["Идут поесть",["едят","кушают","поесть"]],["Осматривают окрестности",["гуляют","идут гулять","смотрят город"]],["Фотографируются",["делают фото","фоткаются"]],["Ложатся отдыхать",["спят","отдыхают","ложатся спать"]]]),
 author("phone","Что человек чаще всего делает, если телефон разрядился?",[["Ищет зарядку",["зарядка","зарядить","заряжает"]],["Просит чужой телефон",["просит телефон","одалживает телефон"]],["Идёт домой",["домой"]],["Подключает пауэрбанк",["пауэрбанк","павербанк","повербанк"]],["Ругается",["злится","возмущается"]],["Откладывает дела",["ждет","ждёт"]]]),
 author("weather","Что люди обычно обсуждают с незнакомцем в лифте?",[["Погоду",["погода","про погоду"]],["Этаж",["на какой этаж","какой этаж"]],["Работу лифта",["лифт","поломка лифта"]],["Ремонт дома",["ремонт"]],["Домашних животных",["собак","кошек","питомцев"]],["Ничего",["молчат","молчание"]]]),
 author("picnic","Что нередко забывают взять на пикник?",[["Воду",["вода"]],["Салфетки",["салфетка"]],["Посуду",["тарелки","стаканы","приборы"]],["Пакеты для мусора",["пакеты","мусорные пакеты"]],["Плед",["покрывало","коврик"]],["Соль",["солонка"]]]),
 author("work","Как человек обычно оправдывает опоздание на встречу?",[["Пробки",["пробка","заторы","затор"]],["Проспал",["проспала","проспать"]],["Транспорт",["автобус","маршрутка","метро"]],["Забыл время",["перепутал время","забыл"]],["Срочное дело",["дела","задержался на работе"]],["Не сработал будильник",["будильник","не услышал будильник"]]]),
 author("desk","Что часто лежит на рабочем столе кроме компьютера?",[["Чашка",["кружка","стакан","чай"]],["Блокнот",["тетрадь","ежедневник"]],["Ручка",["ручки","карандаш"]],["Телефон",["смартфон","мобильник"]],["Документы",["бумаги","листочки"]],["Сладости",["конфеты","печенье"]]]),
 author("photo","Что может испортить групповую фотографию?",[["Закрытые глаза",["моргнул","моргнула","кто то моргнул"]],["Смазанный кадр",["размыто","смазалось","не в фокусе"]],["Плохой свет",["освещение","темно"]],["Неудачная поза",["поза","криво встал"]],["Посторонний в кадре",["прохожий","лишний человек"]],["Палец на объективе",["палец","закрытый объектив"]]]),
 author("weekend","Что хочется сделать в первый свободный выходной?",[["Выспаться",["спать","поспать","сон"]],["Прогуляться",["гулять","прогулка"]],["Посмотреть фильм",["кино","фильм","сериал"]],["Встретиться с друзьями",["друзья","встретить друзей"]],["Заняться домом",["уборка","помыть полы","домашние дела"]],["Приготовить вкусное",["готовить","готовка"]]])
];
const estimates=[
 {question:"Сколько минут составляет 36 часов?",answer:2160,min:0,max:10000},
 {question:"Сколько секунд в 18 минутах?",answer:1080,min:0,max:10000},
 {question:"Сколько сантиметров в 32 метрах?",answer:3200,min:0,max:10000},
 {question:"Сколько минут в пяти сутках?",answer:7200,min:0,max:10000}
];
function normalizeText(value){return String(value??"").normalize("NFKC").toLowerCase().replace(/ё/g,"е").replace(/[\p{P}\p{S}]+/gu," ").replace(/\s+/g," ").trim();}
const clean=(value,min,max,label)=>{if(typeof value!=="string")fail(label+": нужен текст");const s=value.trim();if(s.length<min||s.length>max||/[\u0000-\u001f]/u.test(s))fail(label+": неверная длина");return s;};
function normalizePack(input){
 if(!input||input.version!==1||!Array.isArray(input.questions)||input.questions.length<ROUND_COUNT||input.questions.length>300)fail("Нужен набор версии 1 из 6–300 вопросов.");
 const seen=new Set(),ids=new Set();
 const questions=input.questions.map(q=>{
  const id=clean(q?.id,1,80,"ID вопроса"),prompt=clean(q?.prompt,3,200,"Вопрос"),key=normalizeText(prompt);
  if(ids.has(id)||seen.has(key))fail("Вопросы не должны повторяться.");ids.add(id);seen.add(key);
  if(!Array.isArray(q.answers)||q.answers.length<3||q.answers.length>8)fail("Нужны 3–8 групп ответов.");
  const source=q.source;
  if(!source||!["editorial","survey"].includes(source.kind))fail("Укажите тип источника: авторский рейтинг или результаты опроса.");
  const src={kind:source.kind,title:clean(source.title,2,100,"Название источника")};
  if(src.kind==="survey"){
   if(!Number.isInteger(source.sampleSize)||source.sampleSize<1||source.sampleSize>10000000)fail("Число опрошенных должно быть положительным целым.");
   src.sampleSize=source.sampleSize;src.date=clean(source.date,4,50,"Дата опроса");
  }
  if(source.note)src.note=clean(source.note,1,200,"Комментарий");
  const used=new Set();
  const answers=q.answers.map(a=>{
   const label=clean(a?.label,1,80,"Ответ");
   if(a.aliases!==undefined&&(!Array.isArray(a.aliases)||a.aliases.length>50))fail("Слишком много альтернативных названий.");
   const aliases=(a.aliases??[]).map(x=>clean(x,1,80,"Альтернативный ответ"));
   const terms=Array.from(new Set([label,...aliases].map(normalizeText)));
   if(terms.some(t=>!t||used.has(t)))fail("Один ответ не может относиться к двум группам.");terms.forEach(t=>used.add(t));
   const row={label,aliases};
   if(src.kind==="survey"){if(!Number.isInteger(a.count)||a.count<1||a.count>src.sampleSize)fail("Число ответов группы некорректно.");row.count=a.count;}
   else if(a.count!==undefined)fail("Авторский рейтинг не должен содержать фиктивные количества опрошенных.");
   return row;
  });
  if(src.kind==="survey"){
   if(answers.reduce((a,b)=>a+b.count,0)>src.sampleSize)fail("Сумма ответов превышает N опроса (один ответ на человека).");
   answers.sort((a,b)=>b.count-a.count);
  }
  return {id,prompt,source:src,answers};
 });
 return {version:1,questions};
}
const builtinPack=()=>normalizePack({version:1,questions:bank});
function rankPoints(q,mode){
 const n=q.answers.length;return q.answers.map((row,i)=>{
  const rank=q.source.kind==="survey"?1+q.answers.filter(a=>mode==="rare"?a.count<row.count:a.count>row.count).length:mode==="rare"?n-i:i+1;
  return {rank,points:(n-rank+1)*10};
 });
}
const random=s=>{s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng;};
function shuffle(s,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=random(s)%(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function phase(s,name,deadline=null){s.phase=name;s.phaseId++;s.deadline=deadline;}
const all=(p,answers)=>p.every(x=>own(answers,x.id??x));
function init(players,seed=1,now=Date.now(),pack=builtinPack()){
 if(!Array.isArray(players)||players.length<MIN||players.length>MAX)fail("Игра для 4–10 участников.");
 if(players.some(p=>!p||typeof p.id!=="string"||!p.id||p.id.length>120||typeof p.name!=="string"||!p.name.trim())||new Set(players.map(x=>x.id)).size!==players.length)fail("Идентификаторы игроков должны быть уникальны.");
 const s={players:players.map(p=>({id:p.id,name:p.name,bot:p.bot===true})),hostId:players.find(p=>!p.bot)?.id??players[0].id,rng:Number(seed)>>>0,seed:Number(seed)>>>0,phaseId:0,roundIndex:0,phase:"",deadline:null,scores:obj(),hits:obj(),tops:obj(),history:[],round:null,tie:null,result:null};
 const questions=normalizePack(pack).questions;
 s.plan=shuffle(s,questions).slice(0,ROUND_COUNT);s.lottery=shuffle(s,s.players.map(p=>p.id));
 s.players.forEach(p=>{s.scores[p.id]=0;s.hits[p.id]=0;s.tops[p.id]=0;});
 begin(s);return s;
}
function begin(s){
 s.round={question:s.plan[s.roundIndex],mode:[2,5].includes(s.roundIndex)?"rare":"popular",answers:obj(),result:null};
 phase(s,"brief");
}
function match(q,raw){
 const key=normalizeText(raw);
 return q.answers.findIndex(a=>[a.label,...a.aliases].some(x=>normalizeText(x)===key));
}
function reveal(s){
 const r=s.round,q=r.question,rank=rankPoints(q,r.mode);
 const rows=s.players.map(p=>{
  const answer=own(r.answers,p.id)?r.answers[p.id]:null,idx=answer===null?-1:match(q,answer),hit=idx>=0,pts=hit?rank[idx].points:0;
  s.scores[p.id]+=pts;if(hit)s.hits[p.id]++;if(hit&&rank[idx].rank===1)s.tops[p.id]++;
  return {id:p.id,name:p.name,answer,matched:hit?q.answers[idx].label:null,matchedIndex:hit?idx:null,rank:hit?rank[idx].rank:null,points:pts,miss:answer===null?"timeout":hit?null:"unlisted"};
 });
 r.result={mode:r.mode,answers:q.answers.map((a,i)=>({label:a.label,...rank[i],...(q.source.kind==="survey"?{count:a.count}:{}),players:rows.filter(x=>x.matchedIndex===i).map(x=>x.id)})),rows};
 s.history.push({question:q.prompt,source:{...q.source},result:structuredClone(r.result)});
 phase(s,"reveal");
}
function scoreOrder(s,a,b){return s.scores[b]-s.scores[a]||s.hits[b]-s.hits[a]||s.tops[b]-s.tops[a];}
function finish(s,winner,method){const ranked=[...s.players.map(p=>p.id)].sort((a,b)=>a===winner?-1:b===winner?1:scoreOrder(s,a,b)||s.lottery.indexOf(a)-s.lottery.indexOf(b));s.result={winner,method,ranking:ranked.map(id=>({id,points:s.scores[id],hits:s.hits[id],tops:s.tops[id]}))};phase(s,"final");}
function conclude(s,now){
 const ids=s.players.map(p=>p.id).sort((a,b)=>scoreOrder(s,a,b)),leaders=ids.filter(id=>scoreOrder(s,ids[0],id)===0);
 if(leaders.length===1){finish(s,leaders[0],"score");return;}
 s.tie={contenders:leaders,question:estimates[random(s)%estimates.length],answers:obj(),result:null};
 phase(s,"tie-answer",now+TIE_DURATION);
}
function tieReveal(s){
 const t=s.tie,rows=t.contenders.map(id=>({id,answer:t.answers[id]??null,error:own(t.answers,id)?Math.abs(t.answers[id]-t.question.answer):null}));
 const distances=rows.filter(r=>r.error!==null).map(x=>x.error),best=distances.length?Math.min(...distances):null;
 const tied=best===null?[...t.contenders]:rows.filter(r=>r.error===best).map(r=>r.id),winner=s.lottery.find(id=>tied.includes(id));
 t.result={answer:t.question.answer,rows,winner,lottery:tied.length>1};phase(s,"tie-reveal");
}
function act(s,id,action,payload={},now=Date.now()){
 if(!s.players.some(p=>p.id===id))fail("Игрок не найден.","forbidden");
 if(!payload||typeof payload!=="object"||Array.isArray(payload))fail("Неверные данные.");
 if(payload.phaseId!==s.phaseId)fail("Этот этап уже закончился.","stale");
 if(s.deadline!==null&&now>=s.deadline)fail("Время закончилось.","timeout");
 if(action==="advance"){
  if(id!==s.hostId)fail("Управление у ведущего.","forbidden");
  if(s.phase==="brief")phase(s,"answer",now+DURATION);
  else if(s.phase==="reveal"){if(s.roundIndex+1===ROUND_COUNT)conclude(s,now);else{s.roundIndex++;begin(s);}}
  else if(s.phase==="tie-reveal")finish(s,s.tie.result.winner,s.tie.result.lottery?"lottery":"estimate");
  else fail("Подождите окончания этапа.","phase");
  return s;
 }
 if(action==="answer"&&s.phase==="answer"){
  if(own(s.round.answers,id))fail("Ответ уже записан.","duplicate");
  const text=clean(payload.text,1,80,"Ответ");if(!normalizeText(text))fail("Введите слова, не только символы.");
  s.round.answers[id]=text;if(all(s.players,s.round.answers))reveal(s);return s;
 }
 if(action==="tie-answer"&&s.phase==="tie-answer"){
  if(!s.tie.contenders.includes(id))fail("Это дополнительный вопрос для лидеров.","forbidden");
  if(own(s.tie.answers,id))fail("Ответ уже принят.","duplicate");
  const value=payload.value,t=s.tie.question;
  if(!Number.isInteger(value)||value<t.min||value>t.max)fail("Введите целое число в указанном диапазоне.");
  s.tie.answers[id]=value;if(all(s.tie.contenders,s.tie.answers))tieReveal(s);return s;
 }
 fail("Действие недоступно на этом этапе.","phase");
}
function tick(s,now=Date.now()){
 if(s.deadline===null||now<s.deadline)return s;
 if(s.phase==="answer")reveal(s);else if(s.phase==="tie-answer")tieReveal(s);return s;
}
function view(s,id=null){
 const p=id===null?null:s.players.find(p=>p.id===id);if(id!==null&&!p)fail("Игрок не найден.","forbidden");
 const r=s.round,t=s.tie,q=r.question;
 return {
  phase:s.phase,phaseId:s.phaseId,deadline:s.deadline,round:s.roundIndex+1,totalRounds:ROUND_COUNT,mode:r.mode,
  title:q.prompt,answerSlots:q.answers.length,source:{...q.source},
  players:s.players.map(x=>({id:x.id,name:x.name,bot:x.bot,score:s.scores[x.id],done:s.phase==="answer"?own(r.answers,x.id):s.phase==="tie-answer"?own(t.answers,x.id):false})),
  progress:s.phase==="answer"?{done:Object.keys(r.answers).length,total:s.players.length}:s.phase==="tie-answer"?{done:Object.keys(t.answers).length,total:t.contenders.length}:null,
  result:s.phase==="reveal"?structuredClone(r.result):s.phase==="final"?structuredClone(s.result):null,
  tie:t&&["tie-answer","tie-reveal","final"].includes(s.phase)?{question:t.question.question,min:t.question.min,max:t.question.max,contenders:[...t.contenders],result:s.phase==="tie-answer"?null:structuredClone(t.result)}:null,
  you:p?{id:p.id,host:p.id===s.hostId,done:s.phase==="answer"?own(r.answers,p.id):s.phase==="tie-answer"?own(t.answers,p.id):false,answer:s.phase==="answer"?r.answers[p.id]??null:s.phase==="tie-answer"?t.answers[p.id]??null:null,eligible:s.phase!=="tie-answer"||t.contenders.includes(p.id)}:null
 };
}
function botAction(s,id,now=Date.now()){
 const p=s.players.find(x=>x.id===id);if(!p||!p.bot)fail("Бот не найден.","forbidden");
 if(s.deadline!==null&&now>=s.deadline)return null;
 const h=(Array.from(id).reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),s.seed+s.roundIndex*13)>>>0);
 if(s.phase==="answer"&&!own(s.round.answers,id)){
  const q=s.round.question,idx=rankPoints(q,s.round.mode).map((r,i)=>({...r,i})).sort((a,b)=>b.points-a.points)[h%q.answers.length].i;
  return {action:"answer",payload:{phaseId:s.phaseId,text:h%9===0?"Не знаю":q.answers[idx].label}};
 }
 if(s.phase==="tie-answer"&&s.tie.contenders.includes(id)&&!own(s.tie.answers,id)){
  const q=s.tie.question;return {action:"tie-answer",payload:{phaseId:s.phaseId,value:Math.max(q.min,Math.min(q.max,q.answer+(h%41)-20))}};
 }
 return null;
}
module.exports={init,act,tick,view,botAction,normalizePack,builtinPack,normalizeText,rankPoints};
