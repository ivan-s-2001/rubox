// Real, warmed CPU synthesis. The fixture contains exact public paired card cues
// produced by the 0.6.7 and 0.6.8 procedural narrator; no cloud requests.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createLocalTTS,readTTSConfig} from './local-tts.mjs';
const config=await readTTSConfig(process.env.RUBOX_TTS_CONFIG);
assert(config,'Actual local voice configuration required; never silently use the voice bank');
const pairs=JSON.parse(await readFile(new URL('./voice-latency-pairs.json',import.meta.url),'utf8'));
assert(Array.isArray(pairs)&&pairs.length>=6);
for(const version of ['old','new'])assert.equal(new Set(pairs.map(x=>x[version])).size,pairs.length,'No duplicate text may bias timings via cache');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function audioSeconds(wav){let bytesPerSecond=0,data=0;for(let i=12;i+8<=wav.length;){const k=wav.toString('ascii',i,i+4),n=wav.readUInt32LE(i+4);if(k==='fmt ')bytesPerSecond=wav.readUInt32LE(i+16);if(k==='data')data=n;i+=8+n+(n%2);}assert(bytesPerSecond&&data);return data/bytesPerSecond;}
let serial=0;
async function synth(tts,text){const id=`benchmark-${++serial}`,phaseId=id,begin=performance.now();assert(tts.offer({id,phaseId,text}));const end=begin+config.synthMs+5000;while(performance.now()<end){const s=tts.status({tv:true});if(s.state==='error')throw Error('Live synthesis error');if(s.state==='ready'&&s.cueId===id){const wav=tts.media(s.mediaId,{tv:true});assert(wav);return {generationMs:Math.round(performance.now()-begin),seconds:+audioSeconds(wav).toFixed(3),chars:text.length};}await sleep(20);}throw Error('Live synthesis timeout');}
const rows=[];
// Reverse the order on the second run, use a fresh warm worker each time to
// avoid old/new cache cross-contamination. No arbitrary performance threshold.
for(let run=0;run<2;run++)for(const version of (run===0?['old','new']:['new','old'])){
 const tts=createLocalTTS({config});const start=performance.now();
 try{assert(tts.setEnabled(true,true));assert(await tts.preload());const startupMs=Math.round(performance.now()-start);await synth(tts,'Шлюз готов к работе. Проверка связи.');
  for(const [index,pair] of pairs.entries()){assert(typeof pair[version]==='string'&&pair[version]);const value=await synth(tts,pair[version]);rows.push({run,version,index,label:pair.label??pair.category??String(index),startupMs,...value});}
 }finally{tts.close();await sleep(200);}
}
const median=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2;};
const summarize=version=>{const v=rows.filter(x=>x.version===version);return {samples:v.length,medianGenerationMs:median(v.map(x=>x.generationMs)),maxGenerationMs:Math.max(...v.map(x=>x.generationMs)),medianClipSeconds:median(v.map(x=>x.seconds)),sumClipSeconds:+(v.reduce((n,x)=>n+x.seconds,0)/2).toFixed(3),medianRealTimeFactor:+median(v.map(x=>x.generationMs/(1000*x.seconds))).toFixed(3)};};
const result={source:'actual local CPU configured voice, real PCM WAV',sampleNote:'Selected paired public cues; not a whole match nor physical owner PC',old:summarize('old'),new:summarize('new'),rows};
const out=process.env.VOICE_LATENCY_OUT??'p0-live-proof/voice-latency.json';await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(result,null,2));console.log(JSON.stringify({old:result.old,new:result.new}));
