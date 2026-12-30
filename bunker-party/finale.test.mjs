import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {table, step} from './demo.mjs';

const read = file => readFileSync(new URL('./public/'+file,import.meta.url),'utf8');
const ui=read('ui.js');
const section=(from,to)=>ui.slice(ui.indexOf(from),ui.indexOf(to,ui.indexOf(from)));
function render(v, tv=false) {
  const calls=[];
  const main={querySelector:selector=>({
    animate:(frames,options)=>calls.push({selector,frames,options})
  })};
  const ctx={main,v,ph:v.phase,ps:v.players,me:v.me,sc:v.scenario,draft:"",
    art:()=>"",avatar:()=>"",miniAvatar:()=>"",honours:()=>"",btn:()=>"",join:list=>list.join(""),
    person:id=>v.roster.find(p=>p.id===id),tvPreviousFrame:{gameId:v.gameId,phase:'threat'}};
  const code=section('esc = (x)','num = (n)').trim().slice(0,-1)+';\n'+
    'const nameOf=id=>esc(person(id).name);\n'+read('phone.js')+
    section('const tvLabel','function tvMetrics')+section('function tvGoal','function tvRules')+
    section('function tvStage','function tvShotKey');
  const html=runInNewContext(code+(tv?'tvStage()':'phoneStage()'),ctx);
  return {html,calls,lock:phase=>{ctx.tvPreviousFrame.phase=phase;ctx.lockHatch()}};
}

for(const n of [5,16])test('Finale with '+n+' players, including a skipped answer',()=>{
  const t=table(n,{newYear:n===5,specialMode:n===5?'abilities':'mixed'},42,n===5?'ny01':undefined);
  for(let i=0;i<350&&t.g.phase!=='threat';i++)step(t);
  assert.equal(t.g.phase,'threat');
  const sender=t.g.players.find(p=>!p.alive).id;
  assert.match(render(t.show(sender)).html,/увидят совет и твоё имя/);
  t.send(sender,'advice',{value:'Запас <чай> & вода'});
  assert.match(render(t.show(sender)).html,/Совет принят/);
  assert.deepEqual(t.show().advice,{});
  t.send(null,'advance',{confirm:true});
  const tv=render(t.show(),true);
  assert.match(tv.html,/ШЛЮЗ ЗАКРЫТ/);
  assert.doesNotMatch(tv.html,/Запас/);
  tv.lock('final');
  assert.equal(tv.calls.length,0);
  tv.lock('threat');
  assert.equal(tv.calls.length,1);
  assert.equal(tv.calls[0].selector,".hatch-seal");
  const frames=tv.calls[0].frames;
  assert.equal(new Set(frames.map(f=>f.backgroundPosition)).size,16);
  assert.equal(frames[0].backgroundPosition,"0% 0%");
  assert.equal(frames[15].backgroundPosition,"100% 100%");
  assert.ok(frames.every(f=>f.easing==="steps(1,end)"));
  for(const {frames,options} of tv.calls)assert.ok(frames.length>1&&(options.delay||0)+options.duration<=750);
  for(const p of t.g.players){
    const {html}=render(t.show(p.id));
    assert.match(html,/Советы группы · 1/);
    assert.match(html,/Запас &lt;чай&gt; &amp; вода/);
    assert.doesNotMatch(html,/<p>—<\/p>| реакций/);
  }
  assert.doesNotMatch(render({...t.show(sender),advice:{}}).html,/Советы группы/);
});

