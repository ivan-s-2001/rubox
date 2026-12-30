// Actual engine lobby/tutorial/game projections, deterministic for presentation QA.
import assert from 'node:assert/strict';
import {lobby,view,dispatch,phaseIdFor} from './session.mjs';import {step} from './demo.mjs';import {scenarioIdsFor} from './audience.mjs';import {winterScenarioIds} from './winter.mjs';import {scenario} from './scenario.mjs';
const names=['Александр Константинопольский','КонстантинопольскийАлександрXX','Надежда','Елизавета','Владимир','Валентина','Семён','Анастасия','Дмитрий','Полина','Наталья','Екатерина','Михаил','Сергей','Варвара','Геннадий'];
function table(n,config,seed){let s=lobby('rebrandqa'),clock=1000;function send(id,type,a={}){const who=id===null?{role:'host',id:'tv'}:{role:'player',id};s=dispatch(s,who,{phaseId:phaseIdFor(s),type,...a},++clock);return s.game;}
 send(null,'settings',{value:{rulesGuide:true,...config}});for(let i=1;i<=n;i++){send('p'+i,'join',{value:names[i-1]});Object.assign(s.roster.at(-1),{avatar:i,online:true});send('p'+i,'ready',{value:i!==n});}return {send,get g(){return s.game;},get s(){return s;},show:id=>view(s,id)};}
let parties=[];let serial=0;
function makeSnap(t,tag,sentinel){const p=t.show(); const uid=p.activeId||p.candidates?.[0]||t.s.roster[1].id;const host=t.s.roster[0].id;
 const base={roomInstanceId:'rebrand-'+serial,stamp:'rebrand-'+serial+'-'+tag,leader:host,urls:['http://127.0.0.1'],narrator:{enabled:false},narration:{enabled:false,state:'off'},serverNow:1000,clock:1000};
 const tv={...p,...base,tv:true,mine:null};assert(!JSON.stringify(tv).includes(sentinel));
 const phone={...t.show(uid),...base,tv:false,mine:uid};const phoneHost={...t.show(host),...base,tv:false,mine:host};
 return {tag,tv,phone,phoneHost,phoneId:uid,hostId:host};}
