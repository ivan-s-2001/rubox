/** Board show: private round control, synchronized server-accepted action windows. */
import * as E from "./engine.js";
export const BOARD_DURATIONS={select:30000,transfer:15000,bid:15000,read:4000,buzz:12000,answer:20000,"final-bid":20000,"final-read":4500,"final-answer":30000,"final-review":1800,"cat-open":1300,"auction-resolve":1300,retry:1200};
const MAX_BID=10000;
const id=(m,i)=>m.ids[i]||null;
const eligible=(s,r)=>s.players.filter(p=>!r.attempted.includes(p.id)).map(p=>p.id);
const priority=(s,r,ids)=>[...ids].sort((a,b)=>(a-r.chooser+s.players.length)%s.players.length-(b-r.chooser+s.players.length)%s.players.length)[0];
const transition=(r,stage,now)=>{r.stage=stage;r.deadline=now+(BOARD_DURATIONS[stage]||0);r.contenders=[];r.buzzClose=0};
export const bidLimit=(s,p,r)=>Math.min(MAX_BID,Math.max(r.face,p.score));
export function newBoardRound(s,m,now=Date.now()){m.boardRound={stage:"select",deadline:now+BOARD_DURATIONS.select,chooser:s.turn,kind:"normal",face:0,stake:0,attempted:[],contenders:[],buzzClose:0,bids:{},actor:null,last:null};}
function chosen(s,m,c,q,now){
 if(!E.select(s,c,q))return false;
 const item=E.current(s),r=m.boardRound;Object.assign(r,{kind:item.type||"normal",face:item.points,stake:item.points,actor:null,attempted:[],bids:{},last:null});
 transition(r,r.kind==="cat"?"transfer":r.kind==="auction"?"bid":"read",now);if(r.stage==="read")advanceRead(r,now,s);return true;
}
function advanceRead(r,now,s){transition(r,"read",now);if(s)r.deadline=now+Math.min(14000,Math.max(4000,E.current(s).question.length*65))}
function startAnswer(s,m,actor,now){const r=m.boardRound;r.actor=actor;m.boardBuzz=actor;E.setTurn(s,actor);transition(r,"answer",now)}
function beginBuzz(s,m,now){const r=m.boardRound;r.actor=null;m.boardBuzz=null;transition(r,"buzz",now)}
function finish(s,m){const r=m.boardRound;E.reveal(s);r.stage="result";r.deadline=0;r.contenders=[];r.buzzClose=0;m.boardBuzz=null;m.canJudge=false;}
function resolve(s,m,actor,raw,now,timeout=false){
 const r=m.boardRound,q=E.current(s),p=s.players[actor];if(!p||r.attempted.includes(actor))return null;
 const n=E.normalize(raw),ok=!timeout&&!!n&&[q.answer,...(q.aliases||[])].some(a=>E.normalize(a)===n);
 const wager=r.stake;r.attempted.push(actor);p.score+=ok?wager:-wager;r.last={id:actor,correct:ok,points:ok?wager:-wager,timeout};s.last=ok?"Верно!":"Ответ не принят.";
 if(ok){s.awarded.push(actor);s.resolved=true;E.setTurn(s,actor);finish(s,m);return "board-correct"}
 s.penalized.push(actor);
 if(r.kind==="normal"&&eligible(s,r).length){r.actor=null;m.boardBuzz=null;transition(r,"retry",now);return "board-retry"}
 finish(s,m);return "board-wrong";
}
function settleBid(s,m,now){
 const r=m.boardRound,entries=Object.entries(r.bids).filter(([,v])=>v>0),best=Math.max(0,...entries.map(([,v])=>v));
 if(!best){r.kind="normal";r.stake=r.face;advanceRead(r,now,s);return "board-auction-pass"}
 r.actor=priority(s,r,entries.filter(([,v])=>v===best).map(([p])=>Number(p)));r.stake=best;transition(r,"auction-resolve",now);return "board-auction-winner";
}
export function boardSnapshot(s,m){
 const r=m.boardRound;if(!r)return null;const item=E.current(s),show=["read","buzz","answer","result","final-read","final-answer","final-review"].includes(r.stage);
 return {stage:r.stage,deadline:r.deadline,roundType:r.stage==="select"?"normal":r.kind,chooser:id(m,r.chooser),actor:id(m,r.actor),eligible:r.stage==="buzz"?eligible(s,r).map(i=>id(m,i)):[],attempted:r.attempted.map(i=>id(m,i)),face:r.face,stake:r.stake,bidDone:Object.keys(r.bids).map(i=>id(m,Number(i))),answerDone:Object.keys(r.answers||{}).map(i=>id(m,Number(i))),category:r.kind==="final"?(item?.category||"") : show?(item?.catCategory||item?.category||""):"",last:r.last?{...r.last,id:id(m,r.last.id)}:null,buzzClose:r.buzzClose,outcomes:["final-review","result"].includes(r.stage)&&r.kind==="final"?(r.outcomes||[]).slice(0,r.revealCount||0).map(o=>({...o,id:id(m,o.id)})):[]};
}
export function boardAction(s,m,a,host,now=Date.now()){
 const r=m.boardRound,p=m.ids.indexOf(a.playerId);if(!r||p<0||m.epoch!==a.epoch)return null;
 const before=structuredClone(s),kind=a.kind,v=a.value,at=Number.isFinite(a.acceptedAt)?a.acceptedAt:now;
 const result=(cue,bump=true)=>({before,cue,bump});
 if(host&&kind==="finish"&&s.phase!=="final"){s.phase="final";r.deadline=0;return result("finish")}
 if(host&&kind==="next"&&r.stage==="result"){
   if(s.boardFinal){s.phase="final";r.deadline=0;return result("finish")}
   const next=s.resolved?s.turn:(r.chooser+1)%s.players.length;
   if(!E.next(s))return null;E.setTurn(s,next);newBoardRound(s,m,now);
   if(s.phase==="final"&&s.pack.finalQuestion){s.boardFinal=true;s.phase="prompt";Object.assign(m.boardRound,{kind:"final",face:0,stake:0,answers:{}});transition(m.boardRound,"final-bid",now);return result("board-final-bid")}
   return result("next")
 }
 if(at>r.deadline&&r.deadline)return null;
 if(r.stage==="final-bid"&&kind==="board-bid"&&!Object.hasOwn(r.bids,p)&&Number.isInteger(v)&&v>=0&&v<=Math.min(MAX_BID,Math.max(100,s.players[p].score))){r.bids[p]=v;if(Object.keys(r.bids).length===s.players.length){transition(r,"final-read",now);return result("board-final-read")}return result("board-bid-in",false)}
 if(r.stage==="final-answer"&&kind==="board-answer"&&!Object.hasOwn(r.answers,p)&&typeof v==="string"&&v.trim()&&v.length<=280){r.answers[p]=v.trim();if(Object.keys(r.answers).length===s.players.length){resolveFinal(s,m,now);return result("board-final-reveal")}return result("board-final-in",false)}
 if(r.stage==="select"&&kind==="board-select"&&r.chooser===p&&v&&chosen(s,m,v.category,v.question,now))return result("board-open-type");
 if(r.stage==="transfer"&&kind==="board-transfer"&&p===r.chooser){const target=m.ids.indexOf(v);if(target<0||target===p)return null;r.actor=target;transition(r,"cat-open",now);return result("board-transfer")}
 if(r.stage==="bid"&&kind==="board-bid"&&!Object.hasOwn(r.bids,p)&&Number.isInteger(v)&&(v===0||v>=r.face&&v<=bidLimit(s,s.players[p],r))){r.bids[p]=v;if(Object.keys(r.bids).length===s.players.length)return result(settleBid(s,m,now));return result("board-bid-in",false)}
 if(r.stage==="buzz"&&kind==="board-buzz"&&eligible(s,r).includes(p)&&!r.contenders.includes(p)&&(!r.buzzClose||at<=r.buzzClose)){if(!r.buzzClose)r.buzzClose=Math.min(r.deadline,at+300);r.contenders.push(p);return result("board-buzz-in",false)}
 if(r.stage==="answer"&&kind==="board-answer"&&r.actor===p&&typeof v==="string"&&v.trim()&&v.length<=280)return result(resolve(s,m,p,v,now))
 if(r.stage==="answer"&&kind==="board-pass"&&r.actor===p)return result(resolve(s,m,p,"",now,true))
 return null;
}
function resolveFinal(s,m,now){const r=m.boardRound,q=E.current(s);r.outcomes=[];r.revealCount=0;for(const p of s.players){const stake=r.bids[p.id]||0,answer=E.normalize(r.answers[p.id]),correct=!!answer&&[q.answer,...(q.aliases||[])].some(a=>E.normalize(a)===answer);r.outcomes.push({id:p.id,answer:r.answers[p.id]||"",stake,correct,points:correct?stake:-stake})}E.reveal(s);transition(r,"final-review",now)}
function revealFinalPlayer(s,m,now){const r=m.boardRound,o=r.outcomes[r.revealCount];if(!o){r.stage="result";r.deadline=0;return "board-final-result"}s.players[o.id].score+=o.points;(o.correct?s.awarded:s.penalized).push(o.id);r.revealCount++;r.last={id:o.id,correct:o.correct,points:o.points,timeout:!o.answer};r.deadline=now+BOARD_DURATIONS["final-review"];return "board-final-player"}

