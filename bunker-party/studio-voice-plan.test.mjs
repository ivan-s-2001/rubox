import test from 'node:test';
import assert from 'node:assert/strict';
import {loadStudioPack} from './content/studio/catalog.mjs';
import {compileStudioPack} from './content/studio/validator.mjs';
import {createNarrator} from './ai-host.mjs';
import {rulesGuidePages} from './rules-guide.mjs';
import {createSegmenter,planForStudio,speechText} from './studio-voice-plan.mjs';
import {normalize,segmentId} from './voice-bank-plan.mjs';
import {createLiveStory,storyWorld,prepareStoryBallot,storyResolve,setupStoryScenario,finishLiveStory} from './story-design/live.mjs';
import {scenario as classicScenario} from './scenario.mjs';
import {compileStory} from './story-design/engine.mjs';
const studio=compileStudioPack(await loadStudioPack());
const plan=planForStudio(studio,{sourceRoot:new URL('.',import.meta.url).pathname}),split=createSegmenter(plan),byId=new Map(plan.segments.map(s=>[s.id,s]));
let cues=0; const missing=new Set();
function check(text){
 cues++;const ids=split(text);
 if(!ids){missing.add(text);return;}
 assert.equal(ids.map(id=>byId.get(id).text).join(' '),normalize(text));
}
const roster=n=>Array.from({length:n},(_,i)=>({id:'p'+i,alive:true,revealed:[]}));
function cue(v){
 const n=createNarrator({enabled:true,natural:true,cooldownMs:0,studioCatalog:studio,onCue:c=>check(c.spokenText)});
 n.observe(v);const c=n.snapshot().cue;n.close();assert(c,'missing cue '+v.phase+' '+v.introBeat);return c;
}
const base={gameId:'test',phaseId:'one',round:1,rounds:5,capacity:2,players:roster(5),config:{audience:'family',storyMode:true},schedule:[0,1,1,1,0]};
test('deterministic exact hash plan, no digits in spoken renders, no duplicate audio',()=>{
 assert.deepEqual(plan,planForStudio(studio,{sourceRoot:new URL('.',import.meta.url).pathname}));
 assert.equal(new Set(plan.renders.map(r=>r.id)).size,plan.renders.length);
 for(const r of plan.renders){assert.equal(segmentId(r.text),r.id);assert.doesNotMatch(r.text,/\d/u);}
 for(const s of plan.segments){assert.equal(segmentId(s.text),s.id);assert.equal(segmentId(s.renderText),s.audioId);}
 assert.equal(speechText('Убежище рассчитано на 4 из 8 участников.'),'Убежище рассчитано на четверых из восьми участников.');
 assert.equal(speechText('В компании 4 участников. До 20 секунд.'),'В компании четыре участника. До двадцати секунд.');
 assert.equal(split('Произвольное незнакомое имя.'),null);
});
test('all 900 actual card disclosures through runtime narrator, no secret projection',()=>{
 for(const audience of ['family','adult'])for(const category of studio.cards)for(const card of category.cards){
  if(audience==='family'&&card.audience==='adult')continue;
  const shown={...card,categoryId:category.categoryId,revealed:true};
  const v={...base,config:{...base.config,audience},players:[{id:'p0',alive:true,revealed:[shown]}],phase:'reveal',speakerStage:'announcing',activeId:'p0',lastRevealed:{playerId:'p0',card:{...shown,spokenText:'ПРИВАТНЫЕ ДАННЫЕ'}}};
  const c=cue(v);assert(!c.spokenText.includes('ПРИВАТНЫЕ ДАННЫЕ'));
 }
 assert.equal(missing.size,0,[...missing].slice(0,5).join('\n'));
});
test('actual story world, secret/event choices/results, final challenge and rules across both modes',()=>{
 for(const audience of ['family','adult'])for(const scenario of studio.scenarios){
  const story=studio.stories.find(x=>x.id===scenario.id),definition=compileStory(story,studio.universal,studio.topology);
  for(let seed=1;seed<=16;seed++){
   const live=createLiveStory(scenario.id,seed,{definition,secret:true});
   const players=roster(4+seed%13),cat={id:scenario.id,title:scenario.title,description:scenario.descriptions[audience]};
   const v={...base,players,capacity:Math.floor(players.length/2),config:{audience,storyMode:true},scenario:setupStoryScenario(cat,players.length,live),story:storyWorld(live)};
   for(const introBeat of ['catastrophe','shelter','briefing'])cue({...v,phase:'intro',introBeat});
   for(const round of [1,2,4]){
    assert(prepareStoryBallot(live,round));const b=live.ballot;
    if(b.kind==='event')cue({...v,round,phase:'story-prepare',story:{...storyWorld(live),ballot:b}});
    cue({...v,round,phase:'story-vote',story:{...storyWorld(live),ballot:b}});
    storyResolve(live,round,()=>seed,{players});
    cue({...v,round,phase:'story-result',story:{...storyWorld(live),result:live.result}});
   }
   const ending=finishLiveStory(live);cue({...v,phase:'threat',scenario:{...v.scenario,finalChallenge:ending.question}});
   cue({...v,phase:'final',survivors:players.slice(0,v.capacity)});
  }
 }
 for(const audience of ['family','adult'])for(const count of [4,5,16])for(const pace of ['fast','standard'])for(const storyMode of [true,false])for(const anonymousVote of [true,false]){
  const config={audience,pace,storyMode,anonymousVote,secret:true,campVotes:true,specialMode:'mixed'};
  for(const guide of rulesGuidePages(config,count,studio))cue({...base,phase:'rules',config,players:roster(count),rulesGuide:guide});
 }
 if(missing.size)console.log('MISSING',missing.size,[...missing].slice(0,15));
 assert.equal(missing.size,0,[...missing].slice(0,5).join('\n'));
 console.log('exact runtime cues',cues);
});

