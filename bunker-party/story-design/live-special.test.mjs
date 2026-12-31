import test from 'node:test';
import assert from 'node:assert/strict';
import {createLiveStory,storyWorld,projectStory,prepareStoryBallot,storyCast,storyResolve,storySpecialOptions,storySpecialPossible,applyStorySpecial} from './live.mjs';
import {compileStory,createStory,eligibleEvents,offerEvent,resolveEvent,applyStoryResource,publicStoryView} from './engine.mjs';
import {hash} from '../rules.ts';
import {allAbilityKinds,abilityMeta} from '../ability-catalog.ts';
import studioCompiled from '../content/studio/compiled.json' with {type:'json'};
import {studioSpecialProfile} from '../content/studio/runtime-catalog.mjs';
const storyFor=(id,shelter,secret=true)=>{for(let seed=0;seed<100;seed++){const s=createLiveStory(id,seed,{secret});if(storyWorld(s).shelterId===shelter)return s;}throw Error('Missing fixture shelter');};
test('real second secret sector: exact existing hidden slot, no identity in options, no third, disabled setting preserved',()=>{
 const s=storyFor('05','climate-collector'),before=projectStory(s,[]);
 assert.equal(before.rooms.filter(r=>r.status==='locked').length,2);
 assert.deepEqual(storySpecialOptions(s,'discoverRoomChosen'),[]);assert.throws(()=>applyStorySpecial(s,'discoverRoomChosen','secret-slot-1'));
 assert(prepareStoryBallot(s,1));assert.deepEqual(storySpecialOptions(s,'discoverRoomChosen'),[]);storyCast(s,'p','secret-slot-1');storyResolve(s,1,hash);
 const first=storyWorld(s).rooms.find(r=>r.secret);assert(first);
 const options=storySpecialOptions(s,'discoverRoomChosen');assert.deepEqual(options,[{cardId:'secret-slot-2',label:'Закрытый сектор 2'}]);
 assert.deepEqual(storySpecialOptions(s,'discoverRoomRandom'),options);
 assert(!JSON.stringify(options).includes(first.title));assert(!('secretFindings' in projectStory(s,[])));
 const event=applyStorySpecial(s,'discoverRoomRandom','secret-slot-2'),after=storyWorld(s);
 assert.equal(event.slotId,'secret-slot-2');assert.notEqual(event.roomId,first.id);assert(after.rooms.some(r=>r.id===event.roomId&&r.secret));assert.equal(after.rooms.filter(r=>r.secret).length,2);assert.equal(after.rooms.filter(r=>r.status==='locked').length,0);
 const old=s.state;assert.throws(()=>applyStorySpecial(s,'discoverRoomChosen','secret-slot-2'));assert.strictEqual(s.state,old);assert.deepEqual(storySpecialOptions(s,'discoverRoomRandom'),[]);
 const disabled=storyFor('05','climate-collector',false);assert(!prepareStoryBallot(disabled,1));assert.deepEqual(storySpecialOptions(disabled,'discoverRoomChosen'),[]);assert(!projectStory(disabled,[]).rooms.some(r=>r.status==='locked'));
});
test('bounded supply is tied to actual known room, zero and full reject, repair changes real map links',()=>{
 const s=storyFor('05','climate-collector');
 const initial=storyWorld(s),water=initial.supplies.find(x=>x.id==='water');
 assert(water);assert.equal(water.amount,2);assert.equal(water.max,3);assert.equal(water.available,true);
 assert(initial.rooms.some(r=>r.id===water.roomId));assert.deepEqual(storySpecialOptions(s,'supplyReplenishFood'),[]);
 applyStorySpecial(s,'supplyLoseWater','water');assert.equal(storyWorld(s).supplies.find(x=>x.id==='water').amount,1);
 applyStorySpecial(s,'supplyLoseWater','water');assert.equal(storyWorld(s).supplies.find(x=>x.id==='water').amount,0);assert(!s.state.tags.includes('stock-water'));
 const empty=s.state;assert.deepEqual(storySpecialOptions(s,'supplyLoseWater'),[]);assert.throws(()=>applyStorySpecial(s,'supplyLoseWater','water'));assert.strictEqual(s.state,empty);
 for(let i=0;i<3;i++)applyStorySpecial(s,'supplyReplenishWater','water');assert(s.state.tags.includes('stock-water'));
 assert.equal(storyWorld(s).supplies.find(x=>x.id==='water').amount,3);assert.deepEqual(storySpecialOptions(s,'supplyReplenishWater'),[]);
 const full=s.state;assert.throws(()=>applyStorySpecial(s,'supplyReplenishWater','water'));assert.strictEqual(s.state,full);
 assert(!storySpecialOptions(s,'repairWater').some(x=>x.cardId===water.roomId));
 const broken=applyStorySpecial(s,'breakWater',water.roomId),after=storyWorld(s);assert.equal(broken.available,false);assert.equal(after.rooms.find(r=>r.id===water.roomId).status,'disabled');assert.equal(after.supplies.find(x=>x.id==='water').available,false);
 assert(after.topology.passages.filter(l=>l.from===water.roomId||l.to===water.roomId).every(l=>!l.available));
 assert.deepEqual(storySpecialOptions(s,'supplyLoseWater'),[]);assert(storySpecialOptions(s,'repairWater').some(x=>x.cardId===water.roomId));
 assert.throws(()=>applyStorySpecial(s,'repairWater','not-a-room'));
 const repaired=applyStorySpecial(s,'repairWater',water.roomId);assert.equal(repaired.available,true);assert.equal(storyWorld(s).rooms.find(r=>r.id===water.roomId).status,'available');assert.equal(storyWorld(s).supplies.find(x=>x.id==='water').amount,3);
 assert(storySpecialOptions(s,'supplyLoseWater').length===1);
 assert(prepareStoryBallot(s,2));assert.deepEqual(storySpecialOptions(s,'breakWater'),[]);assert.throws(()=>applyStorySpecial(s,'breakWater',water.roomId));
});
test('supply tags are causal authored conditions; event effects sync actual numeric reserve',()=>{
 const def=compileStory({id:'supply-test',title:'Проверка запасов',shelters:[{id:'room',title:'Укрытие',initialTags:['water'],rooms:[{id:'water',title:'Резервуар',description:'Запас воды.'}],secretRooms:[]}],events:[{id:'collect',title:'Проверка',description:'Сохрани запас',stage:'early',requires:['stock-water'],excludes:[],shelterIds:[],options:[{label:'Использовать',cost:'Запас закончится.',consequence:'Вода использована.',adds:[],removes:['stock-water']},{label:'Сохранить',cost:'Нужен иной план.',consequence:'Запас сохранён.',adds:[],removes:[]}]}],finales:[{id:'end',question:'Что делать дальше?',requires:[]}]});
 const s=createStory(def,{resources:true});assert.equal(eligibleEvents(def,s,'early').length,1);
 const first=applyStoryResource(def,s,'supplies',{resource:'water',delta:-1},'water').state;
 const empty=applyStoryResource(def,first,'supplies',{resource:'water',delta:-1},'water').state;
 assert.equal(eligibleEvents(def,empty,'early').length,0);
 const refilled=applyStoryResource(def,empty,'supplies',{resource:'water',delta:1},'water').state;
 assert.equal(eligibleEvents(def,refilled,'early').length,1);
 const pending=offerEvent(def,refilled,'early'),resolved=resolveEvent(def,pending,'collect',0);
 assert.equal(publicStoryView(def,resolved).supplies[0].amount,0);assert(!resolved.tags.includes('stock-water'));
});
test('all registered shelter effects have a reachable real target on the shipped catalogue',()=>{
 const fixtures=[['05','climate-greenhouse','Food','food'],['05','climate-collector','Water','water'],['05','climate-wind','Power','power']];
 for(const [id,shelter,suffix,resource] of fixtures){
  const s=storyFor(id,shelter);
  const initial=storyWorld(s).supplies.find(r=>r.id===resource);assert(initial);
  assert(storySpecialOptions(s,'supplyLose'+suffix).some(o=>o.cardId===resource));
  applyStorySpecial(s,'supplyLose'+suffix,resource);assert.equal(storyWorld(s).supplies.find(r=>r.id===resource).amount,1);
  applyStorySpecial(s,'supplyReplenish'+suffix,resource);assert.equal(storyWorld(s).supplies.find(r=>r.id===resource).amount,2);
 }
 for(const [id,shelter,suffix] of [['05','climate-collector','Water'],['05','climate-wind','Power'],['05','climate-wind','Communications']]){
  const s=storyFor(id,shelter),target=storySpecialOptions(s,'break'+suffix)[0];assert(target);
  applyStorySpecial(s,'break'+suffix,target.cardId);assert.equal(storyWorld(s).rooms.find(r=>r.id===target.cardId).available,false);
  assert(storySpecialOptions(s,'repair'+suffix).some(o=>o.cardId===target.cardId));
  applyStorySpecial(s,'repair'+suffix,target.cardId);assert.equal(storyWorld(s).rooms.find(r=>r.id===target.cardId).available,true);
 }
});
test('phantom stock tags cannot be invented and broken physical sources prevent stock-based eligibility',()=>{
 const make=(initialTags,rooms)=>compileStory({id:'stock-boundary',title:'Проверка',shelters:[{id:'home',title:'Укрытие',initialTags,rooms,secretRooms:[]}],events:[
 {id:'phantom',stage:'early',title:'Проверка',description:'Договоритесь.',requires:[],options:[{label:'Пополнить',cost:'Нужны усилия.',consequence:'Попытка пополнения.',adds:['stock-food'],removes:[]},{label:'Иначе',cost:'Нужен план.',consequence:'Решение принято.',adds:[],removes:[]}]},
 {id:'food',stage:'late',title:'Запас еды',description:'Проверьте запас.',requires:['stock-food'],options:[{label:'Первый',cost:'Цена.',consequence:'Последствие.',adds:[],removes:[]},{label:'Второй',cost:'Цена.',consequence:'Последствие.',adds:[],removes:[]}]},
 {id:'water',stage:'late',title:'Запас воды',description:'Проверьте запас.',requires:['stock-water'],options:[{label:'Первый',cost:'Цена.',consequence:'Последствие.',adds:[],removes:[]},{label:'Второй',cost:'Цена.',consequence:'Последствие.',adds:[],removes:[]}]}
 ],finales:[{id:'end',question:'Что делать дальше?',requires:[]}]});
 const d=make([], [{id:'living',title:'Жилая секция'}]);
 const noStock=resolveEvent(d,offerEvent(d,createStory(d,{resources:true}),'early'),'phantom',0);
 assert(!noStock.tags.includes('stock-food'));assert.equal(publicStoryView(d,noStock).supplies.length,0);assert(!eligibleEvents(d,noStock,'late').some(e=>e.id==='food'));
 const w=make(['water'],[{id:'water',title:'Водохранилище'}]),s=createStory(w,{resources:true});
 assert(eligibleEvents(w,s,'late').some(e=>e.id==='water'));
 const broken=applyStoryResource(w,s,'roomBreak',{resource:'water'},'water').state;
 assert.equal(publicStoryView(w,broken).supplies[0].amount,2);assert.equal(publicStoryView(w,broken).supplies[0].available,false);
 assert(!eligibleEvents(w,broken,'late').some(e=>e.id==='water'));
 const repaired=applyStoryResource(w,broken,'roomRepair',{resource:'water'},'water').state;assert(eligibleEvents(w,repaired,'late').some(e=>e.id==='water'));
});

