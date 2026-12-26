const crypto=require("node:crypto");
const {ready,MIN_PLAYERS,MAX_PLAYERS}=require("./games/registry.cjs");
const plugins=Object.fromEntries(["spoil","year","wave"].map(id=>[id,require("./games/"+id+".cjs")]));
const WR=require("./games/word-remix/engine.cjs");
const newid=()=>crypto.randomUUID();
const token=()=>crypto.randomBytes(24).toString("base64url");
const roundCode=()=>crypto.randomBytes(3).toString("hex").toUpperCase();
const dict=()=>Object.create(null);
const own=(o,k)=>Object.hasOwn(o,k);
function initial(){return{schema:1,code:roundCode(),rev:0,phaseId:newid(),phase:"lobby",players:[],hostId:null,gameId:null,round:null,roundIndex:0,scores:{},ranking:[],deadline:null,seed:crypto.randomInt(1000000000),tie:null,drawSeed:null,drawCommitment:null,drawUsed:false}}
function phase(s,name,deadline=null){s.phase=name;s.phaseId=newid();s.deadline=deadline;s.rev++}
function active(s){return s.players}
function game(s){return plugins[s.gameId]}
function manifest(s){return ready.find(g=>g.id===s.gameId)}
function join(s,name){
 if(s.phase!=="lobby")throw Error("Игра уже началась. Можно только переподключиться.");
 if(s.players.length>=MAX_PLAYERS)throw Error("Комната заполнена.");
 name=String(name??"").trim().slice(0,24);
 if(!name)throw Error("Напиши имя игрока.");
 if(s.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))throw Error("Это имя уже занято.");
 const p={id:newid(),name,token:token(),bot:false};s.players.push(p);if(!s.hostId)s.hostId=p.id;s.rev++;return p;
}
function authorized(s,t){return s.players.find(p=>p.token===t)}
function requireHost(s,t){const p=authorized(s,t);if(!p||p.id!==s.hostId)throw Error("Это действие доступно ведущему.");return p}
function addBot(s,t){requireHost(s,t);if(s.phase!=="lobby"||s.players.length>=MAX_PLAYERS)throw Error("Больше ботов добавить нельзя.");let n=1;while(s.players.some(p=>p.name==="Бот "+n))n++;s.players.push({id:newid(),name:"Бот "+n,token:token(),bot:true});s.rev++}
function removeBot(s,t,id){requireHost(s,t);if(s.phase!=="lobby")throw Error("Игра уже началась.");const i=s.players.findIndex(p=>p.id===id&&p.bot);if(i<0)throw Error("Бот не найден.");s.players.splice(i,1);s.rev++}
function beginRound(s,now){
 const p=game(s),i=s.roundIndex;
 s.round={prompt:p.init(s.seed+i),answers:dict(),votes:dict(),options:[],result:null};
 phase(s,"instructions",null);
}
function syncWord(s,next){
 s.wordRemix=next;s.phase=next.phase==="complete"?"final":next.phase;s.phaseId=next.phaseId;s.deadline=next.deadline;s.roundIndex=next.round;s.scores=Object.fromEntries(next.players.map(p=>[p.id,p.score]));
 if(next.phase==="complete")s.ranking=WR.view(next).ranking.map(p=>p.id);s.rev++;
}
function tickWord(s,now){
 let next=WR.tick(s.wordRemix,Math.max(now,s.wordRemix.clock)),changed=next.phaseId!==s.wordRemix.phaseId;
 for(let pass=0;pass<2;pass++)for(const p of active(s).filter(p=>p.bot)){const action=WR.botAction(next,p.id,now);if(action){next=WR.act(next,p.id,action.action,action.payload,Math.max(now,next.clock));changed=true;}}
 if(changed)syncWord(s,next);return changed;
}
function start(s,t,id,now=Date.now()){
 requireHost(s,t);if(s.phase!=="lobby")throw Error("Игра уже идёт.");
 const m=ready.find(g=>g.id===id);if(!m)throw Error("Игра недоступна.");if(s.players.length<m.min||s.players.length>m.max)throw Error("Для этой игры нужно "+m.min+"–"+m.max+" игроков.");
 s.gameId=id;s.roundIndex=0;s.tie=null;s.drawSeed=token();s.drawCommitment=crypto.createHash("sha256").update(s.drawSeed).digest("hex");s.drawUsed=false;s.scores=Object.fromEntries(s.players.map(p=>[p.id,0]));s.ranking=[];if(id==="word-remix"){syncWord(s,WR.init(s.players,s.drawSeed,now));return;}beginRound(s,now)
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
const tieQuestions=[
 {title:"Сколько минут в семи сутках?",correct:10080,min:0,max:100000},
 {title:"Сколько секунд в одном часе?",correct:3600,min:0,max:100000},
 {title:"Сколько клеток на шахматной доске?",correct:64,min:0,max:100000}
];
function beginTie(s,ids,attempt=1,now=Date.now()){
 if(!s.drawSeed){s.drawSeed=token();s.drawCommitment=crypto.createHash("sha256").update(s.drawSeed).digest("hex")}
 s.tie={attempt,contenders:[...ids],prompt:tieQuestions[(s.seed+attempt-1)%tieQuestions.length],answers:dict(),result:null};
 phase(s,"tie-answer",now+20*1000);
 for(const id of ids){const p=s.players.find(p=>p.id===id);if(p?.bot)s.tie.answers[id]=Math.max(0,s.tie.prompt.correct+((s.players.indexOf(p)*13+attempt*7)%29)-14)}
 if(ids.every(id=>own(s.tie.answers,id)))resolveTie(s)
}
function resolveTie(s){
 const t=s.tie;const rows=t.contenders.map(id=>({id,name:s.players.find(p=>p.id===id).name,answer:t.answers[id]??null,error:own(t.answers,id)?Math.abs(t.answers[id]-t.prompt.correct):null}));const distances=rows.filter(r=>r.error!==null).map(r=>r.error);const nearest=distances.length?Math.min(...distances):null;
 t.result={correct:t.prompt.correct,rows,contenders:nearest===null?[...t.contenders]:rows.filter(r=>r.error===nearest).map(r=>r.id)};phase(s,"tie-reveal")
}
function chooseTie(s,ids){return [...ids].sort((a,b)=>{const h=id=>crypto.createHash("sha256").update(s.drawSeed+":"+id).digest("hex");return h(a).localeCompare(h(b))})[0]}
function finish(s,winner){s.ranking=[...s.players].sort((a,b)=>a.id===winner?-1:b.id===winner?1:s.scores[b.id]-s.scores[a.id]||a.id.localeCompare(b.id)).map(p=>p.id);phase(s,"final")}
function returnLobby(s,t,phaseId){requireHost(s,t);checkPhase(s,phaseId);s.gameId=null;s.wordRemix=null;s.round=null;s.roundIndex=0;s.scores={};s.ranking=[];s.tie=null;s.drawSeed=null;s.drawCommitment=null;s.drawUsed=false;s.seed=crypto.randomInt(1000000000);phase(s,"lobby");}
function advance(s,t,phaseId,now=Date.now()){
 requireHost(s,t);checkPhase(s,phaseId);
 if(s.gameId==="word-remix"){if(s.phase==="final"){returnLobby(s,t,phaseId);return;}const action=s.phase==="briefing"?"start":"next";syncWord(s,WR.act(s.wordRemix,s.hostId,action,{phaseId},now));return;}
 if(s.phase==="instructions"){phase(s,"answer",now+game(s).duration*1000);botAnswers(s);if(active(s).every(p=>own(s.round.answers,p.id)))finishAnswers(s,now);return}
 if(s.phase==="reveal"){
  s.roundIndex++;
  if(s.roundIndex>=game(s).rounds){
    const high=Math.max(...s.players.map(p=>s.scores[p.id]||0));const leaders=s.players.filter(p=>(s.scores[p.id]||0)===high).map(p=>p.id);
    if(leaders.length===1){finish(s,leaders[0]);return}
    beginTie(s,leaders,1,now);return
  }beginRound(s,now);return
 }
 if(s.phase==="tie-reveal"){
   const remaining=s.tie.result.contenders;
   if(remaining.length===1){finish(s,remaining[0]);return}
   if(s.tie.attempt>=3){s.drawUsed=true;finish(s,chooseTie(s,remaining));return}
   beginTie(s,remaining,s.tie.attempt+1,now);return
 }
 if(s.phase==="final"){returnLobby(s,t,phaseId);return}
 throw Error("Сейчас нужно дождаться окончания задания.");
}
function submit(s,t,phaseId,value,now=Date.now()){
 checkPhase(s,phaseId);let p=authorized(s,t);if(!p||p.bot)throw Error("Игрок не найден.");
 if(s.gameId==="word-remix"){if(!value||typeof value.action!=="string"||!value.payload||typeof value.payload!=="object")throw Error("Некорректное действие.");syncWord(s,WR.act(s.wordRemix,p.id,value.action,{...value.payload,phaseId},now));return;}
 if(s.phase==="tie-answer"){
  const t=s.tie;if(now>=s.deadline||!t.contenders.includes(p.id))throw Error("Тай-брейк недоступен.");
  if(own(t.answers,p.id))throw Error("Ответ уже записан.");
  if(value===""||value===null||typeof value==="boolean"||!Number.isInteger(Number(value))||Number(value)<t.prompt.min||Number(value)>t.prompt.max)throw Error("Укажи целое число от 0 до 100000.");
  t.answers[p.id]=Number(value);s.rev++;
  if(t.contenders.every(id=>own(t.answers,id)))resolveTie(s);return
 }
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
 if(s.gameId==="word-remix"&&s.wordRemix)return tickWord(s,now);
 if(s.deadline!==null&&now>=s.deadline){if(s.phase==="answer")finishAnswers(s,now);else if(s.phase==="vote")reveal(s);else if(s.phase==="tie-answer")resolveTie(s);return true}return false
}
function project(s,t=null){
 const p=authorized(s,t),r=s.round,m=manifest(s),g=game(s);
 const base={rev:s.rev,phaseId:s.phaseId,phase:s.phase,code:s.code,game:m??null,games:ready,minPlayers:MIN_PLAYERS,maxPlayers:MAX_PLAYERS,players:s.players.map(x=>({id:x.id,name:x.name,bot:x.bot,host:x.id===s.hostId,score:s.scores[x.id]||0,answered:r&&(s.phase==="answer"?own(r.answers,x.id):s.phase==="vote"?own(r.votes,x.id):false)})),roundIndex:s.roundIndex+1,rounds:g?.rounds??0,deadline:s.deadline,serverNow:Date.now(),ranking:s.ranking,winner:s.ranking[0]??null,me:p?{id:p.id,name:p.name,host:p.id===s.hostId}:null};
 if(s.gameId==="word-remix"&&s.wordRemix){base.wordRemix=WR.view(s.wordRemix,p?.id??null);base.wordRemix.host=!!p&&p.id===s.hostId;base.wordRemix.serverNow=base.serverNow;base.rounds=3;return base;}
 if(s.tie){
  const t=s.tie,{correct,...question}=t.prompt;
  base.tie={attempt:t.attempt,contenders:t.contenders,prompt:question,result:s.phase==="tie-reveal"||s.phase==="final"?t.result:null,eligible:!!p&&t.contenders.includes(p.id),done:!!p&&own(t.answers,p.id)};
 }
 if(s.drawCommitment)base.drawCommitment=s.drawCommitment;
 if(s.phase==="final"&&s.drawUsed){base.drawUsed=true;base.drawSeed=s.drawSeed}
 if(r){const {correct,fact,...prompt}=r.prompt;base.prompt=prompt;if(s.phase==="vote")base.options=r.options.map(o=>({key:o.key,text:o.text,self:!!p&&o.author===p.id}));if(s.phase==="reveal"||s.phase==="final")base.result=r.result;if(p)base.done=s.phase==="answer"?own(r.answers,p.id):s.phase==="vote"?own(r.votes,p.id):false}
 return base
}
module.exports={initial,join,authorized,requireHost,addBot,removeBot,start,advance,returnLobby,submit,vote,tick,project,plugins}
