// Optional table activities live outside the game revision. A question or a
// private forecast must not change the seed of a tie-break or a special card.
import questions from "./content/air-questions.json" with {type:"json"};
import {hasVote,hash} from "./rules.ts";

// A separate deterministic permutation per prompt pool. It never advances
// the game RNG or depends on a listener's action, private card, or revision.
const gcd=(a,b)=>b?gcd(b,a%b):a;
function cycle(pool,seed,slot){
  const n=pool.length;
  if(n<=1)return pool[0];
  let step=1+hash(seed+":step")%(n-1);
  while(gcd(step,n)!==1)step=step===n-1?1:step+1;
  return pool[(hash(seed+":start")%n+step*slot)%n];
}
function prompts(g) {
  // The slot represents a speaking turn, not network/ability revisions.
  const turn = (g.round-1)*g.players.length+g.speakerIndex;
  const last = g.lastRevealed;
  const key = last?.playerId === g.activeId && last.card?.revealed ? last.card.categoryId : null;
  const cards = Object.hasOwn(questions.cards,key) ? questions.cards[key] : questions.fallback;
  // The private deal seed never influences a public prompt.
  const seed = String(g.gameId)+":"+g.scenario.id;
  const local = Object.hasOwn(questions.scenarios,g.scenario.id)?questions.scenarios[g.scenario.id]:null;
  const specific = Array.isArray(local)&&local.length>0&&(turn+hash(seed))%2===0;
  // Situations are hypothetical questions, not assertions about unopened rooms.
  return [cycle(cards,seed+":card:"+key,turn),
    cycle(specific?local:questions.tasks,seed+(specific?":disaster":":task"),Array.isArray(local)&&local.length?Math.floor(turn/2):turn),
    cycle(questions.team,seed+":team",turn)];
}

const onAir = g => g.phase === "reveal" && g.speakerStage === "speaking";
const canForecast = (g,p) => !p.alive && g.phase === "discussion" && hasVote(g);
const forecastTargets = g => g.players.filter(p=>p.alive && p.id!==g.voteShield).map(p=>p.id);

// Authenticated seat, current phase and tutorial state are checked in dispatch.
export function campAction(s,actor,action,now) {
  const {game:g,camp={}}=s;
  const p=g.players.find(x=>x.id===actor.id);
  if(actor.role!=="player"||!p||g.paused||!Number.isFinite(now)||(g.deadline!==null&&now>=g.deadline))
    throw Error("Действие сейчас недоступно");
  const save=patch=>({...s,revision:s.revision+1,camp:{...camp,...patch}});
  // A receipt still changes the caller's poll validator when no public
  // value changes. Keep this count cumulative across turns and ballots.
  const savePrivate=patch=>save({...patch,
    privateChanges:(camp.privateChanges??0)+1,
    privateBySeat:{...camp.privateBySeat,[p.id]:(camp.privateBySeat?.[p.id]??0)+1}});
  if(action.type==="forecast"){
    const id=action.targetId;
    if(!canForecast(g,p)||!forecastTargets(g).includes(id))throw Error("Прогноз сейчас недоступен");
    if(camp.picks?.[p.id]===id)return s;
    const voids={...camp.voids};delete voids[p.id];
    return savePrivate({picks:{...camp.picks,[p.id]:id},voids});
  }

  if(!onAir(g))throw Error("Вопросы принимаются во время выступления");
  const radio=camp.radio??{votes:{},counts:[0,0,0],top:null,locked:false};
  const id=action.value;
  if(!Number.isInteger(id)||id<0||id>=radio.counts.length)throw Error("Нет такого вопроса");
  if(action.type==="take-question"){
    if(g.activeId!==p.id||id!==radio.top)throw Error("В эфире уже другой вопрос");
    return radio.locked?s:save({radio:{...radio,locked:true}});
  }
  if(p.id===g.activeId||action.type!=="ask")throw Error("Вопрос выбирают слушатели");
  if(Object.hasOwn(radio.votes,p.id)){
    if(radio.votes[p.id]===id)return s;
    throw Error("Ты уже выбрал вопрос");
  }
  if(radio.locked)throw Error("Выступающий уже взял вопрос");
  const counts=[...radio.counts];
  counts[id]+=p.alive?1:2;
  // A tie leaves the question currently being read on screen.
  const top=radio.top===null||counts[id]>counts[radio.top]?id:radio.top;
  // Supporting a trailing question (including a tie) changes no other
  // screen. Reaching the lead or adding to it always updates the table.
  const commit=top===id?save:savePrivate;
  return commit({radio:{counts,top,locked:false,votes:{...radio.votes,[p.id]:id}}});
}

// Resolve once, after a real elimination. A defense, a repeated empty ballot
// or a story decision never spends a prediction. A new shield voids the pick.
export function advanceCamp(camp,previous,g) {
  if(!camp)return camp;
  let next=camp;
  if(camp.radio && previous.phaseId!==g.phaseId)next={...next,radio:null};
  if(previous.phase==="elimination"&&g.phase!=="elimination"&&camp.voids)next={...next,voids:null};
  if(g.results.length>previous.results.length){
    const scores={...camp.scores};
    for(const [id,pick] of Object.entries(camp.picks??{})){
      const hit=g.result.eliminatedId===pick;
      const before=scores[id];
      scores[id]={hits:(before?.hits??0)+Number(hit),played:(before?.played??0)+1,
        last:{number:g.results.length,hit,pick}};
    }
    return {...next,picks:null,scores};
  }
  if(camp.picks&&g.voteShield&&g.voteShield!==previous.voteShield){
    const picks={...camp.picks},voids={...next.voids};
    for(const [id,pick] of Object.entries(picks))if(pick===g.voteShield){voids[id]=pick;delete picks[id];}
    return {...next,picks,voids};
  }
  return next;
}

// Only the winning question and its support are broadcast. No voter list,
// prediction target or score is included in another player's hand.
export function addCampView(view,g,camp={}) {
  const me=view.me;
  if(onAir(g)){
    const radio=camp.radio;
    const listener=me&&me.id!==g.activeId;
    const choices=(radio||listener)?prompts(g):null;
    if(radio)view.floor={id:radio.top,text:choices[radio.top],
      support:radio.counts[radio.top],locked:radio.locked};
    if(listener){
      me.radio={choices,weight:me.alive?1:2,chosen:radio?.votes[me.id]??null};
    }
  }
  if(me&&!me.alive){
    const score=camp.scores?.[me.id];
    me.camp={hits:score?.hits??0,played:score?.played??0};
    if(canForecast(g,me))me.camp.targets=forecastTargets(g);
    if(camp.picks?.[me.id])me.camp.pick=camp.picks[me.id];
    if(camp.voids?.[me.id])me.camp.voided=camp.voids[me.id];
    if(g.phase==="elimination"&&score?.last.number===g.results.length)me.camp.last=score.last;
  }
  if(g.phase==="final"&&camp.scores){
    for(const row of view.highlights)row.forecasts=camp.scores[row.playerId]?.hits??0;
  }
  return view;
}
