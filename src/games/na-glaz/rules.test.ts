
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {Game,Actor,Action,ResultRow,Item} from './rules.ts';
import {createGame,applyGameAction,getPublicView,getPlayerView,scoreRound,scoreRange,scoreDifference,validatePack,HINT_MS,REVISE_MS,REVEAL_MS,SCORE_MS} from './rules.ts';
const pack=JSON.parse(readFileSync(new URL('./content.json',import.meta.url),'utf8'));
const ids=['a','b','c','d','e'],host={role:'host' as const,id:'tv'},roster=ids.map((id,seat)=>({id,name:'Игрок '+(seat+1),seat}));
function start(playerIds=ids,seed=1,gameId='test-'+seed){return createGame({items:pack.items,comparisons:pack.comparisons,playerIds,seed,now:1000,gameId});}
type Input={type:'submit';value:unknown}|{type:'keep'|'advance'|'tick'};
function step(g:Game,actor:Actor,action:Input,now:number){const a=applyGameAction(g,actor,{phaseId:g.phaseId,...action} as Action,now);if(!a.ok)throw Error(a.error);return a.game;}
function tick(g:Game,now=g.deadlineAt!){return step(g,host,{type:'tick'},now);}
function submit(g:Game,id:string,value:unknown,now=g.deadlineAt!-1000){return step(g,{role:'player',id},{type:'submit',value},now);}
function keep(g:Game,id:string,now=g.deadlineAt!-1000){return step(g,{role:'player',id},{type:'keep'},now);}
function fails(g:Game,id:string,action:Input,now=g.deadlineAt!-100){assert.equal(applyGameAction(g,{role:'player',id},{phaseId:g.phaseId,...action} as Action,now).ok,false);}
function scoresById(rows:ResultRow[],p=ids){return p.map(id=>rows.find(r=>r.id===id)!.points);}
function gotoRange(){let g=start();g=tick(g);g=tick(g);return tick(g);}
function gotoRecheck(){let g=gotoRange();g=tick(g);g=tick(g);return tick(g);}
function gotoDifference(){let g=gotoRecheck();g=tick(g);g=tick(g);return tick(g);}
test('strict-distance original example plus signed extremes and all ten equal',()=>{
 assert.deepEqual(scoresById(scoreRound(ids,{a:90,b:110,c:100,d:80,e:150},100)),[3,3,7,2,1]);
 assert.deepEqual(scoresById(scoreRound(ids,{a:-1000000000,b:1000000000,c:0},-1000000000)),[5,1,2,0,0]);
 const p=Array.from({length:10},(_,i)=>'p'+i);assert(scoreRound(p,Object.fromEntries(p.map(id=>[id,0])),0).every(r=>r.points===3&&r.rank===1));
 assert(scoreRound(p,{},0).every(r=>r.points===0&&r.rank===null));
});
test('range widths, ties, misses, skips and huge range cannot exploit',()=>{
 const rows=scoreRange(ids,{a:{lower:90,upper:110},b:{lower:95,upper:115},c:{lower:100,upper:100},d:{lower:-1e9,upper:1e9},e:{lower:101,upper:200}},100);
 assert.deepEqual(scoresById(rows),[2,2,6,1,0]);
 assert.deepEqual(ids.map(id=>rows.find(r=>r.id===id)!.rank),[2,2,1,4,null]);
 assert.equal(rows.find(r=>r.id==='e')!.range!.hit,false);
 assert.equal(rows.find(r=>r.id==='e')!.distance,1);
 assert(scoreRange(ids,{},0).every(r=>r.range===undefined&&r.points===0));
 const p=Array.from({length:10},(_,i)=>'p'+i);
 assert(scoreRange(p,Object.fromEntries(p.map(id=>[id,{lower:-1e9,upper:1e9}])),0).every(r=>r.points===1&&r.rank===1));
 assert(scoreRange(p,Object.fromEntries(p.map(id=>[id,{lower:0,upper:0}])),0).every(r=>r.points===3&&r.rank===1));
});
test('difference direction bonus independent of gap, same score/rank if equally accurate',()=>{
 const rows=scoreDifference(ids,{a:{direction:'left',gap:10},b:{direction:'right',gap:10},c:{direction:'left',gap:8},d:{direction:'equal',gap:0}},20,10);
 assert.deepEqual(scoresById(rows),[12,10,6,2,0]); // 1+2+2 exact, plus direction, doubled
 assert.equal(rows.find(r=>r.id==='a')!.rank,1);assert.equal(rows.find(r=>r.id==='b')!.rank,1);
 const same=scoreDifference(ids,{a:{direction:'equal',gap:0},b:{direction:'left',gap:0}},10,10);
 assert.deepEqual(scoresById(same),[8,6,0,0,0]);
});
test('validate v1 lossless migration, v2 pairs, wrong units/duplicates, 1000 items',()=>{
 const v1={...pack,version:1};delete v1.comparisons;
 const migrated=validatePack(v1);assert.equal(migrated.version,2);assert.deepEqual(migrated.items,pack.items);assert(migrated.comparisons.length>0);
 assert.deepEqual(validatePack(pack),pack);
 const noPair=validatePack({...v1,items:pack.items.map((q:Item,i:number)=>({...q,unit:'u'+i}))});assert.equal(noPair.comparisons.length,0);assert.equal(noPair.items.length,16);
 assert.throws(()=>createGame({items:noPair.items,comparisons:noPair.comparisons,playerIds:ids,seed:1,now:0}));
 for(const comparisons of [[{id:'p',leftId:pack.items[0].id,rightId:pack.items[1].id}],[{id:'p',leftId:pack.items[0].id,rightId:pack.items[0].id}],[pack.comparisons[0],{...pack.comparisons[0],id:'other'}]])assert.throws(()=>validatePack({...pack,comparisons}));
 const big=validatePack({...v1,items:Array.from({length:1000},(_,i)=>({...pack.items[0],id:'q'+i,question:'Вопрос '+i,answer:i,unit:'шт.'}))});assert.equal(big.items.length,1000);assert.equal(big.comparisons.length,999);
 for(const a of [-1000000001,1000000001,1.3,'2',null])assert.throws(()=>validatePack({...v1,items:[{...pack.items[0],answer:a},...pack.items.slice(1)]}));
});
test('no repeat, deterministic seed, unique match epoch, player count guard',()=>{
 const g=start();const used=g.tests.flatMap(t=>t.kind==='difference'?[t.left.id,t.right.id]:[t.item.id]);assert.equal(new Set(used).size,5);assert.deepEqual(g.tests,start().tests);
 const orientation=new Set(Array.from({length:50},(_,seed)=>{const t=start(ids,seed).tests[3];return t.kind==='difference'&&t.left.answer>t.right.answer;}));assert.equal(orientation.size,2);
 assert.notEqual(g.phaseId,start(ids,1,'another').phaseId);assert.throws(()=>start(['a','b','c']));assert.throws(()=>start(['a','b','c','a']));
 assert(!applyGameAction(start(ids,1,'another'),{role:'player',id:'a'},{type:'submit',phaseId:g.phaseId,value:0},1001).ok);
});
test('prompt private whitelist, invalid and duplicate submissions, exact deadline',()=>{
 let g=start();
 for(const v of [null,'15',NaN,Infinity,-Infinity,1.5,1e9+1,{lower:0,upper:1},{}])fails(g,'a',{type:'submit',value:v});
 fails(g,'unknown',{type:'submit',value:0});fails(g,'a',{type:'keep'});fails(g,'a',{type:'submit',value:0},g.deadlineAt!);
 g=submit(g,'a',12345);assert.equal(submit(g,'a',12345),g);fails(g,'a',{type:'submit',value:1});
 assert(!JSON.stringify(getPublicView(g,roster)).includes('12345'));assert(!JSON.stringify(getPlayerView(g,'b')).includes('12345'));assert.equal(getPlayerView(g,'a').guess,12345);
 assert.equal(getPublicView(g,roster).result,undefined);assert.equal(getPlayerView(g,'b').canSubmit,true);assert.equal(getPlayerView(g,'a').canSubmit,false);
});
test('range input validation, privacy, identical retry idempotence',()=>{
 let g=gotoRange();assert.equal(getPublicView(g,roster).roundKind,'range');
 for(const value of [5,{lower:10,upper:9},{lower:0.1,upper:2},{lower:-1e9-1,upper:1},{lower:0,upper:1,extra:true}])fails(g,'a',{type:'submit',value});
 g=submit(g,'a',{lower:-987654321,upper:123456789});assert.equal(submit(g,'a',{lower:-987654321,upper:123456789}),g);
 assert.deepEqual(getPlayerView(g,'a').range,{lower:-987654321,upper:123456789});assert.equal(getPlayerView(g,'b').range,undefined);
 assert(!JSON.stringify(getPublicView(g,roster)).includes('987654321'));g=tick(g);assert.equal(g.phase,'reveal');assert.equal(getPublicView(g,roster).result!.rows.find(r=>r.id==='a')!.range!.lower,-987654321);
});
test('anonymous median with even count, revise or keep once, timeout retains, absent cannot enter',()=>{
 let g=gotoRecheck();
 for(const [id,value] of [['a',-3],['b',10],['c',13],['d',1000]] as const)g=submit(g,id,value);
 g=tick(g);assert.equal(g.phase,'hint');assert.equal(g.deadlineAt!==null,true);
 assert.deepEqual(getPublicView(g,roster).hint,{median:11.5,count:4});assert.equal(getPublicView(g,roster).result,undefined);
 assert(!JSON.stringify(getPublicView(g,roster)).includes('"guess":1000'));assert.equal(getPlayerView(g,'a').firstGuess,-3);
 fails(g,'a',{type:'submit',value:8});let prior=g.deadlineAt!;g=tick(g);assert.equal(g.phase,'revise');assert.equal(g.deadlineAt,prior+REVISE_MS);
 assert.equal(getPlayerView(g,'e').canSubmit,false);fails(g,'e',{type:'submit',value:2});fails(g,'e',{type:'keep'});
 g=keep(g,'a');assert.equal(keep(g,'a'),g);fails(g,'a',{type:'submit',value:2});
 g=submit(g,'b',12);assert.equal(submit(g,'b',12),g);fails(g,'b',{type:'keep'});
 assert.equal(getPlayerView(g,'b').guess,12);assert.equal(getPlayerView(g,'b').firstGuess,10);assert.equal(getPublicView(g,roster).players.find(p=>p.id==='b')!.submitted,true);
 assert(!JSON.stringify(getPlayerView(g,'c')).includes('"guess":12'));g=tick(g);assert.equal(g.phase,'reveal');
 const rows=getPublicView(g,roster).result!.rows;assert.deepEqual(ids.map(id=>[rows.find(r=>r.id===id)!.firstGuess,rows.find(r=>r.id===id)!.guess]),[[-3,-3],[10,12],[13,13],[1000,1000],[null,null]]);
});
test('one/two initial answers never disclose median; all eligible done closes early',()=>{
 let g=gotoRecheck();g=submit(g,'a',100);g=submit(g,'b',200);g=tick(g);
 assert.deepEqual(getPublicView(g,roster).hint,{median:null,count:2});g=tick(g);g=keep(g,'a');g=keep(g,'b');assert.equal(g.phase,'reveal');
});
test('comparison validates signed gap, direction, hides truth and releases both quantities only on reveal',()=>{
 let g=gotoDifference();assert.equal(getPublicView(g,roster).roundKind,'difference');assert(getPublicView(g,roster).question!.comparison?.leftText);
 assert.equal(getPublicView(g,roster).result,undefined);assert.equal(getPlayerView(g,'a').direction,undefined);
 for(const value of [-1,{direction:'left',gap:-1},{direction:'up',gap:10},{direction:'equal',gap:1.5},{direction:'right',gap:1e9+1}])fails(g,'a',{type:'submit',value});
 g=submit(g,'a',{direction:'left',gap:123456789});assert.equal(submit(g,'a',{direction:'left',gap:123456789}),g);
 assert.equal(getPlayerView(g,'a').direction,'left');assert(!JSON.stringify(getPublicView(g,roster)).includes('123456789'));g=tick(g);
 assert.equal(getPublicView(g,roster).result!.comparison!.direction===undefined,false);
});
test('natural four tests with all skips and exact timers finish zero tie without admin',()=>{
 let g=start(),kinds=[] as string[],phases=[] as string[],startAt=1000;
 while(g.phase!=='final'){phases.push(g.phase);if(g.phase==='prompt')kinds.push(getPublicView(g,roster).roundKind);assert.equal(tick(g,g.deadlineAt!-1),g);g=tick(g);}
 assert.deepEqual(kinds,['single','range','recheck','difference']);assert.equal(phases.includes('hint'),false);assert.equal(g.deadlineAt,null);assert(getPublicView(g,roster).ranks.every(r=>r.score===0&&r.rank===1));assert.equal(getPublicView(g,roster).result,undefined);
});
test('natural four tests all correct, revise/keep, final cumulative points, score once',()=>{
 let g=start();const kinds=[];for(let i=0;i<4;i++){const t=g.tests[i];kinds.push(t.kind);let now=g.deadlineAt!-1000;
 const value=t.kind==='difference'?{direction:t.left.answer>t.right.answer?'left':t.left.answer<t.right.answer?'right':'equal',gap:Math.abs(t.left.answer-t.right.answer)}:t.kind==='range'?{lower:t.item.answer,upper:t.item.answer}:t.item.answer;
 for(const id of ids)g=submit(g,id,value,now);
 if(t.kind==='recheck'){assert.equal(g.phase,'hint');g=tick(g);for(const id of ids)g=keep(g,id);}
 assert.equal(g.phase,'reveal');assert(g.result!.every(r=>r.points===(i===3?8:3)));const score=g.scores.a;const old=g;g=tick(g);assert.equal(g.phase,'score');assert.equal(g.scores.a,score);assert(!applyGameAction(g,host,{type:'tick',phaseId:old.phaseId},g.deadlineAt!).ok);g=tick(g);}
 assert.deepEqual(kinds,['single','range','recheck','difference']);assert.equal(g.phase,'final');assert(getPublicView(g,roster).ranks.every(r=>r.score===17&&r.rank===1));
});
test('1500 deterministic randomized range/single invariants (4–10 players)',()=>{
 let x=12345;const rnd=()=>{x=(Math.imul(x,1664525)+1013904223)|0;return x>>>0;};
 for(let trial=0;trial<1500;trial++){const n=4+rnd()%7,p=Array.from({length:n},(_,i)=>'p'+i),answer=(rnd()%21)-10;
 const guesses=Object.fromEntries(p.filter(()=>rnd()%4!==0).map(id=>[id,(rnd()%25)-12]));const singles=scoreRound(p,guesses,answer);
 const ranges=Object.fromEntries(p.filter(()=>rnd()%4!==0).map(id=>{const a=(rnd()%33)-16,b=(rnd()%33)-16;return[id,{lower:Math.min(a,b),upper:Math.max(a,b)}];}));const rs=scoreRange(p,ranges,answer);
 for(const row of singles){if(row.distance===null){assert.equal(row.points,0);continue;}assert.equal(row.points,1+singles.filter(other=>other.distance!==null&&other.distance>row.distance!).length+(row.exact?2:0));}
 for(const row of rs){if(!row.range?.hit){assert.equal(row.points,0);continue;}assert.equal(row.points,1+rs.filter(other=>other.range?.hit&&other.range.width>row.range!.width).length+(row.exact?2:0));}
 }
});