test('classic generated rooms, risk lists and duration, both modes, five catastrophes',()=>{
 for(const audience of ['family','adult'])for(const scenario of studio.scenarios)for(let seed=1;seed<=24;seed++){
   const count=4+seed%13,g=classicScenario(count,seed,scenario.id,{audience,secret:true,risk:true,damage:true,studioScenario:scenario});
   const n=createNarrator({enabled:true,natural:true,cooldownMs:0,studioCatalog:studio,onCue:c=>check(c.spokenText)});
   const v={...base,players:roster(count),scenario:g.scenario,capacity:Math.floor(count/2),config:{audience,storyMode:false}};
   n.observe({...v,phase:'intro',phaseId:'s',introBeat:'shelter'});
   for(let round=1;round<=5;round++)n.observe({...v,phase:'round',phaseId:'r'+round,round,discoveries:g.stages.slice(0,round),hasVote:round>1,schedule:[0,1,1,1,2]});
   n.close();
 }
 assert.equal(missing.size,0,[...missing].slice(0,5).join('\n'));
 console.log('total runtime cues including classic',cues);
});
test('all enabled special cards, actual public room effect and vote/turn stages',()=>{
 for(const audience of ['family','adult']){
  const abilities=studio.extras.specialCards.find(x=>x.value.kind==='abilities').value.records.filter(x=>x.enabled&&(x.audience==='both'||x.audience===audience));
  for(const ability of abilities){
   const host=createNarrator({enabled:true,natural:true,cooldownMs:0,studioCatalog:studio,onCue:c=>check(c.spokenText)});
   const v={...base,phase:'discussion',config:{...base.config,audience},eligible:5,submitted:0};
   host.observe(v);host.observe({...v,lastAbility:{id:'special',kind:ability.effectId,round:1,title:ability.title}});
   assert.equal(host.snapshot().cue.cueKey,'bunker.ability.used');host.close();
  }
  for(const anonymousVote of [true,false])for(const phase of ['round','vote','runoff','elimination'])cue({...base,phase,round:2,hasVote:true,config:{...base.config,audience,anonymousVote},result:{eliminatedId:'p0',method:'draw',ballots:5}});
  for(const category of studio.cards.filter(x=>['profession','hobby','skill','inventory'].includes(x.categoryId))){
   const card=category.cards.find(x=>x.relatedTags?.includes('water')&&x.audience!=='adult');if(!card)continue;
   const shown={...card,categoryId:category.categoryId,revealed:true};cue({...base,config:{...base.config,audience},players:[{id:'p0',alive:true,revealed:[shown]}],phase:'reveal',speakerStage:'announcing',activeId:'p0',lastRevealed:{playerId:'p0',card:shown},story:{rooms:[{id:'c05-water-tanks',title:'Резервуары пресной воды',available:true,status:'available',capabilities:['water']}]}})
  }
 }
 assert.equal(missing.size,0,[...missing].slice(0,5).join('\n'));
 console.log('total runtime cues including specials',cues);
});
