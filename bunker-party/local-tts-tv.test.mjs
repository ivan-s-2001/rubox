import {test} from 'node:test';import assert from 'node:assert/strict';import {createTVNarration} from './public/local-tts-tv.js';
const ids=['12345678-1234-1234-1234-123456789012','12345678-1234-1234-1234-123456789013'];
const state=id=>({enabled:true,state:'ready',mediaId:id});
function fixture(fetchAudio){
  const events=[];
  const urls={createObjectURL(){events.push('url');return 'blob:fake'},revokeObjectURL(){events.push('revoke')}};
  const createAudio=()=>({addEventListener(e,fn){this[e]=fn},pause(){events.push('pause')},removeAttribute(){},load(){},async play(){events.push('play')}});
  const player=createTVNarration({fetchAudio,urls,createAudio});return {player,events};
}
const response=()=>({ok:true,headers:new Headers({'Content-Type':'audio/wav'}),async blob(){return new Blob([new Uint8Array(100)])}});
test('TV plays one current id once and stops on disable',async()=>{
 const {player,events}=fixture(async(url,o)=>{assert.equal(url,'/tts-audio/'+ids[0]);assert.equal(o.headers['X-Screen'],'tv');return response();});
 await player.sync(state(ids[0]));await player.sync(state(ids[0]));assert.deepEqual(events,['url','play']);await player.sync({enabled:false});assert.deepEqual(events,['url','play','pause','revoke']);
});
test('late fetch cannot play after a new scene',async()=>{
 let resolve, aborted=false;const {player,events}=fixture((url,o)=>new Promise(r=>{o.signal.addEventListener('abort',()=>aborted=true);resolve=r;}));
 const waiting=player.sync(state(ids[0]));await player.sync({enabled:true,state:'loading'});resolve(response());await waiting;assert.equal(aborted,true);assert.deepEqual(events,[]);
});
test('not an audio response is ignored',async()=>{
 const {player,events}=fixture(async()=>({ok:true,headers:new Headers({'Content-Type':'text/html'}),async blob(){throw Error('must not fetch blob')}}));await player.sync(state(ids[0]));assert.deepEqual(events,[]);
});
