import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {compileStory,createStory,eligibleEvents,offerEvent,openSecret,resolveEvent,offerContribution,finishStory,publicStoryView,capabilityTags} from './engine.mjs';
function load(name){
 const path=fileURLToPath(new URL(name,import.meta.url));
 return JSON.parse(readFileSync(path,'utf8'));
}
const ids=['05','13','23','26','28'];
const universe=load('story-universal.json');
const topology=load('topology.json');
const defs=Object.fromEntries(ids.map(id=>[id,compileStory(load('story-'+id+'.json'),universe,topology)]));
const publicRoom=(def,state,id)=>publicStoryView(def,state).rooms.find(r=>r.id===id);
const secretTags=(def,state)=>def.shelters.find(s=>s.id===state.shelterId).secretRooms.find(r=>r.id===state.secretRoomId)?.tags??[];

test('five disaster catalogs: all shelter/seed paths, deterministic rooms, secrets, three decisions and valid finale',()=>{
 let paths=0;
 for(const [id,def] of Object.entries(defs))for(const shelter of def.shelters)for(let seed=1;seed<=12;seed++){
  const initial=createStory(def,{seed,shelterId:shelter.id,maxEvents:3});
  assert.deepEqual(initial,createStory(def,{seed,shelterId:shelter.id,maxEvents:3}));
  const hidden=publicStoryView(def,initial);assert.equal(hidden.rooms.filter(r=>r.status==='locked').length,Math.min(2,shelter.secretRooms.length));
  assert(!JSON.stringify(hidden).includes('secretRoomId'));
  for(const secret of shelter.secretRooms)assert(!hidden.rooms.some(r=>r.id===secret.id||r.title===secret.title),secret.id);
  let state=initial;
  for(const stage of ['early','mid','late']){
   if(stage==='mid'){
    const before=state;state=openSecret(def,state);
    assert.deepEqual(state,openSecret(def,before));assert.throws(()=>openSecret(def,state));
    const known=publicStoryView(def,state);
    assert(known.rooms.filter(r=>r.status==='locked').every(r=>r.selectable===false));
    assert.equal(known.rooms.filter(r=>r.status==='locked').length,Math.max(0,Math.min(2,shelter.secretRooms.length)-1));
    if(state.secretRoomId){assert.equal(publicRoom(def,state,state.secretRoomId).status,'discovered');assert(secretTags(def,state).every(t=>state.tags.includes(t)));}
   }
   const before=state, offered=offerEvent(def,state,stage);
   assert.deepEqual(offered,offerEvent(def,state,stage));assert.equal(before.pending,null);
   assert.throws(()=>offerEvent(def,offered,stage));assert.throws(()=>finishStory(def,offered));
   const view=publicStoryView(def,offered);assert([2,3].includes(view.pending.options.length));
   if(view.pending.options.length===3)assert(view.pending.options.slice(0,2).every(o=>o.enabled)&&!view.pending.options[2].enabled);
   assert(view.pending.options.some(o=>o.enabled),'fallback option must exist');
   const optionIndex=view.pending.options[seed%2].enabled?seed%2:view.pending.options.findIndex(o=>o.enabled);
   state=resolveEvent(def,offered,view.pending.id,optionIndex);
   assert.equal(state.pending,null);assert.throws(()=>resolveEvent(def,state,view.pending.id,optionIndex));
   assert.throws(()=>offerEvent(def,state,stage));assert(!view.pending.options.some(o=>Object.hasOwn(o,'adds')));
   const selected=state.decisions.at(-1);assert(selected.adds.every(t=>state.tags.includes(t)));assert(selected.removes.every(t=>!state.tags.includes(t)));
  }
  assert.equal(state.decisions.length,3);assert.equal(new Set(state.decisions.map(d=>d.eventId)).size,3);
  assert.throws(()=>offerEvent(def,state,'late'));
  const finished=finishStory(def,state),shown=publicStoryView(def,finished);
  assert.deepEqual(finished,finishStory(def,state));assert(shown.finale.question.length>10);assert.throws(()=>finishStory(def,finished));
  const f=def.finales.find(x=>x.id===shown.finale.id),tags=new Set([...state.tags,...capabilityTags(state.tags)]);
  if(f)assert(f.requires.every(t=>tags.has(t))&&!f.excludes.some(t=>tags.has(t)),id);
  paths++;
 }
 assert.equal(paths,180);
});

