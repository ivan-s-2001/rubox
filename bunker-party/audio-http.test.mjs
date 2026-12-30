import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
import {DEFAULT_AUDIO} from './public/audio-mixer.js';
test('Actual LAN audio settings: TV and leader only; no phone mixing or arbitrary media path',async t=>{
 const srv=await startServer({port:0,root:fileURLToPath(new URL('./public/',import.meta.url)),voiceConfig:null,narratorSelector:null});t.after(()=>srv.close());
 const url=`http://127.0.0.1:${srv.port}`;
 const phone=()=>{let cookie='';return async(a)=>{const r=await fetch(url+'/api',{method:a?'POST':'GET',headers:{'X-Screen':'mobile',Origin:url,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return r.json();};};
 const tv=()=>fetch(url+'/api',{headers:{'X-Screen':'tv'}}).then(r=>r.json());
 const [host,guest]=[phone(),phone()];const send=async(c,type,x={})=>c({type,phaseId:(await c()).phaseId,...x});
 assert.deepEqual((await tv()).audioSettings,DEFAULT_AUDIO);
 await send(host,'join',{avatar:1,value:'Первый'});await send(guest,'join',{avatar:2,value:'Второй'});
 assert.equal((await guest()).audioSettings,undefined);
 assert.ok((await send(guest,'audio-settings',{value:{master:0}})).error);
 for(const value of [{master:999},{music:'90'},{extra:'secret'},{muted:1},{}])assert.ok((await send(host,'audio-settings',{value})).error);
 const result=await send(host,'audio-settings',{value:{master:60,voice:95,voiceSpace:72,muted:true}});assert.equal(result.audioSettings.master,60);assert.equal(result.audioSettings.voice,95);assert.equal(result.audioSettings.voiceSpace,72);assert.equal(result.audioSettings.muted,true);
 assert.deepEqual((await tv()).audioSettings,result.audioSettings);assert.equal((await guest()).audioSettings,undefined);
 const audio=await fetch(url+'/audio/music-climate.ogg',{headers:{'X-Screen':'mobile'}});assert.equal(audio.status,404);
 const media=await fetch(url+'/audio/music-climate.ogg',{headers:{'X-Screen':'tv'}});assert.equal(media.status,200);assert.equal(media.headers.get('content-type'),'audio/ogg');assert.equal(Buffer.from(await media.arrayBuffer()).subarray(0,4).toString(),'OggS');

 // Variant and alternate phase score remain TV-only, like legacy OGGs.
 for(const name of ['sfx-profession-v1.ogg','music-lobby-airlock.ogg','sfx-ability-reveal-v4.ogg','music-cosmic.ogg']){
  assert.equal((await fetch(url+'/audio/'+name,{headers:{'X-Screen':'mobile'}})).status,404);
  const r=await fetch(url+'/audio/'+name,{headers:{'X-Screen':'tv'}});assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'audio/ogg');assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,4).toString(),'OggS');
 }
 const traversal=await fetch(url+'/audio/%2f..%2fclassic.json',{headers:{'X-Screen':'tv'}});assert.notEqual(traversal.status,200);
});
