"use strict";
const crypto=require("node:crypto");
const evidence=require("./evidence/evidence.cjs");
const specs={evidence:{name:"Подмена",theme:"evidence",minutes:15,inner:"phaseId",last:"final"},shelter:{name:"Убежище",theme:"shelter",minutes:20,inner:"phaseId",last:"final"},telephone:{name:"Перекосило",theme:"telephone",minutes:18,inner:"turn",last:"done"},cipher:{name:"Шифровальщики",theme:"cipher",minutes:15,inner:"turn",last:"complete"},mafia:{name:"Мафия",theme:"mafia",minutes:18,inner:"phaseId",last:"complete"}};
const clone=x=>JSON.parse(JSON.stringify(x));
function adapter(id,mod){const spec=specs[id];if(!spec||!mod)throw Error("Модуль недоступен.");return {
 init:(players,seed,now)=>mod.init(players.map(({id,name,bot})=>({id,name,bot})),id==="shelter"?Number(seed)>>>0:seed,now),
 act:(s,who,command,payload,now)=>{if(!payload||typeof payload!=="object"||Array.isArray(payload)||payload[spec.inner]!==s[spec.inner])throw Error("Этот ход завершился.");const result=mod.act(s,who,command,payload,now);if(id==="telephone"){if(!result?.ok)throw Error("Действие не принято.");return s}return result},
 tick:(s,now)=>{const result=mod.tick(s,now);return id==="telephone"?s:result},
 bot:(s,who,now)=>{const result=mod.bot(s,who,now);if(id==="mafia")return result?mod.act(s,who,result.action,result.payload,now):s;if(id==="telephone"||id==="cipher")return s;return result},
 view:(s,who)=>clone(mod.view(s,who)),key:s=>String(s[spec.inner])+":"+s.phase,deadline:s=>s.deadline??null,finished:s=>s.phase===spec.last
}}
function engine(base,{ready=[],modules={evidence},enabled=["evidence"]}={}){
 const entries=enabled.filter(id=>id!=="mafia"&&specs[id]&&modules[id]).map(id=>({id,name:specs[id].name,theme:specs[id].theme,min:4,max:10,minutes:specs[id].minutes,ready:true,lab:true})),games=[...ready,...entries],A=id=>adapter(id,modules[id]);
 const active=s=>s.phase==="pack"&&!!s.pack&&!!modules[s.gameId],meaningful=s=>{const{clock,now,...rest}=s;return JSON.stringify(rest)};
 function initial(){return {...base.initial(),pack:null}}
 function join(s,name){if(s.players.length>=10)throw Error("Комната заполнена.");if(s.players.length<8)return base.join(s,name);if(s.phase!=="lobby")throw Error("Игра уже началась.");name=String(name??"").trim().slice(0,24);if(!name||s.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error("Введите уникальное имя.");const p={id:crypto.randomUUID(),name,bot:false,token:crypto.randomBytes(24).toString("base64url")};s.players.push(p);s.rev++;return p}
 function addBot(s,t){if(s.players.length<8)return base.addBot(s,t);base.requireHost(s,t);if(s.phase!=="lobby"||s.players.length>=10)throw Error("Больше ботов добавить нельзя.");let n=1;while(s.players.some(p=>p.name==="Бот "+n))n++;s.players.push({id:crypto.randomUUID(),name:"Бот "+n,token:crypto.randomBytes(24).toString("base64url"),bot:true});s.rev++}
 function start(s,t,id,now=Date.now()){if(!specs[id])return base.start(s,t,id,now);base.requireHost(s,t);if(s.phase!=="lobby")throw Error("Игра уже идёт.");if(!entries.some(x=>x.id===id))throw Error("Игра ещё не готова.");if(s.players.length<4||s.players.length>10)throw Error("Нужно 4–10 игроков.");const a=A(id);s.pack=a.init(s.players,crypto.randomInt(1,2**31),now);s.gameId=id;s.round=null;s.tie=null;s.phase="pack";s.phaseId=crypto.randomUUID();s.deadline=a.deadline(s.pack);s.rev++}
 function commit(s,a,next,old,before){const changed=meaningful(next)!==before;s.pack=next;s.deadline=a.deadline(next);if(a.key(next)!==old)s.phaseId=crypto.randomUUID();if(changed)s.rev++;return changed}
 function tick(s,now=Date.now()){if(!active(s))return base.tick(s,now);const a=A(s.gameId),before=meaningful(s.pack),old=a.key(s.pack);let next=a.tick(s.pack,now);if(!a.finished(next))for(const p of s.players.filter(p=>p.bot)){if(a.finished(next))break;next=a.bot(next,p.id,now)}return commit(s,a,next,old,before)}
 function gameAction(s,t,outer,command,payload,now=Date.now()){if(!active(s)||outer!==s.phaseId)throw Error("Этот экран уже завершён.");const p=base.authorized(s,t);if(!p||p.bot)throw Error("Игрок не найден.");if(typeof command!=="string"||command.length>40)throw Error("Неизвестная команда.");const a=A(s.gameId),old=a.key(s.pack),before=meaningful(s.pack);return commit(s,a,a.act(clone(s.pack),p.id,command,payload,now),old,before)}
 function returnLobby(s,t,phaseId,confirmed){if(active(s)&&confirmed!==true)throw Error("Подтвердите выход.");base.returnLobby(s,t,phaseId);s.pack=null}
 function project(s,t=null){if(!active(s)){const v=base.project(s,t);v.games=games;return v}const p=base.authorized(s,t),a=A(s.gameId),m=games.find(x=>x.id===s.gameId);return {rev:s.rev,phaseId:s.phaseId,phase:"pack",code:s.code,game:m,games,players:s.players.map(x=>({id:x.id,name:x.name,bot:x.bot,host:x.id===s.hostId})),deadline:s.deadline,serverNow:Date.now(),finished:a.finished(s.pack),me:p?{id:p.id,name:p.name,host:p.id===s.hostId}:null,packView:a.view(s.pack,p?.id??null)}}
 const reject=fn=>(s,...args)=>{if(active(s))throw Error("Используйте пульт текущей игры.");return fn(s,...args)};
 return {...base,initial,join,addBot,start,tick,gameAction,returnLobby,advance:reject(base.advance),submit:reject(base.submit),vote:reject(base.vote),project,games}
}
module.exports={adapter,engine,specs};
