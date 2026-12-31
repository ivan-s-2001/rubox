import test from 'node:test';
import assert from 'node:assert/strict';
import {lobby,dispatch,view} from '../session.mjs';
import {startServer} from '../runtime.mjs';
import {fileURLToPath} from 'node:url';
import {createLiveStory,storyWorld,prepareStoryBallot,storyCast,storyResolve,finishLiveStory,projectStory} from './live.mjs';
import {hash} from '../rules.ts';
import capabilities from './card-capabilities.json' with {type:'json'};
import {storyCardTags} from './live.mjs';
const host={role:'host',id:'leader'};
for(const n of [5,16])test('live campaign '+n+' players',()=>{
 let s=lobby('story-'+n),now=1000;
 const ids=Array.from({length:n},(_,i)=>'p'+i);
 const send=(actor,type,x={})=>{s=dispatch(s,actor,{type,phaseId:view(s).phaseId,...x},now);};
 const human=id=>({role:'player',id});
 ids.forEach((id,i)=>send(human(id),'join',{value:'Участник '+(i+1),avatar:i+1}));
 send(host,'settings',{value:{rulesGuide:false,specialMode:'off',campVotes:n===16}});
 assert.equal(s.config.storyMode,true);
 ids.forEach(id=>send(human(id),'ready',{value:true}));
 send(host,'start',{scenarioId:'05',seed:'story-fixture'});
 assert.equal(view(s).story,null);
 let storyVotes=0,events=0,secret=0,mainVotes=0;
 for(let tick=0;tick<800&&view(s).phase!=='final';tick++){
  const v=view(s);
  if(v.phase==='intro'&&v.introBeat==='shelter'){
   assert(v.scenario.shelter.includes(v.story.shelterTitle));assert(v.story.rooms.some(r=>r.status==='locked'));assert(v.story.topology);assert(!('seed' in v.story));assert(!('secretRoomId' in v.story));
   assert(!JSON.stringify(v.story).includes('secretRoomId'));
   assert(!v.discoveries.length);
  }
  if(v.phase==='story-prepare'){send(host,'advance');continue;}
  if(v.phase==='story-vote'){
   storyVotes++;
   const b=v.story.ballot,eligible=v.players.filter(p=>p.alive||v.campVotes),options=b.options.filter(o=>o.enabled);
   assert(v.deadline>now);assert(b.eligible===eligible.length);assert(!('choices' in b));assert(options.length);
   if(b.kind==='secret')secret++;else events++;
   const actor=human(eligible[0].id),targetId=options[0].id,oldPhase=v.phaseId;
   assert.throws(()=>send(actor,'story-vote',{targetId:'invalid'}));
   send(actor,'story-vote',{targetId});
   assert.equal(view(s,actor.id).me.storyChoiceId,targetId);
   assert.equal(view(s,eligible[1].id).me.storyChoiceId,undefined);
   assert(!('choices' in view(s).story.ballot));assert.equal(view(s).story.ballot.submitted,1);
   assert.throws(()=>send(actor,'story-vote',{targetId}));
   if(!v.campVotes){const exile=v.players.find(p=>!p.alive);if(exile)assert.throws(()=>send(human(exile.id),'story-vote',{targetId}));}
   send(host,'pause');assert.equal(view(s).deadline,null);assert.throws(()=>send(human(eligible[1].id),'story-vote',{targetId}));send(host,'resume');assert(view(s).deadline>now);
   for(const [i,p] of eligible.slice(1).entries())send(human(p.id),'story-vote',{targetId:options[(i+1)%options.length].id});
   assert.equal(view(s).phase,'story-result');assert.equal(view(s).deadline,null);
   assert.equal(Object.values(view(s).story.result.counts).reduce((a,b)=>a+b,0),eligible.length);
   assert.throws(()=>dispatch(s,actor,{type:'story-vote',phaseId:oldPhase,targetId},now));
   continue;
  }
  if(v.phase==='vote'||v.phase==='runoff'){mainVotes++;for(const p of v.players.filter(p=>p.alive||v.campVotes)){if(view(s).phase!==v.phase)break;const own=view(s,p.id);if(own.me.canVote)send(human(p.id),'vote',{targetId:v.candidates.find(id=>id!==p.id)});}if(view(s).phase===v.phase)send(host,'advance',{confirm:true});continue;}
  if(v.phase==='reveal'&&v.speakerStage==='choose')send(human(v.activeId),'reveal',{cardId:view(s,v.activeId).me.cards.find(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession')).id});
  else if(v.phase==='reveal')send(human(v.activeId),'done');
  else send(host,'advance',{confirm:true});
 }
 const end=view(s);assert.equal(end.phase,'final');assert.equal(end.players.filter(p=>p.alive).length,Math.floor(n/2));
 assert.equal(secret,1);assert.equal(events,2);assert.equal(storyVotes,3);assert.equal(end.results.length,Math.ceil(n/2));assert(mainVotes>=end.results.length);
 assert.equal(end.story.decisions.length,2);assert(end.story.finale.question===end.scenario.finalChallenge);
});
test('HTTP story ballot, rejoin cookies and no hidden slots',async t=>{
 const srv=await startServer({port:0,root:fileURLToPath(new URL('../public/',import.meta.url)),voiceConfig:null,narratorSelector:null});t.after(()=>srv.close());
 const base='http://127.0.0.1:'+srv.port;
 const clients=Array.from({length:5},()=>{let cookie='';return async(a)=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{Origin:base,Cookie:cookie,'X-Screen':'mobile'},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return {status:r.status,...await r.json()};};});
 let v=await clients[0]();
 const send=async(i,type,x={})=>{const r=await clients[i]({type,phaseId:v.phaseId,...x});assert.equal(r.status,200,JSON.stringify(r));v=await clients[0]();return r;};
 for(let i=0;i<5;i++)await send(i,'join',{avatar:i+1,value:'Участник '+(i+1)});
 await send(0,'settings',{value:{rulesGuide:false,specialMode:'off'}});
 for(let i=0;i<5;i++)await send(i,'ready',{value:true});
 const ids=(await Promise.all(clients.map(c=>c()))).map(h=>h.mine);
 await send(0,'start',{scenarioId:'13'});
 await send(0,'advance');await send(0,'advance');await send(0,'advance');await send(0,'advance');
 while(v.phase==='reveal'){
  const i=ids.indexOf(v.activeId),me=(await clients[i]()).me;
  if(v.speakerStage==='choose')await send(i,'reveal',{cardId:me.cards.find(c=>c.categoryId==='profession').id});
  else await send(i,'done');
 }
 await send(0,'advance',{confirm:true});assert.equal(v.phase,'story-vote');
 const options=v.story.ballot.options,phaseId=v.phaseId;
 await send(1,'story-vote',{targetId:options[0].id});
 const rejoined=await clients[1]();assert.equal(rejoined.me.storyChoiceId,options[0].id);
 assert.equal((await clients[2]()).me.storyChoiceId,undefined);
 const retry=await clients[1]({type:'story-vote',phaseId,targetId:options[1].id});assert.equal(retry.status,400);
 const tv=await (await fetch(base+'/api',{headers:{'X-Screen':'tv'}})).json();
 assert.equal(tv.me,undefined);assert.equal(tv.story.ballot.submitted,1);assert(!('choices' in tv.story.ballot));assert(!tv.story.rooms.some(r=>r.secret));
 await Promise.all([0,2,3,4].map(i=>clients[i]({type:'story-vote',phaseId,targetId:options[0].id})));
 v=await clients[0]();assert.equal(v.phase,'story-result');assert(v.story.secretOpened);assert.equal(v.story.rooms.filter(r=>r.secret).length,1);assert.equal(v.story.result.counts[options[0].id],5);
 await send(0,'advance');assert.equal(v.phase,'round');assert.equal(v.round,2);
});
test('all five story catalogs, tie and no ballot defaults; secret optional',()=>{
 for(const id of ['05','13','23','26','28']){
  const shelters=new Set();
  for(let seed=0;seed<30;seed++){
   const s=createLiveStory(id,seed,{secret:seed%2===0});shelters.add(storyWorld(s).shelterId);
   if(s.secret){assert(prepareStoryBallot(s,1));const [a,b]=s.ballot.options;storyCast(s,'p1',a.id);storyCast(s,'p2',b.id);storyResolve(s,1,hash);assert.equal(s.result.method,'tie');assert.equal(storyWorld(s).rooms.filter(r=>r.secret).length,1);}
   else{assert(!prepareStoryBallot(s,1));assert(!projectStory(s,[]).rooms.some(r=>r.status==='locked'));}
   assert(prepareStoryBallot(s,2));storyResolve(s,2,hash);assert.equal(s.result.method,'abstained');assert(s.result.options.find(o=>o.id===s.result.optionId).enabled);
   assert(!prepareStoryBallot(s,2),'second expulsion in the same round must not repeat the story');
   assert(prepareStoryBallot(s,4));storyResolve(s,4,hash);
   const finale=finishLiveStory(s);assert(finale.question);assert.equal(storyWorld(s).decisions.length,2);
  }
  assert.equal(shelters.size,3);
 }
});
test('capability registry matches exact card text, validates only eligible categories and safe custom tags',()=>{
 const [id,entry]=Object.entries(capabilities.cards)[0],categoryId=id.split('-')[0];
 assert.deepEqual(storyCardTags({id:categoryId+':'+id,categoryId,text:entry.text}),entry.tags);
 assert.deepEqual(storyCardTags({id:categoryId+':'+id,categoryId,text:entry.text+'! ',relatedTags:entry.tags}),[]);
 assert.deepEqual(storyCardTags({id:'custom-human',categoryId:'biology',text:'Человек',relatedTags:['medical']}),[]);
 assert.deepEqual(storyCardTags({id:'custom-inventory',categoryId:'inventory',text:'Ящик инструментов',relatedTags:['repair','unreviewed-tag','repair']}),['repair']);
});
test('live story timeout resolves without ballots, host cannot prematurely close without confirmation',()=>{
 let s=lobby('story-timeout'),now=1000;
 const ids=['a','b','c','d'],send=(actor,type,x={})=>{s=dispatch(s,actor,{type,phaseId:view(s).phaseId,...x},now);};
 ids.forEach(id=>send({role:'player',id},'join',{value:id}));
 send(host,'settings',{value:{rulesGuide:false,specialMode:'off',pace:'fast'}});
 ids.forEach(id=>send({role:'player',id},'ready',{value:true}));
 send(host,'start',{scenarioId:'28',seed:'timeout-test'});
 while(view(s).phase!=='discussion')send(host,'advance',{confirm:true});
 send(host,'advance',{confirm:true});const v=view(s);assert.equal(v.phase,'story-vote');
 assert.equal(v.deadline-now,20000);
 assert.throws(()=>send(host,'advance'));
 send(host,'tick');assert.equal(view(s).phase,'story-vote');
 now=v.deadline;assert.throws(()=>send({role:'player',id:'a'},'story-vote',{targetId:v.story.ballot.options[0].id}));
 send(host,'tick');assert.equal(view(s).phase,'story-result');assert.equal(view(s).story.result.method,'abstained');assert.equal(view(s).story.result.optionId,v.story.ballot.options[0].id);
});
test('real authored conditional choice: only current owner may pledge opened card, vote locks and resource use',()=>{
 let verified=null;
 // Real catalogue/real deck, deterministic seed search to find a legal
 // inventory pledge. No candidate is fabricated and no private card is opened by server.
 for(const id of ['23']){
  for(const seed of [18]){
   let s=lobby('contribution-'+id+'-'+seed),now=1000;
   const ids=Array.from({length:16},(_,i)=>'p'+i),human=id=>({role:'player',id});
   const send=(actor,type,x={})=>{s=dispatch(s,actor,{type,phaseId:view(s).phaseId,...x},now);};
   ids.forEach(pid=>send(human(pid),'join',{value:pid}));
   send(host,'settings',{value:{rulesGuide:false,specialMode:'off',secret:false}});
   ids.forEach(pid=>send(human(pid),'ready',{value:true}));
   send(host,'start',{scenarioId:id,seed});
   for(let step=0;step<500;step++){
    const v=view(s);
    if(v.round===4&&['story-prepare','story-vote'].includes(v.phase))break;
    if(v.phase==='final'||v.phase==='threat')break;
    if(v.phase==='reveal'&&v.speakerStage==='choose'){
     const self=view(s,v.activeId).me,category=['profession','inventory','skill','hobby'][v.round-1],
       card=self.cards.find(c=>c.categoryId===category&&!c.revealed)??self.cards.find(c=>!c.revealed);
     send(human(v.activeId),'reveal',{cardId:card.id});
    }else if(v.phase==='reveal')send(human(v.activeId),'done');
    else if(v.phase==='story-vote'){
     const targetId=v.story.ballot.options.find(o=>o.enabled).id;
     for(const pid of ids)send(human(pid),'story-vote',{targetId});
    }else if(v.phase==='vote'||v.phase==='runoff'){
     for(const pid of ids){const own=view(s,pid);if(own.phase!==v.phase)break;if(own.me.canVote)send(human(pid),'vote',{targetId:v.candidates.find(x=>x!==pid)});}
     if(view(s).phase===v.phase)send(host,'advance',{confirm:true});
    }else send(host,'advance',{confirm:true});
   }
   if(view(s).phase!=='story-prepare')continue;
   const v=view(s),pledges=ids.flatMap(pid=>view(s,pid).me.storyContributionOptions.map(o=>({pid,...o})));
   const offer=pledges.find(c=>c.cardId.startsWith('inventory:'));
   if(!offer)continue;
   // Must be an actual open, eligible, privately offered card; another player
   // cannot submit it and no one can cast a ballot during preparation.
   assert(v.players.find(p=>p.id===offer.pid).revealed.some(c=>c.id===offer.cardId));
   assert(!v.story.pending.contribution);
   assert.equal(v.deadline,null);
   const other=ids.find(pid=>pid!==offer.pid);
   const action={targetId:offer.optionId,cardId:offer.cardId};
   assert.throws(()=>send(human(other),'story-contribute',action));
   const hidden=view(s,offer.pid).me.cards.find(c=>!c.revealed);
   assert.throws(()=>send(human(offer.pid),'story-contribute',{targetId:offer.optionId,cardId:hidden.id}));
   assert.throws(()=>send(human(offer.pid),'story-vote',{targetId:offer.optionId}));
   assert.equal(view(s).story.pending.contribution,null);
   send(human(offer.pid),'story-contribute',action);
   assert.equal(view(s).story.pending.contribution.cardId,offer.cardId);
   assert.equal(view(s).story.pending.contribution.playerId,offer.pid);
   assert.equal(view(s).story.ballot.options.find(o=>o.id===offer.optionId).enabled,true);
   assert.throws(()=>send(human(offer.pid),'story-contribute',action));
   send(host,'advance');assert.equal(view(s).phase,'story-vote');
   assert.throws(()=>send(human(offer.pid),'story-contribute',action));
   ids.forEach(pid=>send(human(pid),'story-vote',{targetId:offer.optionId}));
   const end=view(s);assert.equal(end.phase,'story-result');assert.equal(end.story.result.optionId,offer.optionId);
   assert.equal(end.story.decisions.at(-1).contribution.cardId,offer.cardId);
   assert(!end.story.ballot);
   verified={id,seed,consumed:end.story.spentInventory.includes(offer.cardId)};
  }
  if(verified)break;
 }
 assert(verified?.consumed,'Actual scenario and authored cards must permit an inventory contribution with a consumed item');
 console.log('Verified authored contribution',verified);
});
test('secret-dependent mid-event is actually reached in live scheduling while early incidents remain possible',()=>{
 const reached=[];
 for(const id of ['05','13','23','26','28']){
  const early=new Set(),mid=new Set(),shelters=new Set();
  for(let seed=0;seed<150;seed++){
   const s=createLiveStory(id,seed);
   assert(prepareStoryBallot(s,1));
   const opt=s.ballot.options[seed%2];storyCast(s,'p',opt.id);storyResolve(s,1,hash);
   assert(prepareStoryBallot(s,2));
   const world=storyWorld(s);shelters.add(world.shelterId);
   if(world.pending.stage==='mid')mid.add(world.shelterId);else early.add(world.shelterId);
  }
  assert.equal(shelters.size,3);assert.equal(mid.size,3,id+' each shelter has a reachable secret-dependent mid scenario');assert.equal(early.size,3,id+' early variation still exists');reached.push({id,early:[...early],mid:[...mid]});
 }
 console.log('Story stage diversity',reached.map(r=>r.id+':'+r.mid.length+'/'+r.early.length).join(', '));
});
