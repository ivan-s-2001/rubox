import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import classic from '../classic.json' with {type:'json'};
import {familyPack,adultPack,familyTextAllowed} from '../audience.mjs';
import {normalizedCatalogue,cardDefinitions} from './card-definitions.mjs';
import {validatePack,createGame,applyGameAction,getPlayerView,getPublicView} from '../rules.ts';
import {createNarrator} from '../ai-host.mjs';
const expected=['profession','biology','body','health','hobby','phobia','personality','fact','inventory','skill'];
const ageStart=occupation=>/хирург|патологоанатом/iu.test(occupation)?26:/врач|терапевт|стоматолог|психиатр|ветеринар/iu.test(occupation)?24:/инженер|уч[её]н|психолог|юрист|адвокат|судь[яьи]|фармацевт|учитель|метеоролог|геолог/iu.test(occupation)?21:18;
const required=p=>{const d=p.cards.find(x=>x.categoryId==='profession').details,h=p.cards.find(x=>x.categoryId==='hobby').details;return Math.max(ageStart(d.occupation)+d.experienceYears,5+h.experienceYears,18);};
const bio=p=>p.cards.find(x=>x.categoryId==='biology');
const verify=p=>assert(bio(p).details.age>=required(p),`${bio(p).text} / ${p.cards.find(x=>x.categoryId==='profession').text}`);
const hash=t=>createHash('sha256').update(t).digest('hex');
test('all 900 records bound to original text fingerprints, 600 family safe; ten meaningful semantic fields, speech and unique values',()=>{
 assert.equal(Object.keys(cardDefinitions).length,900);
 for(const [audience,fn,count] of [['family',familyPack,60],['adult',adultPack,90]]){
  const old=fn(classic),deck=validatePack(normalizedCatalogue(old));assert.deepEqual(deck.categories.map(x=>x.id),expected);
  for(const [i,cat] of deck.categories.entries()){
   assert.equal(cat.cards.length,count);assert.equal(new Set(cat.cards.map(c=>c.text)).size,count);
   for(const c of cat.cards){const raw=old.categories[i].cards.find(x=>x.id===c.id);assert.equal(cardDefinitions[c.id].sourceSha256,hash(raw.text));assert(c.details&&c.spokenText);assert(!/\d/u.test(c.spokenText));
    if(audience==='family'){assert.equal(cardDefinitions[c.id].audience,'family');assert(familyTextAllowed(c.text)&&familyTextAllowed(c.spokenText));}
    if(cat.id==='profession'){assert(c.text.includes(c.details.occupation)&&c.text.includes(String(c.details.experienceYears)));}
    if(cat.id==='hobby'){assert(c.text.includes(c.details.hobby)&&c.text.includes(String(c.details.experienceYears)));}
    if(cat.id==='biology'){assert.match(c.text,/^(Мужчина|Женщина), \d+ (год|года|лет) · (фертилен|фертильна|бесплоден|бесплодна|репродуктивный статус неизвестен)$/u);if(c.details.sex==='female'&&c.details.age>=56)assert.notEqual(c.details.reproductiveStatus,'fertile');}
    if(cat.id==='body'){const {heightCm,weightKg,bodyType}=c.details,ratio=weightKg/(heightCm/100)**2;const range={компактное:[16,29],стройное:[16,29],среднее:[17,31],крепкое:[20,40],мускулистое:[20,40],плотное:[22,50],крупное:[22,50]}[bodyType];assert(range&&ratio>=range[0]&&ratio<=range[1],c.text);}
   }
  }
  const biology=deck.categories.find(c=>c.id==='biology').cards;assert.equal(biology.filter(c=>c.details.sex==='male').length,count/2);assert.equal(biology.filter(c=>c.details.sex==='female').length,count/2);
  const health=deck.categories.find(c=>c.id==='health').cards;assert(health.some(c=>c.details.healthKind==='condition'));assert(health.some(c=>c.details.healthKind==='injury'));if(audience==='adult')assert(health.filter(c=>c.details.healthKind==='dependence').length>=3);
 }
});
test('4–16 players, 40 seeds, both modes: fixed facts match age and professional education; no duplicate cards',()=>{
 let count=0;for(const fn of [familyPack,adultPack]){const pack=fn(classic);for(let n=4;n<=16;n++)for(let seed=0;seed<40;seed++){
  const g=createGame({pack,playerIds:Array.from({length:n},(_,i)=>'p'+i),seed,now:0,gameId:'test',specialMode:'off'});for(const p of g.players)verify(p);
  const all=[...g.players.flatMap(p=>p.cards.map(c=>c.id)),...Object.values(g.unusedCards).flat().map(x=>x.id)];assert.equal(new Set(all).size,all.length);count++;
 }}assert.equal(count,1040);
});
test('incompatible exchange returns private notice without consuming, changing cards, or leaking age',()=>{
 let g, a,b;
 for(let seed=0;seed<60;seed++){
  const next=createGame({pack:familyPack(classic),playerIds:['a','b','c','d','e','f'],seed,now:1,gameId:'compat',stages:['a','b','c','d','e']});
  const found=next.players.flatMap(p=>next.players.filter(q=>q!==p&&bio(q).details.age<required(p)).map(q=>[p,q]))[0];if(found){g=next;[a,b]=found;break;}
 }
 assert(g,'find genuine incompatible pair');g.phase='discussion';g.introBeat=null;g.round=2;g.phaseId='compat:2';for(const p of g.players)p.cards.find(c=>c.categoryId==='profession').revealed=true;
 a.abilities=[{kind:'swapHidden',used:false}];a.ability=a.abilities[0];const roster=g.players.map(p=>({id:p.id,name:p.id}));const action={type:'ability',phaseId:g.phaseId,abilityId:'swapHidden',confirm:true,targetId:b.id,categoryId:'biology'};
 const before=JSON.stringify(g.players.map(p=>p.cards)),reserve=JSON.stringify(g.unusedCards);let after=applyGameAction(g,{role:'player',id:a.id},action,1);
 assert.equal(JSON.stringify(after.players.map(p=>p.cards)),before);assert.equal(JSON.stringify(after.unusedCards),reserve);assert.equal(after.abilityEvents.length,0);
 const owner=getPlayerView(after,a.id,roster);assert.match(owner.me.abilities[0].notice,/несовместимо/);assert(!owner.me.abilities[0].used);assert(!JSON.stringify(getPublicView(after,roster)).includes('несовместимо'));assert(!JSON.stringify(getPlayerView(after,b.id,roster)).includes('несовместимо'));
 for(const p of after.players)verify(p);
});
test('all normalized public card announcements speak exact authored text, captions retain visible value, private metadata not read',()=>{
 for(const [audience,fn] of [['family',familyPack],['adult',adultPack]])for(const cat of normalizedCatalogue(fn(classic)).categories)for(const card of cat.cards){
  const shown={...card,categoryId:cat.id,title:cat.title,revealed:true};const n=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true});
  n.observe({gameId:'normal',phase:'reveal',phaseId:'open',speakerStage:'announcing',round:2,rounds:5,capacity:2,activeId:'p1',players:[{id:'p1',alive:true,revealed:[shown]}],lastRevealed:{playerId:'p1',card:shown},config:{audience}});
  const cue=n.snapshot().cue;assert(cue.text.includes(card.text),card.id);assert(cue.spokenText.includes(card.spokenText),card.id);n.close();
 }
});
