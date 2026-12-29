import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import p from './classic.json' with {type:'json'};
import {adultPack,familyPack} from './audience.mjs';
import manifest from './profession-art-manifest.json' with {type:'json'};
import adds from './art-mapping-additions.json' with {type:'json'};
import expected from './art-coverage.json' with {type:'json'};
const base=new URL('./public/',import.meta.url),ctx=createContext({});
for(const file of ['card-art.js','art.js']) runInContext(readFileSync(new URL(file,base),'utf8'),ctx);
const image=c=>runInContext('cardImage('+JSON.stringify(c)+')',ctx);
const fp=s=>runInContext('cardFingerprint('+JSON.stringify(s)+')',ctx);
const generic={profession:'prop04.webp',biology:'c02.png',health:'c03.png',hobby:'c04.png',inventory:'c05.png',fact:'c06.png'};
const adult=adultPack(p),family=familyPack(p);
const cardById=new Map(adult.categories.flatMap(c=>c.cards.map(card=>[card.id,{...card,categoryId:c.id,id:c.id+':'+card.id}])));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
test('363 original/base, 360 family, 540 adult render existing art; known specific coverage exact',()=>{
  for(const [mode,deck] of Object.entries({classic:p,family,adult})){
    let total=0,mapped=0,prof=0;
    for(const c of deck.categories)for(const card of c.cards){
      const dealt={...card,id:c.id+':'+card.id,categoryId:c.id},file=image(dealt);
      assert(existsSync(new URL('a/'+file,base)),file);
      total++;
      if(file!==generic[c.id]){mapped++;if(c.id==='profession')prof++}
      assert.equal(image({...dealt,text:'Импортированный другой текст'}),generic[c.id]);
    }
    assert.deepEqual({total,mapped,prof,generic:total-mapped},expected[mode]);
  }
});
test('all 90 profession files exactly match reviewed manifest and are distinct RGBA WebP uploads',()=>{
 assert.equal(manifest.length,90);
 assert.equal(new Set(manifest.map(x=>x.id)).size,90);
 assert.equal(new Set(manifest.map(x=>x.output)).size,90);
 assert.equal(new Set(manifest.map(x=>x.sha256)).size,90);
 const prof=adult.categories.find(c=>c.id==='profession').cards;
 assert.equal(prof.length,90);
 assert.equal(family.categories.find(c=>c.id==='profession').cards.length,60);
 for(const x of manifest){
   const dealt=cardById.get(x.id),file=new URL('a/'+x.output,base);
   assert(dealt&&dealt.categoryId==='profession'&&dealt.text===x.title);
   assert.equal(fp(dealt.text),x.fingerprint);
   assert.equal(image(dealt),x.output);
   assert.equal(image({...dealt,categoryId:'health'}),generic.health);
   const bytes=readFileSync(file);
   assert.equal(bytes.length,x.bytes);
   assert.equal(sha(bytes),x.sha256);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');
   assert.equal(bytes.toString('ascii',8,12),'WEBP');
 }
});
test('10 additional existing raster semantic mappings use exact safe identity only',()=>{
 const reuse=Object.entries(adds).filter(([id])=>!id.startsWith('profession-'));
 assert.equal(reuse.length,10);
 for(const [id,m] of reuse){
  const card=cardById.get(id);
  assert(card&&card.categoryId===m.category&&fp(card.text)===m.fingerprint);
  assert.equal(image(card),m.image);
  assert(existsSync(new URL('a/'+m.image,base)));
  assert.equal(image({...card,text:card.text+'!'}),generic[m.category]);
  assert.equal(image({...card,categoryId:'biology'}),generic.biology);
 }
});
test('unknown/imported card IDs remain generic; hidden biology stays generic until two separate approved assets arrive',()=>{
 assert.equal(image({id:'foo',categoryId:'fact',text:'Сломался генератор'}),generic.fact);
 assert.equal(image({id:'foo',categoryId:'health',text:'Не люблю компьютеры'}),generic.health);
 assert.equal(image({id:'constructor',categoryId:'constructor',text:'x'}),generic.fact);
 assert.equal(image({id:'unknown',categoryId:'profession',text:manifest[0].title}),generic.profession);
 for(const c of adult.categories.find(c=>c.id==='biology').cards)assert.equal(image({...c,categoryId:'biology'}),generic.biology);
});
