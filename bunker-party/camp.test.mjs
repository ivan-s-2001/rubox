import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {step, table, run} from './demo.mjs';
import {dispatch,view} from './session.mjs';
import {advanceCamp} from './camp.mjs';
import questions from './content/air-questions.json' with {type:'json'};

function until(t,phase,speakerStage){
  for(let i=0;i<350;i++){
    if(t.g.phase===phase&&(!speakerStage||t.g.speakerStage===speakerStage))return;
    step(t);
  }
  throw Error(phase);
}
function outside(n=5,campVotes=false){
  const t=table(n,{campVotes});
  until(t,'elimination');
  const id=t.g.result.eliminatedId;
  step(t);
  return {t,id};
}

test('air time is optional, one signal per listener, stable ties, only the speaker can lock the current prompt',()=>{
  const {t,id}=outside();
  assert.throws(()=>t.send(id,'ask',{value:1}));
  until(t,'reveal','speaking');
  const {activeId,phaseId}=t.g, [a,b,c]=t.g.players.filter(p=>p.alive&&p.id!==activeId).map(p=>p.id);
  const state=t.g;
  assert.equal(t.show(id).me.radio.weight,2);
  assert.equal(t.show(a).me.radio.weight,1);
  assert.equal(t.show(activeId).me.radio,undefined);
  assert.throws(()=>t.send(null,'ask',{value:1}));
  assert.throws(()=>t.send(activeId,'ask',{value:1}));
  for(const value of [-1,3,null,'1',{},0.3])assert.throws(()=>t.send(id,'ask',{value}));
  t.send(a,'ask',{value:0});
  assert.equal(t.show().floor.support,1);
  const rev=t.s.revision;
  t.send(a,'ask',{value:0});
  assert.equal(t.s.revision,rev);
  assert.throws(()=>t.send(a,'ask',{value:1}));
  t.send(id,'ask',{value:1});
  assert.deepEqual(t.show().floor,{id:1,text:t.show(id).me.radio.choices[1],support:2,locked:false});
  assert.equal(t.show().me,undefined);
  assert.equal(t.show(b).me.radio.chosen,null);
  assert.equal(t.show(id).me.radio.chosen,1);
  t.send(b,'ask',{value:0});
  assert.equal(t.show().floor.id,1);
  assert.throws(()=>t.send(id,'take-question',{value:1}));
  assert.throws(()=>t.send(activeId,'take-question',{value:0}));
  t.send(activeId,'take-question',{value:1});
  assert.throws(()=>t.send(c,'ask',{value:2}));
  assert.equal(t.g,state);
  assert.equal(t.show().floor.locked,true);
  t.send(activeId,'done');
  assert.equal(t.show().floor,undefined);
  until(t,'reveal','speaking');
  assert.throws(()=>t.send(id,'ask',{value:1,phaseId}));
  assert.equal(t.show(id).me.radio.chosen,null);
  assert.equal(t.show().floor,undefined);
});

for(const campVotes of [true,false])test('private forecasts, score and replay, campVotes='+campVotes,()=>{
  const {t,id}=outside(5,campVotes);
  until(t,'discussion');
  const [a,b]=t.show(id).me.camp.targets;
  const before=t.g,other=t.show(a),tv=t.show();
  assert.throws(()=>t.send(id,'forecast',{targetId:id}));
  assert.throws(()=>t.send(a,'forecast',{targetId:b}));
  assert.throws(()=>t.send(null,'forecast',{targetId:b}));
  t.send(id,'forecast',{targetId:b});
  t.send(id,'forecast',{targetId:a});
  const rev=t.s.revision;
  t.send(id,'forecast',{targetId:a});
  assert.equal(t.s.revision,rev);
  assert.equal(t.g,before);
  assert.deepEqual(t.show(a),{...other,revision:rev});
  assert.deepEqual(t.show(),{...tv,revision:rev});
  assert.equal(t.show(id).me.camp.pick,a);
  assert.equal(t.show(id).me.canReady,campVotes);
  assert.equal(advanceCamp(t.s.camp,t.g,{...t.g,voteShield:a}).picks[id],undefined);
  assert.throws(()=>dispatch({...t.s,game:{...t.g,voteShield:a}},{role:'player',id},{phaseId:t.g.phaseId,type:'forecast',targetId:a},t.now));
  step(t);
  assert.equal(t.show(id).me.canVote,campVotes);
  assert.throws(()=>t.send(id,'forecast',{targetId:b}));
  step(t);
  assert.equal(t.g.phase,'elimination');
  assert.deepEqual(t.show(id).me.camp.last,{hit:true,pick:a,number:2});
  assert.equal(t.show(id).me.camp.hits,1);
  assert.equal(t.show(a).me.camp.last,undefined);
  assert.equal(t.show().highlights.length,0);
  until(t,'discussion');
  assert.equal(t.show(id).me.camp.pick,undefined);
  t.send(id,'forecast',{targetId:t.show(id).me.camp.targets.at(-1)});
  const end=run(t);
  assert.equal(end.highlights.find(x=>x.playerId===id).forecasts,1);
  assert.equal(t.show(id).me.camp.played,2);
  const lobby=dispatch(t.s,{role:'host'},{phaseId:t.g.phaseId,type:'lobby'});
  assert.equal(lobby.camp,undefined);
  assert.equal(view(lobby,id).phase,'lobby');
});

