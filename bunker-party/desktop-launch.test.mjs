import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {fileURLToPath} from 'node:url';
import {startWithAvailablePort} from '../desktop/launch-port.cjs';
import {startServer} from './runtime.mjs';
const root=fileURLToPath(new URL('./public',import.meta.url));
test('normal launch preserves requested port and non-conflict errors',async()=>{
 let seen;await startWithAvailablePort(async opts=>(seen=opts),{root},8787);assert.equal(seen.port,8787);assert.equal(seen.root,root);
 const error=Object.assign(new Error('permission'),{code:'EACCES'});await assert.rejects(startWithAvailablePort(async()=>{throw error;},{root}),e=>e===error);
});
test('occupied port launches real LAN server on available host port and returns matching API URLs',async t=>{
 const blocker=createServer();await new Promise(r=>blocker.listen(0,'0.0.0.0',r));t.after(()=>new Promise(r=>blocker.close(r)));
 const preferred=blocker.address().port,server=await startWithAvailablePort(startServer,{root,ip:'127.0.0.1',voiceConfig:null},preferred);t.after(()=>server.close());
 assert.notEqual(server.port,preferred);assert.equal(server.urls[0],`http://127.0.0.1:${server.port}`);
 const res=await fetch(`${server.urls[0]}/api`,{headers:{'X-Screen':'tv'}});assert.equal(res.status,200);assert.deepEqual((await res.json()).urls,server.urls);
 const qr=await fetch(`${server.urls[0]}/qr0`);assert.equal(qr.status,200);assert.match(await qr.text(),/<svg/);
});
