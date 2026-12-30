import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {startServer} from './runtime.mjs';import {DUTY_PREVIEW_TEXT} from './duty-preview-text.mjs';import {wavPCM16} from './voice-bank.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
test('preview is fixed public local TV cue, host only, rate-limited and never advances game',async t=>{
 const pcm=Buffer.alloc(24000);for(let i=0;i<pcm.length/2;i++)pcm.writeInt16LE((i%16-8)*100,i*2);const wav=wavPCM16(pcm,24000),seen=[];
 const bank={available:true,split:text=>text===DUTY_PREVIEW_TEXT?[{text}]:null,render:async text=>{seen.push(text);return text===DUTY_PREVIEW_TEXT?wav:null;}};
 const srv=await startServer({port:0,root,voiceBank:bank});t.after(()=>srv.close());const base='http://127.0.0.1:'+srv.port;
 function client(screen){let cookie='';return async a=>{const r=await fetch(base+'/api',{method:a?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return {status:r.status,...await r.json()};};}
 const host=client('mobile'),other=client('mobile'),tv=client('tv');let h=await host();h=await host({type:'join',phaseId:h.phaseId,avatar:1,value:'Ведущий'});
 const o=await other();assert.equal((await other({type:'audio-preview',phaseId:o.phaseId})).status,400);assert.equal((await fetch(base+'/tts-preview',{headers:{'X-Screen':'mobile'}})).status,404);
 const ok=await host({type:'audio-preview',phaseId:h.phaseId,value:'НЕ ИСПОЛНЯТЬ'});assert.equal(ok.status,200);assert.equal(ok.audioPreviewRevision,1);assert.equal((await tv()).audioPreviewRevision,1);assert.equal((await host({type:'audio-preview',phaseId:h.phaseId})).status,400);
 const audio=await fetch(base+'/tts-preview',{headers:{'X-Screen':'tv'}});assert.equal(audio.status,200);assert.equal(Buffer.from(await audio.arrayBuffer()).subarray(0,4).toString(),'RIFF');assert.deepEqual(seen,[DUTY_PREVIEW_TEXT]);assert.equal((await tv()).phase,'lobby');
});
