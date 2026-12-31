import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {startServer} from './runtime.mjs';
import content from './sc.json' with {type:'json'};
const raster=/\.(?:png|webp|jpe?g|gif|bmp|avif|ico)$/i;
function rasterFiles(root){return readdirSync(root,{withFileTypes:true}).flatMap(e=>e.isDirectory()?rasterFiles(join(root,e.name)):raster.test(e.name)?[join(root,e.name)]:[]);}
test('real CSS-only installation: HTTP files, no raster inventory, five ordinary scenarios and protected private data',async t=>{
 const bundle=process.env.RUBOX_RUNTIME_BUNDLE==='1';
 const root=fileURLToPath(new URL(bundle?'../desktop/web/':'./public/',import.meta.url));
 assert.deepEqual(rasterFiles(root),[], 'Raster graphics in the CSS-only package');
 const start=bundle?createRequire(import.meta.url)(fileURLToPath(new URL('../desktop/server.cjs',import.meta.url))).startServer:startServer;
 const live=process.env.RUBOX_LIVE_BASE;
 const server=live?null:await start({port:0,root,ip:'127.0.0.1',voiceConfig:null,narratorSelector:null});
 if(server)t.after(()=>server.close());
 const url=live||`http://127.0.0.1:${server.port}`;
 for(const path of ['/approved-prototype.css','/approved-layout.css','/approved-phone.css','/approved-prototype.js','/approved-phone.js']){
  const res=await fetch(url+path);assert.equal(res.status,200,path);assert((await res.text()).length>100,path);
 }
 for(const path of ['/winter-content.json','/winter-asset-manifest.json','/new/winter-content.json','/0.webp','/new/a/ny-cat01.webp','/a/prop04.webp']){
  const res=await fetch(url+path);assert.equal(res.status,404,path);assert(!(await res.text()).includes('ENOENT'),path);
 }
 const tv=()=>fetch(url+'/api',{headers:{'X-Screen':'tv'}}).then(r=>r.json());
 const client=()=>{let cookie='';return async(a)=>{const r=await fetch(url+'/api',{method:a?'POST':'GET',headers:{'X-Screen':'mobile',Origin:url,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return r.json();};};
 const clients=Array.from({length:5},client);
 const act=async(i,type,x={})=>clients[i]({type,phaseId:(await clients[i]()).phaseId,...x});
 const ok=async(...args)=>{const d=await act(...args);assert(!d.error,d.error);return d;};
 for(let i=0;i<5;i++)await ok(i,'join',{avatar:i+1,value:`Игрок ${i+1}`});
 assert.deepEqual((await tv()).scenarioOptions.sort(),['05','13','23','26','28']);
 for(const audience of ['family','adult']){
  await ok(0,'settings',{value:{audience,rulesGuide:false}});
  const v=await tv();assert.deepEqual(v.scenarioOptions.sort(),['05','13','23','26','28']);assert(!Object.hasOwn(v,'winterCatalog'));assert(!Object.hasOwn(v.config,'newYear'));
  assert((await act(0,'settings',{value:{newYear:true}})).error);
 }
 for(let i=0;i<5;i++)await ok(i,'ready',{value:true});
 for(const id of ['ny01','ny02','01','30'])assert((await act(0,'start',{scenarioId:id})).error,id);
 await ok(0,'start',{scenarioId:'13'});
 let v=await tv();const story=content.find(x=>x.id==='13');assert.equal(v.scenario.title,story.title);assert.equal(v.scenario.description,story.intro);assert(!Object.hasOwn(v.scenario,'shelter'));
 assert(story.secret_rooms.every(room=>!JSON.stringify(v).includes(room)));
 await ok(0,'advance',{skipNarration:true});v=await tv();assert(v.scenario.shelter.includes('2 места'));
});
