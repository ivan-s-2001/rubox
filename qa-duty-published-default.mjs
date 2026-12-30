import {mkdtempSync,mkdirSync,linkSync,readdirSync,rmSync,copyFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {startServer} from './bunker-party/runtime.mjs';
const dir=mkdtempSync(resolve('qa-duty-default-'));const root=join(dir,'public'),bankDir=join(dir,'voicebank','duty');mkdirSync(root);mkdirSync(bankDir,{recursive:true});
const source=resolve('bunker-party/voicebank/duty');
for(const n of readdirSync(source).filter(x=>x==='voice-bank.json'||/^voice-\d{4}\.bin$/.test(x))){try{linkSync(join(source,n),join(bankDir,n))}catch{copyFileSync(join(source,n),join(bankDir,n))}}
// no old factory, no dispatcher. Env points to impossible legacy worker.
const old=process.env.RUBOX_TTS_CONFIG; const conf=join(dir,'wrong-legacy-config.json');writeFileSync(conf,JSON.stringify({executable:'/no-such-old-worker',args:[],modelId:'old'}));process.env.RUBOX_TTS_CONFIG=conf;
let srv;try{srv=await startServer({port:0,root,narratorSelector:null});const base=`http://127.0.0.1:${srv.port}`;
const r=await fetch(base+'/api',{headers:{'X-Screen':'tv',Origin:base}});assert.equal(r.status,200);const v=await r.json();assert.equal(v.narrator.enabled,true);assert.equal(v.narration.source,'built-in');assert.notEqual(v.narration.configuredSource,'hybrid');console.log('Duty only, no factory, stale env config, default server: PASS');
}finally{await srv?.close();if(old===undefined)delete process.env.RUBOX_TTS_CONFIG;else process.env.RUBOX_TTS_CONFIG=old;rmSync(dir,{recursive:true,force:true})}
