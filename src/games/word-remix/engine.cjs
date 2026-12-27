"use strict";
const {WARMUPS,PROMPTS,BASIC,STOCK,ACTION_STOCK,FALLBACK}=require("./content.cjs");
const DURATION={briefing:15,roundIntro:11,warmup:55,composeIntro:13,compose:80,voteIntro:9,letter:3,vote:15,duelReveal:18,reveal:7};
const AVATARS=["fox","leshy","witch","bear","domovoy","raven","vasilisa","frog","mermaid","hare"];
const PUNCT=[".",",","?","!","…",":",";","—"],ROUNDS=3,MAX_WORDS=16;
const clone=x=>JSON.parse(JSON.stringify(x));
function bad(message){const e=new Error(message);e.code="INVALID_ACTION";throw e}
function hash(v){let h=2166136261;for(const c of String(v)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(s){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296}
function shuffle(s,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng(s)*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function phase(s,name,at){s.phase=name;s.startedAt=at;s.deadline=name==="complete"?null:at+DURATION[name]*1000;s.phaseId=s.key+"-"+(++s.turn)}
function tokenize(text){if(typeof text!=="string")return [];return text.normalize("NFC").match(/[\p{L}\p{M}\p{N}]+(?:[-‑][\p{L}\p{M}\p{N}]+)*|[.,?!…:;—]/gu)||[];}
const isWord=t=>!PUNCT.includes(t),fold=s=>s.toLocaleLowerCase("ru");
function validateWarmup(text){
 if(typeof text!=="string"||text.length>180)bad("Одна фраза, до 180 символов");
 const words=tokenize(text).filter(isWord);
 if(words.length<5||words.length>12||new Set(words.map(fold)).size<4||words.some(w=>w.length>25))bad("Нужно 5–12 слов, хотя бы четыре разных. Слово до 25 символов.");
 if(!words.some(w=>/\p{L}/u.test(w)))bad("Добавь слова, а не только числа");
 return words;
}
function init(players,seed,now){
 if(!Array.isArray(players)||players.length<4||players.length>10||new Set(players.map(x=>x.id)).size!==players.length||players.some(x=>typeof x.id!=="string"||!x.id||typeof x.name!=="string"||!x.name.trim())||!Number.isFinite(now)||now<0)bad("Нужно от четырёх до десяти разных игроков");
 const s={game:"word-remix",key:"wr-"+now.toString(36)+"-"+hash(seed).toString(36),rng:hash(seed),round:0,turn:0,clock:now,players:players.map(p=>({id:p.id,name:p.name.trim().slice(0,40),bot:!!p.bot,avatar:null,score:0,received:0,bonus:0,wins:0})),priority:[],questions:[],pairSets:[],introReceipts:[],warmups:[],hands:[],drafts:[],answers:[],ballots:[],duel:0,votes:[],duelResults:[],journal:[],winner:null};
 s.priority=shuffle(s,s.players.map(p=>p.id));
 // One player never sees the same warmup twice across the three rounds;
 // other players may see it in a different round (necessary with 10 players).
 const questionOrder=shuffle(s,WARMUPS);
 s.questions=Array.from({length:ROUNDS},(_,r)=>{const shift=(r*13)%questionOrder.length;return [...questionOrder.slice(shift),...questionOrder.slice(0,shift)]});
 const ids=s.players.map(p=>p.id),previous=new Set();
 s.pairSets=["headline","statement"].map(kind=>{
  let order=shuffle(s,ids),lowest=Infinity;
  for(let i=0;i<60;i++){const candidate=shuffle(s,ids),cost=candidate.reduce((sum,id,j)=>sum+Number(previous.has([id,candidate[(j+1)%ids.length]].sort().join("|"))),0);if(cost<lowest){lowest=cost;order=candidate;}if(cost===0)break;}
  const prompts=shuffle(s,PROMPTS.filter(p=>p.kind===kind));
  const edges=order.map((id,i)=>({slot:"r"+kind+"-"+i,pair:[id,order[(i+1)%ids.length]],prompt:prompts[i%prompts.length]}));
  edges.forEach(e=>previous.add([...e.pair].sort().join("|")));return shuffle(s,edges);
 });s.pairSets.push(PROMPTS.filter(p=>p.kind==="slogan").map((prompt,i)=>({slot:"report-"+i,pair:[...ids],prompt})));
 phase(s,"briefing",now);return s;
}
const edges=s=>s.pairSets[s.round];
const mine=(s,id)=>edges(s).filter(e=>e.pair.includes(id));
function beginRound(s,at){if(s.round===0){const free=shuffle(s,AVATARS.filter(a=>!s.players.some(p=>p.avatar===a)));for(const p of s.players.filter(p=>!p.avatar))p.avatar=free.pop();}s.introReceipts=[];s.warmups=[];s.hands=[];s.drafts=[];s.answers=[];s.ballots=[];s.votes=[];s.duelResults=[];s.duel=0;phase(s,"roundIntro",at)}
function questions(s,id){const i=s.players.findIndex(p=>p.id===id)*2;return [s.questions[s.round][i],s.questions[s.round][i+1]]}
function makeHands(s){
 const quota=Math.max(3,Math.floor(30/(s.players.length-1)));
 for(const p of s.players){
  const base=[];
  for(const donor of s.players.filter(x=>x.id!==p.id)){
   const raw=s.warmups.filter(x=>x.id===donor.id).flatMap(x=>x.words),submitted=raw.length>0;
   const source=submitted?raw:tokenize(FALLBACK[s.players.indexOf(donor)]).filter(isWord);
   const count=new Map(),words=shuffle(s,source).filter(w=>{const k=fold(w),n=count.get(k)||0;count.set(k,n+1);return n<2;}).slice(0,quota);
   for(const text of words)base.push({text,owner:submitted?donor.id:null,kind:submitted?"donated":"stock"});
  }
  for(const text of BASIC)base.push({text,owner:null,kind:"basic"});
  for(const text of [...shuffle(s,STOCK).slice(0,4),...shuffle(s,ACTION_STOCK).slice(0,4)])base.push({text,owner:null,kind:"stock"});
  for(const e of mine(s,p.id)){
  const pool=[...base];
  for(const text of [...new Set(tokenize((e.prompt.sender||"")+" "+e.prompt.text).filter(isWord))])pool.push({text,owner:null,kind:"prompt"});
  const tokens=shuffle(s,pool).map((token,i)=>({...token,id:"t"+Math.floor(rng(s)*4294967296).toString(36)+"-"+i.toString(36)}));
  s.hands.push({id:p.id,slot:e.slot,tokens});
 }}
}
function build(s,id,slot,items,{draft=false}={}){
 if(!Array.isArray(items)||items.length>26||items.some(x=>typeof x!=="string"))bad("Некорректная стопка слов");
 const hand=s.hands.find(h=>h.id===id&&h.slot===slot);if(!hand)bad("Стопка недоступна");
 let words=0,donated=0,lastP=false,text="",used=new Set(),owners=new Set(),parts=[];
 for(const item of items){
  if(item.startsWith("p:")){const p=item.slice(2);if(!PUNCT.includes(p)||words===0||lastP)bad("Знак ставится после слова");const piece=p==="—"?" —":p;text+=piece;parts.push({text:piece,sourceId:null});lastP=true;continue;}
  const t=hand.tokens.find(x=>x.id===item);if(!t||used.has(item))bad("Это слово уже использовано или не из твоей стопки");
  used.add(item);words++;if(t.owner){donated++;owners.add(t.owner);}
  const piece=(text?" ":"")+t.text;text+=piece;parts.push({text:piece,sourceId:t.owner??null});lastP=false;
 }
 if(words>MAX_WORDS||text.length>180)bad("До 16 слов и 180 символов");
 // Creative constraint is vocabulary ownership, not a requirement to use somebody else's specific token.
 // Any displayed word can be used; even if all donors timed out, neutral stock keeps the round playable.
 const valid=words>=3;
 if(!draft&&!valid)bad("Добавь хотя бы три слова.");
 return {text,words,donated,owners:[...owners],parts,valid};
}
function beginVote(s,at){
 for(const d of s.drafts){if(!s.answers.some(a=>a.id===d.id&&a.slot===d.slot)){const b=build(s,d.id,d.slot,d.items,{draft:true});if(b.valid)s.answers.push({id:d.id,slot:d.slot,items:d.items,...b,automatic:true});}}
 s.ballots=edges(s).map(e=>({slot:e.slot,pair:e.pair,prompt:e.prompt,entries:shuffle(s,s.answers.filter(a=>a.slot===e.slot)).map((a,i)=>({key:"a"+Math.floor(rng(s)*4294967296).toString(36)+"-"+i.toString(36),id:a.id,text:a.text,owners:a.owners,parts:a.parts??[{text:a.text,sourceId:null}],automatic:a.automatic}))}));
 phase(s,"voteIntro",at);
}
function report(s){return s.round===2;}
function canVote(s,id){const b=current(s);return report(s)?b.entries.some(a=>a.id!==id):!b.pair.includes(id);}
function eligible(s){return s.players.filter(p=>canVote(s,p.id)).length;}
const VOICE=(()=>{try{return require('../../../public/assets/voice/manifest.json')}catch{return {}}})();
// Allow the TV polling interval, decoder startup and brief reaction pause before voting.
const PROMPT_VOICE_RESERVE_SECONDS=3.2;
function openDuel(s,at){phase(s,"letter",at);const prompt=current(s).prompt,event=VOICE.promptLookup?.[(prompt.sender||"")+"\n"+prompt.text],part=event&&VOICE.cues?.['word-remix']?.[event]?.[0];if(part&&Number.isFinite(part.seconds))s.deadline=at+Math.ceil((Math.max(3,part.seconds+PROMPT_VOICE_RESERVE_SECONDS))*1000);}

function openBallot(s,at){if(!current(s).entries.length||!eligible(s))finishDuel(s,at);else{phase(s,"vote",at);if(report(s))s.deadline=at+36000;}}
function current(s){return s.ballots[s.duel]}
// The last report page must be shown for a readable beat before a host can
// advance. Conventional two-answer reveals retain their short social pause.
function revealAdvanceAt(s){const result=s.duelResults.at(-1),bonusCue=s.duel===0&&result?.bonuses.length>0&&result.answers.some(a=>a.won);if(!report(s))return s.startedAt+(bonusCue?8300:4800);const pages=Math.max(1,Math.ceil(current(s).entries.length/2)),duration=s.deadline-s.startedAt;return s.startedAt+Math.max(bonusCue?8300:6000,Math.ceil(duration*(pages-1)/pages)+Math.min(2200,Math.floor(duration/pages*.75)));}
function distribute(pool,total,entries,count){
 if(!total)return new Map(entries.map(a=>[a.key,0]));
 const rows=entries.map(a=>({key:a.key,votes:count.get(a.key),base:Math.floor(pool*count.get(a.key)/total),rem:(pool*count.get(a.key))%total}));
 let left=pool-rows.reduce((n,x)=>n+x.base,0);rows.sort((a,b)=>b.rem-a.rem||a.key.localeCompare(b.key));for(const r of rows){if(left>0&&r.votes>0){r.base++;left--;}}return new Map(rows.map(r=>[r.key,r.base]));
}
function finishDuel(s,at){
 const ballot=current(s),count=new Map(ballot.entries.map(a=>[a.key,0]));for(const vote of s.votes)if(vote.key!==null)count.set(vote.key,count.get(vote.key)+1);
 const max=Math.max(0,...count.values()),cast=s.votes.filter(v=>v.key!==null).length,uniqueWinner=ballot.entries.filter(a=>count.get(a.key)===max).length===1&&max>0,isReport=report(s),competitive=ballot.entries.length>=2;
 const pool=!competitive?150:isReport?180*s.players.length:300,base=distribute(pool,cast,ballot.entries,count);
 const results=ballot.entries.map(a=>{
 const votes=count.get(a.key),p=s.players.find(x=>x.id===a.id),top=votes>0&&votes===max,won=uniqueWinner&&competitive,share=Math.min(isReport?Math.min(420,pool):pool,base.get(a.key)||0),victory=won&&top?(isReport?60:40):0,unanimity=won&&top&&!isReport&&cast>=3&&cast===eligible(s)&&votes===cast?30:0,diversity=competitive&&top&&a.owners.length>=3?20:0,points=share+victory+unanimity+diversity;
 p.score+=points;p.received+=votes;if(won&&top)p.wins++;
 return {key:a.key,id:a.id,name:p.name,text:a.text,votes,points,share,victory,unanimity,diversity,won:won&&top,sourceIds:[...a.owners],parts:a.parts??[{text:a.text,sourceId:null}],automatic:a.automatic};
 });
 const awarded=[];
 for(const a of results.filter(x=>x.votes>0&&x.votes===max))for(const id of a.sourceIds){
  const p=s.players.find(x=>x.id===id),already=s.duelResults.flatMap(d=>d.bonuses).concat(awarded).filter(b=>b.id===id).reduce((n,b)=>n+b.points,0);
  if(already>=30)continue;p.score+=10;p.bonus+=10;awarded.push({id,name:p.name,points:10});
 }
 const missed=ballot.pair.filter(id=>!ballot.entries.some(e=>e.id===id)).map(id=>({id,name:s.players.find(p=>p.id===id).name}));
 s.duelResults.push({slot:ballot.slot,prompt:clone(ballot.prompt),answers:results,bonuses:awarded,missed,cast,pool,isReport});
 phase(s,"duelReveal",at);if(isReport)s.deadline=at+24000;
}
function ranking(s){return [...s.players].sort((a,b)=>b.score-a.score||b.received-a.received||b.wins-a.wins||s.priority.indexOf(a.id)-s.priority.indexOf(b.id));}
function advance(s,at){
 if(s.phase==="briefing")beginRound(s,at);
 else if(s.phase==="roundIntro")phase(s,"warmup",at);
 else if(s.phase==="warmup"){makeHands(s);phase(s,"composeIntro",at)}
 else if(s.phase==="composeIntro")phase(s,"compose",at);
 else if(s.phase==="compose")beginVote(s,at);
 else if(s.phase==="voteIntro")openDuel(s,at);
 else if(s.phase==="letter")openBallot(s,at);
 else if(s.phase==="vote")finishDuel(s,at);
 else if(s.phase==="duelReveal"){
  if(s.duel+1<s.ballots.length){s.duel++;s.votes=[];openDuel(s,at);}
  else{s.journal.push({round:s.round+1,duels:clone(s.duelResults),score:s.players.map(p=>({id:p.id,score:p.score}))});phase(s,"reveal",at);}
 }else if(s.phase==="reveal"){
  if(s.round+1<ROUNDS){s.round++;beginRound(s,at);}else{
   const [a,b]=ranking(s);s.winner={id:a.id,reason:a.score!==b.score?"Очки":a.received!==b.received?"Больше голосов":a.wins!==b.wins?"Больше побед в дуэлях":"Объявленный заранее жребий"};phase(s,"complete",at);
  }
 }
}
function tick(old,now){if(!Number.isFinite(now)||now<old.clock)bad("Неверное время");if(old.phase==="complete")return old;const s=clone(old);s.clock=now;while(s.deadline!==null&&s.deadline<=now)advance(s,s.deadline);return s}
function act(old,id,action,payload,now){
 if(!payload||typeof payload!=="object")bad("Некорректное действие");const s=tick(old,now);
 if(s===old||!s.players.some(p=>p.id===id)||payload.phaseId!==s.phaseId)bad("Этап завершён");
 if(s.phase==="briefing"&&action==="avatar"){if(!AVATARS.includes(payload.avatar)||s.players.some(p=>p.id!==id&&p.avatar===payload.avatar))bad("Этот персонаж уже занят");s.players.find(p=>p.id===id).avatar=payload.avatar;return s;}
 // An optional rehearsal acknowledgement; not a scored action or timer gate.
 if(s.phase==="roundIntro"&&s.round===0&&action==="receiveIntro"){s.introReceipts??=[];if(!s.introReceipts.includes(id))s.introReceipts.push(id);return s;}
 if(["roundIntro","composeIntro","voteIntro"].includes(s.phase)&&action==="next"&&id===s.players[0].id){advance(s,now);return s;}
 if(s.phase==="duelReveal"&&action==="next"&&id===s.players[0].id){if(now<revealAdvanceAt(s))bad("Дождись раскрытия всех ответов");advance(s,now);return s;}
 if(s.phase==="briefing"&&action==="start"&&id===s.players[0].id){advance(s,now);return s;}
 if(s.phase==="warmup"&&action==="warmup"&&Number.isInteger(payload.index)&&payload.index>=0&&payload.index<=1&&!s.warmups.some(x=>x.id===id&&x.index===payload.index)){
  const words=validateWarmup(payload.text);s.warmups.push({id,index:payload.index,words});if(s.warmups.length===s.players.length*2)s.deadline=Math.min(s.deadline,now+3000);return s;
 }
 if(s.phase==="compose"&&["draft","compose"].includes(action)&&!s.answers.some(x=>x.id===id&&x.slot===payload.slot)){
  const {items,seq,slot}=payload,existing=s.drafts.find(x=>x.id===id&&x.slot===slot);
  if(!Number.isInteger(seq)||seq<0||seq>10000||existing&&seq<=existing.seq)bad("Черновик уже обновлён");
  const b=build(s,id,slot,items,{draft:action==="draft"});
  s.drafts=s.drafts.filter(x=>x.id!==id||x.slot!==slot);s.drafts.push({id,slot,items:[...items],seq});
  if(action==="compose"){s.answers.push({id,slot,items:[...items],...b,automatic:false});if(s.answers.length===s.players.length*2)s.deadline=Math.min(s.deadline,now+3000);}return s;
 }
 if(s.phase==="vote"&&action==="vote"&&canVote(s,id)&&!s.votes.some(x=>x.id===id)){
  const {key}=payload;if(key!==null&&!current(s).entries.some(a=>a.key===key&&a.id!==id))bad("Ответ не в этой дуэли");
  s.votes.push({id,key});if(!report(s)&&s.votes.length===eligible(s))s.deadline=Math.min(s.deadline,Math.max(s.startedAt+6000,now+1000));return s;
 }
 bad("Действие недоступно");
}
function view(s,id=null){
 const player=s.players.find(p=>p.id===id),duelActive=["letter","vote","duelReveal"].includes(s.phase),v={game:s.game,phase:s.phase,phaseId:s.phaseId,round:s.round+1,total:ROUNDS,startedAt:s.startedAt,deadline:s.deadline,tutorial:["roundIntro","composeIntro","voteIntro","letter"].includes(s.phase),players:s.players.map(({id,name,score,avatar})=>({id,name,score,avatar,...(s.phase==="roundIntro"&&s.round===0?{introReceived:(s.introReceipts??[]).includes(id)}:{}),...(s.phase==="warmup"?{warmProgress:s.warmups.filter(w=>w.id===id).length}:{}),...(s.phase==="compose"?{answerProgress:s.answers.filter(a=>a.id===id).length}:{}),ready:s.phase==="warmup"?s.warmups.filter(w=>w.id===id).length===2:s.phase==="compose"?s.answers.filter(a=>a.id===id).length===2:false})),priority:[...s.priority],duel:duelActive?s.duel+1:null,duels:edges(s).length,isReport:report(s),eligible:s.phase==="vote"?eligible(s):null,prompt:duelActive?clone(current(s).prompt):null,submitted:s.phase==="warmup"?s.warmups.length:s.phase==="compose"?s.answers.length:s.phase==="vote"?s.votes.length:0,ballot:s.phase==="vote"?current(s).entries.map(({key,text})=>({key,text})):[],duelResult:s.phase==="duelReveal"?clone(s.duelResults.at(-1)):null,revealAdvanceAt:s.phase==="duelReveal"?revealAdvanceAt(s):null,result:s.phase==="reveal"?clone(s.journal.at(-1)):null,winner:s.winner?{...s.winner}:null};
 if(player){
 const vote=s.votes.find(x=>x.id===id);
 v.me={id,avatar:player.avatar,avatarOptions:s.phase==="briefing"?AVATARS.map(avatar=>({avatar,available:!s.players.some(p=>p.id!==id&&p.avatar===avatar)})):[],host:id===s.players[0].id,...(s.phase==="roundIntro"&&s.round===0?{introReceived:(s.introReceipts??[]).includes(id)}:{}),warmups:s.phase==="warmup"?questions(s,id).map((question,index)=>({index,question,done:s.warmups.some(w=>w.id===id&&w.index===index)})):[],
 tasks:s.phase==="compose"?mine(s,id).map(e=>{const draft=s.drafts.find(d=>d.id===id&&d.slot===e.slot),answer=s.answers.find(a=>a.id===id&&a.slot===e.slot);return {slot:e.slot,prompt:clone(e.prompt),done:!!answer,tokens:s.hands.find(h=>h.id===id&&h.slot===e.slot).tokens.map(({id,text,kind})=>({id,text,kind})),draft:draft?{items:[...draft.items],seq:draft.seq}:null};}):[],
 punct:s.phase==="compose"?[...PUNCT]:[],canVote:s.phase==="vote"&&canVote(s,id),ownKey:s.phase==="vote"?current(s).entries.find(a=>a.id===id)?.key??null:null,vote:s.phase==="vote"&&vote?{key:vote.key}:null,done:s.phase==="warmup"?s.warmups.filter(x=>x.id===id).length===2:s.phase==="compose"?s.answers.filter(x=>x.id===id).length===2:s.phase==="vote"?!canVote(s,id)||!!vote:false};
 }
 if(s.phase==="complete"){v.ranking=ranking(s).map(({id,name,score,received,bonus,wins,avatar})=>({id,name,score,received,bonus,wins,avatar}));v.history=clone(s.journal);}
 return v;
}
// Bots are practice partners, not a random word salad. They may only use
// the same token IDs a human sees; no dictionary expansion or invented words.
const botObjects=["пельмени","колбасу","чемодан","чайник","петуха","веник","медведя","телефон","сосиску","горшок","кошку","пироги","сапог","зелье","сосиски","сундук","мешок","подарок","посох","заклинание","стену","грушу","письмо","бабушку","дракона","грибы","бельё","караван","лешего"];
function botPhrase(task,seed){
 const tokens=task.tokens,used=new Set(),items=[],norm=t=>fold(t.text),order=[...tokens].sort((a,b)=>Number(b.kind==="donated")-Number(a.kind==="donated")||hash(a.id+seed)-hash(b.id+seed));
 const take=pred=>{const t=order.find(t=>!used.has(t.id)&&pred(t));if(!t)return false;items.push(t.id);used.add(t.id);return true;};
 const opener=task.prompt.kind==="slogan"&&task.prompt.text.includes("необходимо")?null:["можно","нужно","надо"][hash(seed)%3];if(opener)take(t=>norm(t)===opener);
 // Choose a donated or neutral infinitive and an object in its original form.
 take(t=>ACTION_STOCK.includes(norm(t))||(/(?:ть|чь|ти|ться|тись)$/u.test(norm(t))&&t.text.length>=5));
 const known=order.filter(t=>botObjects.includes(norm(t))&&(!used.has(t.id)));if(known.length){const preferred=known.filter(t=>t.kind==="donated");const pool=preferred.length?preferred:known;const obj=pool[hash(seed+"object")%pool.length];take(t=>t.id===obj.id)}else take(t=>t.kind==="donated"&&!BASIC.includes(norm(t))&&t.text.length>3&&!/(?:ть|ться|л|ла|ли|но|ный|ная|ное)$/u.test(norm(t)));
 // Keep the remaining fallback concise, favor selected donor objects.
 while(items.length<3){if(!take(t=>t.kind==="donated"&&!BASIC.includes(norm(t))&&t.text.length>2)&&!take(t=>t.kind==="stock")&&!take(()=>true))break;}
 items.push("p:!");return items;
}
function botAction(s,id,now){
 const v=view(s,id);if(!v.me||now-v.startedAt<800+hash(id)%1400||v.me.done)return null;
 if(v.phase==="briefing"&&!v.me.avatar)return {action:"avatar",payload:{phaseId:v.phaseId,avatar:v.me.avatarOptions.find(a=>a.available)?.avatar}};
 if(v.phase==="briefing"&&v.me.host)return {action:"start",payload:{phaseId:v.phaseId}};
 if(v.phase==="roundIntro"&&v.round===1&&!v.me.host&&!v.me.introReceived)return {action:"receiveIntro",payload:{phaseId:v.phaseId}};
 if(v.me.host&&["roundIntro","composeIntro","voteIntro"].includes(v.phase))return {action:"next",payload:{phaseId:v.phaseId}};
 if(v.phase==="duelReveal"&&v.me.host&&now>=v.revealAdvanceAt)return {action:"next",payload:{phaseId:v.phaseId}};
 if(v.phase==="warmup"){const next=v.me.warmups.find(x=>!x.done);return {action:"warmup",payload:{phaseId:v.phaseId,index:next.index,text:FALLBACK[(hash(id)+v.round+next.index)%FALLBACK.length]}};}
 if(v.phase==="compose"){
  const next=v.me.tasks.find(t=>!t.done),items=botPhrase(next,id+v.phaseId+next.slot);return {action:"compose",payload:{phaseId:v.phaseId,slot:next.slot,items,seq:(next.draft?.seq??-1)+1}};
 }
 if(v.phase==="vote"&&v.me.canVote){const choices=v.ballot.filter(a=>a.key!==v.me.ownKey);return {action:"vote",payload:{phaseId:v.phaseId,key:choices.length?choices[hash(id+v.phaseId)%choices.length].key:null}};}
 return null;
}
module.exports={init,act,tick,view,botAction,tokenize,validateWarmup,build,DURATION,PUNCT,AVATARS};
