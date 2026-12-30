import test from 'node:test';
import assert from 'node:assert/strict';
import {loadStudioPack,createActiveStudioRecord} from './catalog.mjs';
import {sixth} from './test-fixture.mjs';
import {lobby,dispatch,view} from '../../session.mjs';
import {EMPTY_EXTENSION} from '../active-catalog.mjs';
const host={role:'host',id:'leader'},human=id=>({role:'player',id});
const baseline=await loadStudioPack();
const draft=sixth(structuredClone(baseline));
draft.files['manifest.json'].catastrophes=draft.files['manifest.json'].catastrophes.filter(s=>s.id!=='05');
for(const p of Object.keys(draft.files))if(p.startsWith('catastrophes/05/'))delete draft.files[p];
const jobs=draft.files['cards/profession.json'];
const removed=jobs.cards[0].id;
jobs.cards=jobs.cards.filter(c=>c.audience==='both').slice(1,16);
jobs.cards.push({id:'studio-new-job',audience:'both',text:'Мастер радиосвязи · стаж 7 лет',spokenText:'Мастер радиосвязи. Стаж — семь лет.',details:{occupation:'Мастер радиосвязи',experienceYears:7},relatedTags:['communications']});
const abilities=draft.files['special-cards/abilities.json'];
const eliminatedAbility=abilities.records.find(x=>x.effectId==='revealOwn');
eliminatedAbility.enabled=false;
const ability=abilities.records.find(x=>x.effectId==='revealOther');
ability.title='Проверка автора';ability.description='Выберите участника и закрытую категорию. Она станет видна всем.';ability.effectText='Комиссия открыла новую запись.';
const studio=createActiveStudioRecord(draft,{approveFamily:true}).compiled;
function fixture(n,config={},catalog=studio){
 let s=lobby('studio-runtime-test',EMPTY_EXTENSION,catalog),now=1000;
 const ids=Array.from({length:n},(_,i)=>'p'+i);
 const send=(actor,type,x={})=>{s=dispatch(s,actor,{type,phaseId:view(s).phaseId,...x},now);return view(s);};
 ids.forEach((id,i)=>send(human(id),'join',{avatar:i+1,value:'Участник '+(i+1)}));
 send(host,'settings',{value:{rulesGuide:false,specialMode:'off',...config}});
 ids.forEach(id=>send(human(id),'ready',{value:true}));
 return {ids,send,get state(){return s;},view:(id)=>view(s,id)};
}
test('active studio replaces deck + story; deleted scenario not selectable, authored card only own/public after reveal',()=>{
 const f=fixture(16);assert.equal(f.view().scenarioOptions.includes('05'),false);assert(f.view().scenarioOptions.includes('test-new'));
 assert.throws(()=>f.send(host,'start',{scenarioId:'05',seed:123}),/отсутствует/);
 f.send(host,'start',{scenarioId:'test-new',seed:123});
 let v=f.view();assert.equal(v.scenario.title,'Испытание связи');assert.equal(v.scenario.description,'Связь исчезла. Укрытие помогает договориться.');assert.equal(v.story,null);
 assert(!JSON.stringify(v).includes('test-archive'));assert(!JSON.stringify(v).includes('studio-new-job'));
 f.send(host,'advance');v=f.view();assert.equal(v.story.shelterId,'test-new-bunker');assert(v.story.rooms.some(r=>r.id==='test-radio'));assert(!JSON.stringify(v).includes('test-archive'));
 f.send(host,'advance');const cards=f.ids.map(id=>f.view(id).me.cards.find(c=>c.categoryId==='profession'));
 assert.equal(cards.length,16);assert(!cards.some(c=>c.id.endsWith(removed)));const owner=f.ids[cards.findIndex(c=>c.id.endsWith('studio-new-job'))];assert(owner);
 assert(!f.view().players.some(p=>p.revealed.some(c=>c.id.endsWith('studio-new-job'))));
 f.send(host,'advance');f.send(host,'advance');
 while(f.view().phase==='reveal'){
  v=f.view();const p=f.view(v.activeId).me;
  if(v.speakerStage==='choose')f.send(human(v.activeId),'reveal',{cardId:p.cards.find(c=>c.categoryId==='profession').id});
  else f.send(human(v.activeId),'done');
 }
 assert(f.view().players.find(p=>p.id===owner).revealed.some(c=>c.id.endsWith('studio-new-job')&&c.relatedTags.includes('communications')));
 f.send(host,'advance',{confirm:true});assert.equal(f.view().phase,'story-vote');
 const selected=f.view().story.ballot.options[0].id;for(const id of f.ids)f.send(human(id),'story-vote',{targetId:selected});
 assert(f.view().story.secretOpened);f.send(host,'advance');
 while(f.view().phase!=='discussion'){
  v=f.view();if(v.phase==='round')f.send(host,'advance');
  else if(v.speakerStage==='choose')f.send(human(v.activeId),'reveal',{cardId:f.view(v.activeId).me.cards.find(c=>!c.revealed).id});
  else f.send(human(v.activeId),'done');
 }
 f.send(host,'advance',{confirm:true});assert.equal(f.view().story.pending.id,'test-event-early');assert.equal(f.view().story.pending.title,'Проверка связи');
 const resultOption=f.view().story.ballot.options[0].id;for(const id of f.ids)f.send(human(id),'story-vote',{targetId:resultOption});
 assert.equal(f.view().story.result.consequence,'Группа согласовала новый порядок.');
 assert(!JSON.stringify(f.view()).includes('compiled'));assert(!JSON.stringify(f.view()).includes('test-event-late'));assert(!JSON.stringify(f.view()).includes('test-final'));
});
test('classic fallback uses authored built-in metadata, excludes custom and removed scenarios',()=>{
 const f=fixture(4,{storyMode:false});
 assert(!f.view().scenarioOptions.includes('test-new'));assert(!f.view().scenarioOptions.includes('05'));
 assert.throws(()=>f.send(host,'start',{scenarioId:'test-new'}),/только в сюжетном/);
 f.send(host,'start',{scenarioId:'13',seed:123});assert.equal(f.view().story,null);assert.equal(f.view().scenario.description,studio.scenarios.find(s=>s.id==='13').descriptions.family);
});
test('studio registered effects only: disabled never dealt, authored display metadata/goal modes apply',()=>{
 let actual=null;
 for(let seed=0;seed<10&&!actual;seed++){
  const f=fixture(16,{specialMode:'abilities'});
  f.send(host,'start',{scenarioId:'test-new',seed});f.send(host,'advance');f.send(host,'advance');
  const hands=f.ids.flatMap(id=>f.view(id).me.abilities.map(a=>({id,...a})));
  assert.equal(hands.length,32);assert(!hands.some(a=>a.kind==='revealOwn'));
  const k=hands.find(a=>a.kind==='revealOther');if(k){
   assert.equal(k.title,'Проверка автора');
   const owner=f.ids.find(id=>f.view(id).me.abilities.some(a=>a.kind==='revealOther'));
   f.send(host,'advance');f.send(host,'advance');
   while(f.view().phase==='reveal'){
    const v=f.view(),p=f.view(v.activeId).me;
    if(v.speakerStage==='choose')f.send(human(v.activeId),'reveal',{cardId:p.cards.find(c=>c.categoryId==='profession').id});
    else f.send(human(v.activeId),'done');
   }
   const power=f.view(owner).me.abilities.find(a=>a.kind==='revealOther');
   assert(power.canUse);const option=power.options[0];f.send(human(owner),'ability',{abilityId:power.id,targetId:option.targetId,categoryId:option.categoryId,confirm:true});
   const event=f.view().lastAbility;assert.equal(event.title,'Проверка автора');assert.equal(event.text,'Комиссия открыла новую запись.');actual=k;
  }
 }
 assert(actual);
 const off=structuredClone(studio);off.extras.specialCards.find(x=>x.value.kind==='abilities').value.mode='off';
 const f=fixture(4,{specialMode:'mixed'},off);assert.equal(f.view().config.specialMode,'off');
 f.send(host,'start',{scenarioId:'test-new',seed:42});f.send(host,'advance');f.send(host,'advance');assert.equal(f.view(f.ids[0]).me.abilities.length,0);
});

