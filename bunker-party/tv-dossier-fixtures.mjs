// Real deck records (not invented copy); deterministic fixture equipment, then
// actual engine reveal action. Public states are used only for presentation QA.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {table,step} from './demo.mjs';
import {familyPack,adultPack} from './audience.mjs';
import {winterPack} from './winter.mjs';
const classic=JSON.parse(fs.readFileSync(new URL('./classic.json',import.meta.url),'utf8'));
let cases=[];let seq=0;
const norm=card=>(card.text+' '+(card.description??'')).trim();
const length=card=>norm(card).length;
const maxWord=card=>Math.max(...norm(card).split(/\s+/).map(w=>w.length));
function samples(cards){
 const sorted=[...cards].sort((a,b)=>length(a)-length(b));
 const longWords=[...cards].sort((a,b)=>maxWord(b)-maxWord(a));
 const details=[...cards].filter(c=>c.description).sort((a,b)=>b.description.length-a.description.length);
 return [...new Map([sorted[0],sorted[Math.floor(sorted.length/2)],...sorted.slice(-3),longWords[0],details[0]].filter(Boolean).map(x=>[x.id,x])).values()];
}
function snapshot(t,tag){return {...t.show(),tv:true,mine:null,leader:'p1',roomInstanceId:'dossier-'+seq,stamp:'dossier-'+seq+'-'+tag,narrator:{enabled:false},narration:{enabled:false,state:'off'}};}
for(const n of [5,16])for(const winter of [false,true])for(const audience of ['family','adult']){
 const base=audience==='family'?familyPack(classic):adultPack(classic);
 const pack=winter?winterPack(base,audience):base;
 for(const c of pack.categories)for(const card of samples(c.cards)){
  ++seq;
  const t=table(n,{newYear:winter,audience,specialMode:'abilities'},42);
  const targetRound=c.id==='profession'?1:2;
  for(let i=0;t.g.phase!=='reveal'||t.g.round!==targetRound||t.g.speakerStage!=='choose';i++){if(i>300)throw new Error('failed to reach reveal '+c.id);step(t);}
  const p=t.g.players.find(p=>p.id===t.g.activeId),dealt=p.cards.find(x=>x.categoryId===c.id);
  assert(dealt&&!dealt.revealed,c.id);
  Object.assign(dealt,card,{id:c.id+':'+card.id,categoryId:c.id,title:c.title,revealed:false});
  const hidden=t.g.players.find(x=>x.id!==p.id).cards.find(x=>!x.revealed);const sentinel='QA_СКРЫТАЯ_КАРТОЧКА_'+seq;hidden.text=sentinel;
  const choose=snapshot(t,'choose');assert(!JSON.stringify(choose).includes(sentinel));
  t.send(p.id,'reveal',{cardId:dealt.id,announceCard:true});const announce=snapshot(t,'announce');
  assert.equal(announce.lastRevealed.card.text,card.text);assert.equal(announce.lastRevealed.card.categoryId,c.id);assert.equal(announce.lastRevealed.card.revealed,true);assert(!JSON.stringify(announce).includes(sentinel));
  t.send(p.id,'begin-speech');const speak=snapshot(t,'speak');assert.equal(speak.lastRevealed.card.text,card.text);assert(!JSON.stringify(speak).includes(sentinel));
  cases.push({n,winter,audience,category:c.id,cardId:card.id,text:card.text,categoryTitle:c.title,description:card.description??'',sentinel,choose,announce,speak});
 }
}
console.log(JSON.stringify(cases));
