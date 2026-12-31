import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('All 16 CSS identities have distinct identities in mini and micro sizes and no raster dependency',()=>{
 const context=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console});
 vm.runInContext(readFileSync(new URL('./public/approved-prototype.js',import.meta.url),'utf8'),context);
 const renderer=context.window.ShlyuzApproved;
 const minis=[],micros=[];
 for(let i=1;i<=16;i++){
   const m=renderer.portrait(i,70),micro=renderer.portrait(i,40);
   assert(m.includes('head-'+String(i).padStart(2,'0')+'-mini'),i);
   assert(m.includes('width:70px')&&micro.includes('width:40px'),i);
   assert(!m.includes('<img')&&!micro.includes('<img'),i);
   minis.push(m.replace(/head-\d\d-mini/g,'head'));micros.push(micro.replace(/head-\d\d-mini/g,'head'));
 }
 assert.equal(new Set(minis).size,16);
 assert.equal(new Set(micros).size,16);
 assert.equal(renderer.portrait(0,40),'');
 assert.equal(renderer.portrait(17,70),'');
});

test('The production renderer can stage sixteen casts, ten public poses and fourteen inline reactions',()=>{
 const context=vm.createContext({window:{},document:{},console});
 vm.runInContext(readFileSync(new URL('./public/approved-prototype.js',import.meta.url),'utf8'),context);
 const api=context.window.ShlyuzApproved;
 for(let slot=1;slot<=16;slot++){
   for(const mood of ['idle','mini','ready','thinking','speaking','voted','surprised','survived','eliminated','offline']){
     const html=api.portrait(slot,200,mood);
     assert.ok(html.includes('data-actor="'+slot+'" data-mood="'+mood+'"'));
     assert.match(html,/sl-(respirator|mouth)/);
     assert.equal(html.includes('animation:headbob'),mood!=='mini');
     assert.doesNotMatch(html,/<img|<svg|url\(/i);
   }
 }
 const reactions=new Set();
 for(let i=1;i<=14;i++){
   const html=api.icon('rx'+String(i).padStart(2,'0'),46,'reaction');
   assert.doesNotMatch(html,/<div|<img|<svg|url\(/i);
   reactions.add(html);
 }
 assert.equal(reactions.size,14);
 for(let n=4;n<=16;n++){
   const players=Array.from({length:n},(_,i)=>({id:'p'+i,avatar:i+1,name:'Александра-Ивановна '+i,online:true,alive:true,ballotState:i?'submitted':'pending',ballotTargetId:i?'p0':null}));
   const vote={tv:true,phase:'runoff',anonymousVote:false,players,candidates:['p0','p1'],submitted:n-1,eligible:n};
   const html=api.render(vote);
   assert.equal((html.match(/data-voter=/g)||[]).length,n-1);
   assert.equal((html.match(/class="full ballot-received-heads"/g)||[]).length,2);
   assert.doesNotMatch(html,/NaNpx|undefinedpx|Infinitypx/);
   assert.doesNotMatch(api.render({...vote,anonymousVote:true}),/data-voter=|data-candidate=|--from-x:/);
 }
});