test('actual ecosystem decision disables greenhouse and opens a different mid event and finale',()=>{
 const def=defs['23'];let first;
 for(let seed=1;seed<=100;seed++){const s=offerEvent(def,createStory(def,{seed,shelterId:'botanic-archive'}),'early');if(s.pending.eventId==='archive-root-channel'){first=s;break}}
 assert(first);
 const left=resolveEvent(def,first,first.pending.eventId,0),right=resolveEvent(def,first,first.pending.eventId,1);
 assert.equal(publicRoom(def,left,'greenhouse').status,'disabled');
 assert(publicStoryView(def,left).topology.dependencies.filter(l=>l.to==='greenhouse').every(l=>!l.available));
 assert(publicStoryView(def,right).topology.dependencies.filter(l=>l.to==='greenhouse').every(l=>l.available));
 assert.equal(publicRoom(def,right,'greenhouse').status,'available');
 const leftIds=eligibleEvents(def,left,'mid').map(e=>e.id),rightIds=eligibleEvents(def,right,'mid').map(e=>e.id);
 assert(leftIds.includes('archive-shade-food')&&!leftIds.includes('archive-duct-shift'));
 assert(rightIds.includes('archive-duct-shift')&&!rightIds.includes('archive-shade-food'));
 assert.equal(offerEvent(def,left,'mid').pending.eventId,'archive-shade-food');
 assert.equal(offerEvent(def,right,'mid').pending.eventId,'archive-duct-shift');
 assert.equal(finishStory(def,left).finale.id,'archive-no-greenhouse');
 assert.equal(finishStory(def,right).finale.id,'archive-food-future');
});

test('real secret tags unlock a conditional event, never a fake room or facility',()=>{
 for(const id of ['05','13','23','26','28']){
  const def=defs[id];let checked=0;
  for(const shelter of def.shelters){
   const initial=createStory(def,{seed:1,shelterId:shelter.id,maxEvents:3});
   const stages=['mid','late'],pre=new Set(stages.flatMap(stage=>eligibleEvents(def,initial,stage)).map(e=>e.id));
   for(let seed=1;seed<=25;seed++){
    const state=createStory(def,{seed,shelterId:shelter.id,maxEvents:3}),opened=openSecret(def,state),tags=secretTags(def,opened);
    const candidates=stages.flatMap(stage=>eligibleEvents(def,opened,stage)).filter(e=>e.requires.some(t=>tags.includes(t)));
    if(candidates.length){assert(candidates.every(e=>!pre.has(e.id)));checked++;}
   }
  }
  assert(checked>0,'Missing secret-event dependency in authored '+id);
 }
});

