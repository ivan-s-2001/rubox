
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {Game,Actor,Action,ResultRow} from './rules.ts';
import {createGame,applyGameAction,getPublicView,getPlayerView,scoreRound,validatePack,PROMPT_MS,REVEAL_MS,SCORE_MS} from './rules.ts';
const pack=JSON.parse(readFileSync(new URL('./content.json',import.meta.url),'utf8'));
const ids=['a','b','c','d','e'],host={role:'host' as const,id:'tv'},roster=ids.map((id,seat)=>({id,name:'Игрок '+(seat+1),seat}));
function start(playerIds:string[]=ids,seed=1){return createGame({items:pack.items,playerIds,seed,now:1000});}
type Input=Omit<Extract<Action,{type:'submit'}>,'phaseId'>|Omit<Extract<Action,{type:'advance'|'tick'}>,'phaseId'>;
function step(g:Game,actor:Actor,action:Input,now:number){const a=applyGameAction(g,actor,{phaseId:g.phaseId,...action} as Action,now);if(!a.ok)throw Error(a.error);return a.game;}
function tick(g:Game,now=g.deadlineAt!){return step(g,host,{type:'tick'},now);}
function submit(g:Game,id:string,value:unknown,now=1001){return step(g,{role:'player',id},{type:'submit',value},now);}
test('strict-distance example, ties, exact, final multiplier',()=>{
 const guesses={a:90,b:110,c:100,d:80,e:150};
 const rows=scoreRound(ids,guesses,100);const byId=(id:string)=>rows.find(r=>r.id===id)!;
 assert.deepEqual(ids.map(id=>byId(id).points),[3,3,7,2,1]);
 assert.deepEqual(ids.map(id=>byId(id).rank),[2,2,1,4,5]);
 assert.deepEqual(scoreRound(ids,guesses,100,2).map(r=>r.points),rows.map(r=>r.points*2));
});
test('all ten identical exact / nonexact / all skip',()=>{
 const ten=Array.from({length:10},(_,i)=>'p'+i);
 for(const [value,gain] of [[0,3],[1,1]]){const r=scoreRound(ten,Object.fromEntries(ten.map(id=>[id,value])),0);
 assert(r.every(row=>row.points===gain&&row.rank===1));}
 assert(scoreRound(ten,{},0).every(r=>r.points===0&&r.rank===null&&r.guess===null));
});
test('skips do not grant another player points, signed boundaries safe',()=>{
 const r=scoreRound(ids,{a:-1000000000,b:1000000000,c:0},-1000000000);
 assert.deepEqual(r.map(x=>[x.id,x.distance,x.points]),[['a',0,5],['c',1000000000,2],['b',2000000000,1],['d',null,0],['e',null,0]]);
});
test('input reject invalid, unknown role, expired, wrong phase, duplicate; retry idempotent',()=>{
 let g=start();for(const n of [null,'15',NaN,Infinity,-Infinity,1.5,1000000001,-1000000001]){
  const a=applyGameAction(g,{role:'player',id:'a'},{type:'submit',phaseId:g.phaseId,value:n},1001);assert(!a.ok);assert.equal(a.game,g);}
 for(const actor of [host,{role:'player' as const,id:'unknown'}])assert(!applyGameAction(g,actor,{type:'submit',phaseId:g.phaseId,value:0},1001).ok);
 assert(!applyGameAction(g,{role:'player',id:'a'},{type:'submit',phaseId:'old',value:0},1001).ok);
 assert(!applyGameAction(g,{role:'player',id:'a'},{type:'submit',phaseId:g.phaseId,value:0},g.deadlineAt!).ok);
 assert(!applyGameAction(g,{role:'player',id:'a'},{type:'tick',phaseId:g.phaseId},g.deadlineAt!).ok);
 g=submit(g,'a',0);assert.equal(submit(g,'a',0),g);assert(!applyGameAction(g,{role:'player',id:'a'},{type:'submit',phaseId:g.phaseId,value:1},1002).ok);
});
test('public and private views never expose correct/other guesses until reveal',()=>{
 let g=start();g=submit(g,'a',12345);
 const publicView=getPublicView(g,roster),privateB=getPlayerView(g,'b'),privateA=getPlayerView(g,'a');
 assert.equal(publicView.result,undefined);assert.equal(privateB.result,undefined);assert.equal(privateB.guess,null);assert.equal(privateA.guess,12345);
 assert(!JSON.stringify(publicView).includes('12345'));assert(!JSON.stringify(privateB).includes('12345'));
 assert.deepEqual(Object.keys(publicView.question!).sort(),['category','text','unit']);
 assert.equal(publicView.players[0].submitted,true);
});
test('natural five-player four rounds: timers, early all submit, no admin; final tie and cumulative totals',()=>{
 let g=start(),now=1000;let expected=Object.fromEntries(ids.map(id=>[id,0]));
 const used=new Set<string>();
 for(let r=1;r<=4;r++){
  assert.equal(g.phase,'prompt');assert.equal(g.round,r);assert(!used.has(g.items[r-1].id));used.add(g.items[r-1].id);
  assert.equal(tick(g,g.deadlineAt!-1),g);const truth=g.items[r-1].answer;
  if(r===2){now=g.deadlineAt!;g=tick(g,now);assert(g.result!.every(x=>x.points===0));}
  else{
   now=g.deadlineAt!-1000;
   for(const id of ids){g=submit(g,id,truth,now);}
   assert.equal(g.phase,'reveal');
   for(const id of ids)expected[id]+=(r===4?6:3);
  }
  assert.equal(g.phase,'reveal');assert.equal(g.deadlineAt,now+REVEAL_MS);
  assert.equal(getPublicView(g,roster).result!.answer,truth);
  const old=g;now=g.deadlineAt!;g=tick(g,now);assert.equal(g.phase,'score');assert.equal(g.deadlineAt,now+SCORE_MS);
  assert(!applyGameAction(g,host,{type:'tick',phaseId:old.phaseId},now).ok);
  now=g.deadlineAt!;g=tick(g,now);
 }
 assert.equal(g.phase,'final');assert.equal(g.deadlineAt,null);assert.deepEqual(g.scores,expected);
 assert(getPublicView(g,roster).ranks.every(x=>x.rank===1&&x.score===12));
 assert.equal(getPublicView(g,roster).question,undefined);
 assert.equal(getPublicView(g,roster).result,undefined);
});
test('randomized score invariants for 4 through 10 players, 1500 trials',()=>{
 let x=12345;const rnd=()=>{x=(Math.imul(x,1664525)+1013904223)|0;return x>>>0;};
 for(let trial=0;trial<1500;trial++){
  const n=4+rnd()%7,p=Array.from({length:n},(_,i)=>'p'+i),answer=(rnd()%21)-10;
  const guesses=Object.fromEntries(p.filter(()=>rnd()%4!==0).map(id=>[id,(rnd()%25)-12]));
  const rows=scoreRound(p,guesses,answer),m=new Map(rows.map(r=>[r.id,r]));
  for(const a of rows){if(a.distance===null){assert.equal(a.points,0);continue;}
    const valid=rows.filter(b=>b.distance!==null);assert.equal(a.points,1+valid.filter(b=>b.distance!>a.distance!).length+(a.exact?2:0));
    for(const b of valid){if(a.distance===b.distance){assert.equal(a.points,b.points);assert.equal(a.rank,b.rank);}else if(a.distance!<b.distance!){assert(a.points>b.points);assert(a.rank!<b.rank!);}}
  }
  assert.equal(m.size,n);
 }
});
test('validate default original pack, reject malformed and duplicate questions, 1000 import and deep copy',()=>{
 const valid=validatePack(pack);assert.equal(valid.items.length,16);assert.equal(JSON.stringify(valid),JSON.stringify(pack));
 const bad=(items:unknown[])=>({...pack,items});
 for(const value of [-1000000001,1000000001,1.01,'1',null])assert.throws(()=>validatePack(bad([{...pack.items[0],answer:value},...pack.items.slice(1)])));
 assert.throws(()=>validatePack({...pack,unexpected:1}));assert.throws(()=>validatePack(bad([pack.items[0],pack.items[0],...pack.items.slice(2)])));
 assert.throws(()=>validatePack(bad([{...pack.items[0],source:'javascript:alert(1)'},...pack.items.slice(1)])));
 const large=bad(Array.from({length:1000},(_,i)=>({...pack.items[0],id:'q'+i,question:'Вопрос '+i})));
 assert.equal(validatePack(large).items.length,1000);
 const fresh=JSON.parse(JSON.stringify(pack)),g=createGame({items:fresh.items,playerIds:ids,seed:7,now:0});
 fresh.items.forEach((q:{answer:number})=>q.answer=0);assert(g.items.some(q=>q.answer!==0));
 assert.deepEqual(start(ids,42).items,start(ids,42).items);
 assert.throws(()=>start(['a','b','c']));assert.throws(()=>start(['a','b','c','a']));
});
