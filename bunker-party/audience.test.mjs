import test from 'node:test';
import assert from 'node:assert/strict';
import {familyPack,adultPack,familyCardAllowed,familyScenarioIds,scenarioIdsFor,familyTextAllowed} from './audience.mjs';
import classic from './classic.json' with {type:'json'};
import {scenario} from './scenario.mjs';
import {validatePack,createGame} from './rules.ts';
import {lobby,view,dispatch} from './session.mjs';
import {table,step} from './demo.mjs';

test('Curated family cards exact text only, 360 reviewed cards; adult-only content separate',()=>{
 const family=familyPack(classic),adult=adultPack(classic);
 assert.equal(family.categories.reduce((n,c)=>n+c.cards.length,0),360);
 assert.deepEqual(family.categories.map(c=>c.cards.length),[60,60,60,60,60,60]);
 assert.equal(adult.categories.reduce((n,c)=>n+c.cards.length,0),540);
 for(const c of family.categories)for(const card of c.cards)assert(familyCardAllowed(c.id,card));
 assert(!familyCardAllowed('hobby',{id:'hobby-classic-18',text:'Домашнее пивоварение'}));
 assert(!familyCardAllowed('fact',{id:'fact-classic-01',text:'Подмена'}));
 assert(!familyCardAllowed('fact',{id:'fact-adult-04',text:'Любой текст'}));
 assert.throws(()=>familyPack({...classic,categories:classic.categories.map(c=>({...c,cards:c.cards.map(x=>({...x,text:'Не проверено'}))}))}));
});
test('Five reviewed family scenarios, no adult-only rooms, 4–16 players and many seeds',()=>{
 assert.equal(familyScenarioIds.length,5);assert.equal(scenarioIdsFor('adult').length,5);
 for(const id of familyScenarioIds)for(let n=4;n<=16;n++)for(const seed of [0,1,42,1009]){
  const s=scenario(n,seed,id,{audience:'family'});const text=JSON.stringify(s);
  assert.equal(s.scenario.id,id);assert(!text.includes('undefined'));assert.equal(s.stages.length,5);
  assert.doesNotMatch(text,/Арсенал|Комната для интимных игр|Пивоварня|Пульт защитных турелей|Разведывательные дроны|Склад оружия/iu);
 }
 for(let seed=0;seed<100;seed++)assert(familyScenarioIds.includes(scenario(16,seed,undefined,{audience:'family'}).scenario.id));
 assert.throws(()=>scenario(16,5,'01',{audience:'family'}));
 assert.throws(()=>scenario(16,5,'01',{audience:'adult'}));
 assert.equal(scenario(16,5,'23',{audience:'adult'}).scenario.id,'23');
});
test('Host lobby setting locked at game start, default family, adult mode explicit',()=>{
 const host={role:'host',id:'tv'},member={role:'player',id:'p1'};
 let s=lobby('a');assert.equal(s.config.audience,'family');assert.equal(view(s).scenarioOptions.length,5);
 const cmd=(actor,type,x={})=>dispatch(s,actor,{type,phaseId:view(s).phaseId,...x});
 assert.throws(()=>cmd(member,'settings',{value:{audience:'adult'}}));
 assert.throws(()=>cmd(host,'settings',{value:{audience:'other'}}));
 s=cmd(host,'settings',{value:{audience:'adult'}});assert.equal(view(s).scenarioOptions.length,5);
 s=cmd(member,'join',{value:'Пиздец'});
 assert.throws(()=>cmd(host,'settings',{value:{audience:'family'}}));
 const t=table(16,{audience:'family'},53,'05');assert.equal(t.show().config.audience,'family');
 assert.throws(()=>t.send(null,'settings',{value:{audience:'adult'}}));
 for(let k=0;k<350&&t.g.phase!=='final';k++)step(t);assert.equal(t.g.phase,'final');
 const a=table(16,{audience:'adult'},53,'23');assert.equal(a.show().config.audience,'adult');
 for(let k=0;k<350&&a.g.phase!=='final';k++)step(a);assert.equal(a.g.phase,'final');
});
test('Family name/advice filter catches obvious profanity but permits ordinary Russian words',()=>{
 for(const word of ['Пиздец','сука','БЛЯТЬ','Хуй','Иди нахуй','Секс','Порно','Ёб твою мать','Дерьмо','Fuck'])assert(!familyTextAllowed(word),word);
 for(const word of ['Ваня','Художник','Секстант','Педагог','Поделим воду и обязанности.','Хлеб и вода'])assert(familyTextAllowed(word),word);
 const t=table(5,{audience:'family'},42,'05');for(let k=0;k<350&&t.g.phase!=='threat';k++)step(t);assert.equal(t.g.phase,'threat');
 assert.throws(()=>t.send('p1','advice',{value:'Пиздец'}));
 t.send('p1','advice',{value:'Поможем друг другу.'});
});

test('exact five active catastrophe slots, both audiences and random seeds', ()=>{
 const classicIds=['05','13','23','26','28'];
 const neutral=validatePack(classic);
 assert.deepEqual(neutral.scenarios.map(x=>x.id).sort(),classicIds);
 for(const id of classicIds){const g=createGame({pack:{...neutral,scenarios:neutral.scenarios.filter(x=>x.id===id)},playerIds:['a','b','c','d'],seed:42,now:1000,gameId:id});assert.equal(g.scenario.id,id);assert(g.scenario.description&&g.scenario.shelter&&g.scenario.threat&&g.scenario.finalChallenge);}
 for(const audience of ['family','adult']){
  assert.deepEqual([...scenarioIdsFor(audience)].sort(),classicIds);
  {
   const expected=classicIds;
   const opts={audience};
   const snapshot=view({...lobby('catalogue'),config:{...lobby('catalogue').config,...opts}});assert.deepEqual([...snapshot.scenarioOptions].sort(),expected);assert(!Object.hasOwn(snapshot.config,'newYear'));assert(!Object.hasOwn(snapshot,'winterCatalog'));
   const s=lobby('catalogue');assert.throws(()=>dispatch(s,{role:'host',id:'tv'},{type:'settings',phaseId:view(s).phaseId,value:{newYear:true}}),/Неверная настройка/);assert.throws(()=>scenario(16,123,undefined,{...opts,newYear:true}),/Неверная настройка/);
   const reached=new Set();
   for(let seed=0;seed<500;seed++)reached.add(scenario(4+seed%13,seed,undefined,opts).scenario.id);
   assert.deepEqual([...reached].sort(),expected);
   const candidates=[...Array.from({length:30},(_,i)=>String(i+1).padStart(2,'0')),...Array.from({length:8},(_,i)=>'ny0'+(i+1))];
   for(const id of candidates){
    if(!expected.includes(id)){assert.throws(()=>scenario(16,123,id,opts),undefined,id);continue;}
    for(const n of [4,5,16])for(const mask of [0,1,2,3,4,5,6,7]){
     const disabledSecret=!(mask&1),disabledRisk=!(mask&2),disabledDamage=!(mask&4);
     const result=scenario(n,42,id,{...opts,secret:!disabledSecret,risk:!disabledRisk,damage:!disabledDamage});
     assert.equal(result.scenario.id,id);
     assert.equal(result.stages.length,5);
     assert(!JSON.stringify(result).includes('undefined'));
     if(disabledSecret)assert(result.stages.every(x=>!x.startsWith('Секретная комната')));
     if(disabledRisk)assert.equal(result.stages[2],'Угрозы — не обнаружены');
     if(disabledDamage)assert(result.stages.every(x=>!x.includes('(требуется ремонт)')));
    }
   }
  }
 }
});
