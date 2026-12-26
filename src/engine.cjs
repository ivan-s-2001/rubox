const crypto=require("node:crypto");
const {ready}=require("./games/registry.cjs");
const plugins=Object.fromEntries(["spoil","year","wave"].map(id=>[id,require("./games/"+id+".cjs")]));
const newid=()=>crypto.randomUUID();
const token=()=>crypto.randomBytes(24).toString("base64url");
const roundCode=()=>crypto.randomBytes(3).toString("hex").toUpperCase();
const dict=()=>Object.create(null);
const own=(o,k)=>Object.hasOwn(o,k);
function initial(){return{schema:1,code:roundCode(),rev:0,phaseId:newid(),phase:"lobby",players:[],hostId:null,gameId:null,round:null,roundIndex:0,scores:{},ranking:[],deadline:null,seed:crypto.randomInt(1000000000)}}
function phase(s,name,deadline=null){s.phase=name;s.phaseId=newid();s.deadline=deadline;s.rev++}
function active(s){return s.players}
function game(s){return plugins[s.gameId]}
function manifest(s){return ready.find(g=>g.id===s.gameId)}
function join(s,name){
 if(s.phase!=="lobby")throw Error("Игра уже началась. Можно только переподключиться.");
 if(s.players.length>=8)throw Error("Комната заполнена.");
 name=String(name??"").trim().slice(0,24);
 if(!name)throw Error("Напиши имя игрока.");
 if(s.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error("Это имя уже занято.");
 const p={id:newid(),name,token:token(),bot:false};s.players.push(p);if(!s.hostId)s.hostId=p.id;s.rev++;return p;
}
function authorized(s,t){return s.players.find(p=>p.token===t)}
function requireHost(s,t){const p=authorized(s,t);if(!p||p.id!==s.hostId)throw Error("Это действие доступно ведущему.");return p}
function addBot(s,t){requireHost(s,t);if(s.phase!=="lobby"||s.players.length>=8)throw Error("Больше ботов добавить нельзя.");let n=1;while(s.players.some(p=>p.name==="Бот "+n))n++;s.players.push({id:newid(),name:"Бот "+n,token:token(),bot:true});s.rev++}
function removeBot(s,t,id){requireHost(s,t);if(s.phase!=="lobby")throw Error("Игра уже началась.");const i=s.players.findIndex(p=>p.id===id&&p.bot);if(i<0)throw Error("Бот не найден.");s.players.splice(i,1);s.rev++}
function beginRound(s,now){
 const p=game(s),i=s.roundIndex;
 s.round={prompt:p.init(s.seed+i),answers:dict(),votes:dict(),options:[],result:null};
 phase(s,"instructions",null);
}
function start(s,t,id,now=Date.now()){
 requireHost(s,t);if(s.phase!=="lobby")throw Error("Игра уже идёт.");
 const m=ready.find(g=>g.id===id);if(!m)throw Error("Игра недоступна.");if(s.players.length<m.min||s.players.length>m.max)throw Error("Для этой игры нужно "+m.min+"–"+m.max+" игроков.");
 s.gameId=id;s.roundIndex=0;s.scores=Object.fromEntries(s.players.map(p=>[p.id,0]));s.ranking=[];beginRound(s,now)
}
function checkPhase(s,id){if(id!==s.phaseId)throw Error("Этот экран уже завершён. Подожди обновления.")}
function botAnswers(s){for(const b of active(s).filter(p=>p.bot)){const r=s.round;if(own(r.answers,b.id))continue;let v;if(s.gameId==="spoil")v=["А подтверждение пришло только на факс.","Только это оказалось учебной тревогой.","Но с собой велели привезти табуретку."][s.players.indexOf(b)%3];if(s.gameId==="year")v=Math.max(r.prompt.min,Math.min(r.prompt.max,r.prompt.correct+((s.players.indexOf(b)*17)%31)-12));if(s.gameId==="wave")v=[["ключи","телефон","кошка"],["чай","ключи","пакет"],["телефон","чай","кот"]][s.players.indexOf(b)%3];r.answers[b.id]=game(s).submit(v,r.prompt)}}
function openVote(s,now){
 const r=s.round;
 r.options=game(s).options(r).map((o,i)=>({key:newid(),author:o.id,text:o.text})).sort((a,b)=>a.key.localeCompare(b.key));
 if(r.options.length<2){reveal(s);return}
 phase(s,"vote",now+game(s).voteDuration*1000)
 for(const b of active(s).filter(p=>p.bot)){const o=r.options.find(o=>o.author!==b.id);if(o)r.votes[b.id]=o.author}
 if(allVoted(s))reveal(s)
}
function allVoted(s){return active(s).every(p=>own(s.round.votes,p.id)||!s.round.options.some(o=>o.author!==p.id))}
function reveal(s){
 const r=s.round;r.result=game(s).result(r,active(s));
 const points=game(s).score(r,active(s));for(const p of active(s))s.scores[p.id]=(s.scores[p.id]||0)+(points[p.id]||0);
 phase(s,"reveal",null)
}
function finishAnswers(s,now){if(game(s).vote)openVote(s,now);else reveal(s)}
function advance(s,t,phaseId,now=Date.now()){
 requireHost(s,t);checkPhase(s,phaseId);
 if(s.phase==="instructions"){phase(s,"answer",now+game(s).duration*1000);botAnswers(s);if(active(s).every(p=>own(s.round.answers,p.id)))finishAnswers(s,now);return}
 if(s.phase==="reveal"){
  s.roundIndex++;
  if(s.roundIndex>=game(s).rounds){
    // Published tie-break: equal points, then original join order.
    s.ranking=[...s.players].sort((a,b)=>s.scores[b.id]-s.scores[a.id] || s.players.indexOf(a)-s.players.indexOf(b)).map(p=>p.id);
    phase(s,"final");return
  }beginRound(s,now);return
 }
 if(s.phase==="final"){s.gameId=null;s.round=null;s.roundIndex=0;s.scores={};s.ranking=[];s.seed=crypto.randomInt(1000000000);phase(s,"lobby");return}
 throw Error("Сейчас нужно дождаться окончания задания.");
}
function submit(s,t,phaseId,value,now=Date.now()){
 checkPhase(s,phaseId);let p=authorized(s,t);if(!p||p.bot)throw Error("Игрок не найден.");
 if(s.phase!=="answer"||now>=s.deadline)throw Error("Время ответа закончилось.");
 if(own(s.round.answers,p.id))throw Error("Ответ уже записан.");
 s.round.answers[p.id]=game(s).submit(value,s.round.prompt);s.rev++;
 if(active(s).every(p=>own(s.round.answers,p.id)))finishAnswers(s,now);
}
function vote(s,t,phaseId,key,now=Date.now()){
 checkPhase(s,phaseId);const p=authorized(s,t);if(!p||p.bot)throw Error("Игрок не найден.");
 if(s.phase!=="vote"||now>=s.deadline)throw Error("Голосование закончено.");
 if(own(s.round.votes,p.id))throw Error("Ты уже голосовал.");
 const opt=s.round.options.find(o=>o.key===key);if(!opt||opt.author===p.id)throw Error("За себя голосовать нельзя.");
 s.round.votes[p.id]=opt.author;s.rev++;if(allVoted(s))reveal(s)
}
function tick(s,now=Date.now()){
 if(s.deadline!==null&&now>=s.deadline){if(s.phase==="answer")finishAnswers(s,now);else if(s.phase==="vote")reveal(s);return true}return false
}
function project(s,t=null){
 const p=authorized(s,t),r=s.round,m=manifest(s),g=game(s);
 const base={rev:s.rev,phaseId:s.phaseId,phase:s.phase,code:s.code,game:m??null,games:ready,players:s.players.map(x=>({id:x.id,name:x.name,bot:x.bot,host:x.id===s.hostId,score:s.scores[x.id]||0,answered:r&&(s.phase==="answer"?own(r.answers,x.id):s.phase==="vote"?own(r.votes,x.id):false)})),roundIndex:s.roundIndex+1,rounds:g?.rounds??0,deadline:s.deadline,serverNow:Date.now(),ranking:s.ranking,winner:s.ranking[0]??null,me:p?{id:p.id,name:p.name,host:p.id===s.hostId}:null};
 if(r){const {correct,fact,...prompt}=r.prompt;base.prompt=prompt;if(s.phase==="vote")base.options=r.options.map(o=>({key:o.key,text:o.text,self:!!p&&o.author===p.id}));if(s.phase==="reveal"||s.phase==="final")base.result=r.result;if(p)base.done=s.phase==="answer"?own(r.answers,p.id):s.phase==="vote"?own(r.votes,p.id):false}
 return base
}
module.exports={initial,join,authorized,requireHost,addBot,removeBot,start,advance,submit,vote,tick,project,plugins}
