import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {step, table, run} from './demo.mjs';
import {dispatch,view} from './session.mjs';
import {advanceCamp,addCampView} from './camp.mjs';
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
  const text=[...Object.values(questions.cards).flat(),...questions.tasks,...questions.team,...questions.fallback,...Object.values(questions.scenarios).flat()];
  assert.equal(new Set(text).size,text.length);
  for(const [i,q] of text.entries()){
    assert.ok(q.length<=48);
    const html=window.ShlyuzApproved.render({...v,floor:{id:i%3,text:q,support:7,locked:i%2===0}});
    assert.ok(html.includes(q)&&html.includes('approved-air-question'));
    assert.ok(!html.includes(t.g.players[0].cards.find(c=>!c.revealed).text));
  }
});

test('first round offers sixteen distinct profession questions, stable choices and different public game IDs without exposing the deal seed',()=>{
  const collect=(seed,scenario,gameId)=>{
    const t=table(16,{campVotes:false},seed,scenario,gameId);
    const turns=[];
    until(t,'reveal','speaking');
    while(t.g.round===1&&t.g.phase==='reveal'){
      if(t.g.speakerStage==='speaking'){
        const id=t.g.players.find(p=>p.id!==t.g.activeId).id;
        const before=t.show(id).me.radio.choices;
        for(const _ of [1,2,3])assert.deepEqual(t.show(id).me.radio.choices,before);
        t.send(id,'ask',{value:1});
        assert.deepEqual(t.show(id).me.radio.choices,before);
        assert.equal(t.show().floor.text,before[1]);
        assert.equal(t.show().floor.votes,undefined);
        turns.push(before);
      }
      step(t);
    }
    assert.equal(turns.length,16);
    assert.equal(new Set(turns.map(q=>q[0])).size,16);
    assert.ok(turns.filter(q=>questions.scenarios[scenario].includes(q[1])).length>=7);
    return turns;
  };
  for(const id of Object.keys(questions.scenarios)){
    const a=collect(42,id,'match-a');
    assert.deepEqual(a,collect(867,id,'match-a'),'deal seed must never affect public questions');
    assert.notDeepEqual(a,collect(42,id,'match-b'));
  }
});

test('surface activity burst keeps real game state unchanged for 16 players and never leaks picks',()=>{
  const {t,id}=outside(16,true);
  until(t,'reveal','speaking');
  const before=t.g,phaseId=before.phaseId,list=before.players.filter(p=>p.id!==before.activeId);
  for(const [i,p] of list.entries()){
    const n=i%3,rev=t.s.revision;
    t.send(p.id,'ask',{value:n},0);
    t.send(p.id,'ask',{value:n},0);
    assert.equal(t.s.revision,rev+1);
    assert.throws(()=>t.send(p.id,'ask',{value:(n+1)%3},0));
    assert.equal(t.g,before);
  }
  assert.equal(t.show().floor.support,6); // five votes per option, one from the twice-weighted camp
  const winner=t.show().floor.id;
  t.send(before.activeId,'take-question',{value:winner},0);
  assert.throws(()=>t.send(id,'ask',{value:winner===0?1:0},0));
  t.send(before.activeId,'done');
  assert.throws(()=>t.send(id,'ask',{value:0,phaseId},0));
  until(t,'discussion');
  const beforeForecast=t.g;
  const [a,b]=t.show(id).me.camp.targets;
  t.send(id,'forecast',{targetId:a},0);t.send(id,'forecast',{targetId:b},0);
  const own=t.show(id);
  assert.equal(own.me.camp.pick,b);
  assert.equal(t.show().camp,undefined);assert.equal(t.show(a).me.camp,undefined);
  assert.equal(t.g,beforeForecast);
  step(t);assert.equal(t.show(id).me.camp.pick,b);
  assert.throws(()=>t.send(id,'forecast',{targetId:a},0));
  step(t);assert.equal(t.g.phase,'elimination');
  assert.equal(t.show(id).me.camp.played,1);
});

test('immunity cancels a forecast privately, not as a miss, and receipt persists until leaving result',()=>{
  const {t,id}=outside(5,false);until(t,'discussion');
  const target=t.show(id).me.camp.targets[0];t.send(id,'forecast',{targetId:target});
  const g=t.g,shielded={...g,voteShield:target};
  let camp=advanceCamp(t.s.camp,g,shielded);
  assert.equal(camp.picks[id],undefined);
  assert.equal(camp.voids[id],target);
  const own=addCampView({me:{id,alive:false}},shielded,camp);
  assert.equal(own.me.camp.voided,target);assert.equal(own.me.camp.played,0);
  assert.deepEqual(addCampView({},shielded,camp),{});
  const result={eliminatedId:shielded.players.find(p=>p.alive&&p.id!==target).id};
  const eliminated={...shielded,phase:"elimination",phaseId:"result",results:[...g.results,result],result};
  camp=advanceCamp(camp,shielded,eliminated);
  assert.equal(camp.voids[id],target);assert.equal(camp.scores[id],undefined);
  const next=advanceCamp(camp,eliminated,{...eliminated,phase:"discussion",phaseId:"next"});
  assert.equal(next.voids,null);
});

