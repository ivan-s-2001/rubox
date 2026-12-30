import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createDutySelector} from './duty-pools.mjs';
import {withDispatcher} from './dispatcher.mjs';
import {readPCM16} from './voice-bank.mjs';

const sha=s=>createHash('sha256').update(s).digest('hex');
const entry=text=>({id:sha(text),text,renderText:text,audioId:sha(text),pauseMs:140});
const discussion='bunker.discussion.open', vote='bunker.vote.open';
const family=['Обсудите открытые карты.','Сопоставьте навыки.','Дайте слово каждому.'].map(entry);
const adult=['Обсудим досье.','Говорите по делу, чёрт возьми.'].map(entry);
const index={version:1,pools:{[discussion]:{family,adult},'bunker.reveal.card-open':{family},'bunker.discussion.ready':{family}}};
const bank={split:text=>[{audioId:sha(text)}]};
test('whole event cycle is random without repetition; independent mode history and no private/factual replacement',()=>{
 const select=createDutySelector(index,bank,{random:()=>0});
 const f={config:{audience:'family'}},a={config:{audience:'adult'}};
 const first=Array.from({length:3},()=>select(discussion,f));
 assert.deepEqual(new Set(first),new Set(family.map(x=>x.text)));
 assert.notEqual(select(discussion,f),first.at(-1));
 assert.equal(select(discussion,a),adult[0].text);
 assert.equal(select(discussion,a),adult[1].text);
 assert.equal(select('bunker.reveal.card-open',f),undefined);
 assert.equal(select('bunker.discussion.ready',{...f,eligible:5,submitted:4}),undefined);
 assert.equal(select('bunker.discussion.ready',{...f,eligible:5,submitted:5}),family[0].text);
 assert.equal(select(vote,a),undefined);
});
test('reject incorrect hashes, absent whole recording, and family profanity; no cross-mode fallback',()=>{
 const wrong={...entry('Читаю неверную запись.'),audioId:'a'.repeat(64)};
 const format={version:1,pools:{[vote]:{family:[wrong,entry('Пиздец.'),family[0]],adult:adult}}};
 const selector=createDutySelector(format,{split:text=>text===family[0].text?[]:bank.split(text)},{random:()=>0});
 assert.equal(selector(vote,{config:{audience:'family'}}),undefined);
 assert.equal(selector(vote,{config:{audience:'adult'}}),adult[0].text);
});
test('published bank auto selected, entire real packed fixture clips decoded, no legacy fallback',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'duty-pool-')); t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const destination=join(dir,'duty'),wavdir=join(dir,'wav');mkdirSync(destination);mkdirSync(wavdir);
 const rows=[...family,...adult];
 // Existing authorized reference WAV is only a deterministic fixture, not a
 // synthesised reading of the text in this test!
 const fixture=readFileSync(new URL('./voicebank/dispatcher/sealed.wav',import.meta.url));
 for(const e of rows)writeFileSync(join(wavdir,e.audioId+'.wav'),fixture);
 writeFileSync(join(dir,'plan.json'),JSON.stringify({segments:rows,renders:rows.map(e=>({id:e.audioId,text:e.renderText}))}));
 const pack=spawnSync(process.execPath,[new URL('./pack-voice-bank.mjs',import.meta.url).pathname,join(dir,'plan.json'),wavdir,destination],{encoding:'utf8'});
 assert.equal(pack.status,0,pack.stderr);
 mkdirSync(join(destination,'events'));writeFileSync(join(destination,'events','index.json'),JSON.stringify(index));
 let legacyCalls=0;
 const legacy={split:()=>[{}],render:async()=>{legacyCalls++;return fixture;}};
 const chosen=withDispatcher(legacy,dir);
 const text=chosen.line(discussion,{config:{audience:'family'}});
 assert.ok(family.some(e=>e.text===text));
 assert.equal(readPCM16(await chosen.render(text)).pcm.length,readPCM16(fixture).pcm.length);
 assert.equal(await chosen.render('Отсутствующая запись.'),null);
 assert.equal(legacyCalls,0);
});

test('all curated source pools complete their distinct mode cycles against exact source plan', async()=>{
 const {loadPlan}=await import('../tools/duty/duty-catalog.mjs');
 const base=new URL('../tools/duty/voicebank/voice-bank.json',import.meta.url);
 const catalog=new URL('../tools/duty/voicebank/event-pools.json',import.meta.url);
 const p=loadPlan(base,catalog);
 const mapped=new Map(p.segments.map(x=>[x.text,x]));
 const choose=createDutySelector({version:1,pools:p.pools},{split:text=>mapped.has(text)?[mapped.get(text)]:null},{random:()=>0});
 assert.equal(p.segments.length,3179);
 assert.equal(new Set(p.segments.map(x=>x.audioId)).size,3178);
 for(const [key,modes] of Object.entries(p.pools)){
  for(const [mode,entries] of Object.entries(modes)){
   const v={config:{audience:mode},eligible:5,submitted:5};
   const actual=Array.from({length:entries.length},()=>choose(key,v));
   assert.deepEqual(new Set(actual),new Set(entries.map(e=>e.text)),key+'/'+mode);
   assert.notEqual(choose(key,v),actual.at(-1),key+'/'+mode);
  }
 }
});