const option=(label,adds=[],removes=[],contribution)=>({label,cost:'Одна смена',consequence:'Зафиксирован результат',adds,removes,...(contribution?{contribution}:{})});
const contribution={cardTags:['repair'],resourceTags:['workshop'],categories:['inventory','skill','profession'],consumeInventory:true};
const fixture=compileStory({id:'fixture',title:'Проверка',shelters:[{id:'safe',title:'Укрытие',initialTags:['workshop'],rooms:[{id:'workshop',title:'Мастерская',description:'Рабочее место'}],secretRooms:[]}],events:[
 {id:'lock',title:'Дверь мастерской',description:'Закрыть или оставить?',stage:'early',requires:['workshop'],excludes:[],options:[option('Закрыть',[],['workshop']),option('Сохранить')]},
 {id:'restore',title:'Ремонт',description:'Можно помочь общей мастерской.',stage:'mid',requires:[],excludes:[],options:[option('Восстановить',['workshop'],[],contribution),option('Отложить')]},
 {id:'second',title:'Ещё работа',description:'Требуется ещё один вклад.',stage:'late',requires:[],excludes:[],options:[option('Применить предмет',[],[],{...contribution,resourceTags:[]}),option('Отложить')]}
],finales:[]});
function player(id,alive,cards){return {id,alive,revealed:cards}};
const item={id:'inventory-01',text:'Набор отвёрток',categoryId:'inventory',relatedTags:['repair'],revealed:true};
const skill={id:'skill-01',text:'Ремонтирует мебель',categoryId:'skill',relatedTags:['repair'],revealed:true};
const body={id:'body-01',text:'Рост 180 см',categoryId:'body',relatedTags:['repair'],revealed:true};
const hidden={id:'secret-card',text:'СКРЫТО',categoryId:'inventory',relatedTags:['repair'],revealed:false};
const ref=(card,playerId='p1')=>({playerId,cardId:card.id});
const publicView={players:[player('p1',true,[item,skill,body,hidden]),player('p2',false,[{...skill,id:'outside-skill'}])]};
function submit(s,card,actorId='p1',playerId='p1',view=publicView){return offerContribution(fixture,s,{eventId:s.pending.eventId,optionIndex:0,actorId,cardRef:ref(card,playerId),publicView:view});}
test('confirmed active public contribution restores room, consumes inventory once, no hidden info; fallback stays feasible',()=>{
 let s=offerEvent(fixture,createStory(fixture,{maxEvents:3}),'early');
 s=resolveEvent(fixture,s,'lock',0);assert.equal(publicRoom(fixture,s,'workshop').status,'disabled');assert(!publicStoryView(fixture,s).capabilities.includes('workshop'));
 s=offerEvent(fixture,s,'mid');
 assert.equal(publicStoryView(fixture,s).pending.options[0].enabled,false);
 assert.equal(publicStoryView(fixture,s).pending.options[1].enabled,true);
 assert.throws(()=>resolveEvent(fixture,s,'restore',0));
 assert.throws(()=>submit(s,item,'p2'));
 assert.throws(()=>submit(s,hidden));
 assert.throws(()=>submit(s,body)); // even with a fabricated matching tag
 assert.throws(()=>submit(s,{...skill,id:'outside-skill'},'p2','p2'));
 assert.throws(()=>submit(s,item,'p1','p1',{...publicView,me:{cards:[hidden]}}));
 const confirmed=submit(s,item);assert.equal(publicStoryView(fixture,confirmed).pending.options[0].enabled,true);
 assert.throws(()=>submit(confirmed,item));
 assert(!JSON.stringify(publicStoryView(fixture,confirmed)).includes('СКРЫТО'));
 assert.throws(()=>resolveEvent(fixture,confirmed,'restore',0,{publicView:{players:[player('p1',false,[item]) ]}}));
 const restored=resolveEvent(fixture,confirmed,'restore',0,{publicView,cardRefs:[ref(skill)]});
 assert.equal(publicRoom(fixture,restored,'workshop').status,'available');
 assert(publicStoryView(fixture,restored).capabilities.includes('workshop'));assert.deepEqual(restored.spentInventory,[item.id]);
 assert.equal(restored.decisions.at(-1).arguments[0].cardId,skill.id);
 const late=offerEvent(fixture,restored,'late');assert.throws(()=>submit(late,item));assert.equal(publicStoryView(fixture,late).pending.options[1].enabled,true);
 const lateResult=resolveEvent(fixture,late,'second',1);assert.deepEqual(lateResult.spentInventory,[item.id]);
 const declined=resolveEvent(fixture,confirmed,'restore',1);assert.deepEqual(declined.spentInventory,[]);assert.equal(publicRoom(fixture,declined,'workshop').status,'disabled');
 // If the actual shelter room remains, the same option is accessible without pledging a card.
 let intact=offerEvent(fixture,createStory(fixture,{maxEvents:3}),'early');intact=resolveEvent(fixture,intact,'lock',1);
 intact=offerEvent(fixture,intact,'mid');assert.equal(publicStoryView(fixture,intact).pending.options[0].source,'shelter');
 assert.deepEqual(resolveEvent(fixture,intact,'restore',0).spentInventory,[]);
});

test('no eligible authored event: fallback provides valid low-commitment choices, two-event cap; card arguments public only',()=>{
 const def=compileStory({id:'idle',title:'Тихий этап',shelters:[{id:'s',title:'Пустая секция',initialTags:[],rooms:[],secretRooms:[]}],events:[],finales:[]});
 let s=createStory(def);s=offerEvent(def,s,'early');assert.equal(s.pending.eventId,'fallback-early');
 assert.throws(()=>resolveEvent(def,s,'fallback-early',0,{publicView,cardRefs:[ref(hidden)]}));
 s=resolveEvent(def,s,'fallback-early',0,{publicView,cardRefs:[ref(item)]});assert.equal(s.decisions[0].arguments[0].text,item.text);
 s=offerEvent(def,s,'mid');s=resolveEvent(def,s,'fallback-mid',1);assert.throws(()=>offerEvent(def,s,'late'));assert.equal(finishStory(def,s).finale.id,'fallback-finale');
});