test('deal-time story effects are shelter-compatible and do not depend on selected hidden slots',()=>{
 const storyKinds=allAbilityKinds.filter(k=>['discoverSecret','supplies','roomRepair','roomBreak'].includes(abilityMeta[k].op));
 assert.equal(storyKinds.length,14);
 for(const id of ['05','13','23','26','28']){
  const perShelter=new Map();
  for(let seed=0;seed<150;seed++)for(const secret of [true,false]){
   const s=createLiveStory(id,seed,{secret}),world=storyWorld(s),key=world.shelterId+'|'+secret;
   const possible=storyKinds.filter(k=>storySpecialPossible(s,k));
   if(perShelter.has(key))assert.deepEqual(possible,perShelter.get(key),'selected seed must not change deal possibilities');
   else perShelter.set(key,possible);
   const deal=allAbilityKinds.filter(k=>abilityMeta[k].op!=='discover'&&(!storyKinds.includes(k)||possible.includes(k)));
   assert(deal.length>=32,id+' '+key+' minimum deck');
   if(!secret){assert(!possible.includes('discoverRoomChosen'));for(const op of possible)if(abilityMeta[op].op==='supplies')assert(world.supplies.some(x=>x.id===abilityMeta[op].params.resource));}
   else assert(possible.includes('discoverRoomChosen'));
  }
  assert.equal(perShelter.size,6,id+' three shelters with both secret settings');
 }
});

