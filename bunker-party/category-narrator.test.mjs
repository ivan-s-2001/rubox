import test from 'node:test';
import assert from 'node:assert/strict';
import {createNarrator,voiceBankStaticLines} from './ai-host.mjs';
import {CATEGORY_INTROS} from './voice-category-intros.mjs';
import {familyTextAllowed} from './audience.mjs';
import catalog from './content/extra-categories.json' with {type:'json'};

const v=(card,mode='family',phase='announcing',shown=card)=>({
 gameId:'category-tests',phase:'reveal',phaseId:'phase-'+card.id+'-'+phase,
 round:2,rounds:5,capacity:2,activeId:'p1',speakerStage:phase,
 config:{audience:mode},players:[{id:'p1',alive:true,revealed:shown?[shown]:[]}],
 lastRevealed:{playerId:'p1',card}
});
test('four category introductions: sixteen unique, short, distinct lines per audience',()=>{
 const all=new Set(voiceBankStaticLines());
 for(const key of ['body','phobia','personality','skill']){
  const bank=CATEGORY_INTROS[key];assert.equal(bank.family.length,16);assert.equal(bank.adult.length,16);
  assert.equal(new Set([...bank.family,...bank.adult]).size,32);
  for(const line of bank.family)assert(familyTextAllowed(line),line);
  for(const line of [...bank.family,...bank.adult])assert(all.has(line)&&line.length<160,line);
 }
});
test('every extra card uses truthful displayed text, exact authored speech and a category intro',()=>{
 let checked=0;
 for(const {id,title,cards} of catalog.categories)for(const card of cards){
  for(const mode of card.audience==='family'?['family','adult']:['adult']){
   const n=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true});
   const shown={...card,title,revealed:true};
   n.observe(v(shown,mode));const cue=n.snapshot().cue;
   assert.equal(cue.cueKey,'bunker.reveal.card-open');
   assert(cue.text.includes(card.text),card.id);
   assert(cue.spokenText.includes(card.spokenText),card.id);
   assert(CATEGORY_INTROS[id][mode].some(line=>cue.spokenText.startsWith(line+' ')),card.id);
   assert(!cue.spokenText.includes('Характеристика:')&&!cue.spokenText.includes('Личный факт —'),card.id);
   if(mode==='family')assert(familyTextAllowed(cue.spokenText),card.id);
   assert(n.completeCue(cue.id));n.observe(v(shown,mode,'speaking'));
   assert.equal(n.snapshot().cue,null);n.close();checked++;
  }
 }
 assert.equal(checked,600);
});
test('category voice uses only authoritative revealed metadata; hidden or swapped card cannot leak',()=>{
 const card={...catalog.categories[0].cards[0],revealed:true};
 const n=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true});
 n.observe(v({...card,spokenText:'СЕКРЕТНАЯ_СТРОКА'},'family','announcing',card));
 assert(n.snapshot().cue.spokenText.includes(card.spokenText));
 assert(!n.snapshot().cue.spokenText.includes('СЕКРЕТНАЯ'));
 n.close();
 const noVoice=createNarrator({natural:true,cooldownMs:0,completionDriven:true});
 noVoice.observe(v(card));assert.equal(noVoice.snapshot().cue,null);noVoice.close();
 const hidden=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true});
 hidden.observe(v(card,'family','announcing',null));assert.equal(hidden.snapshot().cue,null);hidden.close();
});
test('full intro bank is cycled without immediate repetition in a category',()=>{
 const n=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true}),seen=new Set();
 const cards=catalog.categories[0].cards.slice(0,16);
 for(const card of cards){
  n.observe(v({...card,revealed:true}));const cue=n.snapshot().cue;
  const intro=CATEGORY_INTROS.body.family.find(line=>cue.spokenText.startsWith(line+' '));assert(intro);seen.add(intro);n.completeCue(cue.id);
 }
 assert.equal(seen.size,16);n.close();
});