test('two sealed slots have a stable distinct hidden mapping; one choice unlocks a different actual story event',()=>{
 for(const id of ['05','13','23','26','28']){
  const def=defs[id];let proof=0;
  for(const shelter of def.shelters){
   if(shelter.secretRooms.length<2)continue;
   for(let seed=1;seed<=20;seed++){
    const s=createStory(def,{seed,shelterId:shelter.id,maxEvents:3}),pre=publicStoryView(def,s);
    assert.deepEqual(pre.rooms.filter(r=>r.status==='locked').map(r=>[r.slot,r.selectable]),[[0,true],[1,true]]);
    assert.throws(()=>openSecret(def,s,2));assert.throws(()=>openSecret(def,s,-1));
    const a=openSecret(def,s,0),b=openSecret(def,s,1);assert.notEqual(a.secretRoomId,b.secretRoomId);
    assert.deepEqual(a,openSecret(def,s,0));assert.deepEqual(b,openSecret(def,s,1));
    assert.throws(()=>openSecret(def,a,1));assert.throws(()=>openSecret(def,b,0));
    const roomA=publicRoom(def,a,a.secretRoomId),roomB=publicRoom(def,b,b.secretRoomId);
    assert.equal(roomA.status,'discovered');assert.equal(roomB.status,'discovered');
    assert(!publicStoryView(def,a).rooms.some(r=>r.id===b.secretRoomId));assert(!publicStoryView(def,b).rooms.some(r=>r.id===a.secretRoomId));
    const next=x=>['mid','late'].flatMap(stage=>eligibleEvents(def,x,stage)).filter(e=>e.requires.some(t=>secretTags(def,x).includes(t))).map(e=>e.id);
    const aa=next(a),bb=next(b);if(aa.length&&bb.length){assert(aa.some(e=>!bb.includes(e))&&bb.some(e=>!aa.includes(e)));proof++;}
   }
  }
  assert(proof>0,'Missing distinct secret next-event branches '+id);
 }
});

