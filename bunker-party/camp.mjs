// Optional table activities live outside the game revision. A question or a
// private forecast must not change the seed of a tie-break or a special card.
import questions from "./content/air-questions.json" with {type:"json"};
import {hasVote,hash} from "./rules.ts";

function prompts(g) {
  // Rotate by public game ID. Using the deal seed here would leak information.
  const turn = hash(g.gameId) + g.speakerIndex + 3 * g.round;
  const last = g.lastRevealed;
  const key = last?.playerId === g.activeId && last.card?.revealed ? last.card.categoryId : null;
  const cards = Object.hasOwn(questions.cards,key) ? questions.cards[key] : ["Чем удивишь нас без новых карт?"];
  return [cards[turn % cards.length], questions.tasks[turn % questions.tasks.length],
    questions.team[(turn * 3 + g.round) % questions.team.length]];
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
  if(action.type==="forecast"){
    const id=action.targetId;
    if(!canForecast(g,p)||!forecastTargets(g).includes(id))throw Error("Прогноз сейчас недоступен");
    if(camp.picks?.[p.id]===id)return s;
    return save({picks:{...camp.picks,[p.id]:id}});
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
  return save({radio:{counts,top,locked:false,votes:{...radio.votes,[p.id]:id}}});
}

// Resolve once, after a real elimination. A defense, a repeated empty ballot
// or a story decision never spends a prediction. A new shield voids the pick.
export function advanceCamp(camp,previous,g) {
  if(!camp)return camp;
  let next=camp;
  if(camp.radio && previous.phaseId!==g.phaseId)next={...next,radio:null};
  if(!camp.picks)return next;
  if(g.results.length>previous.results.length){
    const scores={...camp.scores};
    for(const [id,pick] of Object.entries(camp.picks)){
      const hit=g.result.eliminatedId===pick;
      const before=scores[id];
      scores[id]={hits:(before?.hits??0)+Number(hit),played:(before?.played??0)+1,
        last:{number:g.results.length,hit,pick}};
    }
    return {...next,picks:null,scores};
  }
  if(g.voteShield&&g.voteShield!==previous.voteShield)
    return {...next,picks:Object.fromEntries(Object.entries(camp.picks).filter(([,id])=>id!==g.voteShield))};
  return next;
}

// Only the winning question and its support are broadcast. No voter list,
// prediction target or score is included in another player's hand.
export function addCampView(view,g,camp={}) {
  const me=view.me;
  if(onAir(g)){
    const radio=camp.radio;
    if(radio)view.floor={id:radio.top,text:prompts(g)[radio.top],
      support:radio.counts[radio.top],locked:radio.locked};
    if(me&&me.id!==g.activeId){
      me.radio={choices:prompts(g),weight:me.alive?1:2,chosen:radio?.votes[me.id]??null};
    }
  }
  if(me&&!me.alive){
    const score=camp.scores?.[me.id];
    me.camp={hits:score?.hits??0,played:score?.played??0};
    if(canForecast(g,me))me.camp.targets=forecastTargets(g);
    if(camp.picks?.[me.id])me.camp.pick=camp.picks[me.id];
    if(g.phase==="elimination"&&score?.last.number===g.results.length)me.camp.last=score.last;
  }
  if(g.phase==="final"&&camp.scores){
    for(const row of view.highlights)row.forecasts=camp.scores[row.playerId]?.hits??0;
  }
  return view;
}
