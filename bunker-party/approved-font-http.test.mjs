import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
test('exact four approved typefaces serve through the actual packaged LAN HTTP router',async()=>{
 const root=fileURLToPath(new URL('./public/',import.meta.url));
 const s=await startServer({port:0,root,recordedOnly:true,networkInterfaces:()=>({})});
 try{
   for(const name of ['head','bold','body','hand']){
     const f='approved-'+name+'.woff',r=await fetch('http://127.0.0.1:'+s.port+'/'+f);
     assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'font/woff');
     assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(new URL('./public/'+f,import.meta.url)));
   }
   assert.equal((await fetch('http://127.0.0.1:'+s.port+'/unknown.woff')).status,404);
 }finally{await s.close()}
});
