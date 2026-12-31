import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
test('A lost session must invalidate a phone poll stamp and issue current public state',async t=>{
 const srv=await startServer({port:0,root,voiceConfig:null});t.after(()=>srv.close());
 const base='http://127.0.0.1:'+srv.port;
 const method=(path,init={})=>fetch(base+path,{...init,headers:{'X-Screen':'mobile',Origin:base,...init.headers}});
 const first=await method('/api'),cookie=first.headers.get('set-cookie').split(';')[0],lobby=await first.json();
 // A second phone becomes host so the player under test is not a leader.
 const host=await method('/api',{method:'POST',body:JSON.stringify({type:'join',phaseId:lobby.phaseId,value:'Ведущий',avatar:1})});
 assert.equal(host.status,200);
 const joined=await method('/api',{method:'POST',headers:{Cookie:cookie},body:JSON.stringify({type:'join',phaseId:lobby.phaseId,value:'Гость',avatar:2})});
 assert.equal(joined.status,200);const previous=await joined.json();assert(previous.mine);
 assert.equal((await method('/api?'+previous.stamp,{headers:{Cookie:cookie}})).status,204);
 // A browser can discard its cookie while the active page retains a poll stamp.
 const lost=await method('/api?'+previous.stamp);
 assert.equal(lost.status,200,'fresh session cannot reuse a private phone poll stamp');
 const current=await lost.json();assert.equal(current.mine,null);assert.equal(current.me,undefined);
 assert.ok(lost.headers.get('set-cookie'));assert.equal(current.roster.length,2);
});