export function boardTick(s,m,now=Date.now()){
 const r=m.boardRound;if(!r||!r.deadline||s.phase==="final"||r.stage==="result")return null;
 const before=structuredClone(s),result=cue=>({before,cue,bump:true});
 if(r.stage==="buzz"&&r.buzzClose&&now>=r.buzzClose){startAnswer(s,m,priority(s,r,r.contenders),now);return result("board-answer-open")}
 if(now<r.deadline)return null;
 if(r.stage==="final-bid"){transition(r,"final-read",now);return result("board-final-read")}
 if(r.stage==="final-read"){transition(r,"final-answer",now);return result("board-final-answer")}
 if(r.stage==="final-answer"){resolveFinal(s,m,now);return result("board-final-reveal")}
 if(r.stage==="final-review")return result(revealFinalPlayer(s,m,now))
 if(r.stage==="select"){for(let c=0;c<s.pack.categories.length;c++)for(let q=0;q<s.pack.categories[c].questions.length;q++)if(chosen(s,m,c,q,now))return result("board-open-type");return null}
 if(r.stage==="transfer"){const others=s.players.filter(p=>p.id!==r.chooser),low=Math.min(...others.map(p=>p.score));r.actor=priority(s,r,others.filter(p=>p.score===low).map(p=>p.id));transition(r,"cat-open",now);return result("board-transfer")}
 if(r.stage==="bid")return result(settleBid(s,m,now))
 if(["cat-open","auction-resolve"].includes(r.stage)){advanceRead(r,now,s);return result("board-question-read")}
 if(r.stage==="retry"){beginBuzz(s,m,now);return result("board-buzz-open")}
 if(r.stage==="read"){if(r.kind==="normal")beginBuzz(s,m,now);else startAnswer(s,m,r.actor,now);return result(r.stage==="buzz"?"board-buzz-open":"board-answer-open")}
 if(r.stage==="buzz"){if(r.contenders.length){startAnswer(s,m,priority(s,r,r.contenders),now);return result("board-answer-open")}finish(s,m);return result("board-no-answer")}
 if(r.stage==="answer")return result(resolve(s,m,r.actor,"",now,true))
 return null;
}
