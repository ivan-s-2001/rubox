import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyGameAction,getPublicView,getPlayerView,allResponsesIn} from './rules.ts';
import classic from './classic.json' with {type:'json'};
const ids=['a','b','c','d'],roster=ids.map(id=>({id,name:id}));
const game=(story=false)=>createGame({pack:{...classic,scenarios:[{id:'05',title:'Сценарий',description:'Катастрофа',shelter:'Укрытие',threat:'Угроза'}]},playerIds:ids,seed:11,now:1,scenarioId:'05',storyMode:story,secret:true,gameId:'hold'});
const pub=g=>getPublicView(g,roster),me=(g,id)=>getPlayerView(g,id,roster).me;
const send=(g,id,type,extra={},now=1)=>applyGameAction(g,{role:id===null?'host':'player',id:id??'host'},{type,phaseId:g.phaseId,...extra},now);
const voteFixture=()=>{const g=game();g.phase='vote';g.introBeat=null;g.round=4;g.ballot=1;g.candidates=[...ids];g.deadline=100;g.phaseId='hold:10';g.revision=10;return g;};
const ballots=[['a','b'],['b','a'],['c','a'],['d','b']];
test('a late pause cannot freeze an expired ballot, one remaining millisecond can be resumed exactly',()=>{
  const g=voteFixture();
  for(const phase of ['vote','runoff','story-vote']){
    const state={...g,phase};
    for(const now of [100,101])assert.throws(()=>send(state,null,'pause',{},now),/вышло/);
    const frozen=send(state,null,'pause',{},99);
    assert.equal(frozen.remainingMs,1);
    assert.equal(send(frozen,null,'pause',{},200),frozen);
    const resumed=send(frozen,null,'resume',{},700);
    assert.equal(resumed.deadline,701);
    assert.equal(send(resumed,null,'resume',{},701),resumed);
  }
  const submitted=send(g,'a','vote',{targetId:'b'},99);
  assert.throws(()=>send(submitted,'c','vote',{targetId:'b'},100),/Время вышло/);
  const ended=send(submitted,null,'tick',{},100);
  assert.equal(ended.result.eliminatedId,'b');
  assert.equal(ended.result.abstained,3);
});
test('voice hold counts eligible seats only and never releases a different phase',()=>{
  let g=voteFixture();
  g.voteBannedIds=['d'];
  assert.equal(allResponsesIn(game()),false);
  for(const [id,targetId] of ballots.slice(0,3)){
    assert.equal(allResponsesIn(g),false);
    g=send(g,id,'vote',{targetId,holdPresentation:true});
  }
  assert.equal(pub(g).submitted,3);
  assert.equal(pub(g).eligible,3);
  assert.equal(allResponsesIn(g),true);
  assert.equal(allResponsesIn(send(g,null,'advance',{confirm:true})),false);
});
test('ordinary last ballot acknowledged immediately, exact phase ID/deadline preserved; host closes tie, unaffected default result',()=>{const g=voteFixture();let held=g,normal=g;for(const [id,targetId] of ballots){held=send(held,id,'vote',{targetId,holdPresentation:true});normal=send(normal,id,'vote',{targetId});}assert.equal(held.phase,'vote');assert.equal(held.phaseId,g.phaseId);assert.equal(held.deadline,g.deadline);assert.equal(pub(held).submitted,4);assert.equal(pub(held).eligible,4);assert.equal(held.result,null);assert(!me(held,'d').canVote);assert.equal(me(held,'d').voteTargetId,'b');assert.throws(()=>send(held,'d','vote',{holdPresentation:true,targetId:'a'}),/уже принят/);assert.throws(()=>send(held,null,'advance'),/ещё идёт/);const closed=send(held,null,'advance',{confirm:true});assert.equal(closed.phase,'defense');assert.notEqual(closed.phaseId,g.phaseId);assert.deepEqual(closed.result,normal.result);assert.equal(normal.phase,'defense');assert.equal(closed.players.filter(p=>p.alive).length,4);assert.throws(()=>send(closed,'d','vote',{targetId:'a',phaseId:g.phaseId}),/этап/);});
test('held runoff final vote closes only on confirmed host, preserves elimination/scoring',()=>{let normal=voteFixture();for(const [id,targetId] of ballots)normal=send(normal,id,'vote',{targetId});normal=send(normal,null,'advance');assert.equal(normal.phase,'runoff');let held=normal;const p=normal.phaseId,deadline=normal.deadline;const runoff=[['a','b'],['b','a'],['c','a'],['d','a']];for(const [id,targetId] of runoff){held=send(held,id,'vote',{targetId,holdPresentation:true});normal=send(normal,id,'vote',{targetId,holdPresentation:false});}assert.equal(held.phase,'runoff');assert.equal(held.phaseId,p);assert.equal(held.deadline,deadline);assert.equal(held.players.filter(x=>x.alive).length,4);assert.equal(pub(held).submitted,4);held=send(held,null,'advance',{confirm:true});assert.equal(held.phase,'elimination');assert.deepEqual(held.result,normal.result);assert.deepEqual(pub(held).players.map(x=>x.alive),pub(normal).players.map(x=>x.alive));});
test('story vote stores last secret ballot with no result, no secret content revealed until confirmed release',()=>{let g=game(true);g.phase='discussion';g.introBeat=null;g.round=1;g.ballot=1;g.phaseId='hold:15';g.revision=15;g=send(g,null,'advance',{confirm:true});assert.equal(g.phase,'story-vote');let held=g,normal=g;const p=g.phaseId,deadline=g.deadline;const option=pub(g).story.ballot.options[0].id;for(const id of ids){held=send(held,id,'story-vote',{targetId:option,holdPresentation:true});normal=send(normal,id,'story-vote',{targetId:option});}assert.equal(held.phase,'story-vote');assert.equal(held.phaseId,p);assert.equal(held.deadline,deadline);assert.equal(pub(held).story.ballot.submitted,4);assert.equal(pub(held).story.result,null);assert.equal(pub(held).story.rooms.filter(r=>r.secret).length,0);assert(!me(held,'d').canStoryVote);assert.equal(me(held,'d').storyChoiceId,option);assert.throws(()=>send(held,'d','story-vote',{holdPresentation:true,targetId:option}));assert.throws(()=>send(held,null,'advance'),/ещё идёт/);held=send(held,null,'advance',{confirm:true});assert.equal(held.phase,'story-result');assert.deepEqual(pub(held).story.result,pub(normal).story.result);assert.equal(pub(held).story.rooms.filter(r=>r.secret).length,1);assert.equal(held.players.filter(x=>x.alive).length,4);});
test('final advice stores all plans without advancing, explicit host release preserves result and timings',()=>{let g=game();g.phase='threat';g.introBeat=null;g.round=5;g.phaseId='hold:20';g.revision=20;g.deadline=null;let held=g,normal=g;for(const id of ids){const value='План '+id;held=send(held,id,'advice',{value,holdPresentation:true});normal=send(normal,id,'advice',{value});}assert.equal(held.phase,'threat');assert.equal(held.phaseId,g.phaseId);assert.equal(held.deadline,null);assert.equal(pub(held).submitted,4);assert.equal(me(held,'d').advice,'План d');assert(!me(held,'d').canAdvise);assert.throws(()=>send(held,'d','advice',{value:'Повтор',holdPresentation:true}),/уже принят/);assert.deepEqual(pub(held).advice,{});held=send(held,null,'advance',{confirm:true});assert.equal(held.phase,'final');assert.equal(normal.phase,'final');assert.deepEqual(pub(held).advice,pub(normal).advice);assert.deepEqual(pub(held).plans,pub(normal).plans);});