test('public readiness rail distinguishes submission, skipped and recheck eligibility with no values',()=>{
 const status=(g:Game,id:string)=>getPublicView(g,[]).players.find(p=>p.id===id)!.status;
 let g=gotoRange();assert.equal(status(g,ids[0]),'thinking');g=submit(g,ids[0],{lower:-1000000000,upper:-1000000000});assert.equal(status(g,ids[0]),'accepted');assert.equal(status(g,ids[1]),'thinking');g=tick(g);assert.equal(status(g,ids[0]),'accepted');assert.equal(status(g,ids[1]),'skipped');
 g=gotoRecheck();for(const id of ids.slice(0,3))g=submit(g,id,123);g=tick(g);assert.equal(g.phase,'hint');assert.equal(status(g,ids[0]),'accepted');assert.equal(status(g,ids[3]),'skipped');g=tick(g);assert.equal(g.phase,'revise');assert.equal(status(g,ids[0]),'thinking');assert.equal(status(g,ids[3]),'skipped');g=keep(g,ids[0]);assert.equal(status(g,ids[0]),'accepted');g=tick(g);assert.equal(status(g,ids[1]),'accepted');assert.equal(status(g,ids[3]),'skipped');while(g.deadlineAt!==null)g=tick(g);assert.equal(status(g,ids[3]),'done');
});
