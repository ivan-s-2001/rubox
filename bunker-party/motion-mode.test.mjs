import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./public/motion-mode.js',import.meta.url),'utf8');
function harness({url='http://127.0.0.1/tv',stored=null,reduced=false}={}){
 let time=0,id=0,callbacks=new Map(),storage=stored,visibility;
 const location=new URL(url),stage={dataset:{}},document={hidden:false,addEventListener(_,fn){visibility=fn;}},window={};
 const context={window,location,URL,URLSearchParams,document,matchMedia:()=>({matches:reduced,addEventListener(){}}),performance:{now:()=>time},history:{replaceState(){}},localStorage:{getItem:()=>storage,setItem:(_,v)=>{storage=v;}},requestAnimationFrame:cb=>{callbacks.set(++id,cb);return id;},cancelAnimationFrame:id=>callbacks.delete(id)};
 vm.runInNewContext(source,context);
 const tick=(ms,count=1)=>{for(let i=0;i<count;i++){time+=ms;const before=[...callbacks.values()];callbacks.clear();for(const cb of before)cb(time);}};
 return {api:window.ShlyuzMotion,stage,document,tick,stored:()=>storage,visibility:()=>visibility?.(),pending:()=>callbacks.size};
}
test('auto preserves full motion through cold paint and normal frames, then latches sustained slowdown',()=>{
 const h=harness();h.api.observe(h.stage,'vote');
 h.tick(1800);h.tick(16.7,140);assert.equal(h.stage.dataset.motion,'full');
 h.tick(40,80);assert.equal(h.stage.dataset.motion,'light');assert.equal(h.pending(),0);
 h.api.observe(h.stage,'final');h.tick(16.7,400);assert.equal(h.stage.dataset.motion,'light');
 h.api.select('full');assert.equal(h.stage.dataset.motion,'full');assert.equal(h.stored(),'full');h.tick(100,50);assert.equal(h.stage.dataset.motion,'full');
 h.api.select('auto');h.tick(16.7,140);assert.equal(h.stage.dataset.motion,'full');
});
test('explicit URL and local preference override native fallback; auto honors reduced motion',()=>{
 for(const [opts,result] of [
 [{url:'http://127.0.0.1/tv?motionGpu=software'},'light'],
 [{url:'http://127.0.0.1/tv?motionGpu=software&motion=full'},'full'],
 [{stored:'light'},'light'],[{reduced:true},'light'],
 [{url:'http://127.0.0.1/tv?motion=auto',stored:'full',reduced:true},'light']]){
  const h=harness(opts);h.api.observe(h.stage,'vote');assert.equal(h.stage.dataset.motion,result);
 }
});
test('monitor calibrates light scenes, pauses hidden windows; phone never runs monitor',()=>{
 const h=harness();h.api.observe(h.stage,'lobby');assert.equal(h.pending(),1);
 h.api.observe(h.stage,'vote');assert.equal(h.pending(),1);h.document.hidden=true;h.visibility();assert.equal(h.pending(),0);h.document.hidden=false;h.visibility();assert.equal(h.pending(),1);h.api.observe(h.stage,'reveal');assert.equal(h.pending(),1);
 assert.equal(harness({url:'http://127.0.0.1/'}).api,undefined);
});

test('120Hz observed cadence detects sustained fallback to 60Hz without forcing a frame rate',()=>{
 const h=harness();h.api.observe(h.stage,'lobby');h.tick(8.33,190);
 assert.ok(h.api.observedPeriodMs>=8&&h.api.observedPeriodMs<9);
 h.api.observe(h.stage,'discussion');h.tick(16.7,210);
 assert.equal(h.stage.dataset.motion,'light');
});
test('a normal 60Hz display is not penalized for stable 60Hz callbacks',()=>{
 const h=harness();h.api.observe(h.stage,'lobby');h.tick(16.7,350);
 assert.ok(h.api.observedPeriodMs>16&&h.api.observedPeriodMs<18);
 h.api.observe(h.stage,'discussion');h.tick(16.7,210);
 assert.equal(h.stage.dataset.motion,'full');
});


test('auto tolerates one costly cut but reduces motion after repeated visible stalls',()=>{
 const h=harness();h.api.observe(h.stage,'story-vote');h.tick(1100);h.tick(16.7,100);
 assert.equal(h.stage.dataset.motion,'full');
 h.api.observe(h.stage,'vote');h.tick(650);
 assert.equal(h.stage.dataset.motion,'light');assert.equal(h.pending(),0);
 h.api.select('full');h.tick(1000,4);assert.equal(h.stage.dataset.motion,'full');
});
test('background time and old isolated stalls do not trigger light motion',()=>{
 const h=harness();h.api.observe(h.stage,'lobby');h.tick(1100);h.document.hidden=true;h.visibility();h.tick(60000);
 h.document.hidden=false;h.visibility();h.tick(800);h.tick(16.7,100);
 assert.equal(h.stage.dataset.motion,'full');
 h.tick(16.7,2800);h.api.observe(h.stage,'vote');h.tick(700);assert.equal(h.stage.dataset.motion,'full');
});