test('studio goal descriptions use trusted metadata and remain private until finale',()=>{
 const custom=structuredClone(studio),goals=custom.extras.specialCards.find(x=>x.value.kind==='goals').value;
 for(const g of goals.records){g.enabled=g.effectId==='together';if(g.enabled){g.title='Союз автора';g.descriptionTemplate='Цель: попасть вместе с {targetName}.';}}
 const f=fixture(4,{specialMode:'mixed'},custom);f.send(host,'start',{scenarioId:'test-new',seed:42});f.send(host,'advance');f.send(host,'advance');
 const owners=f.ids.filter(id=>f.view(id).me.goal);assert(owners.length>0);
 for(const id of owners){const own=f.view(id).me.goal;assert.equal(own.title,'Союз автора');assert.equal(own.description,'Цель: попасть вместе с '+f.view().players.find(p=>p.id===own.targetId).name+'.');}
 assert(!JSON.stringify(f.view()).includes('Союз автора'));
});
test('random starts draw only active studio IDs; no old extension or removed scenario reappears',()=>{
 const reached=new Set();
 for(let seed=0;seed<30;seed++){
  const f=fixture(4);f.send(host,'start',{seed});const id=f.view().scenario.id;
  assert(studio.scenarios.some(s=>s.id===id));assert.notEqual(id,'05');reached.add(id);
 }
 assert.equal(reached.size,studio.scenarios.length);
});
test('same scenario ID in two separately activated catalogs never shares private story definition',()=>{
 const first=fixture(4),other=structuredClone(studio);
 other.stories.find(s=>s.id==='test-new').shelters[0].title='Другой радиоузел';
 other.stories.find(s=>s.id==='test-new').shelters[0].rooms[0].title='Другой жилой сектор';
 const second=fixture(4,{},other);
 first.send(host,'start',{scenarioId:'test-new',seed:42});second.send(host,'start',{scenarioId:'test-new',seed:42});
 first.send(host,'advance');second.send(host,'advance');
 assert.equal(first.view().story.shelterTitle,'Радиоузел');
 assert.equal(second.view().story.shelterTitle,'Другой радиоузел');
 assert(first.view().story.rooms.some(r=>r.title==='Жилая секция'));
 assert(second.view().story.rooms.some(r=>r.title==='Другой жилой сектор'));
});
