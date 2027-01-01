/** Real loopback HTTP test, independent cookie jars; model personas, not people. */
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {writeFileSync} from 'node:fs';
import {startServer} from '../runtime.mjs';
const types=['pragmatic','impulsive','cautious','joker','contrarian','passive','cooperative','hoarder','political'];
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const random=(seed,label)=>hash(seed+'|'+label)/4294967296;
const choose=(arr,r)=>arr[Math.min(arr.length-1,Math.floor(r*arr.length))];
const count=(o,k)=>o[k]=(o[k]??0)+1;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const ranking={
 pragmatic:['skill','profession','inventory'],impulsive:['fact','hobby','inventory'],cautious:['skill','inventory','profession'],joker:['fact','hobby','personality'],
 contrarian:['hobby','fact','skill'],passive:['profession','fact'],cooperative:['skill','inventory','fact'],hoarder:['inventory','profession','skill'],political:['profession','skill','personality']
};
const useful=/ремонт|вод|еда|пищ|насос|силов|связ|запас|производ|контрол|уч|помощ/i;
const coop=/обе|внешн|лагер|совмест|общ|делиться|поделиться/i;
const cardScore=c=>['profession','skill','inventory','fact','hobby'].includes(c.categoryId)?Number(useful.test(c.text))+0.25:0;
const stats={matches:0,requests:0,storyVotes:0,storyResults:0,storyEvents:{},storyDecisions:{},secretDiscoveries:0,storyTies:0,storyAbstained:0,storyNoElimination:0,duplicatesRejected:0,staleRejected:0,pausedRejected:0,
 lateRejected:0,abilityRequests:0,abilityDuringStoryRejected:0,abilityDuringStoryAccepted:0,contributionsOffered:0,contributionsResolved:0,spentInventoryCount:0,abilityKinds:{},reconnected:0,offlineVerified:0,expulsionVotes:0,runoffs:0,campAsks:0,campLocks:0,campForecasts:0,campScores:0,campRejected:0,privatePolls204:0,phases:{},sizes:{},modes:{},reports:[]};
