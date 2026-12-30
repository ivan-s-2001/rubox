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
 const lead=entry('Посмотрим, что удалось прихватить.'), value=entry('Набор отвёрток и пассатижей.');
 const rows=[...family,...adult,lead,value];
 // Existing authorized reference WAV is only a deterministic fixture, not a
 // synthesised reading of the text in this test!
 const fixture=readFileSync(new URL('./voicebank/dispatcher/sealed.wav',import.meta.url));
 for(const e of rows)writeFileSync(join(wavdir,e.audioId+'.wav'),fixture);
 writeFileSync(join(dir,'plan.json'),JSON.stringify({segments:rows,renders:rows.map(e=>({id:e.audioId,text:e.renderText}))}));
 const pack=spawnSync(process.execPath,[new URL('./pack-voice-bank.mjs',import.meta.url).pathname,join(dir,'plan.json'),wavdir,destination],{encoding:'utf8'});
 assert.equal(pack.status,0,pack.stderr);
 mkdirSync(join(destination,'events'));writeFileSync(join(destination,'events','index.json'),JSON.stringify({...index,pools:{...index.pools,'bunker.reveal.prefix.baggage':{family:[lead],adult:[]}}}));
 let legacyCalls=0;
 const legacy={split:()=>[{}],render:async()=>{legacyCalls++;return fixture;}};
 const chosen=withDispatcher(legacy,dir);
 const text=chosen.line(discussion,{config:{audience:'family'}});
 assert.ok(family.some(e=>e.text===text));
 assert.equal(readPCM16(await chosen.render(text)).pcm.length,readPCM16(fixture).pcm.length);
 const composed=chosen.line('bunker.reveal.card-open',{config:{audience:'family'}},'Багаж — '+value.text,'Характеристика: Багаж. '+value.text,{category:'baggage',value:value.text},'Характеристика: Багаж. '+value.text);
 assert.equal(composed,lead.text+' '+value.text);
 const f=readPCM16(fixture),combined=readPCM16(await chosen.render(composed));
 assert.equal(combined.pcm.length,2*f.pcm.length+Math.round(f.rate*lead.pauseMs/1000)*2);
 const {createBankTTS}=await import('./voice-bank.mjs');
 const tts=createBankTTS({bank:chosen});tts.setEnabled(true,true);
 tts.offer({id:'reveal',phaseId:'card',text:composed});
 for(let i=0;i<100&&!tts.status({tv:true}).mediaId;i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(tts.status({tv:true}).captionText,composed);
 assert.ok(tts.status({tv:true}).mediaId);tts.close();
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
 assert.equal(p.segments.length,3355);
 assert.equal(new Set(p.segments.map(x=>x.audioId)).size,3354);
 for(const [key,modes] of Object.entries(p.pools)){
  for(const [mode,entries] of Object.entries(modes)){
   const v={config:{audience:mode},eligible:5,submitted:5};
   const actual=Array.from({length:entries.length},()=>choose(key,v));
   assert.deepEqual(new Set(actual),new Set(entries.map(e=>e.text)),key+'/'+mode);
   assert.notEqual(choose(key,v),actual.at(-1),key+'/'+mode);
  }
 }
});