test('integrated story parties with mixed audience participation, cards, votes and camp predictions',()=>{
  let games=0,questions=0,forecasts=0,decisions=0,results=0,powers=0;
  let rng=138021;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
  const choose=xs=>xs[Math.floor(random()*xs.length)];
  const disasters=['05','13','23','26','28'];
  for(let n=4;n<=16;n++)for(const disaster of process.env.QA_CAMP_STRESS==='all'?disasters:[disasters[n%disasters.length]])
    for(const adult of process.env.QA_CAMP_STRESS==='all'?[false,true]:[n%2===0]){
      const t=table(n,{storyMode:true,audience:adult?'adult':'family',campVotes:(n%3!==0),anonymousVote:n%2===0,specialMode:n%4===0?'off':'mixed'},n*200+Math.round(random()*100),disaster);
      let success=false;
      for(let turn=0;turn<450;turn++){
        const g=t.g,v=t.show(),id=g.phaseId;
        assert.equal(v.camp,undefined);assert.equal(v.me,undefined);
        if(g.phase==='final'){
          assert.equal(v.players.filter(p=>p.alive).length,Math.floor(n/2));
          assert.equal(v.results.length,Math.ceil(n/2));assert.equal(v.story.decisions.length,2);
          assert.equal(v.highlights.length,n);results+=v.results.length;decisions+=v.story.decisions.length;success=true;games++;break;
        }
        if(g.phase==='reveal'){
          const active=g.activeId;
          if(g.speakerStage==='speaking'){
            const order=g.players.filter(p=>p.id!==active);
            for(const p of order){
              const {radio}=t.show(p.id).me;
              if(!radio||radio.chosen!==null||random()>(p.alive?.2:.8))continue;
              const old=t.g;t.send(p.id,'ask',{value:Math.floor(random()*radio.choices.length)},0);
              assert.equal(t.g,old);questions++;
            }
            const floor=t.show().floor;if(floor&&random()<.7)t.send(active,'take-question',{value:floor.id},0);
          }
          if(g.speakerStage==='choose'){
            const options=t.show(active).me.cards.filter(c=>!c.revealed&&(g.round!==1||c.categoryId==='profession'));
            assert.ok(options.length);t.send(active,'reveal',{cardId:choose(options).id});
          }else step(t);
        }else if(g.phase==='discussion'){
          if(random()<.7){
            const actor=choose(g.players.filter(p=>p.alive)),m=t.show(actor.id).me;
            const power=choose(m.abilities.filter(a=>a.canUse&&!a.used&&!a.pending&&a.options.length));
            if(power){const o=choose(power.options);t.send(actor.id,'ability',{confirm:true,abilityId:power.kind,targetId:o.targetId,categoryId:o.categoryId,cardId:o.cardId});powers++;}
          }
          for(const p of g.players.filter(p=>!p.alive)){
            const m=t.show(p.id).me;if(!m?.camp?.targets?.length||random()<.15)continue;
            const old=t.g;const target=choose(m.camp.targets);t.send(p.id,'forecast',{targetId:target},0);
            assert.equal(t.g,old);assert.equal(t.show(p.id).me.camp.pick,target);forecasts++;
          }
          t.send(null,'advance',{confirm:true});
        }else if(g.phase==='story-prepare'){
          for(const p of g.players.filter(p=>p.alive)){
            const m=t.show(p.id).me,o=choose(m.storyContributionOptions);
            if(o){t.send(p.id,'story-contribute',{targetId:o.optionId,cardId:o.cardId});break;}
          }
          t.send(null,'advance',{confirm:true});
        }else if(g.phase==='story-vote'){
          for(const p of g.players){
            if(t.g.phaseId!==id)break;
            const m=t.show(p.id).me;if(!m.canStoryVote||random()<.15)continue;
            const options=t.show().story.ballot.options.filter(o=>o.enabled);t.send(p.id,'story-vote',{targetId:choose(options).id});
          }
          if(t.g.phaseId===id)t.send(null,'advance',{confirm:true});
        }else if(g.phase==='vote'||g.phase==='runoff'){
          let ballots=0;
          for(const p of g.players){
            if(t.g.phaseId!==id)break;
            const m=t.show(p.id).me;if(!m.canVote||ballots&&random()<.25)continue;
            t.send(p.id,'vote',{targetId:choose(t.g.candidates.filter(x=>x!==p.id))});ballots++;
          }
          if(t.g.phaseId===id)t.send(null,'advance',{confirm:true});
        }else if(g.phase==='elimination'){
          for(const p of g.players.filter(p=>!p.alive)){
            const m=t.show(p.id).me.camp;if(m.last)assert.equal(m.last.hit,m.last.pick===g.result.eliminatedId);
          }
          t.send(null,'advance',{confirm:true});
        }else if(g.phase==='threat'){
          for(const p of g.players){if(t.g.phaseId!==id)break;if(t.show(p.id).me.canAdvise)t.send(p.id,'advice',{value:'Проверим запасы и распределим смены.'});}
          if(t.g.phaseId===id)t.send(null,'advance',{confirm:true});
        }else t.send(null,'advance',{confirm:true});
      }
      assert.ok(success,'stalled '+n+' '+disaster+' '+adult+' '+t.g.phase);
    }
  console.log({games,questions,forecasts,decisions,results,powers});
  assert.ok(games>=13&&forecasts>0&&questions>0&&decisions===games*2);
});