function makePlans(n=5) {
  const t=table(n,{newYear:true,audience:"family",specialMode:"mixed"},412,"ny02");
  for(let i=0;i<350&&t.g.phase!=="threat";i++)step(t);
  assert.equal(t.g.phase,"threat");return t;
}
test("plans bind to a real open card, remain private until the end and never alter earlier outcomes",()=>{
  const t=makePlans(),[a,b,c]=t.g.players;
  // Normal endings expose every remaining card. Simulate a partially open custom hand.
  const owner=t.g.players[0];
  assert.ok(t.g.players.every(p=>p.cards.every(c=>c.revealed)));
  owner.cards.at(-1).revealed=false;
  const other=t.g.players.find(p=>p.id!==owner.id);
  const closed=owner.cards.find(card=>!card.revealed),open=owner.cards.find(card=>card.revealed);
  const value="Найдём дверь по отметке";
  for(const ref of [{targetId:owner.id,cardId:closed.id},{targetId:other.id,cardId:open.id},{cardId:open.id},{targetId:owner.id}]){
    assert.throws(()=>t.send(a.id,"advice",{value,...ref}),/открытую карту/);
  }
  t.send(a.id,"advice",{value,targetId:owner.id,cardId:open.id});
  const ref={playerId:owner.id,cardId:open.id};
  assert.deepEqual(t.show(a.id).me.planCard,ref);
  assert.equal(t.show(b.id).me.planCard,undefined);
  assert.equal(t.show().planCards,undefined);
  assert.throws(()=>t.send(b.id,"support-plan",{targetId:a.id}));
  t.send(b.id,"advice",{value:"Другой план"});
  t.send(null,"advance",{confirm:true});
  const before=t.show();
  assert.deepEqual(before.planCards[a.id],ref);
  for(const p of t.g.players)assert.equal(t.show(p.id).me.canSupportPlan,true);
  for(const targetId of [a.id,c.id,"missing","constructor",null])assert.throws(()=>t.send(a.id,"support-plan",{targetId}));
  t.send(a.id,"support-plan",{targetId:b.id});
  assert.equal(t.show(a.id).me.supportedPlan,b.id);
  assert.equal(t.show(c.id).me.supportedPlan,undefined);
  assert.deepEqual(t.show(c.id).plans.counts,{});
  assert.throws(()=>t.send(a.id,"support-plan",{targetId:b.id}));
  assert.throws(()=>t.send(c.id,"close-plans",{confirm:true}));
  assert.throws(()=>t.send(null,"close-plans"));
  t.send(b.id,"support-plan",{targetId:a.id});
  t.send(null,"close-plans",{confirm:true});
  const after=t.show();
  assert.deepEqual(after.plans.leaders,[a.id,b.id]);
  assert.deepEqual(after.plans.counts,{[a.id]:1,[b.id]:1});
  assert.match(render(after,true).html,/Ничья/);
  assert.equal(t.show(c.id).me.canSupportPlan,false);
  assert.throws(()=>t.send(c.id,"support-plan",{targetId:b.id}));
  for(const field of ["goalResults","survivors","results","highlights"])assert.deepEqual(before[field],after[field]);
});
test("no fabricated winner on a skip, no ballot for fewer than two plans",()=>{
  for(const n of [0,1,2]){
    const t=makePlans();
    for(const p of t.g.players.slice(0,n))t.send(p.id,"advice",{value:"Сохраним тепло"});
    t.send(null,"advance",{confirm:true});
    assert.equal(t.show().plans.closed,n<2);
    if(n===2)t.send(null,"close-plans",{confirm:true});
    assert.deepEqual(t.show().plans.leaders,[]);
    assert.equal(t.show("p1").me.canSupportPlan,false);
  }
});
test("a full vote by both camps closes on the last tap and the opening shot never replays",()=>{
  const t=makePlans(16),ids=t.g.players.map(x=>x.id);
  for(const id of ids)t.send(id,"advice",{value:"Тестовый совет"});
  for(const id of ids)t.send(id,"support-plan",{targetId:id===ids[0]?ids[1]:ids[0]});
  const end=t.show();
  assert.equal(end.plans.closed,true);
  assert.deepEqual(end.plans.leaders,[ids[0]]);
  assert.equal(end.plans.counts[ids[0]],15);
  const tv=render(end,true);
  assert.match(tv.html,/План группы/);assert.doesNotMatch(tv.html,/Тестовый совет/);
  tv.lock("final");assert.equal(tv.calls.length,0);
});
