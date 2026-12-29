import {fileURLToPath} from 'node:url';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {table,step} from './demo.mjs';import {view,dispatch} from './session.mjs';import {createNarrator} from './ai-host.mjs';import {createVoiceBank,winterFallbackText} from './voice-bank.mjs';
import {winterScenarioIds} from './winter.mjs';import family from './family-scenarios.json' with {type:'json'};import classic from './sc.json' with {type:'json'};
const ui=readFileSync(new URL('./public/ui.js',import.meta.url),'utf8'),source=ui.slice(ui.indexOf('function tvNarrationPresentation('),ui.indexOf('function tvNarrationMarkup('));
assert(source.startsWith('function tvNarrationPresentation('));const present=new Function(source+'\nreturn tvNarrationPresentation;')();
const base=new URL('./voicebank/',import.meta.url),bank=createVoiceBank({manifestPath:fileURLToPath(new URL('voice-bank.json',base)),packPath:fileURLToPath(base)});
function actual(v){const n=createNarrator({enabled:true,natural:true,completionDriven:true,cooldownMs:0});n.observe(v);const c=n.snapshot().cue;n.close();assert(c);const txt=bank.split(c.spokenText)?c.spokenText:(v.config.newYear?winterFallbackText(c,bank):c.fallbackText);assert(bank.split(txt),txt);return {...c,spokenText:txt,text:txt.length>340?txt.slice(0,337).replace(/\s+\S*$/u,'')+'…':txt};}
const baseHint='Следующий шаг объявит ведущий';
function project(v,c){return present({...v,narration:{state:'ready',cueId:c.id,phaseId:c.phaseId}},c,baseHint);}
test('all available catastrophe and shelter variants preserve complete recorded text; compact only when exact supplementary wording found',()=>{
 let count=0,compact=0,byMode={};
 for(const audience of ['family','adult'])for(const winter of [false,true]){
  const legacy=(audience==='family'?family:classic).map(x=>x.id),ids=winter?[...new Set([...legacy.filter(id=>!['05','14','28','22','23','13','26','27'].includes(id)),...winterScenarioIds(audience)])]:legacy;
  for(const id of ids){const t=table(5,{newYear:winter,audience,specialMode:'off',rulesGuide:false},Number(id.replace('ny',''))*997+19,id);
   for(let beat=0;beat<2;beat++){const v=t.show(),c=actual(v),p=project(v,c);assert.equal(p.full,c.spokenText);assert.equal(p.id,c.id);if(p.compact){assert(p.visible.length<=240&&p.visible.length<c.text.length);for(const sentence of p.visible.split(/(?<=[.!?…])\s+/u))assert(c.spokenText.includes(sentence),{id,sentence});assert(!p.visible.includes(v.scenario.description));compact++;if(winter&&id.startsWith('ny')&&beat===0){assert(p.visible.includes(' '));assert(p.visible.length>30);}}
   if(!p.compact&&c.text.length>170)console.log('noCompact',audience,winter,id,beat,c.text.slice(-80));count++;const k=[audience,winter?'winter':'neutral',beat?'shelter':'catastrophe'].join('/');byMode[k]??={total:0,compact:0};byMode[k].total++;byMode[k].compact+=Number(p.compact);step(t);}
  }
 }
 assert.equal(count,176);assert.equal(compact,176);console.log({count,compact,byMode});
});
test('every rules page with or without abilities retains full actual recording and action hint; short/non-ready/non-reading scenes unchanged',()=>{
 let count=0;for(const audience of ['family','adult'])for(const specialMode of ['off','mixed','abilities']){
 let s=table(5,{rulesGuide:true,audience,specialMode,newYear:true},17,'ny06').s;for(let i=0;i<4;i++){const v=view(s,null);assert.equal(v.phase,'rules');const c=actual(v),p=project(v,c);assert.equal(p.full,c.spokenText);if(p.compact){assert(p.visible===baseHint||c.spokenText.includes(p.visible));assert(p.visible.length<=180);}const pending=present({...v,narration:{state:'synthesizing'}},c,baseHint);assert.equal(pending.visible,c.text);assert.equal(pending.compact,false);count++;s=dispatch(s,{role:'host',id:'tv'},{type:'rule-next',phaseId:v.phaseId},10000+i);}
 }
 assert.equal(count,24);const c={id:'x',phaseId:'p',text:'Обычная длинная реплика '.repeat(15),spokenText:'Обычная длинная реплика '.repeat(30)};for(const phase of ['discussion','reveal','round','vote','runoff','elimination','final'])assert.equal(project({phase},c).visible,c.text);
});
