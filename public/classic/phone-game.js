import * as E from "./engine.js";
import {boardAction,boardSnapshot} from "./board-game.js";
export const freshPhoneRound=()=>({boardBuzz:null,boardAnswer:"",canJudge:false,boardJudged:false,quizChoices:{}});
export function resetPhoneRound(m){Object.assign(m,freshPhoneRound())}
const idOf=(m,p)=>m.ids[p.id];
export function publicSnapshot({screen,s,m,kind,players,pack}){
 const phase=screen==="setup"?"lobby":screen==="intro"?"intro":s?.phase||"lobby",q=screen==="game"?E.current(s):null,open=phase==="revealed"||phase==="final",actual=s?.players||[];
 const snapshot={kind,phase,epoch:m.epoch,turn:s?idOf(m,s.players[s.turn]):null,players:s?actual.map(p=>({id:idOf(m,p),name:p.name,score:p.score})):players.map(p=>({id:p.id,name:p.name,score:0})),question:phase==="prompt"||phase==="revealed"?q?.question||"":"",board:[],wordMask:"",guessed:[],options:[],numericSubmitted:[],quizSubmitted:[],popularRows:[],bank:0,buzzPlayer:null,boardAnswer:"",mayReveal:false,canNext:false,hostCanStart:phase==="lobby"&&players.length>=4&&players.length<=10,roundIndex:s?kind==="board"?Math.min(s.used.length+1,E.count(s)):Math.min(s.index+1,E.count(s)):0,rounds:s?E.count(s):kind==="board"?(pack?.categories||[]).reduce((sum,c)=>sum+c.questions.length,0):pack?.items?.length||0,result:"",canJudge:false,unit:""};
 if(!s||phase==="intro"||phase==="final"){if(phase==="final"){snapshot.result="Игра завершена";snapshot.canNext=true}return snapshot}
 if(kind==="board"){
  snapshot.board=s.pack.categories.map((cat,ci)=>({name:cat.name,questions:cat.questions.map((it,qi)=>({points:it.points,used:s.used.includes(ci+":"+qi)}))}));
  if(m.boardRound){const b=boardSnapshot(s,m);snapshot.boardState=b;snapshot.question=["read","buzz","answer","result","final-read","final-answer","final-review"].includes(b.stage)?q?.question||"":"";
   snapshot.buzzPlayer=b.stage==="answer"?b.actor:null;snapshot.canNext=b.stage==="result";snapshot.mayReveal=false;snapshot.canJudge=false;if(["result","final-review"].includes(b.stage))snapshot.result=q.answer;return snapshot}
  snapshot.buzzPlayer=m.boardBuzz===null?null:m.ids[m.boardBuzz];snapshot.boardAnswer=phase==="revealed"?m.boardAnswer:"";snapshot.canJudge=phase==="revealed"&&m.canJudge;snapshot.canNext=phase==="revealed"&&!m.canJudge;snapshot.mayReveal=phase==="prompt";if(phase==="revealed")snapshot.result=q.answer;
 }else if(kind==="word"){
  snapshot.guessed=[...s.guessed];snapshot.wordMask=[...q.answer].map(ch=>phase==="revealed"||s.guessed.includes(ch)||!E.ALPHABET.includes(ch)?ch:"•").join("");snapshot.mayReveal=phase==="prompt";snapshot.canNext=phase==="revealed";if(open)snapshot.result=q.answer;
 }else if(kind==="popular"){
  snapshot.popularRows=q.answers.map((a,i)=>{const revealed=phase==="revealed"||s.matched.includes(i);return {rank:i+1,text:revealed?a.text:"",points:revealed?a.points:0,revealed}});snapshot.bank=q.answers.reduce((n,a,i)=>n+(s.matched.includes(i)?a.points:0),0);snapshot.mayReveal=phase==="prompt";snapshot.canNext=phase==="revealed";if(open)snapshot.result="Все ответы открыты";
 }else if(kind==="closest"){
  snapshot.unit=q.unit;snapshot.numericSubmitted=actual.filter(p=>Object.hasOwn(s.guesses,p.id)).map(p=>idOf(m,p));snapshot.mayReveal=phase==="prompt"&&snapshot.numericSubmitted.length>0;snapshot.canNext=phase==="revealed";if(open)snapshot.result=String(q.answer)+(q.unit?" "+q.unit:"");
 }else if(kind==="quiz"){
  snapshot.options=[...q.options];snapshot.quizSubmitted=actual.filter(p=>Object.hasOwn(m.quizChoices,p.id)).map(p=>idOf(m,p));snapshot.mayReveal=phase==="prompt"&&snapshot.quizSubmitted.length>0;snapshot.canNext=phase==="revealed";if(open)snapshot.result=q.options[q.correct];
 }
 return snapshot;
}
export function applyPhoneAction(s,m,a,host){
 if(s.kind==="board"&&m.boardRound)return boardAction(s,m,a,host);
 const id=m.ids.indexOf(a.playerId);if(id<0||a.epoch!==m.epoch)return null;
 const q=E.current(s),type=a.kind,v=a.value,before=structuredClone(s),accept=(cue,bump=true)=>({before,cue,bump});
 const isTurn=s.turn===id;
 if(type==="board-select"&&s.kind==="board"&&s.phase==="board"&&isTurn&&v&&E.select(s,v.category,v.question)){resetPhoneRound(m);return accept("select")}
 if(type==="board-buzz"&&s.kind==="board"&&s.phase==="prompt"&&m.boardBuzz===null){m.boardBuzz=id;E.setTurn(s,id);return accept("focus")}
 if(type==="board-answer"&&s.kind==="board"&&s.phase==="prompt"&&m.boardBuzz===id&&typeof v==="string"&&v.trim()&&v.length<=280){
  m.boardAnswer=v.trim();E.reveal(s);m.canJudge=true;m.boardJudged=false;return accept("reveal")
 }
 if(type==="board-judge"&&host&&s.kind==="board"&&s.phase==="revealed"&&m.canJudge&&typeof v?.correct==="boolean"){
  E.setTurn(s,m.boardBuzz);if(!E.award(s,m.boardBuzz,v.correct?1:-1))return null;m.canJudge=false;m.boardJudged=true;return accept(v.correct?"award":"penalty")
 }
 if(type==="letter"&&s.kind==="word"&&isTurn&&E.letter(s,String(v||"").toUpperCase()))return accept("letter");
 if(type==="solve"&&s.kind==="word"&&s.phase==="prompt"&&isTurn&&typeof v==="string"&&v.trim()){
  if(E.normalize(v)===E.normalize(q.answer)){E.reveal(s);E.award(s,id);return accept("award")}
  E.setTurn(s,(id+1)%s.players.length);s.last="Слово не совпало. Следующий ход.";return accept("focus")
 }
 if(type==="popular"&&s.kind==="popular"&&isTurn&&typeof v==="string"&&E.popularGuess(s,v))return accept("popular");
 if(type==="numeric"&&s.kind==="closest"&&s.phase==="prompt"&&!Object.hasOwn(s.guesses,id)&&E.numericGuess(s,id,v)){
  if(s.players.every(p=>Object.hasOwn(s.guesses,p.id))){E.reveal(s);return accept("reveal")}
  const next=s.players.find(p=>!Object.hasOwn(s.guesses,p.id));if(next)E.setTurn(s,next.id);return accept("numeric",false)
 }
 if(type==="quiz-choice"&&s.kind==="quiz"&&s.phase==="prompt"&&Number.isInteger(v)&&v>=0&&v<4&&!Object.hasOwn(m.quizChoices,id)){
  m.quizChoices[id]=v;if(s.players.every(p=>Object.hasOwn(m.quizChoices,p.id))){E.reveal(s);for(const p of s.players)if(m.quizChoices[p.id]===q.correct)E.award(s,p.id);return accept("reveal")}return accept("focus",false)
 }
 if(host&&type==="reveal"&&s.phase==="prompt"){
  if(s.kind==="closest"&&!Object.keys(s.guesses).length||s.kind==="quiz"&&!Object.keys(m.quizChoices).length)return null;
  E.reveal(s);if(s.kind==="quiz")for(const p of s.players)if(m.quizChoices[p.id]===q.correct)E.award(s,p.id);if(s.kind==="board"){m.canJudge=false;m.boardJudged=true}return accept("reveal")
 }
 if(host&&type==="next"&&s.phase==="revealed"&&!m.canJudge){
  const nextTurn=s.kind==="board"?(s.resolved?s.turn:(s.turn+1)%s.players.length):s.turn;if(!E.next(s))return null;E.setTurn(s,nextTurn);resetPhoneRound(m);return accept("next")
 }
 if(host&&type==="finish"&&s.phase!=="final"){s.phase="final";return accept("finish")}
 return null;
}
