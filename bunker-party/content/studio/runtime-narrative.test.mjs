import test from 'node:test';
import assert from 'node:assert/strict';
import {studioNarratorLines,studioAudioManifest} from './runtime-narrative.mjs';
import {createNarrator} from '../../ai-host.mjs';
import {rulesGuidePages} from '../../rules-guide.mjs';
import compiled from './compiled.json' with {type:'json'};
import {AUDIO_MANIFEST} from '../../public/audio-manifest.js';
const bank=(s,cue,mode)=>s.extras.narrator.find(x=>x.value.cue===cue&&x.value.audience===mode).value;
const phrase=(text,spokenText=text,placement='comment',conditions)=>({id:'edited',text,spokenText,placement,...(conditions?{conditions}:{})});
const base={gameId:'author-test',phaseId:'one',phase:'intro',introBeat:'catastrophe',config:{audience:'family'},scenario:{title:'Тестовая катастрофа',description:'Потухли звёзды.'},players:[]};
function cue(s,v=base,other={}){
 const n=createNarrator({enabled:true,natural:true,cooldownMs:0,studioCatalog:s,...other});
 n.observe(v);const c=n.snapshot().cue;n.close();return c;
}
test('edited bank replaces deleted lines in live narration, old fallback exact if studio absent',()=>{
 const s=structuredClone(compiled);
 const cueKey='bunker.intro.catastrophe';
 bank(s,cueKey,'family').records=[phrase('Новая реплика.','Но́вая речь.')];
 bank(s,cueKey,'adult').records=[phrase('Чёрт, всё пропало.')];
 const a=cue(s);assert.match(a.text,/Новая реплика/);assert.match(a.spokenText,/Но́вая речь/);
 assert.match(a.spokenText,/Потухли звёзды/);assert.doesNotMatch(a.spokenText,/Чёрт/);
 assert.match(cue(s,{...base,config:{audience:'adult'}}).spokenText,/Чёрт/);
 assert.doesNotMatch(cue(null).spokenText,/Но́вая речь/);
 assert.equal(studioNarratorLines(null,cueKey,'family'),null);
});
test('authored reveal intro preserves authoritative public value and separate speech, never copies spoofed hidden metadata',()=>{
 const s=structuredClone(compiled);
 bank(s,'bunker.reveal.card-open.profession','family').records=[phrase('Новый заголовок.','Но́вый заголо́вок.','intro')];
 const shown={id:'a',categoryId:'profession',text:'Врач · стаж 1 год',spokenText:'Врач. Стаж один год.',revealed:true};
 const v={...base,phase:'reveal',speakerStage:'announcing',activeId:'p1',round:1,players:[{id:'p1',alive:true,revealed:[shown]}],lastRevealed:{playerId:'p1',card:{...shown,spokenText:'СЕКРЕТ'}}};
 const c=cue(s,v,{completionDriven:true});
 assert.match(c.text,/Новый заголовок/);assert.match(c.text,/Врач · стаж 1 год/);
 assert.match(c.spokenText,/Но́вый заголо́вок/);assert.match(c.spokenText,/Врач. Стаж один год./);assert.doesNotMatch(c.spokenText,/СЕКРЕТ/);
 assert.equal(cue(s,{...v,players:[{id:'p1',alive:true,revealed:[]}]},{completionDriven:true}),null);
});
test('condition filtering and no deleted legacy fallback for empty eligible selection',()=>{
 const s=structuredClone(compiled),k='bunker.vote.open';
 bank(s,k,'family').records=[phrase('Тайный выбор.','Тайный выбор.','instruction',{anonymousVote:true})];
 assert.deepEqual(studioNarratorLines(s,k,'family',{anonymousVote:false}),[]);
 assert.equal(studioNarratorLines(s,k,'family',{anonymousVote:true}).length,1);
 const v={...base,phase:'vote',round:2,config:{audience:'family',anonymousVote:false}};
 assert.equal(cue(s,v).spokenText,'Голосование.');
 assert.match(cue(s,{...v,config:{audience:'family',anonymousVote:true}}).spokenText,/Тайный выбор/);
 assert.deepEqual(studioNarratorLines(s,'bunker.paused','family'),[]);
});
test('edited rules are actual public page and exact narration; classic fallback intact',()=>{
 const s=structuredClone(compiled),g=s.extras.rules[0].value;
 g.pages.find(x=>x.key==='vote').lead='Новая инструкция: {players} игроков, {voteSeconds} секунд.';
 g.pages.find(x=>x.key==='vote').leadVariants=[];
 const config={audience:'family',anonymousVote:false,pace:'fast'};
 const guide=rulesGuidePages(config,8,s).at(-1);assert.equal(guide.lead,'Новая инструкция: 8 игроков, 20 секунд.');
 assert.notEqual(rulesGuidePages(config,8).at(-1).lead,guide.lead);
 const c=cue(s,{...base,phase:'rules',rulesGuide:guide,config});
 assert.match(c.spokenText,/Новая инструкция: 8 игроков, 20 секунд/);
 for(const i of guide.items)assert(c.spokenText.includes(i.text));
 assert.equal(rulesGuidePages({...config,storyMode:true},8,s).length,5);
});
test('audio adapter only supplies active mapping, not binary paths or author metadata',()=>{
 const s=structuredClone(compiled);s.extras.audio[0].value.mapping.phaseMusic.lobby='mystery';
 const a=studioAudioManifest(s,AUDIO_MANIFEST);assert.equal(a.phaseMusic.lobby,'mystery');assert.equal(a.assets,undefined);
 assert.equal(studioAudioManifest(null,AUDIO_MANIFEST),AUDIO_MANIFEST);
});
