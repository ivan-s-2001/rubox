import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {familyPack,adultPack,familyCardAllowed,familyTextAllowed} from './audience.mjs';
import {validatePack,createGame} from './rules.ts';
import {generatePlan} from './voice-bank-plan.mjs';
import p from './classic.json' with {type:'json'};
import additions from './new-cards-manifest.json' with {type:'json'};
import baseline from './deck-baseline.json' with {type:'json'};
import iconMap from './biology-icon-map.json' with {type:'json'};
import voiceDelta from './voice-delta.json' with {type:'json'};
const sourceRoot=fileURLToPath(new URL('.',import.meta.url));
const sha=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
const addedIds=new Set(additions.map(x=>x.id));
const rows=pack=>pack.categories.flatMap(c=>c.cards.map(x=>[c.id,x.id,x.text])).sort((a,b)=>a[1].localeCompare(b[1],'en'));
const f=validatePack(familyPack(p)),a=validatePack(adultPack(p));
test('exact family 360/adult 540, all unique and reviewed',()=>{
  assert.equal(additions.length,178);
  assert.equal(new Set(additions.map(x=>x.id)).size,178);
  for(const [pack,count] of [[f,60],[a,90]])for(const c of pack.categories){
    assert.equal(c.cards.length,count);
    assert.equal(new Set(c.cards.map(x=>x.id)).size,count);
    assert.equal(new Set(c.cards.map(x=>x.text.toLocaleLowerCase('ru').replace(/ё/g,'е'))).size,count);
    assert(c.cards.every(x=>typeof x.text==='string'));
    if(pack===f) assert(c.cards.every(x=>familyCardAllowed(c.id,x)));
  }
  for(const [mode,pack] of Object.entries({classic:p,family:f,adult:a})){
    const prior=rows(pack).filter(r=>!addedIds.has(r[1]));
    assert.equal(prior.length,baseline.decks[mode].count);
    assert.equal(sha(prior),baseline.decks[mode].sha256,'Prior '+mode+' cards altered or removed');
  }
  for(const card of additions){
    assert(card.text.length<=54);
    assert(a.categories.find(x=>x.id===card.category).cards.some(x=>x.id===card.id&&x.text===card.text));
    assert.equal(f.categories.find(x=>x.id===card.category).cards.some(x=>x.id===card.id&&x.text===card.text),card.audience==='family');
    assert.equal(familyCardAllowed(card.category,card),card.audience==='family');
    if(card.audience==='family') assert(familyTextAllowed(card.text),card.text);
    assert(!familyCardAllowed(card.category,{...card,text:card.text+'!'}));
  }
});
function fingerprint(text){let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0')}
test('90 biology records, exactly two semantic icons, no hidden mapping by arbitrary text',()=>{
 const cards=a.categories.find(x=>x.id==='biology').cards, map={};
 for(const c of cards){
   assert.match(c.text,/^(?:Мужчина|Женщина),/u);
   map[c.id]={category:'biology',fingerprint:fingerprint(c.text),icon:c.text.startsWith('Мужчина')?'male':'female'};
 }
 assert.equal(Object.keys(map).length,90);
 assert.equal(new Set(Object.values(map).map(x=>x.icon)).size,2);
 assert.equal(Object.values(map).filter(x=>x.icon==='male').length,45);
 assert.deepEqual(iconMap,map);
});
test('4—16 participants × 40 seeds × 2 audiences; unique per category and no family adult leakage',()=>{
 const seen=new Set();
 for(const pack of [f,a])for(let n=4;n<=16;n++)for(let seed=0;seed<40;seed++){
  const g=createGame({pack,playerIds:Array.from({length:n},(_,i)=>'p'+i),seed,now:0,gameId:'test'});
  for(const c of pack.categories){
   const drawn=g.players.flatMap(p=>p.cards.filter(x=>x.categoryId===c.id));
   assert.equal(drawn.length,n);
   const ids=drawn.map(x=>x.id.split(':').at(-1));
   assert.equal(new Set(ids).size,n);
   for(const id of ids){assert(c.cards.some(x=>x.id===id));seen.add(id);}
  }
 }
 for(const x of additions) assert(seen.has(x.id),x.id);
});
test('existing voice clips remain unchanged; delta only 178 new card sound clips',()=>{
 const plan=generatePlan(sourceRoot);
 const deltaIds=new Set(voiceDelta.renders.map(x=>x.id));
 assert.equal(deltaIds.size,178);
 assert.equal(voiceDelta.renders.length,178);
 assert(voiceDelta.renders.every(x=>x.kind==='card'));
 const prior=plan.renders.filter(x=>!deltaIds.has(x.id)).map(x=>x.id).sort();
 assert.equal(prior.length,baseline.voice.count);
 assert.equal(sha(prior),baseline.voice.sha256,'Prior voice clip identity set changed');
 assert.deepEqual(voiceDelta.renders,plan.renders.filter(x=>deltaIds.has(x.id)));
 assert.deepEqual(voiceDelta.segments,plan.segments.filter(x=>deltaIds.has(x.audioId)));
});
