"use strict";
const crypto = require("node:crypto");
const KINDS = new Set(["board","word","popular","closest","quiz"]);
const PHASES = new Set(["lobby","intro","board","prompt","revealed","final"]);
const ALPHABET = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";
const ADMIN = new Set(["start","intro-skip","intro-next","next","reveal","finish","board-judge"]);
const MAX_PLAYERS=10, MIN_PLAYERS=4, TTL=12*60*60*1000, MAX_ROOMS=4;
const token=()=>crypto.randomBytes(24).toString("base64url");
const own=(o,k)=>Object.hasOwn(o,k);
const text=(v,max=280)=>typeof v==="string"?v.slice(0,max):"";
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const array=(v,max)=>Array.isArray(v)?v.slice(0,max):[];
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const number=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max?v:0;
const error=(message,status=400)=>Object.assign(Error(message),{status});
const normalize=v=>String(v??"").trim().toLowerCase().replace(/ё/g,"е").replace(/[^а-яa-z0-9]+/g," ").trim().replace(/\s+/g," ");
function decimalInteger(v){const [mantissa,exponent="0"]=String(v).toLowerCase().split("e");const negative=mantissa.startsWith("-"),[whole,fraction=""]=mantissa.replace(/^-/,"").split(".");const digits=BigInt(whole+fraction);if(digits===0n)return 0n;const power=324+Number(exponent)-fraction.length;if(!Number.isInteger(power)||power<0||power>400)throw Error("bad precision");return (negative?-1n:1n)*digits*10n**BigInt(power)}
const loopback=req=>["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
const avatarIds=kind=>Array.from({length:MAX_PLAYERS},(_,i)=>kind+"-"+String(i+1).padStart(2,"0"));
const roomCode=()=>crypto.randomBytes(3).toString("hex").toUpperCase();
const auth=req=>String(req.headers.authorization||"").replace(/^Bearer /,"");

/** The TV runs the classic engine (including original/custom pack). This
 * bridge accepts only its authenticated public projection; phones cannot
 * publish score/phase/answers. Every player command is checked for role,
 * epoch, turn, kind and one-shot submission before reaching that engine.
 * Rooms intentionally live in the existing local HTTP process; restarting
 * that process closes its classic sessions instead of exposing old tokens.
 */
function createClassicRoomHandler({networkAddresses,port}){
 const rooms=new Map();
 function clean(now=Date.now()){for(const [code,r] of rooms)if(now-r.touched>TTL)rooms.delete(code)}
 function find(code){clean();if(typeof code!=="string"||!rooms.has(code))throw error("Комната завершена или не найдена. Проверьте код на телевизоре.",404);const r=rooms.get(code);r.touched=Date.now();return r}
 function identity(r,t){if(t&&r.tvToken===t)return {tv:true};const p=r.players.find(p=>p.token===t);return p?{p}:{}}
 function assertTV(r,t,req){if(!loopback(req)||!t||r.tvToken!==t)throw error("Это действие доступно только телевизору.",403)}
 function lobby(code,kind){return {kind,phase:"lobby",epoch:0,turn:null,question:"",board:[],wordMask:"",guessed:[],options:[],numericSubmitted:[],quizSubmitted:[],popularRows:[],bank:0,buzzPlayer:null,boardAnswer:"",mayReveal:false,canNext:false,canJudge:false,roundIndex:0,rounds:0,result:"",unit:""}}
 function snapshot(r,raw){
  if(!object(raw)||!PHASES.has(raw.phase)||!integer(raw.epoch,0,Number.MAX_SAFE_INTEGER))throw error("Некорректное состояние телеигры.");
  if(raw.kind!==undefined&&raw.kind!==r.kind)throw error("Нельзя изменить игру комнаты.");
  if(raw.epoch<r.snapshot.epoch||raw.epoch===r.snapshot.epoch&&raw.phase!==r.snapshot.phase)throw error("Это состояние уже устарело.",409);
  const known=id=>typeof id==="string"&&r.players.some(p=>p.id===id);
  const ids=v=>[...new Set(array(v,MAX_PLAYERS).filter(known))];
  const phase=raw.phase, live=phase==="prompt"||phase==="revealed", revealed=phase==="revealed"||phase==="final", guessed=r.kind==="word"?[...new Set(array(raw.guessed,33).filter(x=>typeof x==="string"&&x.length===1&&ALPHABET.includes(x)))]:[];
  // Reveal only guessed Cyrillic characters. Never pass the answer bank.
  const wordMask=r.kind==="word"&&live?Array.from(text(raw.wordMask,48),c=>ALPHABET.includes(c)&&!revealed&&!guessed.includes(c)?"_":/^[А-ЯЁ _\-*•·?]$/.test(c)?c:"_").join(""):"";
  const publicRows=r.kind==="popular"&&live?array(raw.popularRows,6).map((v,i)=>{const shown=v?.revealed===true;return {rank:i+1,text:shown?text(v.text,42):"",points:shown?number(v.points,0,1000):0,revealed:shown}}):[];
  const result= revealed ? text(raw.result,280):"";
  let boardState=null;
  if(r.kind==="board"&&object(raw.boardState)){
   const b=raw.boardState,stages=["select","transfer","bid","read","buzz","answer","result","final-bid","final-read","final-answer","final-review","cat-open","auction-resolve","retry"];
   if(!stages.includes(b.stage)||!integer(b.deadline,0,Number.MAX_SAFE_INTEGER))throw error("Некорректная фаза табло.");
   boardState={stage:b.stage,deadline:b.deadline,roundType:["normal","cat","auction","final"].includes(b.roundType)?b.roundType:"normal",chooser:known(b.chooser)?b.chooser:null,actor:known(b.actor)?b.actor:null,eligible:ids(b.eligible),attempted:ids(b.attempted),face:number(b.face,0,10000),stake:number(b.stake,0,10000),bidDone:ids(b.bidDone),answerDone:ids(b.answerDone),category:text(b.category,32),last:b.last&&known(b.last.id)?{id:b.last.id,correct:b.last.correct===true,points:number(b.last.points,-10000,10000),timeout:b.last.timeout===true}:null,buzzClose:number(b.buzzClose,0,Number.MAX_SAFE_INTEGER),outcomes:["final-review","result"].includes(b.stage)&&phase==="revealed"&&b.roundType==="final"?array(b.outcomes,MAX_PLAYERS).filter(o=>known(o?.id)).map(o=>({id:o.id,answer:text(o.answer,280),stake:number(o.stake,0,10000),correct:o.correct===true,points:number(o.points,-10000,10000)})):[]};
  }
  return {
   kind:r.kind,phase,epoch:raw.epoch,boardState,turn:known(raw.turn)?raw.turn:null,
   question:live&&(!boardState||["read","buzz","answer","result","final-read","final-answer","final-review"].includes(boardState.stage))?text(raw.question,240):"",
   board:r.kind==="board"&&phase==="board"?array(raw.board,6).map(c=>({name:text(c?.name,32),questions:array(c?.questions,6).map(q=>({points:number(q?.points,1,10000),used:q?.used===true}))})):[],
   wordMask,guessed,options:r.kind==="quiz"&&live?array(raw.options,4).map(x=>text(x,80)):[],
   numericSubmitted:r.kind==="closest"&&live?ids(raw.numericSubmitted):[],
   quizSubmitted:r.kind==="quiz"&&live?ids(raw.quizSubmitted):[],
   popularRows:publicRows,bank:r.kind==="popular"&&live?number(raw.bank,0,10000000):0,
   buzzPlayer:r.kind==="board"&&live&&known(raw.buzzPlayer)?raw.buzzPlayer:null,
   boardAnswer:r.kind==="board"&&live&&raw.canJudge===true?text(raw.boardAnswer,280):"",
   mayReveal:phase==="prompt"&&raw.mayReveal===true,
   canNext:(phase==="revealed"||phase==="final")&&raw.canNext===true,
   canJudge:r.kind==="board"&&phase==="revealed"&&raw.canJudge===true,
   roundIndex:number(raw.roundIndex,0,100),rounds:number(raw.rounds,0,100),
   result,unit:r.kind==="closest"&&live?text(raw.unit,18):""
  }
 }
 function validAvatar(r,id,owner=null){if(!avatarIds(r.kind).includes(id))throw error("Персонаж другой игры или не найден.");if(r.players.some(p=>p.id!==owner&&p.avatarId===id))throw error("Этот персонаж уже занят.",409);return id}
 function project(r,t){
  const who=identity(r,t),s={...r.snapshot},p=who.p;
  // Only TV, adjudicating host or author sees the submitted board response.
  if(!who.tv&&(!p||(!p.host&&p.id!==s.buzzPlayer)))s.boardAnswer="";
  const players=r.players.map(x=>({id:x.id,name:x.name,avatarId:x.avatarId,host:x.host,score:x.score,ready:Date.now()-x.seen<15000}));
  const current=p?{id:p.id,name:p.name,avatarId:p.avatarId,host:p.host}:null;
  const pending=p?r.actions.some(a=>a.playerId===p.id&&a.epoch===s.epoch&&!ADMIN.has(a.kind)):false;
  // Locks must survive an acknowledgement until the round/window changes.
  const locked=p?[...r.locks].filter(k=>k.startsWith(p.id+":")).map(k=>k.slice(p.id.length+1)):[];
  const progress={numeric:new Set([...s.numericSubmitted,...r.players.filter(p=>r.locks.has(p.id+":numeric")).map(p=>p.id)]).size,quiz:new Set([...s.quizSubmitted,...r.players.filter(p=>r.locks.has(p.id+":quiz-choice")).map(p=>p.id)]).size};
  const publicState={code:r.code,kind:r.kind,epoch:s.epoch,phase:s.phase,rev:r.rev,players,me:current,snapshot:s,progress,actionsPending:pending,hostActionsPending:!!p&&r.actions.some(a=>a.playerId===p.id&&a.epoch===s.epoch&&ADMIN.has(a.kind)),locked,boardBuzzPending:s.phase==="prompt"&&r.locks.has("global:board-buzz"),minPlayers:MIN_PLAYERS,maxPlayers:MAX_PLAYERS,serverNow:Date.now()};
  if(who.tv)publicState.actions=r.actions.map(a=>({...a}));
  return publicState
 }
 function links(r){
  const addresses=networkAddresses().filter(ip=>typeof ip==="string"&&/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip)&&!ip.startsWith("127."));
  const url=ip=>"http://"+ip+":"+port()+"/classic-play.html?room="+encodeURIComponent(r.code);
  return {code:r.code,urls:[...new Set(addresses)].map(url),localUrl:url("127.0.0.1")}
 }
 function advanceInput(r,p,v){
  const s=r.snapshot,kind=v.kind,value=v.value;
  if(!integer(v.epoch,0,Number.MAX_SAFE_INTEGER)||v.epoch!==s.epoch)throw error("Этот ход уже завершён. Дождитесь обновления.",409);
  if(r.actions.length>=64)throw error("Телевизор ещё обрабатывает действия. Подождите.",409);
  let normalized=null,lock=p.id+":"+kind;
  const requirePhase=expected=>{if(s.phase!==expected)throw error("Сейчас это действие недоступно.",409)};
  const requireKind=expected=>{if(r.kind!==expected)throw error("Действие другой игры.",400)};
  const requireTurn=()=>{if(s.turn!==p.id)throw error("Сейчас ход другого игрока.",403)};
  const bodyString=(max)=>{if(typeof value!=="string"||!value.trim()||value.trim().length>max)throw error("Проверьте введённый ответ.");return value.trim()};
  const host=()=>{if(!p.host)throw error("Это действие доступно ведущему.",403)};
  const b=s.boardState,now=Date.now();
  if(b&&kind.startsWith("board-")&&kind!=="board-select"&&kind!=="board-judge"){
   requireKind("board");
   if(!b.deadline||now>b.deadline)throw error("Время ответа вышло.",409);
   if(kind==="board-transfer"){if(b.stage!=="transfer"||b.chooser!==p.id||typeof value!=="string"||value===p.id||!r.players.some(x=>x.id===value))throw error("Выберите другого игрока.",403);normalized=value}
   else if(kind==="board-bid"){if(!["bid","final-bid"].includes(b.stage)||b.bidDone.includes(p.id))throw error("Ставка уже принята или недоступна.",409);const min=b.stage==="final-bid"?0:b.face,max=Math.min(10000,Math.max(b.stage==="final-bid"?100:b.face,p.score));if(!integer(value,0,max)||value!==0&&value<min)throw error("Ставка вне доступного диапазона.");normalized=value}
   else if(kind==="board-buzz"){if(b.stage!=="buzz"||!b.eligible.includes(p.id)||r.buzzCloseAt&&now>r.buzzCloseAt)throw error("Окно перехвата завершено.",409);if(!r.buzzCloseAt)r.buzzCloseAt=Math.min(b.deadline,now+300)}
   else if(kind==="board-answer"){if(b.stage==="answer"&&b.actor!==p.id||!["answer","final-answer"].includes(b.stage)||b.answerDone.includes(p.id))throw error("Сейчас ответить нельзя.",403);normalized=bodyString(280)}
   else if(kind==="board-pass"){if(b.stage!=="answer"||b.actor!==p.id)throw error("Сейчас пропустить нельзя.",403);lock=p.id+":board-answer"}
   else throw error("Неизвестное действие.");
   if(kind==="board-answer")lock=p.id+":board-answer";
  }else if(ADMIN.has(kind)){
   host();lock="global:"+kind;
   if(kind==="start"){requirePhase("lobby");if(r.players.length<MIN_PLAYERS)throw error("Нужно от четырёх игроков.")}
   else if(kind==="intro-next"||kind==="intro-skip"){requirePhase("intro");lock="global:intro";}
   else if(kind==="next"){if(!s.canNext)throw error("Сначала завершите задание.",409)}
   else if(kind==="reveal"){requirePhase("prompt");if(!s.mayReveal)throw error("Сначала дождитесь ответа или решения.",409)}
   else if(kind==="finish"){if(s.phase==="lobby"||s.phase==="final")throw error("Сейчас завершить игру нельзя.",409)}
   else if(kind==="board-judge"){if(b)throw error("В этой игре ответ проверяется автоматически.",403);requireKind("board");requirePhase("revealed");if(!s.canJudge||!object(value)||typeof value.correct!=="boolean")throw error("Нет ответа для проверки.");normalized={correct:value.correct}}
  }else if(kind==="board-select"){
   requireKind("board");requirePhase("board");requireTurn();if(b&&now>b.deadline)throw error("Время выбора вышло.",409);
   if(!object(value)||!integer(value.category,0,5)||!integer(value.question,0,5))throw error("Некорректная ячейка.");
   const q=s.board[value.category]?.questions[value.question];if(!q||q.used)throw error("Эта ячейка уже закрыта.",409);normalized={category:value.category,question:value.question};
   lock="global:board-select";
  }else if(kind==="board-buzz"){
   requireKind("board");requirePhase("prompt");if(s.buzzPlayer||s.canJudge)throw error("Ответ уже у другого игрока.",409);lock="global:board-buzz";
  }else if(kind==="board-answer"){
   requireKind("board");requirePhase("prompt");if(s.buzzPlayer!==p.id||s.canJudge)throw error("Сейчас ответить нельзя.",403);normalized=bodyString(280);
  }else if(kind==="letter"||kind==="solve"){
   requireKind("word");requirePhase("prompt");requireTurn();lock=p.id+":word";
   normalized=bodyString(kind==="letter"?1:24).toUpperCase();if(kind==="solve"&&!/^[А-ЯЁ]+(?:[ -][А-ЯЁ]+)*$/.test(normalized))throw error("Введите слово русскими буквами.");if(kind==="letter"&&(!ALPHABET.includes(normalized)||s.guessed.includes(normalized)))throw error("Эта буква уже проверена или недоступна.",409);
  }else if(kind==="popular"){
   requireKind("popular");requirePhase("prompt");requireTurn();normalized=bodyString(160);if(!normalize(normalized))throw error("Введите ответ буквами или цифрами.");
  }else if(kind==="numeric"){
   requireKind("closest");requirePhase("prompt");if(s.numericSubmitted.includes(p.id))throw error("Ответ уже записан.",409);
   normalized=bodyString(18).replace(",",".");if(!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(normalized)||!Number.isFinite(Number(normalized))||Math.abs(Number(normalized))>1e12)throw error("Введите число от −1 трлн до 1 трлн.");
   try{if(decimalInteger(normalized)!==decimalInteger(Number(normalized)))throw Error("inexact")}catch{throw error("Число имеет слишком много знаков или выходит за допустимую точность.")}
  }else if(kind==="quiz-choice"){
   requireKind("quiz");requirePhase("prompt");if(s.quizSubmitted.includes(p.id)||!integer(value,0,3)||s.options.length!==4)throw error("Ответ уже записан или недоступен.",409);normalized=value;
  }else throw error("Неизвестное действие.");
  if(r.locks.has(lock))throw error("Действие уже записано.",409);
  r.locks.add(lock);r.actions.push({seq:++r.seq,playerId:p.id,kind,epoch:s.epoch,value:normalized,acceptedAt:now});r.rev++;
 }
 async function body(req){let chunks=[],size=0;for await(const b of req){size+=b.length;if(size>32768)throw error("Слишком большой запрос.",413);chunks.push(b)}let result;try{result=JSON.parse(Buffer.concat(chunks).toString()||"{}")}catch{throw error("Некорректный запрос.")}if(!object(result))throw error("Некорректный запрос.");return result}
 function json(res,v,status=200){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(v))}
 return async function handle(req,res,u){
  const p=u.pathname;if(!p.startsWith("/api/classic/"))return false;
  try{
   if(p==="/api/classic/state"&&req.method==="GET"){const r=find(u.searchParams.get("room")),t=auth(req),who=identity(r,t);if(t&&!who.tv&&!who.p)throw error("Сеанс игрока больше недоступен.",401);if(who.tv)assertTV(r,t,req);if(who.p)who.p.seen=Date.now();return json(res,project(r,t)),true}
   if(p==="/api/classic/network"&&req.method==="GET"){json(res,links(find(u.searchParams.get("room"))));return true}
   if(p==="/api/classic/qr"&&req.method==="GET"){
    const r=find(u.searchParams.get("room")),ip=u.searchParams.get("ip"),url=links(r).urls.find(v=>new URL(v).hostname===ip);
    if(!url)throw error("Адрес сети изменился. Обновите адрес на телевизоре.");
    const QRCode=require("qrcode"),svg=await QRCode.toString(url,{type:"svg",margin:2,color:{dark:"#17191d",light:"#ffffff"}});res.writeHead(200,{"Content-Type":"image/svg+xml","Cache-Control":"no-store"});res.end(svg);return true
   }
   if(p!=="/api/classic/action"||req.method!=="POST")throw error("Не найдено.",404);
   const origin=req.headers.origin;if(origin&&new URL(origin).host!==req.headers.host)throw error("Недоверенный источник запроса.",403);
   const v=await body(req),t=auth(req);
   if(v.action==="create"){
    if(!loopback(req))throw error("Создать телеигру можно только с телевизора.",403);
    if(!KINDS.has(v.kind))throw error("Игра не найдена.");clean();
    if(rooms.size>=MAX_ROOMS){const oldest=[...rooms.values()].sort((a,b)=>a.touched-b.touched).find(r=>r.snapshot.phase==="lobby"||r.snapshot.phase==="final");if(oldest)rooms.delete(oldest.code);else throw error("Слишком много открытых комнат. Завершите одну из игр.")}
    let code;do{code=roomCode()}while(rooms.has(code));const r={code,kind:v.kind,tvToken:token(),players:[],snapshot:lobby(code,v.kind),rev:0,seq:0,acked:0,actions:[],locks:new Set(),touched:Date.now()};rooms.set(code,r);
    const network=links(r);json(res,{code,token:r.tvToken,role:"tv",joinUrl:network.urls[0]||network.localUrl,network,state:project(r,r.tvToken)});return true
   }
   const r=find(v.code);
   if(v.action==="join"){
    if(r.snapshot.phase!=="lobby"||r.actions.some(a=>a.kind==="start"))throw error("Игра уже начинается. Можно только переподключиться.",409);
    if(r.players.length>=MAX_PLAYERS)throw error("Комната заполнена.");
    const name=typeof v.name==="string"?v.name.trim():"";if(!name||name.length>24||!/[\p{L}\p{N}]/u.test(name))throw error("Укажите имя: от 1 до 24 символов.");
    if(r.players.some(p=>normalize(p.name)===normalize(name)))throw error("Это имя уже занято.");
    const avatarId=v.avatarId===undefined||v.avatarId===null||v.avatarId===""?avatarIds(r.kind).find(id=>!r.players.some(p=>p.avatarId===id)):validAvatar(r,v.avatarId);
    const player={id:crypto.randomUUID(),token:token(),name,avatarId,host:r.players.length===0,score:0,seen:Date.now()};r.players.push(player);r.rev++;
    json(res,{code:r.code,token:player.token,role:"player",playerId:player.id,state:project(r,player.token)});return true
   }
   if(v.action==="publish"){
    assertTV(r,t,req);if(!integer(v.ackThrough,r.acked,r.seq))throw error("Некорректное подтверждение действий.",409);
    const next=snapshot(r,v.snapshot),scores=Array.isArray(v.snapshot.players)?v.snapshot.players:[];
    for(const a of scores){const player=r.players.find(p=>p.id===a?.id);if(player&&integer(a.score,-10000000,10000000))player.score=a.score}
    if(next.epoch!==r.snapshot.epoch){r.locks.clear();r.buzzCloseAt=0}
    r.snapshot=next;r.acked=v.ackThrough;r.actions=r.actions.filter(a=>a.seq>r.acked);
    r.rev++;json(res,{state:project(r,t)});return true
   }
   if(v.action==="avatar-select"){const who=identity(r,t);if(!who.p)throw error("Сеанс игрока больше недоступен.",401);if(r.snapshot.phase!=="lobby"||r.actions.some(a=>a.kind==="start"))throw error("Выбор персонажа уже завершён.",409);who.p.avatarId=validAvatar(r,v.avatarId,who.p.id);who.p.seen=Date.now();r.rev++;json(res,{state:project(r,t)});return true}
   if(v.action==="close"){assertTV(r,t,req);rooms.delete(r.code);json(res,{closed:true});return true}
   if(v.action==="input"){const who=identity(r,t);if(!who.p)throw error("Сеанс игрока больше недоступен.",401);who.p.seen=Date.now();advanceInput(r,who.p,v);json(res,{state:project(r,t)});return true}
   throw error("Неизвестная команда.");
  }catch(e){if(!res.headersSent)json(res,{error:e.message||"Ошибка."},e.status||400);else res.end();return true}
 }
}
module.exports={createClassicRoomHandler};
