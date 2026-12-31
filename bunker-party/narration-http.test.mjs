import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { startServer } from './runtime.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const root=fileURLToPath(new URL('./public/',import.meta.url));
const fixture=fileURLToPath(new URL('./fixture-worker.mjs',import.meta.url));

test('Actual LAN optional host narration: disabled by default, host-only, TV-only voice, stale audio invalidated', {timeout:30000}, async t=>{
 const srv=await startServer({port:0,root,voiceConfig:{executable:process.execPath,args:[fixture,'ok'],modelId:'fixture-only'},narratorSelector:null});
 t.after(()=>srv.close());
 const url=`http://127.0.0.1:${srv.port}`;
 let tvCookie='';
 const tv=async()=>{const r=await fetch(url+'/api',{headers:{'X-Screen':'tv',Cookie:tvCookie}});tvCookie=r.headers.get('set-cookie')?.split(';')[0]||tvCookie;return r.json();};
 const phone=(i)=>{let cookie='';return async (a)=>{const r=await fetch(url+'/api',{method:a?'POST':'GET',headers:{'X-Screen':'mobile',Origin:url,Cookie:cookie},body:a?JSON.stringify(a):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return r.json();};};
 const clients=Array.from({length:4},(_,i)=>phone(i));
 const act=async(i,type,x={})=>clients[i]({type,phaseId:(await clients[i]()).phaseId,...x});
 const action=async(...args)=>{const d=await act(...args);assert.ok(!d.error,d.error);return d;};
 let v=await tv();assert.equal(v.narrator.enabled,false);assert.equal(v.narrator.cue,null);assert.equal(v.narration.enabled,false);
 for(let i=0;i<4;i++)await action(i,'join',{avatar:i+1,value:`Игрок ${i+1}`});
 assert.ok((await act(1,'narration',{value:true})).error);
 assert.ok((await clients[0]({type:'narration',phaseId:'stale',value:true})).error);
 const guest=await clients[1]();assert.equal(guest.narratorSettings,undefined);assert.equal(guest.narrator,undefined);assert.equal(guest.narration,undefined);
 for(let i=0;i<4;i++)await action(i,'ready',{value:true});
 let host=await action(0,'narration',{value:true,text:'ЧУЖАЯ КОМАНДА НЕ ДОЛЖНА ПОПАСТЬ В РЕЧЬ'});assert.equal(host.narratorSettings.enabled,true);assert.equal(host.narratorSettings.voiceAvailable,true);
 await action(0,'start',{scenarioId:'05'});
 let rules=await tv();assert.equal(rules.phase,'rules');assert.equal(rules.narrator.cue.cueKey,'bunker.rules.survival');
 await action(0,'rule-skip');
 for(let i=0;i<80;i++){v=await tv();if(v.narration.mediaId)break;await wait(100);}
 assert.equal(v.phase,'intro'); assert.equal(v.narrator.cue.phaseId,v.phaseId);assert.equal(v.narrator.cue.cueKey,"bunker.intro.catastrophe");assert.match(v.narrator.cue.text,/Катастрофа объявлена/);assert.doesNotMatch(v.narrator.cue.text,/ЧУЖАЯ/);
 const id=v.narration.mediaId;assert.ok(id);assert.equal(v.narration.cueId,v.narrator.cue.id);
 const phoneMedia=await fetch(url+'/tts-audio/'+id,{headers:{'X-Screen':'mobile'}});assert.equal(phoneMedia.status,404);
 const audio=await fetch(url+'/tts-audio/'+id,{headers:{'X-Screen':'tv'}});assert.equal(audio.status,200);assert.equal(audio.headers.get('content-type'),'audio/wav');assert.equal(Buffer.from(await audio.arrayBuffer()).subarray(0,4).toString(),'RIFF');
 await action(0,'advance',{skipNarration:true});const old=await fetch(url+'/tts-audio/'+id,{headers:{'X-Screen':'tv'}});assert.equal(old.status,404);
 // Reach actual speech; no narrator cue or media may interrupt the participant.
 await action(0,'advance',{skipNarration:true});await action(0,'advance',{skipNarration:true});await action(0,'advance',{skipNarration:true});
 const state=await clients[0](), ids=await Promise.all(clients.map(async c=>(await c()).mine));assert.equal(state.phase,'reveal');const active=ids.indexOf(state.activeId);const privateState=await clients[active]();
 const card=privateState.me.cards.find(c=>c.categoryId==='profession');await action(active,'reveal',{cardId:card.id});
 v=await tv();if(v.speakerStage==='announcing'){await action(active,'begin-speech');v=await tv();}assert.equal(v.speakerStage,'speaking');assert.equal(v.narrator.cue,null);assert.equal(v.narration.mediaId,undefined);
 host=await action(0,'narration',{value:false});assert.equal(host.narratorSettings.enabled,false);v=await tv();assert.equal(v.narrator.enabled,false);assert.equal(v.narration.enabled,false);assert.equal(v.narrator.cue,null);
});