test('twenty authored gated alternatives are reachable, preserve two normal choices, and change a real story outcome',async()=>{
 const cap=load('card-capabilities.json');
 const {familyPack,adultPack}=await import('../audience.mjs');
 const {default:classic}=await import('../classic.json',{with:{type:'json'}});
 const {normalizedCatalogue}=await import('../content/card-definitions.mjs');
 const {storyCardTags}=await import('./live.mjs');
 const family=normalizedCatalogue(familyPack(classic)),adult=normalizedCatalogue(adultPack(classic));
 const all=new Map([family,adult].flatMap(pack=>pack.categories.flatMap(cat=>cat.cards.map(c=>[c.id,{...c,categoryId:cat.id}]))));
 const families=new Set(family.categories.flatMap(cat=>cat.cards.map(c=>c.id)));
 assert.equal(Object.keys(cap.cards).length,159);
 const allowed=new Set(['repair','cultivation','food','routes','communications','planning','medical','materials','power','water']);
 for(const [id,rec] of Object.entries(cap.cards)){
  const c=all.get(id);assert(c,id);assert.equal(c.text,rec.text,id);
  const full={...c,id:c.categoryId+':'+c.id,revealed:true};
  assert.deepEqual(storyCardTags(full),rec.tags,id);
  assert.deepEqual(storyCardTags({...full,text:'Недостоверное значение'}),[],id);
  assert(rec.tags.every(t=>allowed.has(t)),id);
 }
 let total=0,liveReachable=0,spent=0;
 for(const [sid,def] of Object.entries(defs)){
  const gated=def.events.filter(e=>e.options.length===3);
  assert.equal(gated.length,4,sid);
  const reachable=new Map(),live=new Map();
  const save=(state,isLive=false)=>{
   const e=def.events.find(x=>x.id===state.pending.eventId);
   if(e?.options.length===3){if(!reachable.has(e.id))reachable.set(e.id,state);if(isLive&&!live.has(e.id))live.set(e.id,state);}
  };
  outer:for(let seed=1;seed<=160;seed++)for(const shelter of def.shelters){
   const initial=createStory(def,{seed,shelterId:shelter.id,maxEvents:3});
   const starts=[initial,...Array.from({length:Math.min(2,shelter.secretRooms.length)},(_,slot)=>openSecret(def,initial,slot))];
   for(const start of starts){
    const early=offerEvent(def,start,'early');save(early,true);
    for(let i=0;i<2;i++){
     const a=resolveEvent(def,early,early.pending.eventId,i);
     const mid=offerEvent(def,a,'mid');save(mid);
     const lateDirect=offerEvent(def,a,'late');save(lateDirect,true);
     for(let j=0;j<2;j++){const b=resolveEvent(def,mid,mid.pending.eventId,j);save(offerEvent(def,b,'late'));}
    }
   }
   if(reachable.size===gated.length&&live.size===gated.filter(e=>e.stage!=='mid').length)break outer;
  }
  assert.equal(reachable.size,gated.length,sid+': '+gated.filter(e=>!reachable.has(e.id)).map(e=>e.id).join(','));
  for(const event of gated){
   const pending=reachable.get(event.id),spec=event.options[2].contribution,p=publicStoryView(def,pending).pending;
   assert(event.options.slice(0,2).every(o=>!o.contribution),event.id);
   assert(spec&&spec.resourceTags.length===0&&spec.cardTags.every(t=>allowed.has(t)),event.id);
   assert.deepEqual(p.options.map(o=>o.enabled),[true,true,false],event.id);
   assert.throws(()=>resolveEvent(def,pending,event.id,2),event.id);
   // Each alternate is reachable from a real family card, not an adult-only
   // joke, synthetic capability, or inferred trait; all tags are reviewed.
   const found=[...all].find(([id,c])=>families.has(id)&&spec.categories.includes(c.categoryId)&&cap.cards[id]?.tags.some(t=>spec.cardTags.includes(t)));
   assert(found,event.id+' has no matching family card');const [id,c]=found;
   const card={...c,id:c.categoryId+':'+id,revealed:true,relatedTags:cap.cards[id].tags};
   const projection={players:[{id:'p1',alive:true,revealed:[card]}]};
   const offer={eventId:event.id,optionIndex:2,actorId:'p1',cardRef:{playerId:'p1',cardId:card.id},publicView:projection};
   assert.throws(()=>offerContribution(def,pending,{...offer,actorId:'p2'}));
   assert.throws(()=>offerContribution(def,pending,{...offer,publicView:{players:[{id:'p1',alive:true,revealed:[]}]}}));
   const confirmed=offerContribution(def,pending,offer);
   assert.deepEqual(publicStoryView(def,confirmed).pending.options.map(o=>o.enabled),[true,true,true]);
   const third=resolveEvent(def,confirmed,event.id,2,{publicView:projection});
   const first=resolveEvent(def,pending,event.id,0),second=resolveEvent(def,pending,event.id,1);
   const tags=new Set(third.tags);
   assert(event.options[2].adds.every(t=>tags.has(t)));assert(event.options[2].removes.every(t=>!tags.has(t)));
   // A real decision delta is observable by the finale; it is not merely
   // an alternate label for either already available resolution.
   const final=finishStory(def,third).finale;
   assert.notEqual(final.id,finishStory(def,first).finale.id,event.id);
   assert.notEqual(final.id,finishStory(def,second).finale.id,event.id);
   const finale=def.finales.find(f=>f.id===final.id);
   assert(finale.requires.some(t=>event.options[2].adds.includes(t)&&!first.tags.includes(t)&&!second.tags.includes(t)),event.id);
   if(spec.consumeInventory){assert.deepEqual(third.spentInventory,[card.id]);spent++;}
   else assert.deepEqual(third.spentInventory,[]);
   assert.deepEqual(resolveEvent(def,confirmed,event.id,1,{publicView:projection}).spentInventory,[]);
   if(event.stage==='late'){assert(live.has(event.id),event.id+' not reachable in actual two-event flow');liveReachable++;}
   total++;
  }
 }
 assert.equal(total,20);assert.equal(liveReachable,15);assert.equal(spent,2);
});
test('three options may never force contribution into either ordinary fallback',()=>{
 const bad=cloneBad(name=>({label:name,cost:'Время',consequence:'План',adds:[],removes:[],contribution:{cardTags:['repair'],categories:['skill']}}));
 function cloneBad(make){return {id:'bad',title:'Проверка',shelters:[{id:'s',title:'Укрытие',initialTags:[],rooms:[],secretRooms:[]}],events:[{id:'e',title:'Тест',description:'Действия',stage:'early',requires:[],excludes:[],options:[option('План'),make('Вклад'),make('Ещё вклад')]}],finales:[]};}
 assert.throws(()=>compileStory(bad),/Два общих решения/);
});
