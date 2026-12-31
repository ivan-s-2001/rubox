import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {step} from './demo.mjs';
import {lobby,view,dispatch,phaseIdFor} from './session.mjs';
const root=new URL('./',import.meta.url), pub=new URL('public/',root);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function renderer(){
 const f='approved-prototype.js';
 assert(f,'No deployed ShlyuzApproved renderer found');
 const context=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console,setTimeout,clearTimeout,performance,URL});
 vm.runInContext(readFileSync(new URL(f,pub),'utf8'),context,{filename:f});
 assert.equal(typeof context.window.ShlyuzApproved?.render,'function');
 return context.window.ShlyuzApproved.render;
}
let render;
function ctxFor(v,ability=null){
 const players=v.players||v.roster||[];
 const index=id=>players.findIndex(p=>p.id===id);
 return {players,index,name:id=>esc(players.find(p=>p.id===id)?.name??''),urls:v.urls,
 qr:'<svg data-testid="real-qr-fixture"></svg>',currentDiscovery:v.discoveries?.at(-1)||'',
 discoveryDescription:v.discoveryEntries?.at(-1)?.description||'',
 metrics:[{label:'Мест',value:v.capacity??0}],narration:{text:'',active:false},
 rules:v.rulesGuide||{},voteConstraintText:'',ability};
}
function paint(v,ability,extra={}){
 render??=renderer(); const ctx={...ctxFor(v,ability),...extra};
 const markup=render(v,ctx);
 assert.equal(typeof markup,'string',v.phase);
 assert.ok(markup.length>1500,v.phase+' missing scene');
 assert(!markup.includes('QA_HIDDEN_SENTINEL'),v.phase+' leaked private hidden card');
 assert(!/<b data-qa-injection=/.test(markup),v.phase+' unescaped name');
 assert(!markup.includes('192.168.1.7:8787'),v.phase+' hard-coded prototype QR');
 assert(!/\b(?:NaN|undefined)px/.test(markup),v.phase+' broken geometric value');
 if(['vote','runoff'].includes(v.phase)&&!ability)assert(/id=["']timer["']/.test(markup),v.phase+' missing timer');
 if(['lobby','vote','runoff'].includes(v.phase)&&!ability){
  for(const p of ctx.players) assert(markup.includes(esc(p.name)),v.phase+' missing roster name '+p.name);
 }
 return markup;
}
function makeParty(n,config){
 let s=lobby('approved-qa-'+n),clock=1000;
 const t={send(id,type,a={}){s=dispatch(s,id==null?{role:'host',id:'tv'}:{role:'player',id},{phaseId:phaseIdFor(s),type,...a},++clock);return s.game},get g(){return s.game},get s(){return s},show(id){return view(s,id)}};
 t.send(null,'settings',{value:{rulesGuide:true,storyMode:false,specialMode:'mixed',...config}});
 for(let i=1;i<=n;i++){t.send('p'+i,'join',{value:'Участник '+i});const p=s.roster.at(-1);Object.assign(p,{avatar:i,online:true});if(i===2)p.name='Имя <b data-qa-injection=x>';if(i<n)t.send('p'+i,'ready',{value:true});}
 return t;
}
function publicSnap(t){
 const v=t.show();
 return {...v,tv:true,mine:null,leader:'p1',urls:['http://127.0.0.1:8787'],roomInstanceId:'approved-qa',clock:1000,serverNow:1000,narration:{enabled:false,state:'off'}};
}
function tie(t,onPartial){
 const ids=t.g.players.filter(p=>t.show(p.id).me.canVote).map(p=>p.id),c=t.show().candidates.slice(0,3);
 const goal=ids.length%2?[Math.floor(ids.length/2),Math.floor(ids.length/2),1]:[ids.length/2,ids.length/2,0],out=[];
 function dfs(i){
  if(i===ids.length)return true;
  for(let j=0;j<c.length;j++)if(goal[j]&&ids[i]!==c[j]){
   goal[j]--;out.push([ids[i],c[j]]);if(dfs(i+1))return true;out.pop();goal[j]++;
  }return false;
 }
 if(!dfs(0))return false;
 for(const [id,targetId] of out){t.send(id,'vote',{targetId});if(t.g.phase==='vote')onPartial?.();}
 return true;
}
for(let n=4;n<=16;n++)test('Approved stage: '+n+' players, complete live engine phases',()=>{
 for(const anonymousVote of [false,true]){
  const t=makeParty(n,{anonymousVote,campVotes:n%2===0,audience:anonymousVote?'family':'adult'}),seen=new Set();
  function snap(tag){
   const v=publicSnap(t);
   assert(!Object.hasOwn(v,'votes'));
   if(['vote','runoff'].includes(v.phase)){
    assert.equal(v.players.length,n);
    if(anonymousVote)assert(v.players.every(p=>!Object.hasOwn(p,'ballotTargetId')));
    else assert.equal(v.players.filter(p=>Object.hasOwn(p,'ballotTargetId')).length,v.submitted);
   }
   paint(v);seen.add(tag);
  }
  snap('lobby-wait');t.send('p'+n,'ready',{value:true});snap('lobby-ready');
  t.send(null,'start',{seed:42});while(t.show().phase==='rules'){snap('rule-'+t.show().rulesGuide.page);t.send(null,'rule-next')}
  let triedTie=false;
  for(let i=0;i<600;i++){
   const g=t.g;const marker=g.players.at(-1).cards.find(c=>c.categoryId==='fact');
   // Mark only while hidden; do not corrupt an eventual public value.
   const prior=marker.text;if(!marker.revealed)marker.text='QA_HIDDEN_SENTINEL';
   const label=g.phase==='intro'?'intro-'+g.introBeat:g.phase==='reveal'?'reveal-'+g.speakerStage:g.phase;
   snap(label);marker.text=prior;
   if(g.phase==='final'){assert.equal(t.show().survivors.length,Math.floor(n/2));for(let page=0;page<Math.ceil((t.show().goalResults||[]).length/8);page++)paint(publicSnap(t),null,{finalBeat:'goals',finalPage:page});const ids=g.players.map(p=>p.id);for(let j=0;j<ids.length;j++){t.send(ids[j],'support-plan',{targetId:ids[(j+1)%ids.length]});}assert(t.show().plans.closed);paint(publicSnap(t),null,{finalBeat:'plan'});break}
   if(g.phase==='reveal'&&g.speakerStage==='choose'){
    const a=g.players.find(x=>x.id===g.activeId),c=a.cards.find(c=>!c.revealed&&(g.round!==1||c.categoryId==='profession'));
    assert(c);t.send(a.id,'reveal',{cardId:c.id,announceCard:true});continue;
   }
   if(g.phase==='vote'&&!triedTie){triedTie=true;if(tie(t,()=>snap('vote-partial')))continue;}
   step(t);
  }
  for(const phase of ['lobby-wait','lobby-ready','rule-1','rule-2','rule-3','rule-4','intro-catastrophe','intro-shelter','intro-briefing','round','reveal-choose','reveal-announcing','reveal-speaking','discussion','vote','elimination','threat','final'])assert(seen.has(phase),'No '+phase);
 }
});
test('Approved stage: all 47 special events and seven-event queue',()=>{
 const fixture=fileURLToPath(new URL('tv-ability-fixtures.mjs',root));
 const {cases,queue}=JSON.parse(execFileSync(process.execPath,[fixture],{encoding:'utf8',maxBuffer:24*1024*1024}));
 assert.equal(new Set(cases.map(c=>c.kind)).size,47);
 for(const c of cases){assert(c.event);paint(c.after,c.event)}
 assert.equal(queue.after.abilityEvents.length,7);
 for(const e of queue.after.abilityEvents)paint(queue.after,e);
});
test('TV readiness strip counts online seats, holds its geometry and respects four-player minimum',()=>{
 for(const n of [3,4,5,8,16]){
  const t=makeParty(n,{});
  const ready=()=>paint(publicSnap(t));
  assert.match(ready(),new RegExp('data-lit="'+(n-1)+'"'));
  t.send('p'+n,'ready',{value:true});
  assert.equal(ready().includes('Все готовы!'),n>=4);
  t.s.roster[0].online=false;
  const html=ready();assert(!html.includes('is-locked'));assert(!html.includes('Все готовы!'));
  assert.equal((html.match(/lamp-cell is-lit/g)||[]).length,n-1);
  assert.equal((html.match(/lamp-cell/g)||[]).length,n);
 }
});
