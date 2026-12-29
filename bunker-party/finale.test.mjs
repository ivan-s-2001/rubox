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
  const main={querySelector:()=>({querySelector:selector=>({
    animate:(frames,options)=>calls.push({selector,frames,options})
  })})};
  const ctx={main,v,ph:v.phase,ps:v.players,me:v.me,sc:v.scenario,draft:"",
    art:()=>"",avatar:()=>"",honours:()=>"",btn:()=>"",join:list=>list.join(""),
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
  assert.equal(tv.calls.length,4);
  for(const {frames,options} of tv.calls)assert.ok(frames.length>1&&(options.delay||0)+options.duration<=750);
  for(const p of t.g.players){
    const {html}=render(t.show(p.id));
    assert.match(html,/Советы группы · 1/);
    assert.match(html,/Запас &lt;чай&gt; &amp; вода/);
    assert.doesNotMatch(html,/<p>—<\/p>| реакций/);
  }
  assert.doesNotMatch(render({...t.show(sender),advice:{}}).html,/Советы группы/);
});
