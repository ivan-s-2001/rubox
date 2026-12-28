
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,applyGameAction,getPlayerView,getPublicView} from './rules.ts';
import type {Game,Action,Item} from './rules.ts';
import {botAction,botDelay,planBotAction} from './bots.ts';
const pack=JSON.parse(readFileSync(new URL('./content.json',import.meta.url),'utf8'));
const ids=['human','bot-1','bot-2','bot-3'],host={role:'host' as const,id:'tv'},roster=ids.map((id,seat)=>({id,name:id,seat}));
function start(playerIds=ids,seed=1){return createGame({items:pack.items,comparisons:pack.comparisons,playerIds,seed,now:1000,gameId:'test-'+seed});}
function apply(g:Game,id:string,action:Action,now:number){const r=applyGameAction(g,{role:'player',id},action,now);if(!r.ok)throw Error(r.error);return r.game;}
function tick(g:Game){if(g.deadlineAt===null)throw Error('No deadline');const r=applyGameAction(g,host,{type:'tick',phaseId:g.phaseId},g.deadlineAt);if(!r.ok)throw Error(r.error);return r.game;}
test('deterministic plan and deadline; cannot act for unknown, locked or wrong phase',()=>{
 let g=start(),now=1200;const p=planBotAction(g,'bot-1',now,1)!;
 assert.equal(p.action.type,'submit');assert.deepEqual(p,planBotAction(g,'bot-1',now,1));assert(p.afterMs>0&&now+p.afterMs<g.deadlineAt!);
 assert.equal(botDelay(g,'unknown',1,now),null);assert.equal(botAction(g,'unknown',now),null);assert.equal(botAction(g,'bot-1',g.deadlineAt!),null);assert.equal(botDelay(g,'bot-1',1,g.deadlineAt!),null);
 const late=g.deadlineAt!-5;assert.equal(botDelay(g,'bot-1',1,late),0);
 g=apply(g,'bot-1',p.action,now+p.afterMs);assert.equal(botAction(g,'bot-1',now+p.afterMs+1),null);assert.equal(botDelay(g,'bot-1',1,now+p.afterMs+1),null);
 g=tick(g);assert.equal(g.phase,'reveal');assert.equal(planBotAction(g,'bot-2',g.deadlineAt!-1),null);
});
test('public prompt only: different secret answers with same public fields give identical plans',()=>{
 let g=start();function mutate(old:Game):Game{return {...old,tests:old.tests.map(t=>t.kind==='difference'?{...t,left:{...t.left,answer:999999999},right:{...t.right,answer:999999998}}:{...t,item:{...t.item,answer:-999999999}})}}
 for(let r=1;r<=4;r++){
  const now=g.deadlineAt!-10000,other=mutate(g);assert.deepEqual(getPlayerView(g,'bot-1').question,getPlayerView(other,'bot-1').question);
  for(const id of ids.slice(1))assert.deepEqual(botAction(g,id,now),botAction(other,id,now));
  g=tick(g);g=tick(g);g=tick(g);
 }
 assert.equal(g.phase,'final');
});
test('complete 1 human +3 bots, human skips all, actual authorized rule actions, all 4 modes',()=>{
 let g=start(),kinds=new Set<string>(),phases=new Set<string>();let steps=0;
 while(g.phase!=='final'&&steps++<30){
  const beforePhase=g.phaseId;phases.add(g.phase);kinds.add(getPublicView(g,roster).roundKind);
  if(g.phase==='prompt'||g.phase==='revise'){
   const now=g.deadlineAt!-10000;const plans=ids.slice(1).map((id,i)=>({id,plan:planBotAction(g,id,now,i+1)})).filter(p=>p.plan).sort((a,b)=>a.plan!.afterMs-b.plan!.afterMs);
   assert.equal(plans.length,3);for(const {id,plan} of plans){const action=botAction(g,id,now+plan!.afterMs);assert(action);g=apply(g,id,action,now+plan!.afterMs);}
  }else for(const id of ids.slice(1))assert.equal(botAction(g,id,g.deadlineAt!-100),null);
  if(g.phaseId===beforePhase)g=tick(g);
 }
 assert.equal(g.phase,'final');assert.deepEqual([...kinds],['single','range','recheck','difference']);assert(phases.has('hint')&&phases.has('revise')&&phases.has('score')&&phases.has('reveal'));assert.equal(g.scores.human,0);assert(ids.slice(1).every(id=>Number.isSafeInteger(g.scores[id])));
 for(const id of ids)assert.equal(botAction(g,id,1e9),null);
});
test('10 seats, variety, range and comparison validity, no other guesses leak',()=>{
 const players=['human',...Array.from({length:9},(_,i)=>'bot-'+(i+1))];let g=start(players,19);
 for(let round=1;round<=4;round++){
  const now=g.deadlineAt!-10000,values=players.slice(1).map(id=>botAction(g,id,now)!);
  assert(values.every(a=>a.type==='submit'));assert(new Set(values.map(x=>JSON.stringify(x))).size>1);
  const oldPhase=g.phaseId;
  for(let i=1;i<players.length;i++){const action=botAction(g,players[i],now+i*50)!;g=apply(g,players[i],action,now+i*50);}
  const pub=getPublicView(g,[]);assert.equal(pub.result,undefined);assert.equal(getPlayerView(g,'human').guess,null);assert(pub.players.every(p=>!('guess'in p)));
  assert.equal(g.phaseId,oldPhase);g=tick(g);
  if(round===3){assert.equal(g.phase,'hint');g=tick(g);for(const id of players.slice(1)){const action=botAction(g,id,g.deadlineAt!-10000);assert(action);g=apply(g,id,action,g.deadlineAt!-10000);}}
  assert.equal(g.phase,'reveal');assert(g.result!.some(r=>r.id!=='human'&&(r.guess!==null||r.range!==undefined)));g=tick(g);g=tick(g);
 }
 assert.equal(g.phase,'final');
});
test('ineligible missing first estimate will not re-enter revise; stale phase rejected',()=>{
 let g=start();for(let i=0;i<6;i++)g=tick(g);assert.equal(getPublicView(g,[]).roundKind,'recheck');
 const now=g.deadlineAt!-1000,old=botAction(g,'bot-1',now)!;g=apply(g,'bot-1',old,now);g=tick(g);assert.equal(g.phase,'hint');g=tick(g);assert.equal(g.phase,'revise');
 assert.equal(botAction(g,'bot-2',g.deadlineAt!-100),null);assert.equal(botDelay(g,'bot-2',2,g.deadlineAt!-100),null);
 assert.equal(applyGameAction(g,{role:'player',id:'bot-1'},old,g.deadlineAt!-100).ok,false);
 assert.equal(botAction(g,'bot-1',g.deadlineAt!-100)?.type,'keep');
});
