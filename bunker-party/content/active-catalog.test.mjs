import test from 'node:test';
import assert from 'node:assert/strict';
import example from './extension.example.json' with {type:'json'};
import classic from '../classic.json' with {type:'json'};
import {compileExtension,validateActiveRecord,ACTIVE_EXTENSION,EMPTY_EXTENSION,publicContentArt,allowedAvatarSlots,publicContentAvatars} from './active-catalog.mjs';
import {lobby,view,dispatch,phaseIdFor} from '../session.mjs';
import {familyPack,adultPack,familyCardAllowed,scenarioIdsFor} from '../audience.mjs';
import {scenario} from '../scenario.mjs';
import {validatePack} from '../rules.ts';
import {step} from '../demo.mjs';
const ids=['profession','biology','body','health','hobby','phobia','personality','fact','inventory','skill'];
const expected=['05','13','23','26','28'];
const extension=compileExtension(example,{approveFamily:true});
function party(n,audience,seed,active=extension,id='flood-example'){
 let s=lobby('custom',active),clock=1000;
 function send(id,type,a={}){s=dispatch(s,id?{role:'player',id}:{role:'host',id:'tv'},{phaseId:phaseIdFor(s),type,...a},++clock);return s.game;}
 send(null,'settings',{value:{audience,rulesGuide:false,specialMode:'off'}});
 for(let i=1;i<=n;i++){send('p'+i,'join',{value:'Участник '+i});send('p'+i,'ready',{value:true});}
 send(null,'start',{seed,scenarioId:id});return {send,get g(){return s.game},get s(){return s},show:id=>view(s,id)};
}
test('default has exactly five catastrophes, no draft artwork, 10 categories and unchanged six original pools',()=>{
 assert.deepEqual(ACTIVE_EXTENSION,EMPTY_EXTENSION);const v=view(lobby());assert.deepEqual(v.scenarioOptions.sort(),expected);assert(!Object.hasOwn(v,'contentArt'));assert(!Object.hasOwn(v,'contentAvatars'));assert.equal(allowedAvatarSlots().length,16);
 for(const [audience,fn,count] of [['family',familyPack,60],['adult',adultPack,90]]){
  const pack=validatePack(fn(classic));assert.deepEqual(pack.categories.map(c=>c.id),ids);assert(pack.categories.every(c=>c.cards.length===count));
  if(audience==='family')for(const c of pack.categories)assert(c.cards.every(card=>familyCardAllowed(c.id,card)));
 }
 assert.throws(()=>scenario(5,42,'flood-example',{audience:'family'}),/Неизвестный сценарий/);
});
test('trusted local activation: explicit family review, checksum, real references and collision rejection',()=>{
 assert.throws(()=>compileExtension(example),/approve-family/);
 const changed=structuredClone(extension);changed.pack.cards[0].text='Подмена';assert.throws(()=>validateActiveRecord(changed),/изменились после проверки/);
 const collision=structuredClone(example);collision.catastrophes[0].id='05';assert.throws(()=>compileExtension(collision,{approveFamily:true}),/ID катастрофы/);
 const profanity=structuredClone(example);profanity.cards[0].text+=' Пиздец';assert.throws(()=>compileExtension(profanity,{approveFamily:true}),/неприемлемое/);
 const duplicate=structuredClone(example);duplicate.cards[0].id=classic.categories[0].cards[0].id;const candidate=compileExtension(duplicate,{approveFamily:true});assert.throws(()=>adultPack(classic,candidate),/ID карточки/);
 assert.deepEqual(validateActiveRecord(extension),extension);
});
test('sixth authored scenario: compatible shelter, stage privacy, proper modes and category metadata',()=>{
 for(const audience of ['family','adult']){
  assert.deepEqual(scenarioIdsFor(audience,extension).sort(),[...expected,'flood-example'].sort());
  const direct=scenario(5,42,'flood-example',{audience,risk:false,secret:false,damage:false},extension);
  assert(direct.stages.every(x=>!x.includes('Секретная комната')));assert.equal(direct.stages[2],'Угрозы — не обнаружены');
  const t=party(5,audience,42),initial=t.show();assert.equal(initial.scenario.title,'Большая вода');assert(!Object.hasOwn(initial.scenario,'shelterDescription'));
  const hiddenRoom=example.rooms[0].title, note=example.rooms[0].descriptions[audience],hazard=example.hazards[0].title,priv=example.cards[0].text;
  const registry=initial.contentArt;assert(registry['art-pump-station']);assert.equal(initial.scenarioCatalog['flood-example'].art,'art-pump-station');assert(registry['art-otter-idle']);assert(initial.contentAvatars['17'].states.idle.art==='art-otter-idle');
  assert(!JSON.stringify(initial).includes(hiddenRoom));assert(!JSON.stringify(initial).includes(note));assert(!JSON.stringify(initial).includes(hazard));assert(!JSON.stringify(initial).includes(priv));assert(!JSON.stringify(initial).includes('prompt'));
  step(t);assert(t.show().scenario.shelterDescription);step(t);step(t);
  assert(t.show().players.every(p=>p.revealed.length===0));
  assert(t.show('p1').me.cards.length===10);
  for(let i=0;i<350&&t.g.round<2;i++)step(t);
  assert.equal(t.g.round,2);assert(t.show().discoveryEntries.some(x=>x.text.includes(hiddenRoom)&&x.description===note));
 }
});
test('all 4–16 sizes and both modes complete with ten uniquely dealt categories in custom scenario',()=>{
 for(const audience of ['family','adult'])for(let n=4;n<=16;n++){
  const t=party(n,audience,n),p=t.g.players;assert(p.every(q=>q.cards.length===10));
  for(const id of ids){const drawn=p.map(q=>q.cards.find(c=>c.categoryId===id));assert.equal(new Set(drawn.map(c=>c.id)).size,n);assert(drawn.every(Boolean));}
  for(let i=0;i<350&&t.g.phase!=='final';i++)step(t);assert.equal(t.g.phase,'final');assert.equal(t.show().survivors.length,Math.floor(n/2));assert(t.show().players.every(x=>x.revealed.length===10));
 }
});
test('custom profession is actually dealt and its structured metadata is hidden from others until reveal',()=>{
 let found=false;for(let seed=0;seed<100&&!found;seed++){
  const t=party(16,'family',seed);const owner=t.g.players.find(p=>p.cards.some(c=>c.id==='profession:profession-pump-technician'));if(!owner)continue;found=true;
  const card=owner.cards.find(c=>c.id==='profession:profession-pump-technician');assert.equal(card.spokenText,'Техник насосных станций. Восемь лет стажа.');assert.equal(card.illustration,'art-filter');assert.deepEqual(card.details,{occupation:'Техник насосных станций',experienceYears:8});
  while(t.g.phase==='intro')step(t);
  assert(t.show(owner.id).me.cards.some(c=>c.id===card.id&&c.details.experienceYears===8));
  for(const other of t.g.players.filter(p=>p.id!==owner.id))assert(!JSON.stringify(t.show(other.id)).includes(card.id));assert(!JSON.stringify(t.show()).includes(card.id));
  for(let i=0;i<100&&!(t.g.phase==='reveal'&&t.g.activeId===owner.id&&t.g.speakerStage==='choose');i++)step(t);
  assert.equal(t.g.activeId,owner.id);t.send(owner.id,'reveal',{cardId:card.id});assert.deepEqual(t.show().lastRevealed.card.details,card.details);assert.equal(t.show().lastRevealed.card.illustration,'art-filter');
 }
 assert(found,'test never dealt custom profession');
});

