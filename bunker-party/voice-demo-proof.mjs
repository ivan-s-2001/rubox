// Proof only: real approved local voice, exactly the paired public spokenText
// from verified narrator revisions. Save unaltered synthesized PCM WAV files.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {createLocalTTS,readTTSConfig} from './local-tts.mjs';
const config=await readTTSConfig(process.env.RUBOX_TTS_CONFIG);
assert.equal(config?.modelId,'silero-cis-alexandr-deep-dry-v1','Pinned approved voice only');
const pairs=JSON.parse(await readFile(new URL('./voice-latency-pairs.json',import.meta.url),'utf8'));
const indices=[0,2,3,5,8],out=process.env.VOICE_PROOF_OUT??'voice-ab-proof';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await mkdir(out,{recursive:true}); const tts=createLocalTTS({config});const rows=[];
async function synth(text,id){const begin=performance.now(),phaseId=`phase-${id}`;assert(tts.offer({id,phaseId,text}));while(performance.now()-begin<config.synthMs+5000){const s=tts.status({tv:true});if(s.state==='error')throw Error('Live voice failed');if(s.state==='ready'&&s.cueId===id){const wav=tts.media(s.mediaId,{tv:true});assert(wav);return {wav,generationMs:Math.round(performance.now()-begin)};}await sleep(20);}throw Error('Synthesis timed out');}
try{assert(tts.setEnabled(true,true));assert(await tts.preload());await synth('Шлюз готов к работе. Проверка связи.','warm');for(const [i,index] of indices.entries())for(const version of ['old','new']){const pair=pairs[index],id=`${i+1}-${version}`,text=pair[version];const {wav,generationMs}=await synth(text,id);const name=`${id}.wav`;await writeFile(join(out,name),wav);rows.push({pair:i+1,index,version,label:pair.label,text,file:name,generationMs,bytes:wav.length,sha256:createHash('sha256').update(wav).digest('hex')});}}
finally{tts.close();}
assert.equal(rows.length,10);await writeFile(join(out,'manifest.json'),JSON.stringify({voice:config.modelId,source:'approved pinned real Windows CPU local synthesis, unaltered PCM',rows},null,2));
