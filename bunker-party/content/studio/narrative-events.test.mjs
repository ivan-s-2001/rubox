import test from 'node:test';
import assert from 'node:assert/strict';
import {createNarrator} from '../../ai-host.mjs';
import compiled from './compiled.json' with {type:'json'};
const base={gameId:'narrative-events',phase:'discussion',phaseId:'phase',round:2,rounds:5,players:[],config:{audience:'family',storyMode:true},hasVote:true,eligible:4,submitted:0};
const e=(i,kind,extra={})=>({id:'ev'+i,kind,round:2,...extra});
test('all five same-phase ability events are read in order once, without interrupting existing cue or readiness',()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,studioCatalog:compiled});
 n.observe(base);const first=n.snapshot().cue;
 const events=['healSelfInjury','removePhobiaSelf','grantSpecialSelf','cancelPendingSpecial','banVoteOther'].map((k,i)=>e(i,k));
 n.observe({...base,abilityEvents:events,lastAbility:events.at(-1)});
 n.observe({...base,abilityEvents:events,lastAbility:events.at(-1),submitted:4});
 assert.equal(n.snapshot().cue.id,first.id);n.completeCue(first.id);
 for(const a of events){const c=n.snapshot().cue;assert.equal(c.publicEventId,a.id);assert(n.completeCue(c.id));}
 assert.equal(n.snapshot().cue.cueKey,'bunker.discussion.ready');n.completeCue(n.snapshot().cue.id);
 n.observe({...base,abilityEvents:events,lastAbility:events.at(-1),submitted:4});assert.equal(n.snapshot().cue,null);n.close();
});
test('new round and story-result committed powers are narrated; public story fact is exact',()=>{
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,studioCatalog:compiled});
 let v={...base,phase:'round',phaseId:'round'};n.observe(v);n.completeCue(n.snapshot().cue.id);
 const a=e(1,'repairWater',{storyEffect:{roomId:'public-room',title:'Насосная',text:'Насосная снова работает.'}});
 n.observe({...v,abilityEvents:[a],lastAbility:a});assert.match(n.snapshot().cue.spokenText,/Насосная снова работает/);n.completeCue(n.snapshot().cue.id);
 v={...base,phase:'story-result',phaseId:'result',story:{result:{kind:'event',label:'Выбор группы',consequence:'Свет восстановлен.',rationale:'Голоса разделились поровну.'}},abilityEvents:[a]};
 n.observe(v);assert.match(n.snapshot().cue.spokenText,/Выбор группы.*Свет восстановлен.*Голоса разделились поровну/);n.completeCue(n.snapshot().cue.id);
 const b=e(2,'supplyLosePower',{storyEffect:{title:'Резерв энергии',text:'Резерв энергии: один из трёх условных запасов.'}});
 n.observe({...v,abilityEvents:[a,b],lastAbility:b});assert.match(n.snapshot().cue.spokenText,/Резерв энергии: один из трёх/);n.close();
});
test('private redacted effect selects generic bank and public reveal uses authoritative card only',()=>{
 const s=structuredClone(compiled);
 const bank=(cue,text)=>({value:{cue,audience:'family',activation:'active',records:[{id:cue,text,spokenText:text,placement:'comment'}]}});
 s.extras.narrator=s.extras.narrator.filter(x=>!(x.value.audience==='family'&&['bunker.ability.private-change','bunker.ability.reveal'].includes(x.value.cue)));
 s.extras.narrator.push(bank('bunker.ability.private-change','Архив закрыт.'),bank('bunker.ability.reveal','Папка открыта.'));
 const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0,studioCatalog:s});
 const card={id:'known',categoryId:'profession',revealed:true,text:'Врач',spokenText:'Врач'};
 const b={...base,players:[{id:'p1',revealed:[card],alive:true}]};n.observe(b);n.completeCue(n.snapshot().cue.id);
 const a=e(1,'privateChange',{effectKind:'privateChange',privateValue:'СЕКРЕТ',revealed:[{playerId:'p1',card:{...card,text:'СЕКРЕТ'}}]});
 n.observe({...b,abilityEvents:[a]});assert.match(n.snapshot().cue.spokenText,/Архив закрыт/);assert.doesNotMatch(n.snapshot().cue.spokenText,/Врач|СЕКРЕТ/);n.completeCue(n.snapshot().cue.id);
 const a2=e(2,'revealOwn',{effectKind:'reveal',revealed:[{playerId:'p1',card:{...card,text:'СЕКРЕТ'}},{playerId:'p1',card:{id:'hidden',text:'СЕКРЕТ',revealed:true}}]});
 n.observe({...b,abilityEvents:[a,a2]});assert.match(n.snapshot().cue.spokenText,/Врач.*Папка открыта/);assert.doesNotMatch(n.snapshot().cue.spokenText,/СЕКРЕТ/);n.close();
});
test('contextual speech relates only the publicly disclosed skill to an actually available room',()=>{
 const card={id:'a',categoryId:'skill',revealed:true,text:'Ремонт генераторов',spokenText:'Ремонт генераторов',relatedTags:['power']};
 const v={...base,phase:'reveal',phaseId:'open',speakerStage:'announcing',activeId:'p1',players:[{id:'p1',alive:true,revealed:[card]}],lastRevealed:{playerId:'p1',card},story:{rooms:[{id:'a',status:'locked',available:true,title:'СЕКРЕТ',capabilities:['energy']},{id:'b',status:'available',available:true,title:'Генераторная',capabilities:['energy']}]}};
 const n=createNarrator({enabled:true,natural:true,studioCatalog:compiled,completionDriven:true,cooldownMs:0});n.observe(v);
 assert.match(n.snapshot().cue.spokenText,/Генераторная/);assert.doesNotMatch(n.snapshot().cue.spokenText,/СЕКРЕТ/);
 n.observe({...v,phaseId:'speaking',speakerStage:'speaking'});assert.equal(n.snapshot().cue,null);n.close();
});
