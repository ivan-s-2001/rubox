import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import example from './extension.example.json' with {type:'json'};
import {validateExtension,summarizeExtension} from './catalog-validator.mjs';
const ids=['profession','biology','body','health','hobby','phobia','personality','fact','inventory','skill'];
const check=(change,path,pattern)=>{const copy=structuredClone(example);change(copy);const r=validateExtension(copy);assert(!r.valid);assert(r.errors.some(e=>e.path===path&&pattern.test(e.message)),JSON.stringify(r.errors));};
test('valid example includes all ten categories and one actual card each; validator does not mutate input',()=>{
 const raw=JSON.stringify(example),r=validateExtension(example);assert.deepEqual(r,{valid:true,errors:[]});assert.equal(JSON.stringify(example),raw);
 assert.deepEqual(example.categories.map(x=>x.id),ids);assert.deepEqual(example.cards.map(x=>x.categoryId),ids);
 assert.equal(summarizeExtension(example).counts.cards,10);
 const empty={...example,...Object.fromEntries(Object.keys(example).filter(k=>Array.isArray(example[k])).map(k=>[k,[]]))};assert(validateExtension(empty).valid);
});
test('strict shape: unknown executable properties, malformed values, raw markup, bogus IDs, wrong version',()=>{
 check(x=>x.cards[0].html='<img src=x>', '$.cards[0].html',/неизвестное поле/);
 check(x=>x.art[0].layers[0].css='url(https://example.test)', '$.art[0].layers[0].css',/неизвестное поле/);
 check(x=>x.cards[0].text='<script>alert(1)</script>', '$.cards[0].text',/HTML/);
 check(x=>x.cards[0].id='../a.png', '$.cards[0].id',/неверный формат/);
 check(x=>x.version=2,'$.version',/допустимые значения/);
 check(x=>delete x.rooms,'$.rooms',/обязательное/);
 check(x=>x.categories[0].id='other','$.categories[0].id',/допустимые значения/);
 check(x=>x.categories[0].cardsPerPlayer=2,'$.categories[0].cardsPerPlayer',/одна карта/);
 check(x=>x.narrator[0].prompt.family='a\u0000b','$.narrator[0].prompt.family',/управляющие/);
});
test('referential integrity, compatibility and range validation across authoring groups',()=>{
 check(x=>x.cards[0].illustration='missing','$.cards[0].illustration',/не найден/);
 check(x=>x.cards[0].illustration='art-pump-station','$.cards[0].illustration',/вид CSS/);
 check(x=>x.catastrophes[0].roomIds=['missing'],'$.catastrophes[0].roomIds[0]',/не найден/);
 check(x=>x.catastrophes[0].compatibleShelterTags=['surface'],'$.catastrophes[0].compatibleShelterTags',/ни одно убежище/);
 check(x=>x.catastrophes[0].incompatibleShelterTags=['sealed'],'$.catastrophes[0].incompatibleShelterTags',/одинаковый тег/);
 check(x=>x.catastrophes[0].isolationMonths={min:12,max:2},'$.catastrophes[0].isolationMonths',/минимальный срок/);
 check(x=>x.rooms[0].audience='adult','$.catastrophes[0].roomIds',/семейного режима/);
 check(x=>x.events[0].roundMax=1,'$.events[0].roundMax',/максимум/);
 check(x=>x.cards.push({...x.cards[0],text:'Другая запись'}),'$.cards[10].id',/повторяется идентификатор/);
 check(x=>x.cards.push({...x.cards[0],id:'another-card',audience:'family'}),'$.cards[10].text',/повторяется текст/);
});
test('structured categories, voice substitutions and CSS art restrictions',()=>{
 check(x=>delete x.cards[0].details.experienceYears,'$.cards[0].details.experienceYears',/обязательное/);
 check(x=>x.cards[1].details.age=17,'$.cards[1].details.age',/диапазон/);
 check(x=>x.cards[1].illustration='art-biology-m','$.cards[1].illustration',/только знак М\/Ж/);
 check(x=>x.cards[2].details.weightKg=1000,'$.cards[2].details.weightKg',/диапазон/);
 check(x=>x.cards[3].details={age:31},'$.cards[3].details.age',/не относится/);
 check(x=>x.cards[0].spokenText='8 лет стажа.','$.cards[0].spokenText',/словами/);
 check(x=>x.narrator[0].phrases.family[0]='{password}','$.narrator[0].phrases.family[0]',/неразрешённая подстановка/);
 check(x=>x.narrator[0].phrases.family[0]='{title','$.narrator[0].phrases.family[0]',/незакрытая/);
 check(x=>x.avatars[0].states[1].animation='blink','$.avatars[0].states[1].animation',/неподвижным/);
 check(x=>x.avatars[0].states[0].art='art-filter','$.avatars[0].states[0].art',/вид CSS/);
 check(x=>x.art[0].layers[3].durationMs=2,'$.art[0].layers[3].durationMs',/не менее/);
});
test('CLI validate/export round-trip, no overwrite, malformed JSON exit codes',()=>{
 const dir=mkdtempSync(join(tmpdir(),'shlyuz-catalog-'));const cli=fileURLToPath(new URL('./catalog.mjs',import.meta.url));const sample=fileURLToPath(new URL('./extension.example.json',import.meta.url));
 const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
 try{
  const output=join(dir,'copy.json');assert.equal(run('validate',sample).status,0);assert.equal(run('export',sample,output).status,0);assert.deepEqual(JSON.parse(readFileSync(output)),example);
  assert.notEqual(run('export',sample,output).status,0);const corrupt=join(dir,'broken.json');writeFileSync(corrupt,'{');assert.equal(run('validate',corrupt).status,2);
  const unsafe=join(dir,'invalid.json');writeFileSync(unsafe,JSON.stringify({...example,version:9}));const rejected=run('validate',unsafe);assert.equal(rejected.status,1);assert.match(rejected.stderr,/\$\.version/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