test('approved custom avatars extend selectable slots without expanding player capacity',()=>{
 const avatars=publicContentAvatars(extension);assert.deepEqual(Object.keys(avatars),['17']);assert.equal(avatars['17'].states.mini.animation,'none');
 let s=lobby('avatars',extension);const send=(id,type,extra={})=>{s=dispatch(s,{role:'player',id},{phaseId:phaseIdFor(s),type,...extra});};
 send('p1','join',{value:'Первый',avatar:17});assert.equal(view(s).roster[0].avatar,17);
 assert.throws(()=>send('p2','join',{value:'Второй',avatar:17}),/свободный портрет/);
 send('p2','join',{value:'Второй',avatar:1});assert.throws(()=>send('p2','profile',{value:{name:'Второй',avatar:18}}),/свободный портрет/);
 send('p1','profile',{value:{name:'Первый',avatar:2}});send('p2','profile',{value:{name:'Второй',avatar:17}});assert.equal(view(s).roster[1].avatar,17);
 for(let i=3;i<=16;i++)send('p'+i,'join',{value:'Игрок '+i,avatar:i});
 assert.throws(()=>send('p17','join',{value:'Лишний',avatar:1}),/нет места/);assert.equal(view(s).roster.length,16);
 const tooMany=structuredClone(example);for(let i=0;i<16;i++){const a=structuredClone(tooMany.avatars[0]);a.id='extra-'+i;a.componentId='avatar-extra-'+i;for(const state of a.states){const art=structuredClone(tooMany.art.find(x=>x.id===state.art));art.id+='-'+i;art.componentId=a.componentId;state.art=art.id;tooMany.art.push(art);}tooMany.avatars.push(a);}
 assert.throws(()=>compileExtension(tooMany,{approveFamily:true}),/максимум 16/);
});
