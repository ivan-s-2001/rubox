import test from 'node:test';import assert from 'node:assert/strict';
import {createHybridTTS,discoverVoiceRuntime} from './hybrid-tts.mjs';
import {createBankTTS} from './voice-bank.mjs';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';import {join} from 'node:path';import {tmpdir} from 'node:os';
function fake(initial='off'){let state=initial,enabled=false,revision=0,active=null,calls=[];return {calls,readyForSpeech:()=>enabled&&state==='ready',setEnabled(on){enabled=on;revision++;if(on&&state==='off')state='loading';if(!on)state='off';},setState(v){state=v;revision++;},offer(c){calls.push(c);active=c;revision++;return state!=='error'},clear(){active=null;revision++;},status({tv=false}={}){return {state,enabled,available:true,revision,...(tv&&active&&state==='ready'?{mediaId:active.id,cueId:active.id,phaseId:active.phaseId}:{})}},media(id,{tv=false}={}){return tv&&active?.id===id?Buffer.from(id):null;},preload:async()=>true,close(){enabled=false;active=null;}};}
const cue=(id,text)=>({id,phaseId:'phase',text});
test('cold cache, warm live, on failure exact cache only, no double/replay',()=>{const l=fake('loading'),f=fake('ready'),t=createHybridTTS({bank:{split:text=>text.startsWith('known')},local:l,fallback:f});t.setEnabled(true,true);assert(t.offer(cue('cold','known 1')));assert.equal(t.status({tv:true}).source,'built-in');assert.equal(f.calls.length,1);l.setState('ready');assert.equal(t.status({tv:true}).source,'built-in');assert.equal(l.calls.length,0);assert(t.offer(cue('live','unknown 2')));assert.equal(t.status({tv:true}).source,'local');assert.equal(t.media('cold',{tv:true}),null);assert.equal(t.media('live',{tv:false}),null);assert(t.offer(cue('fail','known 3')));l.setState('error');assert.equal(t.status({tv:true}).source,'built-in');assert.equal(f.calls.length,2);assert.equal(t.status({tv:true}).source,'built-in');assert.equal(f.calls.length,2);t.clear();assert.equal(t.media('fail',{tv:true}),null);assert(!t.status({tv:true}).mediaId);assert.throws(()=>t.setEnabled(true,false));t.close();});
test('runtime discovery uses fixed paths; arbitrary relative/missing not launched',async()=>{const d=mkdtempSync(join(tmpdir(),'shlyuz-live-test-'));try{assert.equal(await discoverVoiceRuntime('relative'),null);assert.equal(await discoverVoiceRuntime(d),null);mkdirSync(join(d,'python'));for(const p of ['python/python.exe','worker.py','model.pt'])writeFileSync(join(d,p),'fixture');assert.equal(await discoverVoiceRuntime(d),null);writeFileSync(join(d,'runtime-version.json'),JSON.stringify({format:1,voiceId:'silero-cis-alexandr-deep-dry-v1',modelSha256:'ba41b18f6a707ad93605a162998865e7c087153d2e010a26dd02229dab0e672a',speaker:'ru_alexandr'}));const c=await discoverVoiceRuntime(d);assert.equal(c.executable,join(d,'python','python.exe'));assert.deepEqual(c.args,[join(d,'worker.py'),'--model',join(d,'model.pt'),'--speaker','ru_alexandr']);}finally{rmSync(d,{recursive:true,force:true});}});

test("live failure switches to exact reserved caption on TV only; stale text cleared",async()=>{
 const local=fake("loading"),bank={split:text=>text==="Резервная фраза.",render:async()=>Buffer.from("fixture")};
 const fallback=createBankTTS({bank}),t=createHybridTTS({bank,local,fallback});
 t.setEnabled(true,true);local.setState("ready");
 assert(t.offer({id:"live1",phaseId:"phase1",text:"Новая фраза.",fallbackText:"Резервная фраза."}));
 assert.equal(t.status({tv:true}).source,"local");assert(!t.status({tv:true}).captionText);
 local.setState("error");let status=t.status({tv:true});
 assert.equal(status.source,"built-in");assert.equal(status.captionCueId,"live1");assert.equal(status.captionPhaseId,"phase1");assert.equal(status.captionText,"Резервная фраза.");
 assert(!t.status().captionText);assert(!t.status().captionCueId);
 await new Promise(resolve=>setImmediate(resolve));status=t.status({tv:true});assert.equal(status.captionText,"Резервная фраза.");assert(status.mediaId);
 t.clear();assert(!t.status({tv:true}).captionText);assert(!t.media(status.mediaId,{tv:true}));t.close();
});
