import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import content from './adult-content.json' with {type:'json'};
import classic from './classic.json' with {type:'json'};
import oldScenarios from './sc.json' with {type:'json'};
import familyScenarios from './family-scenarios.json' with {type:'json'};
import {adultContentCards,adultScenarioVariants,mergeAdultCards} from './adult-content.mjs';
import {familyPack,adultPack,familyCardAllowed,scenarioIdsFor} from './audience.mjs';
import {createGame,validatePack} from './rules.ts';
import {scenario} from './scenario.mjs';
import {table,run} from './demo.mjs';
const adultId=x=>/-adult-v[23]-/.test(x.id);
const allNew=Object.values(adultContentCards).flat();
const newTexts=new Set(allNew.map(c=>c.text));

test('169 original adult-only cards, globally unique IDs, all six categories, no family collisions',()=>{
  assert.equal(content.schema,'rubox-bunker-adult-content');
  assert.equal(content.version,1);
  assert.deepEqual(Object.keys(adultContentCards),classic.categories.map(c=>c.id));
  assert.deepEqual(Object.values(adultContentCards).map(c=>c.length),[30,30,28,27,29,25]);
  assert.equal(allNew.length,169);
  assert.equal(new Set(allNew.map(c=>c.id)).size,169);
  assert.equal(newTexts.size,169);
  for(const [category,cards] of Object.entries(adultContentCards)){
    for(const card of cards){
      assert.match(card.id,new RegExp('^'+category+'-adult-v[23]-\\d{2}$'));
      assert(card.text.length>0&&card.text.length<=54);
      assert(!familyCardAllowed(category,card));
      assert(!familyCardAllowed(category,{...card,id:'fact-classic-01'}));
    }
  }
  const family=validatePack(familyPack(classic)),adult=validatePack(adultPack(classic));
  assert.equal(family.categories.reduce((n,c)=>n+c.cards.length,0),360);
  assert.equal(adult.categories.reduce((n,c)=>n+c.cards.length,0),540);
  assert.equal(adult.categories.flatMap(c=>c.cards).filter(adultId).length,169);
  for(const c of family.categories){
    assert(c.cards.length>=16);
    assert(c.cards.every(card=>familyCardAllowed(c.id,card)&&!adultId(card)&&!newTexts.has(card.text)));
  }
  assert(adult.categories.every(c=>c.cards.length>=16));
});

test('same IDs, art and duration; 10 adult descriptions, 14 family scenes pristine, all 4–16 sizes',()=>{
  assert.equal(Object.keys(adultScenarioVariants).length,10);
  assert.equal(scenarioIdsFor('adult').length,30);
  assert.equal(scenarioIdsFor('family').length,14);
  let count=0;
  for(const original of oldScenarios)for(let n=4;n<=16;n++)for(const seed of [0,42,1009]){
    const v=scenario(n,seed,original.id,{audience:'adult'});
    const variant=adultScenarioVariants[original.id];
    assert.equal(v.scenario.id,original.id);
    assert.equal(v.scenario.title,original.title);
    assert.equal(v.scenario.description,variant?.intro||original.intro);
    assert(!JSON.stringify(v).includes('undefined'));
    assert.equal(v.stages.length,5);
    assert.deepEqual(v,scenario(n,seed,original.id,{audience:'adult'}));
    if(variant){assert(variant.intro.length<=680);assert(variant.secret_rooms.every(s=>s.length<=46));}
    count++;
  }
  assert.equal(count,1170);
  for(const original of familyScenarios)for(let n=4;n<=16;n++)for(const seed of [0,42,1009]){
    const v=scenario(n,seed,original.id,{audience:'family'});
    assert.equal(v.scenario.description,original.intro);
    const variant=adultScenarioVariants[original.id];
    if(variant){assert.notEqual(v.scenario.description,variant.intro);}
    assert(!JSON.stringify(v).includes('undefined'));
  }
  for(const id of Object.keys(adultScenarioVariants))if(!scenarioIdsFor('family').includes(id))assert.throws(()=>scenario(16,123,id,{audience:'family'}));
});

test('real deterministic dealing 4–16 x 48 seeds, coverage and family separation; full 5/16-player cycles',()=>{
  const counts=[],reached=new Set();
  for(let size=4;size<=16;size++)for(let seed=0;seed<48;seed++){
    const playerIds=Array.from({length:size},(_,i)=>'p'+i);
    for(const audience of ['family','adult']){
      const pack=audience==='family'?familyPack(classic):adultPack(classic);
      const game=createGame({pack,playerIds,seed,now:1000,gameId:'test'});
      assert.equal(game.players.length,size);
      for(const cat of pack.categories){
        const dealt=game.players.map(p=>p.cards.find(c=>c.categoryId===cat.id));
        assert(dealt.every(Boolean));
        assert.equal(new Set(dealt.map(c=>c.id)).size,size);
      }
      const adultCards=game.players.flatMap(p=>p.cards).filter(adultId);
      if(audience==='family')assert.equal(adultCards.length,0);
      else {
        const ids=adultCards.map(c=>c.id.split(':').at(-1));
        ids.forEach(id=>reached.add(id));
        if(size===16)counts.push(ids.length);
      }
    }
  }
  assert.equal(reached.size,169);
  assert(Math.min(...counts)>12);
  console.log('16 players: min/max/mean fresh adult cards:',Math.min(...counts),Math.max(...counts),(counts.reduce((a,b)=>a+b)/counts.length).toFixed(1));
  for(const count of [5,16])for(const audience of ['family','adult']){
    const t=table(count,{audience},42,audience==='adult'?'04':'03');
    const result=run(t);
    assert.equal(result.phase,'final');
    assert.equal(result.survivors.length,Math.floor(count/2));
  }
});

test('all adult cards use exact reviewed art or safe category art, imported collisions do not duplicate IDs/texts',()=>{
  const base=new URL('./public/',import.meta.url),ctx=createContext({});
  for(const file of ['card-art.js','art.js'])runInContext(readFileSync(new URL(file,base),'utf8'),ctx);
  const generic={profession:'prop04.webp',biology:'c02.png',health:'c03.png',hobby:'c04.png',inventory:'c05.png',fact:'c06.png'};
  for(const [category,cards] of Object.entries(adultContentCards))for(const card of cards){
    const c={...card,id:category+':'+card.id,categoryId:category};
    const image=runInContext('cardImage('+JSON.stringify(c)+')',ctx);
    const exact=runInContext('Object.hasOwn(cardIllustrations,'+JSON.stringify(card.id)+') ? cardIllustrations['+JSON.stringify(card.id)+'].image : null',ctx);
    assert.equal(image,exact||generic[category]);
    assert.equal(runInContext('cardImage('+JSON.stringify({...c,text:c.text+'!'})+')',ctx),generic[category]);
    assert(existsSync(new URL('a/'+image,base)));
  }
  const example=adultContentCards.fact[0];
  const idConflict={id:example.id,text:'Импортированная карточка'};
  const textConflict={id:'imported-card',text:example.text};
  for(const x of [idConflict,textConflict]){
    const cards=mergeAdultCards([x],'fact');
    assert.equal(cards.length,adultContentCards.fact.length);
    assert.equal(cards[0],x);
  }
  // Serialize/parse resulting deck via actual JSON schema validator.
  assert.deepEqual(validatePack(JSON.parse(JSON.stringify(adultPack(classic)))),validatePack(adultPack(classic)));
});