function voteTie(t){let g=t.g;const eligible=g.players.filter(p=>t.show(p.id).me.canVote).map(p=>p.id),c=g.candidates.slice(0,3);if(c.length<3||eligible.length<4)return false;
 const goal=eligible.length%2?[Math.floor(eligible.length/2),Math.floor(eligible.length/2),1]:[eligible.length/2,eligible.length/2,0];let assignments=[];
 function solve(i){if(i===eligible.length)return true;for(let j=0;j<c.length;j++)if(goal[j]&&eligible[i]!==c[j]){goal[j]--;assignments.push([eligible[i],c[j]]);if(solve(i+1))return true;assignments.pop();goal[j]++;}return false;}
 if(!solve(0))return false;for(const [id,targetId] of assignments)t.send(id,'vote',{targetId});return true;
}
for(const n of [5,16])for(const winter of [false,true])for(const audience of ['family','adult']){
 const t=table(n,{newYear:winter,audience,specialMode:'mixed'},42),states=[],seen=new Set();serial++;const sentinel='QA_СКРЫТАЯ_КАРТОЧКА_'+serial;
 let sentinelOriginal=null,sentinelCardId=null,sentinelOwnerId=null;const add=(tag,force=false)=>{if(!seen.has(tag)||force){const marker=t.g?.players.find(p=>p.id===sentinelOwnerId)?.cards.find(c=>c.id===sentinelCardId);if(marker?.revealed&&marker.text===sentinel)marker.text=sentinelOriginal;seen.add(tag);states.push(makeSnap(t,tag,sentinel));}};
 add('lobby-wait');t.send('p'+n,'ready',{value:true});add('lobby-ready');
 const available=winter?winterScenarioIds(audience):scenarioIdsFor(audience);const candidates=available.flatMap(id=>{try{return[scenario(n,42,id,{newYear:winter,audience}).scenario]}catch{return[]}});const selected=[...candidates].sort((a,b)=>(b.description?.length??0)-(a.description?.length??0))[0];assert(selected);
 t.send(null,'start',{seed:42,scenarioId:selected.id});
 const sentinelOwner=t.g.players.at(-1);const hidden=sentinelOwner.cards.find(c=>c.categoryId==='fact');assert(hidden&&!hidden.revealed);sentinelOriginal=hidden.text;sentinelCardId=hidden.id;sentinelOwnerId=sentinelOwner.id;hidden.text=sentinel;
 while(t.show().phase==='rules'){add('rules-'+t.show().rulesGuide.page);t.send(null,'rule-next');}
 let tie=false,ability=false;
 for(let i=0;i<450;i++){
  const g=t.g,d=t.show();const p=g.phase;
  if(p==='intro'){add('intro-'+d.introBeat);step(t);continue;}
  if(p==='round'){add('round-'+g.round);step(t);continue;}
  if(p==='reveal'){
   const a=g.players.find(x=>x.id===g.activeId);if(g.speakerStage==='choose'){
    add('reveal-choose-'+g.round);
    const cards=a.cards.filter(c=>!c.revealed&&c.text!==sentinel&&(g.round!==1||c.categoryId==='profession'));const selected=[...cards].sort((a,b)=>(b.text.length+(b.description?.length??0))-(a.text.length+(a.description?.length??0)))[0];assert(selected);
    t.send(a.id,'reveal',{cardId:selected.id,announceCard:true});add('reveal-announce-'+g.round);continue;
   }
   if(g.speakerStage==='announcing'){t.send(a.id,'begin-speech');add('reveal-speak-'+g.round);continue;}
   t.send(a.id,'done');continue;
  }
  if(p==='discussion'){
   add('discussion-'+g.round);
   if(!ability){const x=g.players[0];x.abilities=[{kind:'discoverNext',used:false}];x.ability=x.abilities[0];const a=t.show(x.id).me.abilities.find(a=>a.kind==='discoverNext');if(a?.canUse&&a.options?.length){const old=g.abilityEvents.length;t.send(x.id,'ability',{abilityId:a.id,confirm:true,...a.options[0]});if(t.g.abilityEvents.length>old){ability=true;add('ability-used');}}}
   step(t);continue;
  }
  if(p==='vote'){add('vote-'+g.round);if(!tie&&voteTie(t)){tie=t.g.phase==='defense'||t.g.phase==='runoff';continue;}step(t);continue;}
  if(p==='defense'){add('defense');step(t);continue;}
  if(p==='runoff'){add('runoff');step(t);continue;}
  if(p==='elimination'){add('elimination-'+g.round);step(t);continue;}
  if(p==='threat'){add('threat');const current=[...g.players];for(let j=0;j<current.length;j++){const p=current[j],owner=current[(j+1)%current.length],card=owner.cards.find(c=>c.revealed);const value='Сначала проверим запасы и распределим обязанности. '+(j%2?'Организуем безопасную смену, связь и ремонт, чтобы каждый человек понимал свою роль и мог передать знания следующей группе.':'Соберём инструменты, проверим связь с соседями и подготовим запасной путь. Внимательно выслушаем предложения команды. ')+`План ${j+1}.`;t.send(p.id,'advice',{value,targetId:owner.id,cardId:card.id});}continue;}
  if(p==='final'){add('final');const ids=g.players.map(p=>p.id);assert(t.show().goalResults.length>0,'mixed fixture should have goals');for(let j=0;j<ids.length;j++){t.send(ids[j],'support-plan',{targetId:ids[(j+1)%ids.length]});if(j===Math.floor(ids.length/2)-1)add('final-plans-partial');}add('final-plans-closed');assert(t.show().plans.closed);break;}
  throw Error('Unhandled phase '+p);
 }
 assert(states.some(s=>s.tag==='final'));assert(ability,'missing actual special card');assert(states.some(s=>s.tag==='defense')&&states.some(s=>s.tag==='runoff'),'missing tie path');
 parties.push({n,winter,audience,sentinel,owner:sentinelOwner.id,selected:selected.id,states});
}
console.log(JSON.stringify(parties));
