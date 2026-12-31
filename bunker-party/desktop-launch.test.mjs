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

import {mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as runtime from './runtime.mjs';
import {createBridge, activeFile} from '../desktop/host.cjs';

test('native window owns the server, closes its listener and keeps catalog commands private',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'shlyuz-native-'));
  const api={...runtime,startServer:opts=>startServer({...opts,port:0,ip:'127.0.0.1',root})};
  const bridge=createBridge(api,dir,dir);
  t.after(async()=>{await bridge.stop();rmSync(dir,{recursive:true,force:true});});
  const {port}=await bridge.command({op:'start'});
  const origin='http://127.0.0.1:'+port;
  const response=await fetch(origin+'/api',{headers:{'X-Screen':'tv'}});
  assert.equal((await response.json()).phase,'lobby');
  assert.equal((await bridge.command({op:'address'})).address,'');
  assert.equal((await bridge.command({op:'load'})).catalog,'null');
  const filename=join(dir,'bad.json');
  writeFileSync(filename,'{}');
  await assert.rejects(bridge.command({op:'review',filename}),/JSON/);
  await assert.rejects(bridge.command({op:'apply'}),/проверьте/);
  await assert.rejects(bridge.command({op:'start-shell'}),/Неизвестная/);
  assert(!existsSync(activeFile(dir)));
  assert.equal((await fetch(origin+'/host.cjs')).status,404);
  await bridge.stop();
  const socket=createServer();
  await new Promise((ok,fail)=>socket.once('error',fail).listen(port,'0.0.0.0',ok));
  socket.close();
});

test('native catalog import requires confirmation and reuses the previous per-user location',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'shlyuz-profile-'));
  mkdirSync(join(dir,'shlyuz-desktop'));
  const existing=join(dir,'shlyuz-desktop','catalog-active.json');
  writeFileSync(existing,readFileSync(new URL('./content/studio/active.json',import.meta.url)));
  assert.equal(activeFile(dir),existing);
  const api={...runtime,startServer:async opts=>{
    assert.equal(opts.studioCatalogPath,existing);
    return {port:8787,close:async()=>{}};
  }};
  const bridge=createBridge(api,dir,dir);
  t.after(async()=>{await bridge.stop();rmSync(dir,{recursive:true,force:true});});
  const pack=JSON.parse(readFileSync(new URL('./content/studio/compiled.json',import.meta.url),'utf8'));
  const source=join(dir,'original.json'),copy=join(dir,'export.json');
  const {loadStudioPack}=await import('./content/studio/catalog.mjs');
  const original=await loadStudioPack();
  writeFileSync(source,JSON.stringify(original));
  await bridge.command({op:'review',filename:source});
  await bridge.command({op:'discard'});
  await assert.rejects(bridge.command({op:'apply'}));
  assert.equal((await bridge.command({op:'load'})).catalog,'null');
  await bridge.command({op:'review',filename:source});
  writeFileSync(source,'{}');
  await bridge.command({op:'apply'});
  assert.deepEqual(JSON.parse(readFileSync(existing)).compiled,pack);
  await bridge.command({op:'export',filename:copy});
  assert.deepEqual(JSON.parse(readFileSync(copy)),JSON.parse(JSON.stringify(original)));
  await bridge.command({op:'reset'});
  assert(!existsSync(existing));
  assert(existsSync(copy));
});
