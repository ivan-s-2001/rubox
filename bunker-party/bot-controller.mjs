// Server-only synthetic participants. The controller never receives Game, seed,
// another player's private hand, writes state directly, or calls network/LLM.
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const pick=(xs,key)=>xs.length?xs[hash(key)%xs.length]:null;
const activePhases=new Set(["lobby","reveal","discussion","story-prepare","story-vote","vote","runoff","threat","final"]);
export const botPhaseActive=phase=>activePhases.has(phase);
const allowed=new Set(["reveal","begin-speech","done","react","impression","ability","ready","vote","story-vote","story-contribute","advice","support-plan","ask","forecast"]);
const safeAbility=(opt)=>({...(typeof opt?.targetId==="string"?{targetId:opt.targetId}:{}),...(typeof opt?.categoryId==="string"?{categoryId:opt.categoryId}:{}),...(typeof opt?.cardId==="string"?{cardId:opt.cardId}:{})});
function chooseVote(v,me,choices,key){
  const protect=me.goal?.kind==="together"||me.goal?.kind==="sponsor"?me.goal.targetId:null;
  const oppose=me.goal?.kind==="outlast"?me.goal.targetId:null;
  // Public clues only; own private goal is legal knowledge. Vary choices naturally
  // rather than colluding or using a common hidden ranking.
  return [...choices].sort((a,b)=>{
    const score=id=>{const p=v.players?.find(x=>x.id===id);const publicCount=p?.revealed?.length??0;return (hash(key+"|"+id)%100)+publicCount*5+(id===protect?10000:0)-(id===oppose?30:0);};
    return score(a)-score(b);
  })[0];
}
function policy(v,id,used){
  const me=v.me, key=v.phaseId+"|"+id;
  if(!me||me.id!==id||v.paused)return null;
  switch(v.phase){
    case "reveal":
      if(me.canReveal){
        const cards=me.cards.filter(c=>!c.revealed&&(v.round!==1||c.categoryId==="profession"));
        const card=pick(cards,key);return card?{type:"reveal",cardId:card.id}:null;
      }
      if(me.canBeginSpeech)return v.voiceGate?null:{type:"begin-speech"}; // Server releases actual readout after natural end/fallback.
      if(me.canDone)return {type:"done"};
      // Only choose from the actual public question menu; no hidden cards.
      if(me.radio?.chosen===null&&!v.floor?.locked&&me.radio.choices?.length&&hash(key+"|question")%(me.alive?5:2)===0&&!used.has(key+"|ask"))
        return {type:"ask",value:hash(key+"|option")%me.radio.choices.length};
      if(v.speakerStage==="speaking"&&v.activeId!==id&&hash(key)%7===0&&!used.has(key+"|react"))return {type:"react",value:pick(["👏","💡","❤️","❓"],key+"reaction")};
      return null;
    case "discussion":{
      // Forecasts remain optional even when the surface camp has no ballot.
      if(me.camp?.targets?.length&&!me.camp.pick&&!used.has(key+"|forecast")){
        const targetId=pick(me.camp.targets,key+"|forecast");
        if(targetId)return {type:"forecast",targetId};
      }
      if(!me.canReady)return null;
      const self=v.players.find(p=>p.id===id);
      if(v.round===1&&me.alive&&!me.firstPick&&!used.has(key+"|impression")&&hash(id+"first")%3===0){
        const candidate=pick(v.players.filter(p=>p.id!==id&&p.alive).map(p=>p.id),key);
        if(candidate)return {type:"impression",targetId:candidate};
      }
      if(v.round>=2&&me.alive&&!self?.ready&&hash(id+"ability")%3!==0&&!used.has(key+"|ability")){
        const powers=(Array.isArray(me.abilities)?me.abilities:[me.ability]).filter(a=>a?.canUse&&!a.used&&!a.pending&&Array.isArray(a.options)&&a.options.length);
        const immediate=powers.filter(a=>a.timing==="now");
        const power=pick(immediate.length?immediate:powers,key+"power");
        const option=power&&pick(power.options,key);
        if(option)return {type:"ability",confirm:true,...(typeof power.id==="string"?{abilityId:power.id}:{}),...safeAbility(option)};
      }
      return self?.ready?null:{type:"ready",value:true};
    }
    case "story-prepare": {
      const choice=pick(me.storyContributionOptions??[],key);return choice?{type:"story-contribute",targetId:choice.optionId,cardId:choice.cardId}:null;
    }
    case "story-vote": {
      const targetId=me.canStoryVote&&pick(v.story?.ballot?.options?.filter(o=>o.enabled).map(o=>o.id)??[],key);
      return targetId?{type:"story-vote",targetId}:null;
    }
    case "vote":case "runoff":
      if(me.canVote){
        const choices=(v.candidates??[]).filter(x=>x!==id);
        const targetId=chooseVote(v,me,choices,key);
        if(targetId)return {type:"vote",targetId};
      }return null;
    case "threat":
      if(me.canAdvise){
        const text=pick(["Распределим обязанности по открытым навыкам и проверим запасы.","Составим план помощи обеим группам и проверим связь.","Сначала оценим ресурсы, затем договоримся о порядке действий.","Предлагаю восстановить связь и распределить запасы по потребности."],key);
        return {type:"advice",value:text};
      }return null;
    case "final": {
      if(!me.canSupportPlan)return null;
      const options=Object.keys(v.advice).filter(author=>author!==id);
      const targetId=pick(options,key+"plan");
      return targetId?{type:"support-plan",targetId}:null;
    }
    default:return null; // Only the human host can advance rules, defense, results.
  }
}
export function createBotController({fast=false,seed="ru-box-test",clock=Date.now,maxPerTick=4}={}){
  const selected=new Map(),used=new Set();let phase="",closed=false;
  const delays=(type,key)=>{
    const base=fast?(type==="done"?300:100):(type==="done"?2500:type==="begin-speech"?2200:type==="react"?1400:type==="vote"?1000:700);
    return base+hash(seed+"|"+key)%(fast?500:1600);
  };
  function reset(){selected.clear();used.clear();phase="";}
  function tick({publicView,viewFor,send,now=clock()}){
    if(closed)return 0;
    let v=publicView();
    if(!botPhaseActive(v.phase)||(v.phase==="final"&&!v.plans?.total)||v.plans?.closed||v.paused){reset();return 0;}
    if(v.phaseId!==phase){reset();phase=v.phaseId;}
    const botIds=(v.roster??[]).filter(p=>p.bot===true).map(p=>p.id);
    let count=0;
    for(const id of botIds){
      if(count>=maxPerTick)break;
      let action;
      if(v.phase==="lobby"){action=v.roster.find(p=>p.id===id&&p.bot===true&&!p.ready)?{type:"ready",value:true}:null;}
      else {
        // Do not repeatedly build a complete private hand for silent spectators
        // or a submitted ballot. Unknown fixture fields fall back to policy.
        const player=v.players?.find(p=>p.id===id), turnKey=phase+"|"+id;
        if(v.phase==="reveal"&&v.activeId!==undefined&&v.activeId!==id){
          if(v.speakerStage!=="speaking"){selected.delete(id);continue;}
          const noQuestion=v.floor?.locked||used.has(turnKey+"|ask")||
            (player&&hash(turnKey+"|question")%(player.alive?5:2)!==0);
          const noReaction=used.has(turnKey+"|react")||hash(turnKey)%7!==0;
          if(noQuestion&&noReaction){selected.delete(id);continue;}
        }
        if((v.phase==="vote"||v.phase==="runoff")&&player?.ballotState&&player.ballotState!=="pending"){selected.delete(id);continue;}
        let own;try{own=viewFor(id);}catch{continue;}
        if(own.phaseId!==phase||own.paused||own.me?.id!==id)continue;
        action=policy(own,id,used);
      }
      if(!action||!allowed.has(action.type)){selected.delete(id);continue;}
      const key=phase+"|"+id+"|"+action.type;
      // Readiness is revocable: a newly applied public power may reset it without a phase change.
      if(action.type!=="ready"&&used.has(key))continue;
      let entry=selected.get(id);
      if(!entry||entry.key!==key){entry={key,due:now+delays(action.type,key)};selected.set(id,entry);continue;}
      if(now<entry.due)continue;
      // Re-read authoritative public state before applying. Never act on stale phases.
      v=publicView();if(v.phaseId!==phase||v.paused){reset();break;}
      if(v.deadline!=null&&now>=v.deadline)continue;
      if(action.type!=="ready")used.add(key);selected.delete(id);
      try{send(id,{...action,phaseId:phase},now);count++;}catch{/* valid normal action may lose a race; no retry storm */}
      if(publicView().phaseId!==phase){reset();break;}
    }
    return count;
  }
  return {tick,reset,close:()=>{closed=true;reset();}};
}
