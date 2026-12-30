import test from 'node:test';
import assert from 'node:assert/strict';
import { abilityMeta, abilityKinds } from './ability-catalog.ts';
import { createGame, applyGameAction, getPublicView, getPlayerView } from './rules.ts';
import { table, step } from './demo.mjs';
import classic from './classic.json' with {type:'json'};

const ids=Array.from({length:16},(_,i)=>'p'+(i+1));
const roster=ids.map(id=>({id,name:id,online:true}));
function fixture(kind,n=16){
 const g=createGame({pack:{...classic,scenarios:[{id:'one',title:'Тест',description:'Сценарий',shelter:'Убежище',threat:'Угроза'}]},playerIds:ids.slice(0,n),seed:'power',now:1,gameId:'powers',stages:['a','b','c','d','e']});
 g.phase='discussion';g.introBeat=null;g.round=2;g.ballot=1;g.deadline=null;
 g.phaseId='powers:1';g.revision=1;g.order=g.players.map(p=>p.id);
 for(const p of g.players) p.cards.find(c=>c.categoryId==='profession').revealed=true;
 if(kind)equip(g,'p1',kind);
 return g;
}
function equip(g,id,...kinds){const p=g.players.find(x=>x.id===id);p.abilities=kinds.map(kind=>({kind,used:false}));p.ability=p.abilities[0]??null;}
function me(g,id='p1'){return getPlayerView(g,id,roster).me}
function apply(g,id,type,extra={},now=1){
 return applyGameAction(g,{role:id===null?'host':'player',id:id??'tv'},{type,phaseId:g.phaseId,...extra},now);
}
function power(g,id='p1',kind=me(g,id).abilities[0]?.kind){return me(g,id).abilities.find(a=>a.kind===kind)}
function play(g,id='p1',kind=power(g,id).kind,option=power(g,id,kind).options[0]){
 assert.ok(option,`No legal option: ${kind} ${g.phase} round=${g.round}`);
 return apply(g,id,'ability',{abilityId:kind,confirm:true,...option});
}
const byCards=g=>g.players.flatMap(p=>p.cards.map(c=>({id:c.id,owner:p.id,categoryId:c.categoryId,revealed:c.revealed})));
const publicView=g=>getPublicView(g,roster);
function integrity(g){
 const cards=byCards(g),reserve=Object.values(g.unusedCards).flat().map(x=>x.id),all=cards.map(x=>x.id).concat(reserve);
 assert.equal(new Set(all).size,all.length,'duplicate dealt/reserve card');
 for(const p of g.players){
   assert.equal(new Set(p.cards.map(c=>c.categoryId)).size,p.cards.length);
   assert.equal(p.cards.filter(c=>c.categoryId==='profession').length,1);
 }
 assert.equal(new Set(g.abilityEvents.map(e=>e.id)).size,g.abilityEvents.length);
}
test('47 meaningful active cards and no duplicates in 32 dealt cards; off zero',()=>{
 assert.equal(abilityKinds.length,47);
 assert.equal(new Set(Object.values(abilityMeta).map(x=>x.title)).size,47);
 for(const n of [4,5,16])for(const mode of ['abilities','mixed','off'])for(let seed=0;seed<5;seed++){
  const t=table(n,{specialMode:mode},seed),dealt=t.g.players.flatMap(p=>p.abilities.map(a=>a.kind));
  assert.equal(dealt.length,mode==='off'?0:n*2);
  assert.equal(new Set(dealt).size,dealt.length);
  for(const p of t.g.players)assert.equal(p.ability??null,p.abilities[0]??null);
  assert.equal(t.g.players.filter(p=>p.goal).length,mode==='mixed'?Math.ceil(n/3):0);
 }
});
for(const kind of abilityKinds)test('Actual effect: '+kind,()=>{
 let g=fixture(kind),{op}=abilityMeta[kind];
 if(kind==='cancelBoost')g.weightBonus='p2';
 const before=byCards(g),privateBefore=JSON.stringify(g.players.map(p=>p.cards));
 const beforeReserve=Object.values(g.unusedCards).flat().length;
 const beforePublic=publicView(g);
 const opts=power(g).options;
 assert.ok(opts.length,kind);
 let choice=opts[0];const phaseId=g.phaseId;
 assert.throws(()=>apply(g,'p1','ability',{abilityId:kind,...choice}),/Подтвердите/);
 const initial=JSON.stringify(g.players.map(p=>p.cards)),reserve=JSON.stringify(g.unusedCards);let success=false;
 for(const opt of opts){const next=play(g,'p1',kind,opt);if(next.abilityEvents.length===g.abilityEvents.length){assert.match(power(next).notice,/сочетание карт несовместимо/);assert.equal(JSON.stringify(next.players.map(p=>p.cards)),initial);assert.equal(JSON.stringify(next.unusedCards),reserve);assert(!power(next).used);continue;}g=next;choice=opt;success=true;break;}
 assert(success,kind+' no compatible actual option');
 assert.equal(g.phaseId,phaseId);
 assert.equal(power(g).used,true);
 assert.equal(power(g).canUse,false);
 assert.equal(g.abilityEvents.length,1);
 assert.throws(()=>play(g,'p1',kind,choice),/уже использована/);
 const event=publicView(g).abilityEvents[0];
 assert.equal(event.kind,kind);
 assert.equal(event.playerId,'p1');
 const after=byCards(g);
 const beforeProfession=before.filter(c=>c.categoryId==='profession');
 assert.deepEqual(after.filter(c=>c.categoryId==='profession'),beforeProfession);
 if(op==='reveal'){
  const n=after.filter(c=>c.revealed).length-before.filter(c=>c.revealed).length;
  assert.ok(n>0);assert.equal(event.revealed.length,n);
  assert.equal(g.roundCards.length,n);
  assert.deepEqual(after.map(x=>x.id),before.map(x=>x.id));
  for(const item of event.revealed){assert.ok(item.card.revealed);assert.ok(publicView(g).players.find(p=>p.id===item.playerId).revealed.find(c=>c.id===item.card.id));}
 }else if(op==='reroll'){
  const n=beforeReserve-Object.values(g.unusedCards).flat().length;
  assert.ok(n>0);assert.equal(before.filter(x=>!after.some(y=>y.id===x.id)).length,n);
  assert.equal(event.targetId,undefined);assert.equal(event.categoryId,undefined);assert.equal(event.revealed,undefined);
 }else if(op==='swap'){
  assert.deepEqual(after.map(x=>x.id).sort(),before.map(x=>x.id).sort());
  assert.ok(before.filter(x=>after.find(y=>y.id===x.id).owner!==x.owner).length>=2);
  assert.equal(event.targetId,undefined);assert.equal(event.categoryId,undefined);assert.equal(event.affectedIds,undefined);
 }else if(op==='peek'||op==='reserve'){
  assert.equal(JSON.stringify(g.players.map(p=>p.cards)),privateBefore);
  assert.ok(power(g).inspectedCards.length>0);
  assert.ok(power(g).inspectedCards.every(x=>!x.card.revealed));
  assert.equal(event.targetId,undefined);assert.equal(event.categoryId,undefined);assert.equal(event.affectedIds,undefined);
  assert(!JSON.stringify(publicView(g)).includes('inspectedCards'));
  assert(!JSON.stringify(me(g,'p16').abilities).includes('inspectedCards'));
  for(const x of power(g).inspectedCards)assert(!JSON.stringify(publicView(g)).includes(JSON.stringify(x.card)));
 }else if(op==='voteBoost')assert.equal(g.weightBonus,choice.targetId);
 else if(op==='voteShield')assert.equal(g.voteShield,choice.targetId);
 else if(op==='voteDeflect')assert.equal(g.voteDeflect,choice.targetId);
 else if(['voteCancelBoost','voteBanBoost'].includes(op)){assert.equal(g.weightBonus,null);assert.equal(g.voteBoostBlocked,true);}
 else if(op==='discover'){assert.ok(publicView(g).discoveries.length>beforePublic.discoveries.length);assert.equal(event.discovered.length,publicView(g).discoveries.length-beforePublic.discoveries.length);for(const d of event.discovered)assert.ok(publicView(g).discoveryEntries.some(x=>x.round===d.round&&x.text===d.text));}
 integrity(g);
});
for(const n of [5,16])test('Serialized '+n+' same-phase valid requests, duplicate and private rejections',()=>{
 let g=fixture(null,n);g.round=3;
 for(const p of g.players)equip(g,p.id,'revealOwn','peekOther');
 const stable=g.phaseId;
 const requests=g.players.map(p=>({id:p.id,option:power(g,p.id,'revealOwn').options[0]}));
 for(const {id,option} of requests)g=apply(g,id,'ability',{phaseId:stable,abilityId:'revealOwn',confirm:true,...option});
 assert.equal(g.phaseId,stable);assert.equal(g.abilityEvents.length,n);
 assert.equal(new Set(g.abilityEvents.map(x=>x.id)).size,n);
 for(const {id,option} of requests){assert.throws(()=>play(g,id,'revealOwn',option));assert.equal(power(g,id,'revealOwn').used,true);}
 const actor='p1',target='p2';
 const opt=power(g,actor,'peekOther').options.find(o=>o.targetId===target);
 g=play(g,actor,'peekOther',opt);
 assert.equal(g.abilityEvents.length,n+1);
 assert.equal(power(g,actor,'peekOther').used,true);
 const previous=structuredClone(g);
 assert.throws(()=>apply(g,'p2','ability',{abilityId:'peekOther',confirm:true,targetId:'nope',categoryId:'empty'}),/недоступна/);
 assert.deepEqual(g,previous);
 assert.equal(publicView(g).abilityEvents.at(-1).targetId,undefined);
 integrity(g);
});
test('Two simultaneous reveals of same target and category: first commits, second not consumed',()=>{
 let g=fixture();equip(g,'p1','revealOther');equip(g,'p2','revealOther');
 const option=power(g).options.find(o=>o.targetId==='p3');
 g=play(g,'p1','revealOther',option);
 const before=structuredClone(g);
 assert.throws(()=>play(g,'p2','revealOther',option),/недоступна/);
 assert.deepEqual(g,before);
 assert.equal(power(g,'p2').used,false);
 assert.equal(g.abilityEvents.length,1);
});
function voting(g){
 g.phase='vote';g.phaseId='powers:vote';g.deadline=30001;g.candidates=g.players.filter(p=>p.alive).map(p=>p.id);g.votes={};return g;
}
test('Pending same-category conflict, stable vote unchanged, private failure, successful commit once',()=>{
 let g=voting(fixture());equip(g,'p1','revealOther');equip(g,'p2','revealOther');equip(g,'p3','revealOwn');
 const option=power(g,'p1').options.find(o=>o.targetId==='p16');
 g=play(g,'p1','revealOther',option);
 g=play(g,'p2','revealOther',option);
 assert.equal(power(g).pending,true);assert.equal(power(g).used,false);
 assert.equal(g.abilityEvents.length,0);assert.equal(g.phaseId,'powers:vote');
 assert.throws(()=>play(g,'p1','revealOther',option),/ожидает/);
 const cancel=power(g,'p3').options[0];g=play(g,'p3','revealOwn',cancel);
 g=apply(g,'p3','cancelAbility',{abilityId:'revealOwn'});
 assert.equal(power(g,'p3').pending,false);
 assert.equal(power(g,'p3').used,false);
 assert(!JSON.stringify(publicView(g)).includes('Отложенное действие'));
 for(const p of g.players){g=apply(g,p.id,'vote',{targetId:p.id==='p3'?'p4':'p3'});if(g.phase!=='vote')break;}
 assert.equal(g.phase,'elimination');
 assert.equal(g.result.eliminatedId,'p3');
 g=apply(g,null,'advance',{confirm:true});
 assert.equal(g.phase,'discussion');assert.equal(g.ballot,2);
 assert.equal(power(g,'p1').used,true);assert.equal(power(g,'p2').used,false);
 assert.equal(power(g,'p2').pending,false);assert.match(power(g,'p2').notice,/не потрачена/);
 assert.equal(g.abilityEvents.length,1);
 assert(!JSON.stringify(publicView(g)).includes('Цель изменилась'));
 assert(!JSON.stringify(me(g,'p1')).includes('Цель изменилась'));
 assert.throws(()=>apply(g,'p1','ability',{phaseId:'powers:vote',abilityId:'revealOther',confirm:true,...option}),/этап/);
});
test('Vote constraints use raw submitted ballots; empty retry preserves effects; results reset modifiers',()=>{
 let g=fixture();equip(g,'p1','protectSelf');equip(g,'p2','deflectSelf');equip(g,'p3','doubleVote');
 g=play(g,'p1');g=play(g,'p2');g=play(g,'p3');
 const shield=g.voteShield,deflect=g.voteDeflect,bonus=g.weightBonus;
 assert.equal(shield,'p1');assert.equal(deflect,'p2');assert.equal(bonus,'p3');assert.deepEqual(publicView(g).voteConstraints,{shieldId:'p1',deflectId:'p2',boostId:'p3'});
 g=apply(g,null,'advance',{confirm:true});
 assert.equal(g.phase,'vote');assert(!g.candidates.includes('p1'));
 const end=g.deadline;
 g=apply(g,null,'tick',{},end);
 assert.equal(g.phase,'vote');assert.equal(g.voteShield,shield);assert.equal(g.voteDeflect,deflect);assert.equal(g.weightBonus,bonus);
 assert(!g.candidates.includes(shield));assert.throws(()=>apply(g,'p4','vote',{targetId:'p1'},end+1));
 for(const p of g.players){
   g=apply(g,p.id,'vote',{targetId:p.id==='p2'?'p4':'p2'},end+1);
   if(g.phase!=='vote')break;
 }
 assert.equal(g.phase,'elimination');assert.equal(g.result.shield.playerId,'p1');
 assert.equal(g.result.deflection.playerId,'p2');assert.equal(g.result.deflection.applied,true);
 assert.equal(g.result.weightBonus.applied,true);assert.equal(g.result.ballots,16);
 assert.equal(Object.values(g.result.counts).reduce((a,b)=>a+b),16);
 assert.equal(g.voteShield,null);assert.equal(g.voteDeflect,null);assert.equal(g.weightBonus,null);assert.deepEqual(publicView(g).voteConstraints,{});
});
test('Double weight canceled before vote, later boost rejects privately; cannot edit ongoing ballot',()=>{
 let g=fixture();equip(g,'p1','doubleVote');equip(g,'p2','cancelBoost');equip(g,'p3','boostOther');
 g=play(g,'p1');g=play(g,'p2');
 assert.equal(g.voteBoostBlocked,true);assert.equal(g.weightBonus,null);
 assert.equal(power(g,'p3').canUse,false);
 assert.throws(()=>apply(g,'p3','ability',{abilityId:'boostOther',targetId:'p4',confirm:true}));
 assert.equal(power(g,'p3').used,false);
 g=apply(g,null,'advance',{confirm:true});
 g=apply(g,'p1','vote',{targetId:'p4'});
 const old=structuredClone(g.votes);
 g=play(g,'p3','boostOther',power(g,'p3').options.find(o=>o.targetId==='p4'));
 assert.equal(power(g,'p3').pending,true);
 assert.deepEqual(g.votes,old);assert.equal(g.weightBonus,null);
});
test('Private read-only access during vote and active speaker, no stale replay',()=>{
 let g=voting(fixture());equip(g,'p1','peekOther','revealOwn');
 const before=JSON.stringify(g.votes);
 g=play(g,'p1','peekOther');
 assert.equal(power(g,'p1','peekOther').used,true);assert.equal(g.phase,'vote');
 assert.equal(JSON.stringify(g.votes),before);
 g=play(g,'p1','revealOwn');assert.equal(power(g,'p1','revealOwn').pending,true);
 assert.equal(g.abilityEvents.length,1);
});
test('Random complete honest matches 4,5,16 with played/queued powers and reserve uniqueness',()=>{
 for(const n of [4,5,16])for(const mode of ['abilities','mixed','off'])for(let seed=1;seed<=3;seed++){
   const t=table(n,{specialMode:mode},seed);
   let count=0;
   for(;count<450&&t.g.phase!=='final';count++){
     if(['discussion','reveal','round','vote','runoff'].includes(t.g.phase)){
       for(const p of t.g.players.filter(x=>x.alive)){
         for(const kind of t.show(p.id).me.abilities.map(a=>a.kind)){
           const power=t.show(p.id).me.abilities.find(a=>a.kind===kind);
           if(!power.canUse||!power.options.length||(count+seed)%3===0)continue;
           const option=power.options[(seed+count)%power.options.length];
           const before=JSON.stringify(t.g.players.map(p=>p.cards));t.send(p.id,'ability',{abilityId:power.kind,confirm:true,...option});const updated=t.show(p.id).me.abilities.find(a=>a.kind===kind);if(updated?.notice?.includes('несовместимо')){assert(!updated.used);assert.equal(JSON.stringify(t.g.players.map(p=>p.cards)),before);}
         }
       }
     }
     integrity(t.g);step(t);
   }
   assert.equal(t.g.phase,'final',`Game failed: ${n}/${mode}/${seed}`);
   assert.equal(t.g.players.filter(p=>p.alive).length,Math.floor(n/2));
   assert.ok(t.g.abilityEvents.length<=2*n);
   assert.ok(t.g.players.every(p=>p.abilities.every(a=>!a.pending)));
 }
});
