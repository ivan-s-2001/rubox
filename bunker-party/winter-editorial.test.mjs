import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import content from './winter-content.json' with {type:'json'};import classic from './classic.json' with {type:'json'};
import {winterPack,winterGreeting,winterDiscoveryNotes,winterCatastropheRemark,winterScenarioIds} from './winter.mjs';import {familyPack,adultPack,familyTextAllowed} from './audience.mjs';import {scenario} from './scenario.mjs';import {table,step} from './demo.mjs';import {createNarrator} from './ai-host.mjs';
const sha=x=>createHash('sha256').update(x,'utf8').digest('hex');
const months=x=>{const y=/([0-9]+) (?:год|года|лет)/u.exec(x),m=/([0-9]+) мес/u.exec(x);return (y?12*Number(y[1]):0)+(m?Number(m[1]):0)};
function cue(view){const n=createNarrator({enabled:true,natural:true,cooldownMs:0,completionDriven:true});n.observe(view);const c=n.snapshot().cue;n.close();return c;}
test('all 60 winter descriptions and story notes are distinct, reviewed and appropriate to their audience; no neutral deck edits',()=>{
 const desc=new Set();for(const [cat,cards] of Object.entries(content.categories)){assert.equal(cards.length,12);for(const c of cards){assert(c.description.length>=25&&c.description.length<=180);assert(!desc.has(c.description));desc.add(c.description);assert.equal(c.sha256,sha(c.text+'\n'+c.description));if(c.audience==='family')assert(familyTextAllowed(c.description),c.id);}}
 assert.equal(desc.size,60);for(const mode of ['family','adult']){const pack=mode==='family'?familyPack(classic):adultPack(classic);const winter=winterPack(pack,mode);assert.equal(winter.categories.flatMap(c=>c.cards).length,mode==='family'?371:551);assert.deepEqual(winter.categories.find(x=>x.id==='biology'),pack.categories.find(x=>x.id==='biology'));}
 for(const c of content.scenarios){const e=c.editorial;assert.equal(c.editorialSha256,sha(JSON.stringify(e)));for(const t of [e.shelterDescription,...Object.values(e.rooms),...Object.values(e.hooks),e.catastropheRemarks.family])assert(familyTextAllowed(t),t);assert.equal(Object.keys(e.rooms).length,3);}
 assert.equal(content.greetingSha256,sha(JSON.stringify(content.greeting)));for(const g of content.greeting.family)assert(familyTextAllowed(g));assert(familyTextAllowed(content.damagedRoomRemark));for(const mode of ['family','adult']){const g=new Set(Array.from({length:100},(_,i)=>winterGreeting({gameId:'id'+i,config:{newYear:true,audience:mode}})));assert.equal(g.size,3);assert.equal(winterGreeting({gameId:'id',config:{newYear:false,audience:mode}}),'');}
});
test('shelter hooks selected by actual generated food vs isolation, not invented equipment; all 8 × 2 ×4/5/16',()=>{
 let count=0,short=0,reserve=0;for(const audience of ['family','adult'])for(const id of winterScenarioIds(audience))for(const n of [4,5,16])for(let seed=1;seed<=50;seed++){
  const sc=content.scenarios.find(x=>x.id===id),r=scenario(n,'editorial-'+seed,id,{audience,newYear:true,secret:true,risk:true,damage:true}),[,isolation,food]=r.scenario.shelter.split('. ');const shortage=months(food)<months(isolation);assert(r.scenario.shelterDescription.endsWith(sc.editorial.hooks[shortage?'shortage':'reserve']));assert(r.scenario.shelterDescription.startsWith(sc.editorial.shelterDescription));short+=Number(shortage);reserve+=Number(!shortage);count++;
 }
 assert.equal(count,2400);assert(short>0&&reserve>0);console.log({shelterCases:count,short,reserve});
});
test('all 24 secret room descriptions appear only in actually revealed public discovery entries; damaged room note is truthful',()=>{
 const suffix=' (требуется ремонт)';for(const sc of content.scenarios)for(const [name,note] of Object.entries(sc.editorial.rooms))for(const damaged of [false,true]){
  const hidden={scenario:{id:sc.id},discoveryEntries:[]};assert.deepEqual(winterDiscoveryNotes(hidden),hidden);const shown={scenario:{id:sc.id},discoveryEntries:[{round:2,text:'Секретная комната — '+name+(damaged?suffix:'')}]};const result=winterDiscoveryNotes(shown);assert.equal(result.discoveryEntries[0].description,note+(damaged?' '+content.damagedRoomRemark:''));assert(!Object.hasOwn(shown.discoveryEntries[0],'description'));for(const other of content.scenarios.flatMap(x=>Object.values(x.editorial.rooms)).filter(x=>x!==note))assert(!JSON.stringify(result).includes(other));
 }
});
test('actual party: introduction hides shelter detail, revealed dossier includes its own winter explanation only; narrator reads full public details once',()=>{
 let found=false;for(let seed=1;seed<=20&&!found;seed++){
  const t=table(5,{newYear:true,audience:'family',specialMode:'off'},seed,'ny06');let v=t.show();assert(!v.scenario.shelterDescription);const g=cue(v);assert(g.spokenText.startsWith(winterGreeting(v)));assert(g.spokenText.includes(v.scenario.description));assert(g.spokenText.includes(winterCatastropheRemark(v)));assert(g.baseFallbackText.includes(v.scenario.description));step(t);v=t.show();assert(v.scenario.shelterDescription);const sh=cue(v);assert.equal(sh.spokenText.split(v.scenario.shelterDescription).length,2);step(t);step(t);
  for(let i=0;i<200;i++){v=t.show();if(t.g.phase==='final')break;if(t.g.phase==='reveal'&&t.g.speakerStage==='choose'){const p=t.g.players.find(x=>x.id===t.g.activeId);const c=p.cards.find(x=>!x.revealed&&x.id.includes(':ny-')&&(t.g.round!==1||x.categoryId==='profession'));if(c?.description){assert(!JSON.stringify(v).includes(c.description));const own=t.show(p.id);assert(own.me.cards.some(x=>x.id===c.id&&x.description===c.description));for(const q of t.g.players.filter(x=>x.id!==p.id))assert(!JSON.stringify(t.show(q.id)).includes(c.description));t.send(p.id,'reveal',{cardId:c.id,announceCard:true});const visible=t.show();assert(visible.lastRevealed.card.revealed&&visible.lastRevealed.card.description===c.description);const voice=cue(visible);assert(voice.spokenText.includes(c.text));assert.equal(voice.spokenText.split(c.description).length,2);assert(voice.baseFallbackText.includes(c.text));assert(!voice.baseFallbackText.includes(c.description));found=true;break;}}
   step(t);
  }
 }
 assert(found,'no real winter reveal found');
});
