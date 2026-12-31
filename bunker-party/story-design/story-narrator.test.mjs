import test from 'node:test';
import assert from 'node:assert/strict';
import {createNarrator,voiceBankStaticLines} from '../ai-host.mjs';
import {familyTextAllowed} from '../audience.mjs';
import adult from './adult-narrator-bank.json' with {type:'json'};
import {sceneAudio,eventSfx} from '../public/audio-mixer.js';
function frame(phase,story,mode='family'){
 return {phase,phaseId:phase+'-1',gameId:'test-story',round:2,rounds:5,capacity:2,config:{audience:mode,storyMode:true},players:[{id:'p1',alive:true,revealed:[]}],story};
}
test('story director narrates only confirmed public situation and result in two modes',()=>{
 for(const mode of ['family','adult']){
  const n=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true});
  for(const [phase,story,key,contains] of [
   ['story-vote',{ballot:{kind:'secret'},rooms:[{id:'slot',title:'Закрытый сектор'}]},'bunker.story.secret','Выберите один'],
   ['story-result',{result:{kind:'secret',consequence:'Найдена запасная насосная.'}},'bunker.story.discovery','Найдена запасная насосная.'],
   ['story-prepare',{pending:{title:'Свет погас',description:'Нужен новый план снабжения.'}},'bunker.story.prepare','Нужен новый план снабжения.'],
   ['story-vote',{ballot:{kind:'event'},pending:{title:'Резерв иссяк'}},'bunker.story.choice','Выберите решение на телефоне.'],
   ['story-result',{result:{kind:'event',consequence:'Мастерская снова работает.'}},'bunker.story.consequence','Мастерская снова работает.'],
  ]){
   const f={...frame(phase,story,mode),round:key.endsWith('.secret')||key.endsWith('.discovery')?1:2,phaseId:phase+'-'+key};
   n.observe(f);
   const cue=n.snapshot().cue;assert.equal(cue.cueKey,key);assert(cue.spokenText.includes(contains));
   if(mode==='family')assert(familyTextAllowed(cue.spokenText));
   assert(n.completeCue(cue.id));
   n.observe(f);assert(!n.snapshot().cue||n.snapshot().cue.id===cue.id);
  }
  n.close();
 }
});
test('new adult bank has 32 groups of 20 distinct source phrases; registry includes them',()=>{
 const values=Object.values(adult);assert.equal(values.length,32);assert(values.every(list=>list.length===20));
 const all=values.flat();assert.equal(new Set(all).size,640);const registry=new Set(voiceBankStaticLines());
 for(const line of all){assert(line.length>=8&&line.length<=180);assert(!/[<>]/.test(line));assert(registry.has(line));}
});
test('story audio uses existing approved beds and one-shot cue only at phase change',()=>{
 const manifest={enabled:true,phaseMusic:{discussion:'discussion-watch',vote:'vote-countdown',round:'shelter-roster'}};
 const a=frame('story-prepare',{}),b=frame('story-vote',{ballot:{kind:'secret'}}),c=frame('story-result',{result:{kind:'secret'}});
 assert(sceneAudio(a,manifest).music.endsWith('discussion-watch.ogg'));assert(sceneAudio(a,manifest).conversation);
 assert(sceneAudio(b,manifest).music.endsWith('vote-countdown.ogg'));assert.equal(eventSfx(a,b),'vote');assert.equal(eventSfx(b,c),'door');assert.equal(eventSfx(c,c),null);
 assert.equal(eventSfx(b,frame('story-result',{result:{kind:'event'}})),'tally');
});
