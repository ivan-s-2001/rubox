import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {abilityMeta} from '../../ability-catalog.ts';
import {DIRECTOR_CUES} from '../../ai-director.mjs';
import {voiceBankStaticLines} from '../../ai-host.mjs';
import {PHRASES,ADULT_EXTRA} from '../../voice-phrases.mjs';
import {CATEGORY_INTROS} from '../../voice-category-intros.mjs';
import {AUDIO_MANIFEST} from '../../public/audio-manifest.js';
import {rulesGuidePages} from '../../rules-guide.mjs';
import {validateNarrationFiles,compileNarrator,validateSpecialCardFiles,compileSpecialCards,validateAudioFiles,validateRulesFiles,renderCatalogRules} from './narrator-validator.mjs';
import {validateAudioFilesOnDisk} from './audio-disk-validator.mjs';
import {validateSpecialTemplatesFiles,validateTemplates,generateSpecialCards} from './special-template-validator.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const manifest=read('../catalog/manifest.json'),sections=['narrator','specialCards','specialTemplates','audio','rules'];
const files=Object.fromEntries(sections.flatMap(k=>manifest[k].files).map(p=>[p,read('../catalog/'+p)]));
const clone=()=>structuredClone(files);
const narr=manifest.narrator.files.find(p=>p.endsWith('body.family.json'));
test('authoring baseline contains every currently authored static line, exact adult bank, both modes, quiet cues silent',()=>{
 assert.deepEqual(validateNarrationFiles(files,manifest),[]);
 const all=new Set(manifest.narrator.files.flatMap(p=>files[p].records.map(r=>r.text)));
 for(const line of [...voiceBankStaticLines(),...Object.values(PHRASES).flat(),...Object.values(ADULT_EXTRA).flat(),...Object.values(CATEGORY_INTROS).flatMap(x=>[...x.family,...x.adult])])assert(all.has(line),line);
 const adultBank=read('../../story-design/adult-narrator-bank.json');let count=0;
 for(const [cue,lines] of Object.entries(adultBank)){
  const file=manifest.narrator.files.map(p=>files[p]).find(f=>f.cue===cue&&f.audience==='adult');
  assert(file,cue);for(const line of lines){assert(file.records.some(r=>r.text===line),line);count++;}
 }
 assert.equal(count,640);
 const compiled=compileNarrator(files,manifest);
 for(const d of Object.values(DIRECTOR_CUES))if(d.quiet)assert.deepEqual(compiled[d.cueKey],{family:[],adult:[]});
});
test('narrator CRUD validates edits, stable ID, family language and pronunciation; role/phase cannot leak',()=>{
 const f=clone(),b=f[narr],first=b.records[0];b.records.shift();
 b.records.push({id:'new-body-line-local',text:'Телосложение. Сведения на столе.',spokenText:'Телосложение. Сведения на столе.',placement:'intro'});
 assert.deepEqual(validateNarrationFiles(f,manifest),[]);
 assert(compileNarrator(f,manifest)[b.cue].family.some(r=>r.id==='new-body-line-local'));
 b.records.at(-1).spokenText='Телосложение 2.';assert(validateNarrationFiles(f,manifest).some(e=>e.message.includes('словами')));
 b.records.at(-1).spokenText='Блядь, конец света.';assert(validateNarrationFiles(f,manifest).some(e=>e.message.includes('семейн')));
 const empty=clone();empty[narr].records=[];assert(validateNarrationFiles(empty,manifest).length);
 const quiet=clone(),path=manifest.narrator.files.find(p=>quiet[p].activation==='quiet');quiet[path].activation='active';assert(validateNarrationFiles(quiet,manifest).length);
});
test('47 exact abilities and 3 goals unchanged, only reviewed effects, sufficient deck or explicit off',()=>{
 assert.deepEqual(validateSpecialCardFiles(files,manifest),[]);
 const a=files['special-cards/abilities.json'];assert.equal(a.records.length,47);
 for(const r of a.records){const legacy=abilityMeta[r.effectId];assert.equal(r.title,legacy.title);assert.equal(r.description,legacy.description);assert.equal(r.effectText,legacy.text);assert.equal(r.effect.kind,legacy.op);assert.equal(r.effect.scope,legacy.scope);}
 assert.equal(files['special-cards/goals.json'].records.length,3);
 assert.equal(compileSpecialCards(files,manifest,'family').abilities.length,47);
 const small=clone(),r=small['special-cards/abilities.json'];r.records=r.records.slice(0,32);assert.deepEqual(validateSpecialCardFiles(small,manifest),[]);
 r.records.pop();assert(validateSpecialCardFiles(small,manifest).some(e=>e.message.includes('тридцати двух')));
 r.mode='off';assert.deepEqual(validateSpecialCardFiles(small,manifest),[]);assert.deepEqual(compileSpecialCards(small,manifest),{specialMode:'off',abilities:[],goals:[]});
 const add=clone(),aa=add['special-cards/abilities.json'].records;const original=aa.shift();aa.push({...original,id:'new-approved-alias',title:'Новая формулировка',spokenTitle:'Новая формулировка'});assert.deepEqual(validateSpecialCardFiles(add,manifest),[]);
 aa.at(-1).effect.kind='invented';assert(validateSpecialCardFiles(add,manifest).some(e=>e.path.endsWith('.effect')));
 aa.at(-1).effect.kind=original.effect.kind;aa.at(-1).effectId='arbitraryCode';assert(validateSpecialCardFiles(add,manifest).length);
 const goals=clone();goals['special-cards/goals.json'].records[0].descriptionTemplate='Раскрыть {otherPrivateCard}';assert(validateSpecialCardFiles(goals,manifest).length);
});
test('fourteen finite draft templates produce sixty stable distinct cards; not-yet-wired mechanics cannot look enabled',()=>{
 assert.deepEqual(validateSpecialTemplatesFiles(files,manifest),[]);
 const doc=files['special-cards/templates.json'];assert.equal(doc.templates.length,14);
 const all=generateSpecialCards(doc,{seed:7}),again=generateSpecialCards(doc,{seed:7});
 assert.deepEqual(all,again);assert.equal(all.length,60);assert.equal(new Set(all.map(x=>x.id)).size,60);
 assert.equal(all.filter(x=>x.implementation==='legacy-supported').length,34);assert.equal(all.filter(x=>x.implementation==='requires-server-integration').length,26);
 for(const c of all)if(c.legacyEffectId){assert.equal(c.title,abilityMeta[c.legacyEffectId].title);assert.equal(c.scope,abilityMeta[c.legacyEffectId].scope);}
 else assert.equal(c.implementation,'requires-server-integration');
 const preview=generateSpecialCards(doc,{seed:22,limit:50});assert.equal(preview.length,50);assert.equal(new Set(preview.map(x=>x.templateId)).size,14);
 assert.notDeepEqual(generateSpecialCards(doc,{seed:23,limit:50}),preview);
 const changed=structuredClone(doc);changed.templates[0].operation='arbitraryCode';assert(validateTemplates(changed).length);
 const bad=structuredClone(doc);bad.templates.find(x=>x.id==='change-supplies').parameterSets.push({id:'create-fuel',values:{direction:'replenish',resource:'unlisted'}});assert(validateTemplates(bad).length);
 const trimmed=structuredClone(doc);trimmed.templates[0].selectors.pop();assert.deepEqual(validateTemplates(trimmed),[]);assert.equal(generateSpecialCards(trimmed).length,59);
});
test('audio metadata exactly preserves runtime mapping, local authorized refs only and immutable provenance',()=>{
 assert.deepEqual(validateAudioFiles(files,manifest),[]);assert.deepEqual(validateAudioFilesOnDisk(files,manifest),[]);
 const f=files['audio/manifest.json'];assert.deepEqual(f.mapping,AUDIO_MANIFEST);assert.equal(f.assets.length,110);
 const bad=clone();bad['audio/manifest.json'].assets[0].file='https://invalid.example/song.ogg';assert(validateAudioFiles(bad,manifest).length);
 const altered=clone();altered['audio/manifest.json'].assets[0].provenance.license='invented';assert(validateAudioFiles(altered,manifest).length);
});
test('editable rules exactly reproduce all production branches, five story-only pages and four standard',()=>{
 assert.deepEqual(validateRulesFiles(files,manifest),[]);
 const file=files['rules/guide.json'];let n=0;
 for(const audience of ['family','adult'])for(const pace of ['fast','standard'])for(const storyMode of [true,false])for(const anonymousVote of [true,false])for(const specialMode of ['off','mixed','abilities'])for(const campVotes of [true,false])for(const secret of [true,false])for(const players of [4,5,16]){
  const config={audience,pace,storyMode,anonymousVote,specialMode,campVotes,secret};
  assert.deepEqual(renderCatalogRules(file,config,players),rulesGuidePages(config,players));n++;
 }
 assert.equal(n,576);
 const bad=clone();bad['rules/guide.json'].pages[0].lead='{privateCard}';assert(validateRulesFiles(bad,manifest).length);
});
