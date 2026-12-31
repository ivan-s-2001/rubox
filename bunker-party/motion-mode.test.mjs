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
test('monitor pauses outside heavy TV phases and hidden windows; phone never runs monitor',()=>{
 const h=harness();h.api.observe(h.stage,'lobby');assert.equal(h.pending(),0);
 h.api.observe(h.stage,'vote');assert.equal(h.pending(),1);h.document.hidden=true;h.visibility();assert.equal(h.pending(),0);h.document.hidden=false;h.visibility();assert.equal(h.pending(),1);h.api.observe(h.stage,'reveal');assert.equal(h.pending(),0);
 assert.equal(harness({url:'http://127.0.0.1/'}).api,undefined);
});
