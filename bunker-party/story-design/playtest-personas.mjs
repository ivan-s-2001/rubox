/**
 * Deterministic simulated participants, not real human behavioral validation.
 * The persona receives only its own view + current public view, no hidden state.
 * Until session story integration is ready, existing game runs in classic mode
 * while pure story decisions are interleaved at discussion boundaries.
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {table} from '../demo.mjs';
import {lobby} from '../session.mjs';
import {storyCardTags} from './live.mjs';
import {compileStory,createStory,eligibleEvents,offerEvent,openSecret,resolveEvent,offerContribution,finishStory,publicStoryView} from './engine.mjs';
const read=n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'));
const ids=['05','13','23','26','28'];
const universe=read('story-universal.json'),topology=read('topology.json');
const defs=Object.fromEntries(ids.map(id=>[id,compileStory(read('story-'+id+'.json'),universe,topology)]));
const PERSONAS=[
 {id:'pragmatic',reveal:['profession','skill','inventory','hobby','fact'],utility:2,cost:-1,coop:1,noise:.15,ability:.4},
 {id:'impulsive',reveal:['fact','hobby','inventory'],utility:.2,cost:0,coop:0,noise:4,ability:.85},
 {id:'cautious',reveal:['skill','profession','inventory'],utility:.8,cost:-2,coop:.3,noise:.3,ability:.2},
 {id:'joker',reveal:['fact','hobby','personality'],utility:.1,cost:0,coop:.3,noise:3,ability:.65},
 {id:'contrarian',reveal:['hobby','fact','skill'],utility:-.2,cost:.1,coop:-.2,noise:1.9,ability:.7},
 {id:'passive',reveal:['profession','fact'],utility:.8,cost:-1,coop:0,noise:2,ability:.03},
 {id:'cooperative',reveal:['skill','inventory','profession'],utility:1.3,cost:-.5,coop:2,noise:.2,ability:.55},
 {id:'hoarder',reveal:['inventory','profession','skill'],utility:.7,cost:-1.6,coop:-1,noise:.9,ability:.25},
 {id:'political',reveal:['profession','skill','personality'],utility:1,cost:-.3,coop:-.3,noise:1.5,ability:.8},
];
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const random=(seed,label)=>hash(seed+'|'+label)/4294967296;
const choose=(a,r)=>a[Math.min(a.length-1,Math.floor(r*a.length))];
const count=(o,k,n=1)=>o[k]=(o[k]??0)+n;
const useful=/ремонт|вод|еда|пищ|насос|силов|связ|запас|производ|контрол|уч|помощ/i;
const cooperative=/обе|внешн|лагер|совмест|общ|делиться|поделиться/i;
const disruptive=/меньше|огранич|сократ|позже|отлож|недоступ|неs/i;
const relevantCategory=new Set(['profession','skill','hobby','inventory','fact']);
const cardScore=c=>relevantCategory.has(c.categoryId)?(useful.test(c.text)?2:0.5):0;
function selectReveal(person,v,rng){
 const cards=v.me.cards.filter(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession'));
 assert(cards.length);
 return [...cards].sort((a,b)=>{
  const rank=c=>{const i=person.reveal.indexOf(c.categoryId);return (i<0?-2:person.reveal.length-i)+person.utility*cardScore(c)+rng(c.id)*person.noise};
  return rank(b)-rank(a);
 })[0];
}
function selectVote(person,v,rng){
 const candidates=v.players.filter(p=>v.candidates.includes(p.id)&&p.id!==v.me.id);
 assert(candidates.length);
 const targetScore=p=>{
  const publicUtility=p.revealed.reduce((x,c)=>x+cardScore(c),0);
  // Vote against revealed practical weaknesses, not health/body/biological traits.
  const currentOpen=v.config.anonymousVote===false?v.players.filter(q=>q.ballotTargetId===p.id).length:0;
  let s=-person.utility*publicUtility+person.noise*rng(p.id);
  if(person.id==='political')s+=currentOpen*2;
  if(person.id==='contrarian')s+=publicUtility*.7-currentOpen*.8;
  return s;
 };
 return [...candidates].sort((a,b)=>targetScore(b)-targetScore(a))[0].id;
}
function selectStory(person,story,rng){
 const options=story.pending.options.map((o,i)=>({...o,i})).filter(o=>o.enabled);
 assert(options.length);
 const score=o=>person.utility*Number(useful.test(o.label))+person.coop*Number(cooperative.test(o.label))+(o.source==='public-card'&&person.id==='cooperative'?4:0)+person.cost*Number(disruptive.test(o.cost))+
 (person.id==='hoarder'||person.id==='cautious'?2*Number(/резерв|беречь|сохранить|отложить/i.test(o.label)):0)+rng(o.id)*person.noise;
 return [...options].sort((a,b)=>score(b)-score(a))[0].i;
}
const checks={
 matches:0,actions:0,storyDecisions:0,abilityRequests:0,usedAbilityEvents:0,abilityDuringPending:0,abilityRejected:0,
 duplicatesRejected:0,staleRejected:0,lateRejected:0,pausedRejected:0,zeroBallotsRetried:0,ties:0,draws:0,abstentions:0,
 hostRevealFallbacks:0,hostReadyFallbacks:0,hostAdviceFallbacks:0,secretVotes:0,openVotes:0,storyTie:0,storyAbstain:0,
 activeCardsArguments:0,storyResultNoElimination:0,contributionsOffered:0,contributionsResolved:0,spentInventoryCount:0,
 phases:{},sizes:{},modes:{},eventCounts:{},storyOptions:{},shelters:{},finales:{},secretRooms:{},personaChoice:{},abilityKinds:{},examples:[],
};
function expectedFailure(fn,key){
 let rejected=false;try{fn()}catch{rejected=true}
 assert(rejected,'must reject '+key);checks[key]++;
}
function visibility(t,publicView){
 assert(!Object.hasOwn(publicView,'me'));
 for(const p of publicView.players??[]){
  const visible=t.show(p.id);
  if(!visible.me)continue;
  const revealed=new Set(p.revealed.map(c=>c.id));
  for(const c of visible.me.cards??[])if(!c.revealed)assert(!revealed.has(c.id),'private card publicly exposed');
  if(['vote','runoff'].includes(publicView.phase)&&publicView.config.anonymousVote)assert(!publicView.players.some(x=>Object.hasOwn(x,'ballotTargetId')));
 }
}
function storyRound(t,def,story,stage,people,seed,tryPower){
 story=offerEvent(def,story,stage);
 const before=t.show();
 const frozen=publicStoryView(def,story);
 assert(!Object.hasOwn(frozen,'seed')&&!Object.hasOwn(frozen,'tags')&&!Object.hasOwn(frozen,'secretRoomId'));
 assert(frozen.pending.options.every(x=>!Object.hasOwn(x,'adds')&&!Object.hasOwn(x,'consequence')));
 // Overlapping legal game power request, before acting on the story. The
 // production server adapter must serialize this; this harness verifies
 // sidecar story resolves against the refreshed authoritative public data.
 if(tryPower('story-'+stage,true))checks.abilityDuringPending++;
 // Adapter validates only already revealed cards with reviewed tag registry;
 // simulated participant never sees another player's hidden hand.
 const publicCards=()=>({players:t.show().players.map(p=>({id:p.id,alive:p.alive,revealed:p.revealed.map(c=>({...c,relatedTags:storyCardTags(c)}))}))});
 let current=publicCards(),sv=publicStoryView(def,story);
 const electorate=current.players.filter(p=>p.alive);
 const event=def.events.find(e=>e.id===sv.pending.id);
 for(const [optionIndex,option] of (event?.options??[]).entries()){
  if(!option.contribution||sv.pending.options[optionIndex]?.enabled)continue;
  const eligible=electorate.flatMap(p=>p.revealed.filter(c=>option.contribution.categories.includes(c.categoryId)&&c.relatedTags.some(tag=>option.contribution.cardTags.includes(tag))&&!story.spentInventory.includes(c.id)).map(c=>({p,c})));
  const chosen=eligible.find(({p,c})=>random(seed,stage+'|contribute|'+p.id+'|'+c.id)<(people[p.id].id==='cooperative'?.95:.5));
  if(chosen){story=offerContribution(def,story,{eventId:sv.pending.id,optionIndex,actorId:chosen.p.id,cardRef:{playerId:chosen.p.id,cardId:chosen.c.id},publicView:current});checks.contributionsOffered++;sv=publicStoryView(def,story);break}
 }
 let counts=Array(sv.pending.options.length).fill(0),voters=[];
 for(const p of electorate){
  const person=people[p.id],r=label=>random(seed,stage+'|story-vote|'+p.id+'|'+label);
  if(person.id==='passive'&&r('absent')<.45){checks.storyAbstain++;continue}
  const index=selectStory(person,sv,r);counts[index]++;voters.push([p.id,index]);count(checks.personaChoice,person.id+'|'+index);
 }
 const enabled=sv.pending.options.map((o,i)=>({...o,i})).filter(o=>o.enabled),best=Math.max(...enabled.map(o=>counts[o.i]));
 const tied=enabled.filter(o=>counts[o.i]===best);
 if(tied.length>1)checks.storyTie++;
 let index=choose(tied,random(seed,stage+'|tie')).i;
 if(!sv.pending.options[index].enabled)index=sv.pending.options.findIndex(x=>x.enabled);
 const refs=[];
 for(const p of electorate){const own=t.show(p.id).me.cards.filter(c=>c.revealed&&relevantCategory.has(c.categoryId));if(own.length&&random(seed,stage+'|ref|'+p.id)<.45){const pick=[...own].sort((a,b)=>cardScore(b)-cardScore(a))[0];refs.push({playerId:p.id,cardId:pick.id});}}
 // At most the engine's accepted 16 references; public facts only.
 const limited=refs.slice(0,16);story=resolveEvent(def,story,sv.pending.id,index,{publicView:current,cardRefs:limited});
 assert.equal(story.decisions.at(-1).arguments.length,limited.length);checks.activeCardsArguments+=limited.length;
 assert.equal(t.show().players.filter(p=>p.alive).length,before.players.filter(p=>p.alive).length,'story decision cannot eliminate');
 assert.equal(new Set(story.spentInventory).size,story.spentInventory.length);
 if(story.decisions.at(-1).contribution){checks.contributionsResolved++;}
 if(stage==='late')checks.spentInventoryCount+=story.spentInventory.length;
 expectedFailure(()=>resolveEvent(def,story,sv.pending.id,index,{publicView:current}), 'duplicatesRejected');
 checks.storyDecisions++;checks.storyResultNoElimination++;count(checks.eventCounts,sv.pending.id);count(checks.storyOptions,sv.pending.id+'|'+index);
 if(checks.examples.length<15)checks.examples.push({seed,scenario:story.storyId,stage,shelter:story.shelterId,decision:story.decisions.at(-1).label,counts,personas:voters.map(([id,i])=>({persona:people[id].id,option:i})),arguments:limited.length});
 return story;
}
function runMatch({n,mode,id,seed}){
 const def=defs[id],key=[n,mode,id,seed].join('|'),special=seed%5===0?'off':seed%3===0?'mixed':'abilities';
 const settings={audience:mode,specialMode:special,campVotes:seed%4!==0,anonymousVote:seed%2===0,pace:seed%2===0?'fast':'standard'};
 if(Object.hasOwn(lobby().config,'storyMode'))settings.storyMode=false;
 const t=table(n,settings,hash(key),id);
 const people=Object.fromEntries(t.show().players.map((p,i)=>[p.id,PERSONAS[(i+seed)%PERSONAS.length]]));
 let state=createStory(def,{seed:hash(key+'|story'),maxEvents:3});
 count(checks.shelters,state.shelterId);
 let zeroTested=false,tieTested=false,lateTested=false,pauseTested=false,steps=0,abilities=new Set(),doneStages=new Set();
 const alive=()=>t.show().players.filter(p=>p.alive);
 const send=(actor,type,extra={},ms=1)=>{checks.actions++;return t.send(actor,type,extra,ms)};
 function tryPower(label,force=false){
  if(special==='off')return false;
  let any=false;
  for(const p of alive()){
   const me=t.show(p.id).me,person=people[p.id];
   if(!me||(!force&&random(key,label+'|power|'+p.id)>person.ability*.32))continue;
   const eligible=me.abilities.filter(a=>a.canUse&&!a.used&&!a.pending&&a.options.length);
   if(!eligible.length)continue;
   const a=choose(eligible,random(key,label+'|ability|'+p.id)),opt=choose(a.options,random(key,label+'|option|'+p.id));
   const action={abilityId:a.kind,confirm:true,...(opt.targetId?{targetId:opt.targetId}:{}),...(opt.categoryId?{categoryId:opt.categoryId}:{})};
   checks.abilityRequests++;
   try{send(p.id,'ability',action);any=true;
    const updated=t.show(p.id).me.abilities.find(x=>x.kind===a.kind);
    if(updated?.used||updated?.pending){
     expectedFailure(()=>send(p.id,'ability',action),'duplicatesRejected');
    }
   }catch(error){checks.abilityRejected++;if(error instanceof assert.AssertionError)throw error}
   if(force&&any)break;
  }
  return any;
 }
 for(;steps<450;steps++){
  let v=t.show();count(checks.phases,v.phase);
  if(steps%17===0)visibility(t,v);
  for(const ev of v.abilityEvents??[])if(!abilities.has(ev.id)){abilities.add(ev.id);checks.usedAbilityEvents++;count(checks.abilityKinds,ev.kind)}
  switch(v.phase){
   case 'rules':send(null,'rule-skip');break;
   case 'intro':send(null,'advance');break;
   case 'round':if(v.round>1)tryPower('round-'+v.round);send(null,'advance');break;
   case 'reveal':{
    const p=v.activeId,person=people[p],me=t.show(p).me;
    const idle=person.id==='passive'&&random(key,'passive-reveal|'+v.round+'|'+p)<.25;
    if(v.speakerStage==='choose'){
     if(idle){send(null,'advance',{confirm:true,announceCard:true});checks.hostRevealFallbacks++;}
     else {const c=selectReveal(person,t.show(p),label=>random(key,'reveal|'+v.round+'|'+p+'|'+label));send(p,'reveal',{cardId:c.id,announceCard:true});}
    }else if(v.speakerStage==='announcing')send(p,'begin-speech');
    else if(v.speakerStage==='speaking'){
     const q=v.players.find(x=>x.id!==p&&people[x.id].id==='joker');
     if(q){try{send(q.id,'react',{value:'😂'})}catch{}}
     if(idle)send(null,'advance',{confirm:true});else send(p,'done');
    }else throw Error('unknown reveal stage '+v.speakerStage);
    break;
   }
   case 'discussion':{
    if(v.round===1&&!state.secretOpened){
      const hidden=publicStoryView(def,state),doors=hidden.rooms.filter(r=>r.status==='locked');
      assert(doors.length>0&&doors.every(r=>!r.secret));
      const slot=random(key,'door')<.5?0:1;
      state=openSecret(def,state,slot);count(checks.secretRooms,state.secretRoomId);expectedFailure(()=>openSecret(def,state,1-slot),'duplicatesRejected');
    }
    const stage={1:'early',2:'mid',4:'late'}[v.round];
    if(stage&&!doneStages.has(stage)){state=storyRound(t,def,state,stage,people,key,tryPower);doneStages.add(stage);}
    tryPower('discussion-'+v.round+'|'+(v.ballot??0));
    v=t.show();
    if(v.round===1){for(const p of v.players){const target=choose(v.players.filter(q=>q.id!==p.id),random(key,'trust|'+p.id));send(p.id,'impression',{targetId:target.id})}}
    for(const p of v.players){const me=t.show(p.id).me;if(me.canReady&&!(people[p.id].id==='passive'&&random(key,'ready|'+v.round+'|'+p.id)<.65))send(p.id,'ready',{value:true});}
    if(t.show().submitted<t.show().eligible){checks.hostReadyFallbacks++;send(null,'advance',{confirm:true})}
    else send(null,'advance',{confirm:true});
    break;
   }
   case 'vote':
   case 'runoff':{
    const label=v.phaseId;
    if(!pauseTested&&seed%3===0){
      const optional=v.players.find(p=>t.show(p.id).me.canVote);
      send(null,'pause');if(optional)expectedFailure(()=>send(optional.id,'vote',{targetId:v.candidates.find(x=>x!==optional.id)}),'pausedRejected');
      send(null,'resume');pauseTested=true;v=t.show();
    }
    if(!zeroTested&&seed%7===0&&v.phase==='vote'){
      const voter=v.players.find(p=>t.show(p.id).me.canVote);
      const oldPhase=v.phaseId;
      send(null,'tick',{},Math.max(1,v.deadline-t.now+1));assert.equal(t.show().phase,'vote');assert.notEqual(t.show().phaseId,oldPhase);
      if(voter)expectedFailure(()=>send(voter.id,'vote',{phaseId:oldPhase,targetId:v.candidates.find(x=>x!==voter.id)}),'staleRejected');
      zeroTested=true;checks.zeroBallotsRetried++;break;
    }
    let electors=v.players.filter(p=>t.show(p.id).me.canVote);
    // Deliberate tie: two valid voters, two distinct targets, everyone else abstains.
    const forcedTie=!tieTested&&special==='off'&&seed%2===0&&v.phase==='vote'&&electors.length>=2;
    if(forcedTie){const a=electors[0],b=electors[1],t1=v.candidates.find(x=>x!==a.id),t2=v.candidates.find(x=>x!==b.id&&x!==t1);if(t2){send(a.id,'vote',{targetId:t1});send(b.id,'vote',{targetId:t2});tieTested=true;checks.abstentions+=electors.length-2;if(t.show().phase===v.phase)send(null,'tick',{},Math.max(1,t.show().deadline-t.now+1));break}}
    let abstained=0,submitted=0;
    for(const p of electors){
      const me=t.show(p.id).me;if(!me.canVote)break;
      if(people[p.id].id==='passive'&&random(key,label+'|abstain|'+p.id)<.55){abstained++;continue}
      const target=selectVote(people[p.id],t.show(p.id),suffix=>random(key,label+'|vote|'+p.id+'|'+suffix));
      send(p.id,'vote',{targetId:target});submitted++;
      const current=t.show();
      if(current.phaseId===label){
       assert.equal(current.players.find(x=>x.id===p.id).ballotState,'submitted');
       if(settings.anonymousVote)assert(!Object.hasOwn(current.players.find(x=>x.id===p.id),'ballotTargetId'));
       else assert.equal(current.players.find(x=>x.id===p.id).ballotTargetId,target);
       if(submitted===1) expectedFailure(()=>send(p.id,'vote',{targetId:target}),'duplicatesRejected');
      }
    }
    checks.abstentions+=abstained;
    if(settings.anonymousVote)checks.secretVotes++;else checks.openVotes++;
    if(t.show().phaseId===label){
      const now=t.show(),latenow=Math.max(1,now.deadline-t.now+1),pending=now.players.find(p=>t.show(p.id).me.canVote);
      if(!lateTested&&pending){expectedFailure(()=>send(pending.id,'vote',{targetId:now.candidates.find(id=>id!==pending.id)},latenow),'lateRejected');lateTested=true;send(null,'tick',{},1)}
      else send(null,'tick',{},latenow);
    }
    break;
   }
   case 'defense':checks.ties++;send(null,'advance');break;
   case 'elimination':{
    assert(v.result.eliminatedId&&v.players.find(p=>p.id===v.result.eliminatedId).alive===false);
    if(v.result.method==='draw')checks.draws++;
    send(null,'advance');break;
   }
   case 'threat':{
    if(!state.finale){state=finishStory(def,state);count(checks.finales,state.finale.id)}
    for(const p of v.players){
      const cur=t.show(p.id);if(!cur.me.canAdvise)continue;
      if(people[p.id].id==='passive'&&random(key,'advice|'+p.id)<.35)continue;
      // Do not echo arbitrary adult card into family advice. Reference public card ID.
      const card=cur.me.cards.find(c=>c.revealed&&relevantCategory.has(c.categoryId));
      send(p.id,'advice',{value:'Предлагаю распределить обязанности, проверить запасы и подготовить общий план.',...(card?{targetId:p.id,cardId:card.id}:{})});
    }
    if(t.show().phase==='threat'){checks.hostAdviceFallbacks++;send(null,'advance',{confirm:true})}
    break;
   }
   case 'final':{
    assert.equal(v.players.filter(p=>p.alive).length,Math.floor(n/2));
    assert.equal(v.players.filter(p=>!p.alive).length,n-Math.floor(n/2));
    assert(state.finale&&state.decisions.length>=2&&state.decisions.length<=3);
    for(const p of v.players){const own=t.show(p.id);if(!own.me.canSupportPlan)continue;const authors=Object.keys(v.advice).filter(a=>a!==p.id);if(authors.length&&people[p.id].id!=='passive')send(p.id,'support-plan',{targetId:choose(authors,random(key,'plan|'+p.id))});}
    if(!t.show().plans.closed)send(null,'close-plans',{confirm:true});assert(t.show().plans.closed);
    checks.matches++;count(checks.sizes,n);count(checks.modes,mode);return;
   }
   default:throw Error('Unknown phase '+v.phase);
  }
 }
 throw Error('stalled '+key+' phase='+t.show().phase);
}
const seeds=Math.max(1,Number(process.env.QA_SEEDS||4));
const sizeList=(process.env.QA_SIZES||'4,5,8,16').split(',').map(Number),modeList=(process.env.QA_MODES||'family,adult').split(','),catList=(process.env.QA_CATASTROPHES||ids.join(',')).split(',');
const started=Date.now();
for(const n of sizeList)for(const mode of modeList)for(const id of catList)for(let seed=1;seed<=seeds;seed++){
 try{runMatch({n,mode,id,seed})}catch(e){console.error({n,mode,id,seed});throw e}
}
const report={scope:'Deterministic model personas + existing real reducer + pure story sidecar; no human/HTTP/physical claims',elapsedMs:Date.now()-started,seeds,...checks,
 authoredContributionOptions:Object.values(defs).reduce((n,d)=>n+d.events.reduce((s,e)=>s+e.options.filter(o=>o.contribution).length,0),0)};
console.log(JSON.stringify(report,null,2));
if(process.env.QA_REPORT)writeFileSync(process.env.QA_REPORT,JSON.stringify(report,null,2)+'\n');
