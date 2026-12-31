import test from 'node:test';
import assert from 'node:assert/strict';
import {compileStory,createStory,offerEvent,offerContribution,resolveEvent,publicStoryView} from './engine.mjs';
// Authored catalog has no contribution options yet. This synthetic contract
// fixture proves the optional engine mechanic only, not a feature in live UI.
const contribution={cardTags:['repair'],resourceTags:[],categories:['inventory'],consumeInventory:true};
const option=(label,spec)=>({label,cost:'Одна смена',consequence:'Зафиксирован результат',adds:[],removes:[],...(spec?{contribution:spec}:{})});
const def=compileStory({id:'personas-conflicts',title:'Проверка',shelters:[{id:'room',title:'Укрытие',initialTags:['workshop'],rooms:[{id:'workshop',title:'Мастерская',description:'Рабочее место'}],secretRooms:[]}],events:[
 {id:'one',title:'Первая работа',description:'Можно помочь общей мастерской.',stage:'early',requires:[],excludes:[],options:[option('Предмет',contribution),option('Отложить')]},
 {id:'two',title:'Вторая работа',description:'Нужен ещё расходник.',stage:'mid',requires:[],excludes:[],options:[option('Предмет',contribution),option('Отложить')]}
],finales:[]});
const card={id:'inventory-01',text:'Набор деталей',categoryId:'inventory',relatedTags:['repair'],revealed:true};
const pub=(holder='p1',alive=true,visible=true)=>({players:[{id:'p1',alive:holder==='p1'?alive:true,revealed:holder==='p1'&&visible?[card]:[]},{id:'p2',alive:holder==='p2'?alive:true,revealed:holder==='p2'&&visible?[card]:[]}]});
test('private/foreign/stale contribution denied; ownership changed by intervening ability cannot consume; same inventory ID cannot spend twice',()=>{
 let s=offerEvent(def,createStory(def,{seed:7}),'early');
 const pledge=(actor,view,who='p1')=>offerContribution(def,s,{eventId:s.pending.eventId,optionIndex:0,actorId:actor,cardRef:{playerId:who,cardId:card.id},publicView:view});
 assert.equal(publicStoryView(def,s).pending.options[0].enabled,false);
 assert.throws(()=>pledge('p2',pub()),/владелец/);
 assert.throws(()=>pledge('p1',pub('p1',true,false)),/не открыта/);
 assert.throws(()=>pledge('p1',{...pub(),me:{cards:[card]}}),/публичное/);
 const confirmed=pledge('p1',pub());
 assert.equal(publicStoryView(def,confirmed).pending.options[0].enabled,true);
 assert.throws(()=>resolveEvent(def,confirmed,'one',0,{publicView:pub('p2')}),/не открыта/);
 assert.throws(()=>resolveEvent(def,confirmed,'one',0,{publicView:pub('p1',false)}),/активный/);
 assert.deepEqual(confirmed.spentInventory,[]);
 s=resolveEvent(def,confirmed,'one',0,{publicView:pub()});
 assert.deepEqual(s.spentInventory,[card.id]);
 assert.throws(()=>resolveEvent(def,s,'one',0,{publicView:pub()}),/не ожидает/);
 s=offerEvent(def,s,'mid');
 assert.throws(()=>pledge('p1',pub()),/уже использован/);
 assert.throws(()=>pledge('p2',pub('p2'),'p2'),/уже использован/);
 assert.equal(publicStoryView(def,s).pending.options[0].enabled,false);
 s=resolveEvent(def,s,'two',1,{publicView:pub()});
 assert.deepEqual(s.spentInventory,[card.id]);
});
