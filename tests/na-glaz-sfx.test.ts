import test from 'node:test';
import assert from 'node:assert/strict';
import {createSfxGate,synthesizeFactorySfx,synthesizeFactoryBed,FACTORY_BED_LEVELS,type SfxView,type SfxCue} from '../src/games/na-glaz/sfx';
const snap=(phase:SfxView['phase'],extra:Partial<SfxView>={}):SfxView=>({phase,gameEpoch:'a',phaseId:phase,round:1,revision:1,deadlineAt:6000,players:[{id:'p',submitted:false},{id:'q',submitted:false}],...extra});
test('fresh snapshots and actual accepted actor motion are deduplicated; no values are needed',()=>{
 const g=createSfxGate();assert.deepEqual(g.update(snap('prompt'),0),[]);assert.equal(g.actor('p','typing'),undefined);
 g.update(snap('prompt',{revision:2,players:[{id:'p',submitted:true}]}),0);
 assert.equal(g.actor('p','typing')?.cue,'typing');assert.equal(g.actor('p','typing'),undefined);
 assert.equal(g.update(snap('reveal',{revision:3,players:[{id:'p',submitted:true}]}),1000)[0]?.cue,'reveal');
 assert.equal(g.actor('p','typing'),undefined);assert.equal(g.actor('p','ready')?.cue,'ready');assert.equal(g.actor('p','ready'),undefined);
 assert.deepEqual(g.update(snap('reveal',{revision:3,players:[{id:'p',submitted:true}]}),1000),[]);
 assert.deepEqual(g.update(snap('prompt',{revision:1}),1000),[]);
 assert.equal(g.update(snap('score',{revision:4}),1000)[0]?.cue,'score');
 assert.equal(g.update(snap('final',{revision:5}),1000)[0]?.cue,'victory');
});
test('resync and visibility skip old phase, actor, timer; only later seconds cue',()=>{
 const g=createSfxGate();g.update(snap('prompt',{players:[{id:'p',submitted:true}],resync:true}),2500);
 assert.equal(g.actor('p','typing'),undefined);assert.equal(g.tick(2500),undefined);
 assert.equal(g.tick(3001)?.cue,'tick');assert.equal(g.tick(3200),undefined);
 g.setVisible(false,3500);assert.equal(g.tick(4001),undefined);
 g.update(snap('reveal',{revision:2}),5000);g.setVisible(true,5000);
 assert.deepEqual(g.update(snap('reveal',{revision:2,resync:true}),5000),[]);
 assert.equal(g.update(snap('score',{revision:3}),5001)[0]?.cue,'score');
});
test('deadline is not a repeating loop, urgency limited to seconds 2/1',()=>{
 const g=createSfxGate();g.update(snap('lobby'),0);g.update(snap('prompt',{revision:2}),0);
 assert.equal(g.tick(0),undefined);
 for(const [t,cue] of [[1001,'tick'],[2001,'tick'],[3001,'tick'],[4001,'urgent'],[5001,'urgent']]as const){assert.equal(g.tick(t)?.cue,cue);assert.equal(g.tick(t+10),undefined);}
 assert.equal(g.tick(6001),undefined);assert.equal(g.tick(10000),undefined);
});
test('lobby ready clicks only on real transitions and not first/resync snapshots',()=>{
 const g=createSfxGate();g.update(snap('lobby',{players:[{id:'p',ready:true}]}));
 assert.deepEqual(g.update(snap('lobby',{revision:2,players:[{id:'p',ready:true}]})),[]);
 assert.equal(g.update(snap('lobby',{revision:3,players:[{id:'p',ready:true},{id:'q',ready:true}]}))[0]?.cue,'ready');
 assert.deepEqual(g.update(snap('lobby',{revision:4,resync:true,players:[{id:'r',ready:true}]})),[]);
});
test('nine reproducible finite non-musical mechanical effects are short, nonzero and peak bounded',()=>{
 const cues:SfxCue[]=['startup','typing','ready','tick','urgent','reveal','score','victory','hint'];
 for(const cue of cues){const a=synthesizeFactorySfx(cue,24000),b=synthesizeFactorySfx(cue,24000);assert.deepEqual(a,b);assert.ok(a.length<=24000);assert.ok(a.every(Number.isFinite));const peak=a.reduce((p,x)=>Math.max(p,Math.abs(x)),0);assert.ok(peak>.02&&peak<=.600001,[cue,peak].join(': '));assert.equal(a[0],0);assert.ok(Math.abs(a[a.length-1])<1e-8);}
 assert.throws(()=>synthesizeFactorySfx('tick',0));
});

test('room and terminal stems are quiet, separate, seam-safe and zero mean',()=>{
 const room=synthesizeFactoryBed('room',24000),machine=synthesizeFactoryBed('machinery',24000);
 for(const a of [room,machine]){assert.equal(a.length,96000);assert.ok(a.every(Number.isFinite));const peak=a.reduce((p,x)=>Math.max(p,Math.abs(x)),0);assert.ok(peak>.005&&peak<=.250001);assert.ok(Math.abs(a[0]-a[a.length-1])<.08);assert.ok(Math.abs(a.reduce((sum,x)=>sum+x,0)/a.length)<1e-6);}
 assert.notDeepEqual(room,machine);assert.deepEqual(room,synthesizeFactoryBed('room',24000));assert.deepEqual(FACTORY_BED_LEVELS('lobby'),{room:0,machinery:0});assert.ok(FACTORY_BED_LEVELS('reveal').machinery<FACTORY_BED_LEVELS('prompt').machinery);
});
test('new Foley and tactile cues support deterministic variants; unaccepted actors cannot drive them',()=>{
 for(const cue of ['foot-left','foot-right','ui-press','ui-back','ui-accepted','ui-rejected']as const){const a=synthesizeFactorySfx(cue,24000,0),b=synthesizeFactorySfx(cue,24000,1);assert.notDeepEqual(a,b);assert.deepEqual(b,synthesizeFactorySfx(cue,24000,1));assert.ok(a.reduce((p,v)=>Math.max(p,Math.abs(v)),0)>.02);}
 const g=createSfxGate();g.update(snap('prompt'));assert.equal(g.allowsMotion('p'),false);g.update(snap('prompt',{revision:2,players:[{id:'p',submitted:true}]}));assert.equal(g.allowsMotion('p'),true);g.setVisible(false);assert.equal(g.allowsMotion('p'),false);g.setVisible(true);assert.equal(g.allowsMotion('p'),false);
});
