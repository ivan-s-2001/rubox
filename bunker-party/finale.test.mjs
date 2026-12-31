import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {table, step} from './demo.mjs';

const read = file => readFileSync(new URL('./public/'+file,import.meta.url),'utf8');
const ui=read('ui.js');
const section=(from,to)=>ui.slice(ui.indexOf(from),ui.indexOf(to,ui.indexOf(from)));
function render(v, tv=false) {
  const ctx={window:{},document:{},v,ph:v.phase,ps:v.players,me:v.me,sc:v.scenario,draft:"",
    art:()=>"",avatar:()=>"",miniAvatar:()=>"",honours:()=>"",btn:()=>"",join:list=>list.join(""),
    person:id=>v.roster.find(p=>p.id===id)};
  if(tv){
    runInNewContext(read('approved-prototype.js'),ctx);
    const api=ctx.window.ShlyuzApproved,view={...v,tv:true};
    const screen={players:v.players,finalBeat:'',name:id=>v.roster.find(p=>p.id===id)?.name||''};
    return {html:api.render(view,screen),plan:api.render(view,{...screen,finalBeat:'plan'}),transition:api.transition('seal'),repeat:()=>api.render(view,screen)};
  }
  const code=section('esc = (x)','num = (n)').trim().slice(0,-1)+';\n'+
    'const nameOf=id=>esc(person(id).name);\n'+read('phone.js');
  return {html:runInNewContext(code+'phoneStage()',ctx)};
}

for(const n of [5,16])test('Finale with '+n+' players, including a skipped answer',()=>{
  const t=table(n,{specialMode:n===5?'abilities':'mixed'},42,n===5?'05':'28');
  for(let i=0;i<350&&t.g.phase!=='threat';i++)step(t);
  assert.equal(t.g.phase,'threat');
  const sender=t.g.players.find(p=>!p.alive).id;
  assert.match(render(t.show(sender)).html,/увидят совет и твоё имя/);
  t.send(sender,'advice',{value:'Запас <чай> & вода'});
  assert.match(render(t.show(sender)).html,/Совет принят/);
  assert.deepEqual(t.show().advice,{});
  t.send(null,'advance',{confirm:true});
  const tv=render(t.show(),true);
  assert.match(tv.html,/Шлюз закрыт/);
  assert.doesNotMatch(tv.html,/Запас|hatch-seal|<img|<svg/);
  assert.match(tv.html,/data-art="vault"/);
  assert.match(tv.html,/В бункере • /);
  assert.match(tv.html,/Снаружи • /);
  assert.equal(tv.repeat(),tv.html,"same public state retains exact illustrated shot");
  assert(tv.transition.overlay.length>0,"actual CSS seal transition exists");
  assert.doesNotMatch(tv.transition.overlay,/<img|<svg|url\(/);
  for(const p of t.g.players){
    const {html}=render(t.show(p.id));
    assert.match(html,/Советы группы · 1/);
    assert.match(html,/Запас &lt;чай&gt; &amp; вода/);
    assert.doesNotMatch(html,/<p>—<\/p>| реакций/);
  }
  assert.doesNotMatch(render({...t.show(sender),advice:{}}).html,/Советы группы/);
});

function makePlans(n=5) {
  const t=table(n,{audience:"family",specialMode:"mixed"},412,"28");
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
  const tv=render(after,true);
  const names=[a,b].map(p=>after.roster.find(x=>x.id===p.id).name);
  assert.match(tv.html,/Лучший план:/);
  assert(tv.html.includes(names.join(' / ')),"both tied authors shown together");
  assert(tv.plan.includes(names[0])&&tv.plan.includes(names[1]),"both tied authors shown in the approved plan subscene");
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
  assert.match(tv.html,/Лучший план:/);assert.doesNotMatch(tv.html,/Тестовый совет/);
  assert.match(tv.plan,/Лучший план/);assert.equal(tv.repeat(),tv.html);
});
