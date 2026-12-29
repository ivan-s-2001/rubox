import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import p from './classic.json' with {type:'json'};
import {adultPack,familyPack} from './audience.mjs';
import {abilityMeta} from './ability-catalog.ts';
import previous from './profession-art-manifest.json' with {type:'json'};
import manifest from './production-art-manifest.json' with {type:'json'};
import expected from './production-art-coverage.json' with {type:'json'};
import bio from './biology-icon-map.json' with {type:'json'};
const base=new URL('./public/',import.meta.url),ctx=createContext({});
for(const file of ['card-art.js','art.js']) runInContext(readFileSync(new URL(file,base),'utf8'),ctx);
const image=c=>runInContext('cardImage('+JSON.stringify(c)+')',ctx);
const fp=s=>runInContext('cardFingerprint('+JSON.stringify(s)+')',ctx);
const generic={profession:'prop04.webp',biology:'c02.png',health:'c03.png',hobby:'c04.png',inventory:'c05.png',fact:'c06.png'};
const adult=adultPack(p),family=familyPack(p);
const cardById=new Map(adult.categories.flatMap(c=>c.cards.map(card=>[card.id,{...card,categoryId:c.id,id:c.id+':'+card.id}])));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const map=JSON.parse(runInContext('JSON.stringify(cardIllustrations)',ctx));
const abi=JSON.parse(runInContext('JSON.stringify(abilityIllustrations)',ctx));
test('exact artwork or precise reused symbol for every 540 adult / 360 family card; changed/hidden/unknown cards fallback safely',()=>{
 assert.equal(Object.keys(map).length,540);
 for(const [mode,deck] of Object.entries({classic:p,family,adult})){
    let total=0,mapped=0,distinctFromCategory=0,prof=0;
    for(const c of deck.categories)for(const card of c.cards){
      const dealt={...card,id:c.id+':'+card.id,categoryId:c.id},file=image(dealt),reg=map[card.id];
      assert(reg&&reg.fingerprint===fp(card.text)&&reg.category===c.id);
      assert.equal(file,reg.image);
      assert(existsSync(new URL('a/'+file,base)),file);
      total++;mapped++;if(file!==generic[c.id])distinctFromCategory++;if(c.id==='profession')prof++;
      assert.equal(image({...dealt,text:'Импортированный другой текст'}),generic[c.id]);
      assert.equal(image({...dealt,text:undefined}),generic[c.id]);
    }
    assert.deepEqual({total,mapped,distinctFromCategory,prof},expected.decks[mode]);
 }
 assert.equal(image({id:'constructor',categoryId:'constructor',text:'x'}),generic.fact);
 assert.equal(image({id:'unknown',categoryId:'profession',text:previous[0].title}),generic.profession);
 assert.equal(image({id:'foo',categoryId:'health',text:'Не люблю компьютеры'}),generic.health);
});
test('existing 90 profession artwork unchanged byte-exact and identity exact',()=>{
 assert.equal(previous.length,90);
 assert.equal(new Set(previous.map(x=>x.id)).size,90);
 assert.equal(new Set(previous.map(x=>x.output)).size,90);
 for(const x of previous){
   const dealt=cardById.get(x.id),file=new URL('a/'+x.output,base);
   assert(dealt&&dealt.categoryId==='profession'&&dealt.text===x.title);
   assert.equal(fp(dealt.text),x.fingerprint);
   assert.equal(image(dealt),x.output);
   assert.equal(image({...dealt,categoryId:'health'}),generic.health);
   const bytes=readFileSync(file);
   assert.equal(bytes.length,x.bytes);assert.equal(sha(bytes),x.sha256);
 }
});
test('all 347 new real PNG-derived WebPs unique, exact hashes, exact semantic registry, no profession overwrites',()=>{
 assert.equal(manifest.length,347);
 assert.equal(new Set(manifest.map(x=>x.id)).size,347);
 assert.equal(new Set(manifest.map(x=>x.sha256)).size,347);
 assert.equal(manifest.filter(x=>x.category==='biology').length,2);
 assert.equal(manifest.filter(x=>x.category==='ability').length,47);
 assert.equal(manifest.filter(x=>!['ability','biology'].includes(x.category)).length,298);
 for(const x of manifest){
   assert.notEqual(x.category,'profession');
   const bytes=readFileSync(new URL('a/'+x.output,base));
   assert.equal(bytes.length,x.bytes);assert.equal(sha(bytes),x.sha256);
   assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
   if(x.category==='ability')assert.equal(abi[x.id.slice('ability-'.length)],x.output);
   else if(x.category!=='biology'){
     const card=cardById.get(x.id);assert(card&&card.text===x.text&&card.categoryId===x.category);
     assert.equal(image(card),x.output);
   }
 }
});
test('90 biology cards use only two exact M/F symbols with 45/45, no hidden/imported inference',()=>{
 let m=0,f=0;
 for(const [id,b] of Object.entries(bio)){
  const c=cardById.get(id);
  assert(c&&c.categoryId==='biology'&&fp(c.text)===b.fingerprint);
  assert.equal(image(c),'biology-'+b.icon+'.webp');
  assert.equal(image({...c,text:undefined}),generic.biology);
  assert.equal(image({...c,text:c.text+'!'}),generic.biology);
  assert.equal(image({...c,id:'unknown'}),generic.biology);
  if(b.icon==='male')m++;else if(b.icon==='female')f++;else assert.fail(b.icon);
 }
 assert.equal(m,45);assert.equal(f,45);
});
test('all 47 specials routed to exact art in actual TV/phone UI helper; unknown special generic, backgrounds only illustration class',()=>{
 assert.deepEqual(Object.keys(abi).sort(),Object.keys(abilityMeta).sort());
 const ui=readFileSync(new URL('ui.js',base),'utf8');
 const phone=readFileSync(new URL('phone.js',base),'utf8');
 const art=readFileSync(new URL('art.js',base),'utf8');
 const css=readFileSync(new URL('style.css',base),'utf8');
 const begin=ui.indexOf('const abilityVisualOps='), end=ui.indexOf('function publicAbilityCards',begin);
 assert(begin>=0&&end>begin);
 runInContext(ui.slice(begin,end),ctx);
 for(const [k,file] of Object.entries(abi))assert.equal(runInContext('abilityCardArt('+JSON.stringify(k)+')',ctx)+'.webp',file);
 assert.equal(runInContext('abilityCardArt("unknown")',ctx),'badge07');
 assert(ui.includes('art(abilityCardArt(event.kind),"ability-card-illustration atlas-illustration")'));
 assert(phone.includes("art(abilityCardArt(a.kind),'special atlas-illustration')"));
 assert(art.includes('class="ico atlas-illustration"'));
 assert(css.includes('--card-atlas-paper:#e9e1ce'));
});
