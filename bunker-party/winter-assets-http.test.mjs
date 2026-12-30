import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import manifest from './winter-asset-manifest.json' with {type:'json'};
import {startServer} from './runtime.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const shared={"hatch.png":{neutralSha256:"cb031c11d6d93219f1314c303491b4cfce82f07448ffdf54bb71b2b13d94bb7d",format:"PNG"}};
const originals={...manifest.visuals,...shared},seasonal={...manifest.visuals,...manifest.newVisuals};
function images(root,prefix='',neutral=false){const list=[];for(const e of readdirSync(join(root,prefix),{withFileTypes:true})){
 const rel=prefix?`${prefix}/${e.name}`:e.name;
 if(e.isDirectory()){if(!(neutral&&rel==='new'))list.push(...images(root,rel,neutral));}
 else if(/\.(?:png|webp)$/i.test(e.name))list.push(rel);
}return list.sort();}
test('all original and seasonal visible files are present, uniquely mapped, and every HTTP root returns its exact packaged bytes',async()=>{
 const useBundle=process.env.RUBOX_RUNTIME_BUNDLE==='1', live=process.env.RUBOX_LIVE_BASE;
 const sourceRoot=fileURLToPath(new URL('./public/',import.meta.url));
 assert.equal(Object.keys(originals).length,764);assert.equal(Object.keys(seasonal).length,782);
 assert.deepEqual(images(sourceRoot,'',true),Object.keys(originals).sort());
 assert.deepEqual(images(join(sourceRoot,'new')),Object.keys(seasonal).sort());
 assert.equal(Object.values(originals).filter(v=>v.status==='winter-redrawn').length,287);
 assert.equal(Object.values(originals).filter(v=>v.status==='duplicate-pending-redraw').length,476);
 assert.equal(Object.keys(manifest.newVisuals).length,19);
 const root=useBundle?fileURLToPath(new URL('../desktop/web/',import.meta.url)):sourceRoot;
 if(useBundle){assert.deepEqual(images(root,'',true),Object.keys(originals).sort());assert.deepEqual(images(join(root,'new')),Object.keys(seasonal).sort());}
 const start=useBundle?createRequire(import.meta.url)(fileURLToPath(new URL('../desktop/server.cjs',import.meta.url))).startServer:startServer;
 const server=live?null:await start({port:0,root,ip:'127.0.0.1',voiceConfig:null,narratorSelector:null});
 const base=live||`http://127.0.0.1:${server.port}`;
 const entries=[...Object.entries(originals).map(([path,v])=>({path,hash:v.neutralSha256,format:v.format})),...Object.entries(seasonal).map(([path,v])=>({path:'new/'+path,hash:v.winterSha256,format:v.format}))];
 let checked=0,totalBytes=0;
 try {
  for(let i=0;i<entries.length;i+=8)await Promise.all(entries.slice(i,i+8).map(async({path,hash,format})=>{
   assert.equal(digest(readFileSync(join(sourceRoot,path))),hash,'source '+path);
   const response=await fetch(`${base}/${path}`,{cache:'no-store'});assert.equal(response.status,200,path);
   assert.equal(response.headers.get('content-type')?.split(';')[0],`image/${format.toLowerCase()}`,path);
   const bytes=Buffer.from(await response.arrayBuffer());assert.equal(digest(bytes),hash,'HTTP '+path);
   if(useBundle)assert.equal(digest(readFileSync(join(root,path))),hash,'bundle '+path);
   checked++; totalBytes+=bytes.length;
  }));
  assert.equal(checked,1546);
  console.log(JSON.stringify({checked,totalBytes,neutral:763,shared:1,winter:782,redrawnOriginals:287,pending:476,additional:19,mode:live?'installed-http':useBundle?'bundled-http':'source-http'}));
 }finally{if(server)await server.close();}
});
