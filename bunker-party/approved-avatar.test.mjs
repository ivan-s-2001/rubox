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
