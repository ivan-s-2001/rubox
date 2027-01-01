import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {startServer} from './runtime.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
test('only the author refreshes for a trailing question, the table catches up at the lead',async t=>{
  const srv=await startServer({port:0,ip:'127.0.0.1',root});t.after(()=>srv.close());
  const base='http://127.0.0.1:'+srv.port;
  const client=(screen='mobile')=>{
    let cookie='';
    return async(action,stamp,status=200)=>{
      const response=await fetch(base+'/api'+(stamp?'?'+stamp:''),{
        method:action?'POST':'GET',headers:{'X-Screen':screen,Origin:base,Cookie:cookie},
        body:action?JSON.stringify(action):undefined});
      cookie=response.headers.get('set-cookie')?.split(';')[0]||cookie;
      assert.equal(response.status,status);
      if(status!==204)return response.json();
    };
  };
  const tv=client('tv'),phones=Array.from({length:6},()=>client());
  let state=await tv();
  const act=async(i,type,data={})=>state=await phones[i]({type,phaseId:state.phaseId,...data});
  const ids=[];
  for(let i=0;i<phones.length;i++)ids.push((await act(i,'join',{avatar:i+1,value:'Игрок '+i})).mine);
  await act(0,'narration',{value:false});
  await act(0,'settings',{value:{rulesGuide:false,storyMode:false,specialMode:'off'}});
  for(let i=0;i<phones.length;i++)await act(i,'ready',{value:true});
  await act(0,'start',{scenarioId:'05'});
  for(let n=0;n<10&&state.speakerStage!=='speaking';n++)await act(0,'advance',{confirm:true});
  assert.equal(state.speakerStage,'speaking');
  const speaker=ids.indexOf(state.activeId);
  const [a,b,c,d,e]=phones.map((_,i)=>i).filter(i=>i!==speaker);
  await act(a,'ask',{value:0});await act(b,'ask',{value:0});
  const live=await tv(),listener=await phones[speaker]();
  for(const i of [c,d]){
    const before=await phones[i]();
    await act(i,'ask',{value:1});
    const own=await phones[i](null,before.stamp);
    assert.equal(own.me.radio.chosen,1);
    assert.deepEqual(own.floor,live.floor);
    await tv(null,live.stamp,204);
    await phones[speaker](null,listener.stamp,204);
    await phones[i](null,own.stamp,204);
  }
  await act(e,'ask',{value:1});
  const changed=await tv(null,live.stamp);
  assert.equal(changed.floor.id,1);assert.equal(changed.floor.support,3);
  assert.deepEqual((await phones[speaker](null,listener.stamp)).floor,changed.floor);
  assert(!changed.me&&!changed.floor.votes);
  await act(speaker,'take-question',{value:1});
  const locked=await tv(null,changed.stamp);
  assert(locked.floor.locked);
  await act(speaker,'done');
  assert.equal((await tv(null,locked.stamp)).floor,undefined);
});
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
