import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from './content/extra-categories.json' with {type:'json'};

// Built-in draft catalog, not an installed user extension. Content-only tests
// deliberately keep these four categories independent of the runtime deck.
const wanted={body:'Телосложение',phobia:'Фобия',personality:'Характер',skill:'Дополнительный навык'};
const normalize=t=>t.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');
test('four extra categories have exactly sixty family and thirty distinct adult additions each',()=>{
 assert.equal(catalog.format,'shlyuz-extra-categories');
 assert.equal(catalog.version,1);
 assert.deepEqual(catalog.categories.map(c=>c.id),Object.keys(wanted));
 const ids=new Set();
 for(const {id,title,cards} of catalog.categories){
  assert.equal(title,wanted[id]);assert.equal(cards.length,90);
  assert.equal(cards.filter(c=>c.audience==='family').length,60);
  assert.equal(cards.filter(c=>c.audience==='adult').length,30);
  const texts=new Set(),tags=new Set();
  for(const [i,c] of cards.entries()){
   const audience=i<60?'family':'adult',number=i<60?i+1:i-59;
   assert.equal(c.id,id+'-'+audience+'-'+String(number).padStart(2,'0'));
   assert.equal(c.categoryId,id);assert.equal(c.audience,audience);
   assert(!ids.has(c.id));ids.add(c.id);
   assert(!texts.has(normalize(c.text)));texts.add(normalize(c.text));
   assert(c.text.length>7&&c.text.length<=200);assert(c.spokenText.length<=500);
   assert(!/[<>\d]/u.test(c.spokenText));assert(!/[<>]/u.test(c.text));
   assert.match(c.spokenText,/\.$/u);assert.equal(c.introCue,'cue-'+id);
   assert.equal(c.illustration,'art-dossier');
   assert(c.relatedTags.length>=1&&c.relatedTags.every(t=>/^[a-z][a-z-]+$/.test(t)));
   c.relatedTags.forEach(t=>tags.add(t));
   if(audience==='family')assert(!/(?:пизд|ху[йея]|бля|сук[аи]|нахуй|дерьм|говн|порно|секс)/iu.test(c.text),c.id);
   if(id!=='body')assert.equal(c.spokenText,c.text+'.');
   if(id==='phobia')assert.match(c.text,/^Боится /u);
   assert.equal(Object.hasOwn(c,'details'),id==='body');
  }
  if(id!=='body')assert(tags.size>=10,id+' needs semantic variety');
 }
 assert.equal(ids.size,360);
});
const ones=['','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
const tens=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'];
function words(n){if(n<20)return ones[n];if(n<100)return [tens[Math.floor(n/10)],ones[n%10]].filter(Boolean).join(' ');return [n<200?'сто':'двести',n%100?words(n%100):''].filter(Boolean).join(' ');}
const unit=(n,one,few,many)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many;
test('body records are neutral, plausible, structured, and render identical spoken quantities',()=>{
 const body=catalog.categories[0].cards,types=new Set(),pairs=new Set();
 for(const c of body){
  const {heightCm:h,weightKg:w,bodyType:t}=c.details;
  assert(Number.isInteger(h)&&h>=145&&h<=205);
  assert(Number.isInteger(w)&&w>=45&&w<=130);
  const bmi=w/(h/100)**2;assert(bmi>=18&&bmi<=39,c.id);
  assert(['компактное','стройное','среднее','крепкое','плотное','мускулистое','крупное'].includes(t));
  assert.equal(c.text,`Рост ${h} см, вес ${w} кг, ${t} телосложение`);
  assert.equal(c.spokenText,`Рост — ${words(h)} ${unit(h,'сантиметр','сантиметра','сантиметров')}. Вес — ${words(w)} ${unit(w,'килограмм','килограмма','килограммов')}. Телосложение — ${t}.`);
  assert(!pairs.has(h+'|'+w));pairs.add(h+'|'+w);types.add(t);
 }
 assert.equal(types.size,7);assert.equal(pairs.size,90);
});
