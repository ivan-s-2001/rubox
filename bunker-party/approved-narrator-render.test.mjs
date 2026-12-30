import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readApprovedSources} from './approved-source/source-manifest.mjs';
const sandbox=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console});
vm.runInContext(readApprovedSources(),sandbox);
const render=sandbox.window.ShlyuzApproved.render;
const players=Array.from({length:16},(_,i)=>({id:'p'+i,avatar:i+1,name:'Игрок '+(i+1),online:true,alive:true,revealed:[]}));
const base={tv:true,phase:'vote',phaseId:'current',players,roster:players,candidates:players.map(p=>p.id),config:{},scenario:{id:'28'},round:2,capacity:8};
const cue={id:'cue-1',phaseId:'current',text:'Зрители, не расслабляйтесь! <script>',speaking:true};
test('broadcast lane preserves exact scene and cue, escapes commentary',()=>{
 const original=render(base,{players});
 const h=render(base,{players,narratorEnabled:true,narrator:cue});
 assert(h.includes('<div class="approved-narrator-scene">'+original+'</div>'));
 assert(h.includes('data-narrator-cue="cue-1"'));
 assert(h.includes('is-speaking'));
 assert(h.includes('&lt;script&gt;'));
 assert(!h.includes('<script>'));
 assert(h.includes('id="timer"'));
});
test('stale/public-but-unplayed cues are not rendered',()=>{
 for(const narrator of [null,{...cue,phaseId:'future'},{...cue,id:''}]){
  const h=render({...base,narrator:{cue:{text:'UNPLAYED_PRIVATE'}},narration:{spokenText:'UNPLAYED_FULL'}},{players,narratorEnabled:true,narrator});
  assert(h.includes('approved-narrator-idle'));
  assert(!h.includes('approved-narrator-bubble'));
  assert(!h.includes('UNPLAYED_'));
  assert(!h.includes('Зрители'));
 }
});
test('caption-only mode and current audio are independent',()=>{
 const h=render(base,{players,narratorEnabled:true,narrator:{...cue,speaking:false}});
 assert(h.includes('approved-narrator-bubble'));
 assert(!h.includes('is-speaking'));
});
test('person speaking retains stage lane but does not show host cue',()=>{
 const h=render({...base,phase:'reveal',speakerStage:'speaking',activeId:'p0',order:players.map(p=>p.id)},{players,narratorEnabled:true,narrator:cue});
 assert(h.includes('approved-narrator-scene'));
 assert(!h.includes('approved-narrator-bubble'));
});
test('lane not present for classic no narration context',()=>{
 assert(!render(base,{players}).includes('approved-narrator-lane'));
});
export {base,players,cue,render};
