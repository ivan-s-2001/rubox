import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyGameAction,getPublicView,getPlayerView} from './rules.ts';
import {abilityMeta,allAbilityKinds} from './ability-catalog.ts';
import {familyPack,adultPack} from './audience.mjs';
import classic from './classic.json' with {type:'json'};
import compiled from './content/studio/compiled.json' with {type:'json'};
import {prepareSessionContent} from './content/studio/runtime-catalog.mjs';
const actor=(id)=>({role:id===null?'host':'player',id:id??'tv'});
const action=(g,id,type,extra={},now=1)=>applyGameAction(g,actor(id),{type,phaseId:g.phaseId,...extra},now);
function fixture(){
 const ids=['a','b','c','d','e'],pack={...familyPack(classic),scenarios:[{id:'05',title:'Тест',description:'Тест',shelter:'Убежище',threat:'Угроза'}]};
 let g=createGame({pack,playerIds:ids,seed:42,now:1,gameId:'audit',storyMode:false,stages:['a','b','c','d','e'],studioSpecial:{specialMode:'abilities',abilities:Object.fromEntries(allAbilityKinds.map(k=>[k,abilityMeta[k]])),goals:{}}});
 g.phase='discussion';g.round=4;g.ballot=1;g.introBeat=null;g.deadline=null;
 for(const p of g.players){p.abilities=[];p.ability=null;}
 const roster=ids.map(id=>({id,name:id}));return {g,roster};
}
function equip(g,id,kind){const p=g.players.find(x=>x.id===id);p.abilities=[{kind,used:false}];p.ability=p.abilities[0];}
function card(g,id,category){return g.players.find(x=>x.id===id).cards.find(c=>c.categoryId===category);}
test('round summary follows current owner and amended public value after special cards',()=>{
 let {g,roster}=fixture();
 const item=card(g,'b','inventory');item.revealed=true;g.roundCards.push({playerId:'b',card:{...item}});
 const health=card(g,'c','health');health.revealed=true;health.details={healthKind:'condition',condition:'Тестовая болезнь'};health.text='Тестовая болезнь';g.roundCards.push({playerId:'c',card:{...health}});
 equip(g,'a','stealInventoryChosen');equip(g,'d','healOtherIllness');
 for(const [id,kind,target,cardId,categoryId] of [['a','stealInventoryChosen','b',item.id,'inventory'],['d','healOtherIllness','c',health.id,'health']])
  g=action(g,id,'ability',{confirm:true,abilityId:kind,targetId:target,cardId,categoryId});
 const v=getPublicView(g,roster);
 const rows=v.roundCards.filter(r=>r.card.id===item.id);
 assert.equal(rows.length,1);assert.equal(rows[0].playerId,'a','summary must not show stolen baggage as still owned by former owner');
 const h=v.roundCards.find(r=>r.card.id===health.id);assert.equal(h.card.text,'Здоров','summary must show current health, not pre-heal stale value');
 assert.equal(v.players.find(p=>p.id==='a').revealed.find(c=>c.id===item.id).text,item.text);
});
test('story ballot generic public counters include surface camp and never disclose private choices',()=>{
 const ids=['a','b','c','d','e'],roster=ids.map(id=>({id,name:id}));
 const {pack,scenarioId,storyDefinition,studioSpecial}=prepareSessionContent({studio:compiled,config:{audience:'family',specialMode:'off',storyMode:true,secret:true},players:5,seed:42,scenarioId:'05'});
 let g=createGame({pack,playerIds:ids,seed:42,now:1,gameId:'story-audit',storyMode:true,secret:true,studioCards:true,storyDefinition,studioSpecial,scenarioId,campVotes:true});
 // Real story phase after one exterior expulsion and before the next vote.
 g.phase='discussion';g.introBeat=null;g.round=4;g.ballot=1;g.deadline=null;g.players[4].alive=false;
 g=action(g,null,'advance',{confirm:true});
 if(g.phase==='story-prepare')g=action(g,null,'advance',{confirm:true});
 assert.equal(g.phase,'story-vote');
 let v=getPublicView(g,roster);assert.equal(v.story.ballot.eligible,5);assert.equal(v.eligible,5,'shared public counter must agree with the actual story electorate');
 const option=v.story.ballot.options.find(o=>o.enabled);g=action(g,'e','story-vote',{targetId:option.id});
 v=getPublicView(g,roster);assert.equal(v.story.ballot.submitted,1);assert.equal(v.submitted,1);
 assert.equal(v.players.find(p=>p.id==='e').ready,true);assert(!v.players.some(p=>Object.hasOwn(p,'ballotTargetId')));
});
