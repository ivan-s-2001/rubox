import test from 'node:test';
import assert from 'node:assert/strict';
import {lobby,view,dispatch} from './session.mjs';
const host={role:'host',id:'tv'};
function make(n,audience='family',rulesGuide=true,storyMode=true){
 let s=lobby('tutorial-test');const player=i=>({role:'player',id:'p'+i});
 const send=(actor,type,x={})=>s=dispatch(s,actor,{phaseId:view(s).phaseId,type,...x});
 send(host,'settings',{value:{audience,rulesGuide,storyMode}});
 for(let i=1;i<=n;i++){send(player(i),'join',{value:'Игрок '+i});send(player(i),'ready',{value:true});}
 send(host,'start',{seed:32,scenarioId:audience==='family'?'05':'13'});
 return {get s(){return s;},send,player};
}
function sealed(t,page){
 const pub=view(t.s),self=view(t.s,'p1');assert.equal(pub.phase,'rules');assert.equal(pub.rulesGuide.page,page);assert.equal(pub.rulesGuide.total,pub.config.storyMode?5:4);assert.equal(pub.scenario,null);assert.equal(pub.deadline,null);assert.equal(pub.paused,false);assert.equal(pub.players.every(p=>p.revealed.length===0),true);assert.equal(pub.me,undefined);assert.equal(self.me.cards.length,0);assert.equal(self.me.canReveal,false);assert.equal(self.me.canVote,false);assert.equal(self.me.ability,undefined);assert.equal(self.me.goal,undefined);assert(!JSON.stringify(pub).includes('seed'));
}
test('Normal illustrated rules flow 4/5/16; passive private cards and guide locked before catastrophe',()=>{
 for(const n of [4,5,16])for(const audience of ['family','adult'])for(const storyMode of [true,false]){
  const t=make(n,audience,true,storyMode);const phases=new Set(),total=storyMode?5:4;
  for(let page=1;page<=total;page++){
   sealed(t,page);const prev=view(t.s).phaseId;phases.add(prev);
   assert.throws(()=>t.send(t.player(2),'rule-next'));assert.throws(()=>t.send(t.player(2),'rule-skip'));assert.throws(()=>t.send(host,'settings',{value:{rulesGuide:false}}));assert.throws(()=>t.send(host,'advance'));
   t.send(host,'rule-next');assert.notEqual(view(t.s).phaseId,prev);
   assert.throws(()=>t.send(host,'rule-next',{phaseId:prev}));
  }
  assert.equal(phases.size,total);assert.equal(view(t.s).phase,'intro');assert.equal(view(t.s).introBeat,'catastrophe');assert.equal(view(t.s).scenario.id,audience==='family'?'05':'13');
 }
});
test('Skip rules from every page, preserves exact underlying initial game; disable optional',()=>{
 for(const storyMode of [true,false])for(let page=1;page<=(storyMode?5:4);page++){
  const t=make(16,'family',true,storyMode);const original=t.s.game;for(let i=1;i<page;i++)t.send(host,'rule-next');sealed(t,page);t.send(host,'rule-skip');assert.equal(t.s.game,original);assert.equal(view(t.s).phase,'intro');assert.equal(view(t.s).introBeat,'catastrophe');assert.throws(()=>t.send(host,'rule-skip'));
 }
 const no=make(5,'family',false);assert.equal(view(no.s).phase,'intro');assert.equal(view(no.s).scenario.id,'05');
});
