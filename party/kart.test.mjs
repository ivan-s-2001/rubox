import {createGame} from '../games/kart/server.js';
import assert from 'node:assert/strict';
import test from 'node:test';
test('five independent controls complete three laps, authoritative ranking and winner',()=>{
const game=createGame(),players=new Map(Array.from({length:5},(_,i)=>[i+1,{id:i+1,name:'Игрок '+(i+1),score:0}]));const room={players,humans:()=>[...players.values()]};for(const p of players.values())game.addPlayer(p,room);game.start(room);const {track}=game.info(),N=track.length;
function locate(k){let best={i:0,d:Infinity};for(let i=0;i<N;i++){const a=track[i],b=track[(i+1)%N],dx=b.x-a.x,dz=b.z-a.z,f=Math.max(0,Math.min(1,((k.x-a.x)*dx+(k.z-a.z)*dz)/(dx*dx+dz*dz))),d=Math.hypot(k.x-a.x-f*dx,k.z-a.z-f*dz);if(d<best.d)best={i,d}}return best}
let result=null,sec=0;for(let t=0;t<240*30;t++){for(const k of game.snapshot().k){if(k.fin!==null)continue;const loc=locate(k),look=(loc.i+Math.max(3,Math.round(k.v/4)))%N,a=track[look],b=track[(look+1)%N],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),lane=(k.id-3)*1.05,tx=a.x-dz/l*lane,tz=a.z+dx/l*lane,h=Math.atan2(tx-k.x,tz-k.z),err=Math.atan2(Math.sin(h-k.h),Math.cos(h-k.h)),steer=Math.max(-1,Math.min(1,-err*2.7)),throttle=k.v>17+(k.id%3)*1.6||Math.abs(err)>.82&&k.v>9?-.65:1;game.input(players.get(k.id),{throttle,steer});}game.update(1/30,room);sec=(t+1)/30;result=game.result(room);if(result)break;}
assert(result&&result.ranking.length===5);assert(game.snapshot().k.every(k=>Number.isFinite(k.x)&&Number.isFinite(k.z)&&k.fin!==null&&k.lap===3));assert(result.ranking.every(p=>p.score===3));assert.equal(result.ranking[0].id,game.snapshot().k.find(k=>k.place===1).id);console.log('all five finished in '+sec.toFixed(2)+'s',result.winner);
});