test('actual studio registered and generated profiles retain 32 viable effects for all shipped shelters and both audiences',()=>{
 const generated=structuredClone(studioCompiled);generated.extras.specialTemplates[0].value.mode='generated';
 const modes=[studioCompiled,generated],storyOps=new Set(['discoverSecret','supplies','roomRepair','roomBreak']);
 let minimum=Infinity;const all=new Set();
 for(const catalog of modes)for(const id of ['05','13','23','26','28'])for(let seed=0;seed<100;seed++)for(const secret of [true,false]){
  const story=createLiveStory(id,seed,{secret});all.add(storyWorld(story).shelterId+'|'+secret);
  for(const audience of ['family','adult']){
   const profile=studioSpecialProfile(catalog,audience,'mixed',{storyMode:true,secret,seed});
   if(profile.specialMode==='off')continue;
   const usable=Object.keys(profile.abilities).filter(k=>abilityMeta[k].op!=='discover'&&(!storyOps.has(abilityMeta[k].op)||storySpecialPossible(story,k)));
   minimum=Math.min(minimum,usable.length);assert(usable.length>=32,id+' '+storyWorld(story).shelterId+' '+audience+' '+secret);
  }
 }
 assert.equal(all.size,30);console.log('Minimum viable Studio special deck',minimum);
});