test('same ballot, draw, deadlines and private hands with and without questions and forecasts',()=>{
  function play(extra){
    const {t,id}=outside();
    until(t,'reveal','speaking');
    if(extra)t.send(id,'ask',{value:2},0);
    until(t,'discussion');
    const [a,b,c,d]=t.show(id).me.camp.targets;
    if(extra)t.send(id,'forecast',{targetId:a},0);
    step(t);
    const tie=()=>{for(const [voter,targetId] of [[a,b],[b,a],[c,b],[d,a]])t.send(voter,'vote',{targetId});};
    tie();assert.equal(t.g.phase,'defense');
    assert.equal(t.show(id).me.camp.played,0);
    step(t);assert.equal(t.g.phase,'runoff');
    tie();assert.equal(t.g.result.method,'draw');
    assert.equal(t.show(id).me.camp.played,Number(extra));
    return t.g;
  }
  assert.deepEqual(play(true),play(false));
});

test('surface activities cover every party size and never add a required action',()=>{
  for(let n=4;n<=16;n++){
    const t=table(n,{campVotes:n%2===0});
    let forecasts=0,questions=0;
    run(t,g=>{
      const outside=g.players.filter(p=>!p.alive);
      if(!outside.length)return;
      if(g.phase==='reveal'&&g.speakerStage==='speaking'){
        for(const [i,p] of outside.entries())t.send(p.id,'ask',{value:i%3});
        questions++;
      }
      if(g.phase==='discussion'){
        for(const p of outside){
          const targets=t.show(p.id).me.camp.targets;
          if(targets?.length){t.send(p.id,'forecast',{targetId:targets[0]});forecasts++;}
        }
      }
    });
    assert.ok(questions>0&&forecasts>0);
    assert.equal(t.g.players.reduce((sum,p)=>sum+(t.show(p.id).me.camp?.played||0),0),forecasts);
  }
});

test('all 16 first-round speakers have different questions without reshuffling on refresh',()=>{
  const t=table(16),seen=new Set();
  for(let i=0;i<16;i++){
    until(t,'reveal','speaking');
    const listeners=t.g.players.filter(p=>p.id!==t.g.activeId);
    const choices=t.show(listeners[0].id).me.radio.choices;
    assert.deepEqual(t.show(listeners[1].id).me.radio.choices,choices);
    assert.ok(questions.cards.profession.includes(choices[0]));
    for(const q of choices){
      assert.ok(!seen.has(q),q);
      seen.add(q);
    }
    step(t);
  }
  assert.equal(seen.size,48);
});

test('ballot count and final voting weight use separate Russian word forms',()=>{
  const ui=readFileSync(new URL('./public/ui.js',import.meta.url),'utf8');
  const format=runInNewContext('('+ui.match(/function tvBallots\(r\) {[^]*?\n}/)[0]+')');
  assert.equal(format({ballots:0}),'0 бюллетеней');
  assert.equal(format({ballots:1}),'1 бюллетень');
  assert.equal(format({ballots:2}),'2 бюллетеня');
  assert.equal(format({ballots:11}),'11 бюллетеней');
  assert.match(format({ballots:1,counts:{x:2},weightBonus:{applied:true}}),/^1 бюллетень · 2 учтённых голоса/);
  assert.match(format({ballots:2,counts:{x:1},deflection:{applied:true}}),/^2 бюллетеня · 1 учтённый голос/);
});

test('family prompts fit the TV strip and never use a private card value',()=>{
  const window={};
  runInNewContext(readFileSync(new URL('./public/approved-prototype.js',import.meta.url),'utf8'),{window});
  const t=table(5);
  until(t,'reveal','speaking');
  const v={...t.show(),tv:true};
  const text=[...Object.values(questions.cards).flat(),...questions.tasks,...questions.team];
  assert.equal(new Set(text).size,text.length);
  for(const [i,q] of text.entries()){
    assert.ok(q.length<=48);
    const html=window.ShlyuzApproved.render({...v,floor:{id:i%3,text:q,support:7,locked:i%2===0}});
    assert.ok(html.includes(q)&&html.includes('approved-air-question'));
    assert.ok(!html.includes(t.g.players[0].cards.find(c=>!c.revealed).text));
  }
});