test('card introductions preserve every exact visible card and use only the correct category and mode',async()=>{
 const {loadPlan}=await import('../tools/duty/duty-catalog.mjs');
 const {createSegmenter}=await import('./voice-bank-plan.mjs');
 const {familyPack,adultPack}=await import('./audience.mjs');
 const {default:classic}=await import('./classic.json',{with:{type:'json'}});
 const {default:winter}=await import('./winter-content.json',{with:{type:'json'}});
 const {composeCardReadout}=await import('./duty-pools.mjs');
 const {createNarrator}=await import('./ai-host.mjs');
 const {normalize}=await import('./voice-bank.mjs');
 const plan=loadPlan(new URL('../tools/duty/voicebank/voice-bank.json',import.meta.url),new URL('../tools/duty/voicebank/event-pools.json',import.meta.url));
 const map=new Map(plan.segments.map(x=>[x.id,x]));
 const splitIds=createSegmenter(plan);
 const bank={split:text=>splitIds(text)?.map(id=>map.get(id))??null};
 const choose=createDutySelector({version:1,pools:plan.pools},bank,{random:()=>0});
 const keys={profession:'occupation',biology:'bio',health:'health',hobby:'hobby',inventory:'baggage',fact:'facts'};
 let count=0,winterCount=0;
 for(const [audience,pack] of [['family',familyPack(classic)],['adult',adultPack(classic)]]){
  for(const cat of pack.categories){
   const seasonal=(winter.categories[cat.id]??[]).filter(x=>audience==='adult'||x.audience==='family');
   for(const [c,isWinter] of [...cat.cards.map(x=>[x,false]),...seasonal.map(x=>[x,true])]){
    const card={...c,categoryId:cat.id,title:cat.title,revealed:true};
    let emitted;
    const narrator=createNarrator({enabled:true,natural:true,cooldownMs:0,onCue:x=>{emitted=x;}});
    const v={gameId:'test',phase:'reveal',phaseId:'open',speakerStage:'announcing',round:2,config:{audience,newYear:isWinter},activeId:'p1',players:[{id:'p1',name:'Тест',alive:true,revealed:[card]}],lastRevealed:{playerId:'p1',card},capacity:2,order:['p1']};
    narrator.observe(v);
    assert.equal(emitted?.cueKey,'bunker.reveal.card-open',c.id);
    assert.equal(emitted.cardVoice.category,keys[cat.id],c.id);
    assert.equal(narrator.snapshot().cue.cardVoice,undefined,'metadata internal only');
    const text=composeCardReadout({key:emitted.cueKey,v,card:emitted.cardVoice,bank,choose,naturalText:emitted.spokenText,rawFallback:emitted.fallbackText});
    const prefixPool=plan.pools['bunker.reveal.prefix.'+keys[cat.id]][audience];
    assert.ok(typeof text==='string'&&prefixPool.some(x=>text.startsWith(x.text+' ')),c.id);
    assert.ok(text.includes(normalize(emitted.cardVoice.value)),c.id);
    if(isWinter&&emitted.cardVoice.detail)assert.ok(text.includes(normalize(emitted.cardVoice.detail)),c.id);
    assert.ok(!text.startsWith('Характеристика:')&&!text.startsWith('Открыта карта'),c.id);
    assert.ok(bank.split(text),c.id);
    narrator.close();count++;if(isWinter)winterCount++;
   }
  }
 }
 assert.equal(count-winterCount,900);assert.ok(winterCount>=60);
 console.log('Exact source readouts:',count,'including winter',winterCount);
 assert.equal(composeCardReadout({key:'bunker.reveal.card-open',v:{config:{audience:'family'}},card:{category:'facts',value:'Неизвестный факт без записи.'},bank,choose}),undefined);
});

test('partial replacement never drops an already visible card detail or winter challenge',async()=>{
 const {composeCardReadout}=await import('./duty-pools.mjs');
 const {winterFallbackText}=await import('./voice-bank.mjs');
 const intro='Посмотрим, что удалось прихватить.',value='Старый радиоприёмник.',detail='Принимает только местные станции.';
 const bank={exclusive:true,split:text=>text===intro+' '+value||text==='Последнее испытание. Отправьте свой совет с телефона.'?[{}]:null};
 assert.equal(composeCardReadout({key:'bunker.reveal.card-open',v:{config:{audience:'family'}},card:{category:'baggage',value,detail},bank,choose:()=>intro}),undefined);
 const full='Последнее испытание. Отправьте свой совет с телефона. Кто и как передаст лагерю весточку из вчерашнего дня?';
 assert.equal(winterFallbackText({cueKey:'bunker.final.threat',fallbackText:full},bank),full);
});

test('winter factual challenge never chooses a generic-only fallback even with its recording',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'duty-missing-question-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const dest=join(dir,'duty'),wavdir=join(dir,'wav');mkdirSync(dest);mkdirSync(wavdir);
 const generic='Последнее испытание. Отправьте свой совет с телефона.',question='Кто и как передаст лагерю весточку из вчерашнего дня?',full=generic+' '+question;
 const row=entry(generic),fixture=readFileSync(new URL('./voicebank/dispatcher/sealed.wav',import.meta.url));
 writeFileSync(join(wavdir,row.audioId+'.wav'),fixture);writeFileSync(join(dir,'plan.json'),JSON.stringify({segments:[row],renders:[{id:row.audioId,text:row.renderText}]}));
 const pack=spawnSync(process.execPath,[new URL('./pack-voice-bank.mjs',import.meta.url).pathname,join(dir,'plan.json'),wavdir,dest],{encoding:'utf8'});assert.equal(pack.status,0,pack.stderr);
 const bank=withDispatcher(null,dir),v={config:{newYear:true,audience:'family'},scenario:{finalChallenge:question}};
 assert.ok(bank.split(generic));assert.equal(bank.line('bunker.final.threat',v,full,generic),full);assert.equal(await bank.render(full),null);
});
