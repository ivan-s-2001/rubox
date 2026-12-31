import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceGate} from './voice-gate.mjs';
const cue={id:'voice-1',phaseId:'phase-1',cueKey:'bunker.reveal.card-open'};
const ready={enabled:true,available:true,state:'ready',mediaId:'media-1',cueId:cue.id,phaseId:cue.phaseId};
const msg=(event,playbackId)=>({event,mediaId:ready.mediaId,cueId:cue.id,phaseId:cue.phaseId,playbackId});
test('TV reload mid-readout allows one full repeat and ignores old/duplicate receipts',()=>{
 let t=0;const g=createVoiceGate({now:()=>t});g.begin(cue,true);
 const ack=(event,run)=>g.ack(msg(event,run),cue.phaseId,ready,10000);
 assert.equal(ack('started','page-a').ok,true);
 t=6000;assert.equal(ack('started','page-b').ok,true);
 // Old page may end after a refresh; it cannot complete new page playback.
 t=10100;assert.equal(ack('ended','page-a').ok,false);
 assert.equal(ack('error','page-a').ok,false);
 // Duplicate start from the same current page is idempotent.
 t=12000;assert.equal(ack('started','page-b').ok,true);
 t=14000;assert.equal(g.tick(cue.phaseId,ready,10000),null,'reload must not cut audio on old playback deadline');
 t=15000;assert.equal(ack('started','page-c').ok,false,'a second reload cannot extend timeout indefinitely');
 assert.equal(ack('ended','page-b').ok,false);
 t=17100;assert.equal(ack('ended','page-b').done.reason,'ended');assert(!g.snapshot(cue.phaseId).active);
});
