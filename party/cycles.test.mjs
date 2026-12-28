import assert from 'node:assert/strict';
import {createGame} from '../games/cycles/server.js';
const g=createGame(),players=new Map(Array.from({length:5},(_,i)=>[i+1,{id:i+1,name:'Игрок '+(i+1),score:0,bot:false}])),room={players,humans:()=>[...players.values()]};
for(const p of players.values())g.addPlayer(p,room);
g.start(room);
let snap=g.snapshot(),initial=snap.c.map(c=>c.t[0].join(','));
assert.equal(new Set(initial).size,5);assert.equal(snap.c.filter(c=>c.alive).length,5);
const me=players.get(5);g.input(me,{dir:99});g.input(me,{dir:'1'});
const own=snap.c.find(c=>c.id===5);g.input(me,{dir:(own.dir+2)%4});g.update(.063,room);
assert.equal(g.snapshot().c.find(c=>c.id===5).dir,own.dir,'reverse rejected');
const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
function allCells(cycles){const used=new Set;for(const c of cycles){for(let i=0;i<c.t.length-1;i++){let [x,z]=c.t[i],[a,b]=c.t[i+1];let dx=Math.sign(a-x),dz=Math.sign(b-z);used.add(x+','+z);while(x!==a||z!==b){x+=dx;z+=dz;used.add(x+','+z)}}}return used}
let result,maxTrail=0,roundsSeen=new Set(),ticks=0;
for(;ticks<30*180;ticks++){
 const s=g.snapshot();roundsSeen.add(s.round);const c=s.c.find(c=>c.id===5),used=allCells(s.c);
 if(c.alive&&!s.roundWinner){
  const [x,z]=c.t.at(-1),options=[c.dir,(c.dir+1)%4,(c.dir+3)%4].map(d=>{let a=x,b=z,n=0;for(;n<12;n++){a+=dirs[d][0];b+=dirs[d][1];if(a<0||b<0||a>=48||b>=48||used.has(a+','+b))break;}return {d,n};});
  const best=options.sort((a,b)=>b.n-a.n)[0];g.input(me,{dir:best.d});
 }
 maxTrail=Math.max(maxTrail,...s.c.map(c=>c.t.length));
 g.update(1/30,room);result=g.result(room);if(result)break;
}
assert.ok(result,'full match ends');assert.equal(result.ranking.length,5);assert.ok(result.ranking[0].score>=3);
assert.match(result.winner,/^Победитель: |Ничья/);assert.ok(roundsSeen.size>=3);
console.log({ticks,seconds:ticks/30,rounds:[...roundsSeen],maxCompressedPoints:maxTrail,result});
for(const p of players.values())p.score=0;g.start(room);assert.equal(g.snapshot().round,1);assert.equal(g.snapshot().roundWinner,null);assert.equal(g.snapshot().c.filter(c=>c.alive).length,5);g.update(.07,room);assert.equal(g.snapshot().round,1);console.log('PASS 5 participants, valid move/reverse check, full 3-point match, Russian ranking, rematch clean.');
