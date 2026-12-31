import test from 'node:test';
import assert from 'node:assert/strict';
import {generateSpecialCards,generatedSpecialAbilities,newTemplateEffectIds,VERIFIED_NEW_TEMPLATE_EFFECTS} from './special-template-validator.mjs';
import {abilityKinds,allAbilityKinds,abilityMeta,powerParams} from '../../ability-catalog.ts';
import canonicalTemplates from '../catalog/special-cards/templates.json' with {type:'json'};
import legacy from '../catalog/special-cards/abilities.json' with {type:'json'};
const draft={...canonicalTemplates,mode:'draft'},generated={...canonicalTemplates,mode:'generated'};
test('sixty exact template combinations map to unique finite effect registry; legacy remains isolated',()=>{
 const cards=generateSpecialCards(draft);
 assert.equal(abilityKinds.length,47);assert.equal(allAbilityKinds.length,73);
 assert.equal(cards.length,60);assert.equal(new Set(cards.map(c=>c.effectId)).size,60);
 assert.equal(newTemplateEffectIds.length,26);
 for(const c of cards)assert(Object.hasOwn(abilityMeta,c.effectId));
 assert.deepEqual(powerParams('healOtherIllness'),{healthKind:'condition'});
 assert.deepEqual(powerParams('supplyLosePower'),{resource:'power',delta:-1});
});
test('draft or unverified deployment never enables projected variants',()=>{
 assert.throws(()=>generatedSpecialAbilities(draft,{audience:'family'}),/эскиза/);
 if(!VERIFIED_NEW_TEMPLATE_EFFECTS.length)assert.throws(()=>generatedSpecialAbilities(generated,{audience:'family',legacyRecords:legacy.records}),/не прошли проверку/);
});
test('verified composition has >=32 unique in each mode, no story-only effects in classic, no secret effects when disabled',()=>{
 const make=(audience,storyMode,secret=true,seed=12)=>generatedSpecialAbilities(generated,{audience,storyMode,secret,seed,legacyRecords:legacy.records,verifiedEffects:newTemplateEffectIds});
 for(const mode of ['family','adult']){
  const classic=make(mode,false),story=make(mode,true);
  assert.equal(Object.keys(classic).length,46);assert.equal(Object.keys(story).length,60);
  assert(!Object.keys(classic).some(id=>['discoverSecret','supplies','roomRepair','roomBreak'].includes(abilityMeta[id].op)));
  assert.equal(Object.keys(make(mode,true,false)).length,58);
  assert.deepEqual(make(mode,true),story);
  assert.notDeepEqual(Object.keys(make(mode,true,true,22)),Object.keys(story));
 }
 const limited=generatedSpecialAbilities(generated,{audience:'family',storyMode:true,legacyRecords:legacy.records,verifiedEffects:['healSelfInjury']});
 assert.equal(Object.keys(limited).length,35);
 assert(limited.healSelfInjury);assert(!limited.discoverRoomChosen);
});
test('legacy author display edits and audience restrictions honored; no new unsupported or duplicate effects',()=>{
 const rows=structuredClone(legacy.records);
 rows.find(r=>r.effectId==='revealOwn').title='Свой козырь';
 rows.find(r=>r.effectId==='revealOther').audience='adult';
 const build=audience=>generatedSpecialAbilities(generated,{audience,legacyRecords:rows,verifiedEffects:newTemplateEffectIds});
 assert.equal(build('family').revealOwn.title,'Свой козырь');assert(!build('family').revealOther);assert(build('adult').revealOther);
 assert.throws(()=>generatedSpecialAbilities(generated,{audience:'adult',legacyRecords:[],verifiedEffects:newTemplateEffectIds}),/меньше/);
});

test('all generated metadata is authorable, including new variants, while draft remains legacy',async()=>{
 const rows=structuredClone(legacy.records);
 assert.equal(rows.length,73);
 const edited=rows.find(r=>r.effectId==='healOtherIllness');
 edited.title='Помощь товарищу';edited.description='Окажите помощь при открытом заболевании.';edited.effectText='Помощь оказана.';
 rows.find(r=>r.effectId==='removePhobiaSelf').audience='adult';
 rows.find(r=>r.effectId==='stealInventoryChosen').enabled=false;
 const build=audience=>generatedSpecialAbilities(generated,{audience,legacyRecords:rows,verifiedEffects:newTemplateEffectIds});
 assert.deepEqual(build('family').healOtherIllness,{title:edited.title,description:edited.description,text:edited.effectText});
 assert.equal(build('family').removePhobiaSelf,undefined);assert(build('adult').removePhobiaSelf);
 assert.equal(build('family').stealInventoryChosen,undefined);assert.equal(build('adult').stealInventoryChosen,undefined);
 const {studioSpecialProfile}=await import('./runtime-catalog.mjs');
 const goals=(await import('../catalog/special-cards/goals.json',{with:{type:'json'}})).default;
 const studio={extras:{specialCards:[{value:{...legacy,records:rows}},{value:goals}],specialTemplates:[{value:draft}]}};
 const legacyDeck=studioSpecialProfile(studio,'family').abilities;
 assert.equal(Object.keys(legacyDeck).length,47);assert(!legacyDeck.healOtherIllness);
});
