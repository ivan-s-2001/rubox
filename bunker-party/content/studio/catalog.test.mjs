import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadStudioPack,reviewedHash,createActiveStudioRecord,validateActiveStudioRecord,activateStudioPack,exportStudioPack,readActiveStudio} from './catalog.mjs';
import {validateStudioPack,compileStudioPack} from './validator.mjs';
const baseline=await loadStudioPack();
import {sixth} from './test-fixture.mjs';
test('canonical folder contains exact reviewed ten category decks and all fifteen shelters',()=>{
 const r=validateStudioPack(baseline);assert(r.valid,JSON.stringify(r.errors));
 const c=compileStudioPack(baseline);assert.equal(c.cards.length,10);assert.equal(c.scenarios.length,5);assert.equal(Object.keys(c.topology.shelters).length,15);
 assert.equal(c.cards.flatMap(x=>x.cards).length,900);
 for(const cat of c.cards){assert.equal(cat.cards.filter(x=>x.audience!=='adult').length,60);assert.equal(cat.cards.filter(x=>x.audience!=='family').length,90);}
 assert.deepEqual(compileStudioPack(baseline),compileStudioPack(structuredClone(baseline)));
});
test('editor additions/deletions: remove a card, add a profession and sixth authored catastrophe, then explicit reviewed activation',()=>{
 const pack=sixth(structuredClone(baseline)),file=pack.files['cards/profession.json'];
 const removed=file.cards.shift();file.cards.push({id:'studio-new-job',audience:'both',text:'Мастер радиосвязи · стаж 7 лет',spokenText:'Мастер радиосвязи. Стаж — семь лет.',details:{occupation:'Мастер радиосвязи',experienceYears:7},relatedTags:['communications']});
 assert.throws(()=>createActiveStudioRecord(pack,{baselineHash:reviewedHash(baseline)}),/approve-family/);
 const record=createActiveStudioRecord(pack,{approveFamily:true}),c=validateActiveStudioRecord(record).compiled;
 assert.equal(c.scenarios.length,6);assert(c.stories.find(s=>s.id==='test-new'));assert(c.topology.shelters['test-new-bunker']);
 const jobs=c.cards.find(x=>x.categoryId==='profession').cards;assert(!jobs.some(x=>x.id===removed.id));assert(jobs.some(x=>x.id==='studio-new-job'));
 record.pack.files['cards/profession.json'].cards[0].text='Подмена';
 assert.throws(()=>validateActiveStudioRecord(record),/изменилось/);
});
test('source rejects unsafe paths, dangling file references, bad graph and thin family decks',()=>{
 for(const mutate of [
  p=>{p.files['../private.json']={};},
  p=>{p.files['manifest.json'].categories[0].path='../../other.json';},
  p=>{p.files['cards/profession.json'].cards=p.files['cards/profession.json'].cards.filter(c=>c.audience==='adult').slice(0,20);},
  p=>{p.files['catastrophes/05/events.json'][0].requires=['unknown-resource'];},
  p=>{p.files['catastrophes/05/scenario.json'].descriptions.family='Блять';},
  p=>{p.files['catastrophes/05/topology.json'].shelters['climate-collector'].rooms[0].x=-1;},
  p=>{p.files['cards/profession.json'].cards[0].text='<script>alert(1)</script>';},
  p=>{p.files['manifest.json'].catastrophes.pop();},
 ]){const p=structuredClone(baseline);mutate(p);assert.equal(validateStudioPack(p).valid,false);}
});
test('atomic activation retains previous good record; save/share round trip and symlinks rejected',async t=>{
 const dir=await fs.mkdtemp(join(tmpdir(),'studio-test-'));t.after(()=>fs.rm(dir,{force:true,recursive:true}));
 const active=join(dir,'active.json'),shared=join(dir,'studio-pack.json');
 await activateStudioPack(baseline,{baselineHash:reviewedHash(baseline)},active);const before=await fs.readFile(active,'utf8');
 await exportStudioPack(baseline,shared);assert.equal(reviewedHash(await loadStudioPack(shared)),reviewedHash(baseline));
 await assert.rejects(()=>exportStudioPack(baseline,shared));
 const corrupt=structuredClone(baseline);corrupt.files['cards/profession.json'].cards=[];
 await assert.rejects(()=>activateStudioPack(corrupt,{approveFamily:true},active));assert.equal(await fs.readFile(active,'utf8'),before);
 assert.equal((await readActiveStudio(active)).compiled.scenarios.length,5);
 await fs.symlink(shared,join(dir,'linked.json'));await assert.rejects(()=>loadStudioPack(dir),/ссылка/i);
});
test('full catalogue rejects unsafe narrator, immutable effect, unknown audio, static art edits and unresolved illustration',()=>{
 for(const mutate of [
  p=>{const bank=p.files['narrator/categories/profession.family.json'];bank.records[0].spokenText='Тест 7.';},
  p=>{p.files['special-cards/abilities.json'].records[0].effect.kind='execute-code';},
  p=>{p.files['audio/manifest.json'].assets[0].file='/audio/unknown.ogg';},
  p=>{p.files['art/biology-f.json'].sourceRefs[0].file='../../private';},
  p=>{p.files['cards/profession.json'].cards[0].illustration='missing-art';},
 ]){const p=structuredClone(baseline);mutate(p);assert.equal(validateStudioPack(p).valid,false);}
});
test('story reserve tags are valid authored event conditions but never manually manufactured by shelter',()=>{
 const p=structuredClone(baseline),events=p.files['catastrophes/05/events.json'];
 events[0].requires.push('stock-water');
 const r=validateStudioPack(p);assert(r.valid,JSON.stringify(r.errors));
 p.files['catastrophes/05/shelters/climate-collector.json'].initialTags.push('stock-water');
 const invalid=validateStudioPack(p);assert(!invalid.valid);assert(invalid.errors.some(e=>/тег запаса/.test(e.message)));
});
