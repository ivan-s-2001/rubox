import test from 'node:test';import assert from 'node:assert/strict';import {audioLevels,DEFAULT_AUDIO,assetGain,VOICE_CORE_GAIN} from './public/audio-mixer.js';
const mk=xs=>({numberOfChannels:1,getChannelData:()=>Float32Array.from(xs)});
test('decoded source normalization bounds; music <= .65 effect <= .78',()=>{
 for(const data of [[.06,-.07,.08], [.98,-.3,.01], [.01,.001,.02]]){const peak=Math.max(...data.map(Math.abs));assert.ok(assetGain(mk(data),'music')*peak<=.650001);assert.ok(assetGain(mk(data),'sfx')*peak<=.780001);}
 assert.equal(assetGain(mk([0,0]),'sfx'),0);
});
test('worst normalized sum with all user controls max <=1, voice foreground',()=>{
 const s={...DEFAULT_AUDIO,master:100,music:100,ambience:100,sfx:100,voice:100};
 const q=audioLevels(s,{speaking:true});assert.ok(q.music*.65+q.sfx*.78+q.voice*.84*VOICE_CORE_GAIN<.95);
 const p=audioLevels(s);assert.ok(p.music*.65+p.sfx*.78<.85);
 const r=audioLevels(s,{playerSpeaking:true});assert.ok(r.sfx*.78>0&&r.sfx*.78<=.13);
});