async function run(n,mode,id,seed){
 const key=[n,mode,id,seed].join('|'),server=await startServer({port:0,root:fileURLToPath(new URL('../public/',import.meta.url)),voiceBank:null,voiceConfig:null});
 const base='http://127.0.0.1:'+server.port,phone=[];
 function make(screen){
  let cookie='';
  return async(a,expected=200,stamp)=>{
   stats.requests++;
   const h={'X-Screen':screen};if(cookie)h.Cookie=cookie;
   if(a){h.Origin=base;h['Content-Type']='application/json'}
   const r=await fetch(base+'/api'+(stamp?'?'+stamp:''),{method:a?'POST':'GET',headers:h,body:a?JSON.stringify(a):undefined});
   if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
   if(expected===204){assert.equal(r.status,204);return null;}
   const j=await r.json();assert.equal(r.status,expected,JSON.stringify({action:a,result:j.error,expected}));
   if(expected!==200)assert(j.error);
   return j;
  };
 }
 const tv=make('tv');
 const act=async(i,type,extra={},expected=200,phaseId)=>{
  const v=await tv();return phone[i]({type,phaseId:phaseId??v.phaseId,...extra},expected);
 };
 const host=(type,extra={})=>act(0,type,{confirm:true,skipNarration:true,...extra});
 try {
  assert.equal((await tv()).phase,'lobby');
  for(let i=0;i<n;i++){phone.push(make('mobile'));await act(i,'join',{value:'Участник '+(i+1),avatar:i+1})}
  const special=seed%4===0?'off':'mixed',anonymous=seed%2===0;
  await host('narration',{value:false});
  await host('settings',{value:{audience:mode,storyMode:true,specialMode:special,campVotes:seed%3!==0,anonymousVote:anonymous,pace:'fast',rulesGuide:false}});
  const map=new Map();
  for(let i=0;i<n;i++){const own=await phone[i]();map.set(own.mine,i);await act(i,'ready',{value:true})}
  const person=id=>types[(map.get(id)+seed)%types.length];
  const index=id=>map.get(id);
  await host('start',{scenarioId:id});
  let storyRounds=[],secret=0,steps=0,pendingPause=false,disconnected=false,abilitySeen=new Set(),voteChecked=false,storyKind=null,priorAlive=null;
  for(;steps<420;steps++){
   let v=await tv();count(stats.phases,v.phase);
   assert(!Object.hasOwn(v,'me')&&!Object.hasOwn(v,'camp')&&!Object.hasOwn(v,'picks'));
   for(const e of v.abilityEvents??[])if(!abilitySeen.has(e.id)){abilitySeen.add(e.id);count(stats.abilityKinds,e.kind)}
   if(v.phase==='intro'&&v.introBeat==='shelter'){
    assert(v.story,'story adapter is not live or built-in scenario missing');
    assert(v.story.rooms.some(r=>r.status==='locked'));assert(!Object.hasOwn(v.story,'seed')&&!Object.hasOwn(v.story,'secretRoomId')&&!Object.hasOwn(v.story,'tags'));
   }
   if((v.phase==='round'||v.phase==='discussion')&&special!=='off'&&random(key,'ability-'+steps)<.62){
    for(const p of v.players.filter(p=>p.alive)){
     const i=index(p.id),m=await phone[i]();const a=m.me?.abilities?.find(x=>x.canUse&&!x.used&&!x.pending&&x.options.length);
     if(!a)continue;const o=choose(a.options,random(key,'ao'+steps+p.id));stats.abilityRequests++;
     await act(i,'ability',{confirm:true,abilityId:a.kind,...(o.targetId?{targetId:o.targetId}:{}),...(o.categoryId?{categoryId:o.categoryId}:{}),...(o.cardId?{cardId:o.cardId}:{})});break;
    }
    v=await tv();
   }
   switch(v.phase){
    case 'rules':await host('rule-skip');break;
    case 'intro':case 'round':await host('advance');break;
    case 'reveal':{
     const i=index(v.activeId),m=(await phone[i]()).me;
     if(v.speakerStage==='choose'){
      const cards=m.cards.filter(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession'));
      assert(cards.length);const pref=ranking[person(v.activeId)]??[];
      const score=c=>{const x=pref.indexOf(c.categoryId);return (x<0?0:4-x)+cardScore(c)+random(key,'r'+steps+c.id)};
      const chosen=[...cards].sort((a,b)=>score(b)-score(a))[0];
      assert(!v.players.find(p=>p.id===v.activeId).revealed.some(c=>c.id===chosen.id));
      await act(i,'reveal',{cardId:chosen.id,announceCard:true});
     }else if(v.speakerStage==='announcing')await act(i,'begin-speech');
     else {
       // A burst of independent authenticated listeners, including the surface
       // camp, while the actual speaker owns the stage.
       const listeners=[];
       for(const p of v.players.filter(p=>p.id!==v.activeId)){
         const j=index(p.id),radio=(await phone[j]()).me.radio;
         if(radio&&radio.chosen===null&&(person(p.id)!=='passive'||!p.alive))listeners.push({p,j,value:(j+steps)%radio.choices.length});
       }
       if(listeners.length){
         const results=await Promise.all(listeners.map(({j,value})=>act(j,'ask',{value},200,v.phaseId)));
         assert.equal(results.length,listeners.length);stats.campAsks+=listeners.length;
         const live=await tv();assert(live.floor?.text&&live.floor.support>0&&!live.floor.locked&&!Object.hasOwn(live.floor,'votes'));
         const {j,value}=listeners[0];await act(j,'ask',{value},200,v.phaseId);
         await act(j,'ask',{value:(value+1)%3},400,v.phaseId);stats.campRejected++;
         await act(j,'take-question',{value:live.floor.id},400,v.phaseId);stats.campRejected++;
         await act(i,'take-question',{value:live.floor.id},200,v.phaseId);stats.campLocks++;
         assert((await tv()).floor.locked);
       }
       await act(i,'done');
       if(listeners.length){await act(listeners[0].j,'ask',{value:0},400,v.phaseId);stats.campRejected++;}
     }
     break;
    }
    case 'discussion':{
     for(const p of v.players){
       const i=index(p.id),m=(await phone[i]()).me;
       if(m.camp?.targets?.length){
         const target=choose(m.camp.targets,random(key,'forecast'+steps+p.id));
         const observer=index(v.players.find(x=>x.alive).id),beforeObserver=await phone[observer](),beforeTV=await tv();
         await act(i,'forecast',{targetId:target});
         assert.equal((await phone[i]()).me.camp.pick,target);
         // No full snapshots or repaint on unaffected clients, including the TV.
         await phone[observer](null,204,beforeObserver.stamp);
         await tv(null,204,beforeTV.stamp);stats.privatePolls204+=2;
         assert(!(await phone[observer]()).me.camp);assert(!(await tv()).camp);
         stats.campForecasts++;
       }
       if(m.canReady&&person(p.id)!=='passive')await act(i,'ready',{value:true})
     }
     await host('advance');break;
    }
    case 'story-prepare':{
     assert.equal(v.deadline,null);
     // No hidden choice referenced. Contribution mechanism only if the
     // server advertises options for an already public own card.
     for(const p of v.players.filter(p=>p.alive)){
      const i=index(p.id),m=(await phone[i]()).me;
      const opts=m.storyContributionOptions;
      if(Array.isArray(opts)&&opts.length){
       const chosen=opts[0];assert(m.cards.some(c=>c.id===chosen.cardId&&c.revealed));
       await act(i,'story-contribute',{targetId:chosen.optionId,cardId:chosen.cardId});stats.contributionsOffered++;
       const revised=await tv();assert(revised.story.ballot.options.find(o=>o.id===chosen.optionId).enabled);
       await act(i,'story-contribute',{targetId:chosen.optionId,cardId:chosen.cardId},400);stats.duplicatesRejected++;break;
      }
     }
     await host('advance');break;
    }
    case 'story-vote':{
     const ballot=v.story.ballot;assert(ballot&&[2,3].includes(ballot.options.length),JSON.stringify({phase:v.phase,round:v.round,ballot,story:v.story}));assert(v.deadline!==null||v.paused);
     priorAlive=v.players.filter(p=>p.alive).length;
     storyKind=ballot.kind;stats.storyVotes++;
     assert(!Object.hasOwn(ballot,'votes')&&!Object.hasOwn(ballot,'choices'));
     // Actual auth, duplicate, stale and pause; story targets private even
     // in ordinary openly configured games.
     if(!pendingPause){await host('pause');let paused=await tv();assert(paused.paused);const p=paused.players.find(x=>x.alive);const target=ballot.options.find(o=>o.enabled).id;
      await act(index(p.id),'story-vote',{targetId:target},400);stats.pausedRejected++;
      await host('resume');pendingPause=true;v=await tv();
     }
     // One real disconnect in this suite: independent cookie is reused;
     // this is loopback stale presence, not physical network loss.
     if(n===5&&mode==='family'&&!disconnected){
      const p=v.players.find(x=>person(x.id)==='passive')??v.players.at(-1),i=index(p.id);
      // Refresh another phone during absence only; runtime marks presence at GET.
      await pause(13050);await phone[0]();
      const offline=await tv();
      assert.equal(offline.roster.find(x=>x.id===p.id)?.online,false,'participant should become stale offline');
      stats.offlineVerified++;await phone[i]();assert.equal((await tv()).roster.find(x=>x.id===p.id)?.online,true);stats.reconnected++;disconnected=true;
     }
     const phase=v.phaseId;
     let submitted=0;
     // Actual timeout with no ballots; timer expiry is server-driven.
     if(n===4&&mode==='adult'&&ballot.kind==='secret'){
      await pause(Math.max(1,v.deadline-Date.now()+1200));const timed=await tv();assert.equal(timed.phase,'story-result');assert.equal(timed.story.result.method,'abstained');
      await act(0,'story-vote',{targetId:ballot.options[0].id},400,phase);stats.lateRejected++;stats.staleRejected++;break;
     }
     if(special!=='off'){
      const p=v.players.find(p=>p.alive);const i=index(p.id),m=(await phone[i]()).me,a=m.abilities?.find(x=>!x.used&&!x.pending);
      if(a){if(a.canUse&&a.options.length&&a.timing==='later'){const o=a.options[0],before=JSON.stringify((await tv()).story.ballot);await act(i,'ability',{confirm:true,abilityId:a.kind,targetId:o.targetId,categoryId:o.categoryId,cardId:o.cardId});assert.equal(JSON.stringify((await tv()).story.ballot),before);assert((await phone[i]()).me.abilities.find(x=>x.kind===a.kind).pending);stats.abilityDuringStoryAccepted++;}else{await act(i,'ability',{confirm:true,abilityId:a.kind,targetId:'FORGED',categoryId:'skill',cardId:'FORGED'},400);stats.abilityDuringStoryRejected++;}}
     }
     for(const p of v.players){
      const i=index(p.id),own=(await phone[i]()).me;
      if(!own.canStoryVote)continue;
      if(person(p.id)==='passive'&&(seed%2===1))continue;
      const options=ballot.options.filter(o=>o.enabled);assert(options.length);
      const scores=o=>Number(useful.test(o.label))*(person(p.id)==='pragmatic'?3:1)+Number(coop.test(o.label))*(person(p.id)==='cooperative'?4:0)+
        (['cautious','hoarder'].includes(person(p.id))&&/резерв|беречь|сохранить/i.test(o.label)?4:0)+random(key,'sv'+steps+p.id+o.id)*(person(p.id)==='impulsive'?5:1);
      const selected=[...options].sort((a,b)=>scores(b)-scores(a))[0];
      await act(i,'story-vote',{targetId:selected.id});submitted++;
      const current=await tv();
      if(current.phaseId===phase){assert.equal(current.story.ballot.submitted,submitted);assert(current.story.ballot.submittedIds.includes(p.id));assert(!Object.hasOwn(current.story.ballot,'votes')&&!Object.hasOwn(current.story.ballot,'choices'));
       const after=await phone[i]();assert.equal(after.me.storyChoiceId,selected.id);
       if(submitted===1){await act(i,'story-vote',{targetId:selected.id},400);stats.duplicatesRejected++}
      }else break;
     }
     if((await tv()).phase==='story-vote')await host('advance');
     const result=await tv();assert.equal(result.phase,'story-result');
     await act(0,'story-vote',{targetId:ballot.options[0].id},400,phase);stats.staleRejected++;
     break;
    }
    case 'story-result':{
     assert(v.story.result);assert.equal(v.deadline,null);
     if(storyKind)assert.equal(v.players.filter(p=>p.alive).length,priorAlive);
     stats.storyNoElimination++;stats.storyResults++;
     const r=v.story.result;count(stats.storyEvents,r.id);count(stats.storyDecisions,r.id+'|'+r.optionId);
     if(r.method==='tie')stats.storyTies++;if(r.method==='abstained')stats.storyAbstained++;
     assert.equal(new Set(v.story.spentInventory??[]).size,(v.story.spentInventory??[]).length);
     if(r.kind==='event'&&v.story.decisions.at(-1)?.contribution)stats.contributionsResolved++;
     if(r.kind==='secret'){secret++;stats.secretDiscoveries++;assert.equal(v.story.rooms.filter(x=>x.status==='discovered').length,1)}else storyRounds.push(v.round);
     await host('advance');break;
    }
    case 'vote':case 'runoff':{
     if(v.phase==='runoff')stats.runoffs++;
     const phase=v.phaseId;
     for(const p of v.players){const i=index(p.id),cur=await phone[i]();if(!cur.me.canVote)continue;
      if(person(p.id)==='passive'&&seed%2===1)continue;
      const candidates=cur.players.filter(x=>cur.candidates.includes(x.id)&&x.id!==p.id);
      const score=x=>-x.revealed.reduce((n,c)=>n+cardScore(c),0)+random(key,'e'+steps+p.id+x.id)*(person(p.id)==='joker'?5:1);
      const selected=[...candidates].sort((a,b)=>score(b)-score(a))[0];assert(selected);
      await act(i,'vote',{targetId:selected.id});const pub=await tv();
      if(pub.phaseId!==phase)break;
      assert(pub.players.find(x=>x.id===p.id).ballotState==='submitted');
      if(anonymous)assert(!Object.hasOwn(pub.players.find(x=>x.id===p.id),'ballotTargetId'));
      else assert.equal(pub.players.find(x=>x.id===p.id).ballotTargetId,selected.id);
     }
     stats.expulsionVotes++;if((await tv()).phaseId===phase)await host('advance');break;
    }
    case 'defense':await host('advance');break;
    case 'elimination':{
     for(const p of v.players.filter(p=>!p.alive)){
       const j=index(p.id),m=(await phone[j]()).me.camp;
       if(m?.last){
         assert.equal(m.last.hit,m.last.pick===v.result.eliminatedId);
         assert.deepEqual((await phone[j]()).me.camp,m);stats.campScores++;
       }
     }
     await host('advance');break;
    }
    case 'threat':{
     assert(v.story.finale?.question,'story finale missing');
     for(const p of v.players){const i=index(p.id),m=(await phone[i]()).me;if(m.canAdvise)await act(i,'advice',{value:'Проверим запасы и распределим общие обязанности.'});}
     if((await tv()).phase==='threat')await host('advance');
     break;
    }
    case 'final':{
     assert(secret===1&&storyRounds.length===2,'required three story outcomes');assert.deepEqual(storyRounds,[2,4]);assert.equal(v.players.filter(p=>p.alive).length,Math.floor(n/2));
     for(const p of v.players){const i=index(p.id),m=(await phone[i]()).me;if(!m.canSupportPlan)continue;const candidates=Object.keys(v.advice).filter(x=>x!==p.id);if(candidates.length)await act(i,'support-plan',{targetId:choose(candidates,random(key,p.id))});}
     stats.spentInventoryCount+=(v.story?.spentInventory??[]).length;
     if(!(await tv()).plans.closed)await host('close-plans');
     assert((await tv()).plans.closed);stats.matches++;count(stats.sizes,n);count(stats.modes,mode);stats.reports.push({n,mode,id,steps,storyRounds});return;
    }
    default:throw Error('Unknown phase '+v.phase);
   }
  }
  throw Error('HTTP match stalled '+key);
 } finally {await server.close()}
}
const scenarios=['05','13','23','26','28'];
const sizes=(process.env.QA_SIZES||'4,5,8,16').split(',').map(Number),modes=(process.env.QA_MODES||'family,adult').split(',');
const started=Date.now();let i=0;
for(const n of sizes)for(const mode of modes){i++;const seed=i;try{await run(n,mode,scenarios[(i-1)%5],seed)}catch(e){console.error({n,mode,seed});throw e}}
const report={scope:'Actual disposable loopback HTTP with independent cookies, simulated participant policies. Not physical Wi-Fi or human playtest.',elapsedMs:Date.now()-started,...stats};
console.log(JSON.stringify(report,null,2));
if(process.env.QA_REPORT)writeFileSync(process.env.QA_REPORT,JSON.stringify(report,null,2)+'\n');
