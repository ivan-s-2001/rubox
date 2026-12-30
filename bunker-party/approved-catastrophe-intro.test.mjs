import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {sourceManifest,readScriptGroup,readCatastropheStyles} from './approved-source/source-manifest.mjs';
import {scenario} from './scenario.mjs';
const source=readScriptGroup(sourceManifest.scriptGroups.find(g=>g.includes('assets/catastrophes/scene.js')));
const css=readCatastropheStyles();
const context=vm.createContext({});
vm.runInContext(source+'\nthis.renderIntro=approvedCatastropheIntro;',context);
const ids=['05','13','23','26','28'];
test('five public catastrophe introductions use authoritative scenario content for family/adult/default modes',()=>{
 for(const id of ids)for(const audience of [undefined,'family','adult']){
  const story=scenario(5,42,id,audience?{audience}:{}).scenario;
  const state={phase:'intro',introBeat:'catastrophe',scenario:story};
  const html=context.renderIntro(state,{});
  assert.equal(typeof html,'string',id+' '+audience);
  assert(html.includes('data-scenario="'+id+'"'));
  assert(html.includes('aria-label="'+story.title+'"'));
  assert(html.includes(story.description.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')));
  assert.equal(html,context.renderIntro({...state,stamp:'next-poll'},{}));
  assert(!/<(?:img|svg|video|canvas|button|script)\b|\burl\s*\(|(?:NaN|undefined)px/i.test(html));
 }
});
test('unknown, oversized, empty and non-catastrophe states fall back, no fabricated title/description',()=>{
 const base={phase:'intro',introBeat:'catastrophe',scenario:{id:'05',title:'Климатическая катастрофа',description:'Сводка.'}};
 assert.equal(context.renderIntro({...base,phase:'round'}),null);
 assert.equal(context.renderIntro({...base,introBeat:'shelter'}),null);
 for(const scenario of [{...base.scenario,id:'custom-05'},{...base.scenario,title:'Пользовательская катастрофа'},{...base.scenario,description:'Я'.repeat(261)},{...base.scenario,description:''}])
  assert.equal(context.renderIntro({...base,scenario}),null);
 const escaped=context.renderIntro({...base,scenario:{...base.scenario,description:'<img src=x>&"'}});
 assert(escaped.includes('&lt;img src=x&gt;&amp;&quot;'));assert(!escaped.includes('<img'));
 assert(!/url\s*\(/i.test(css));
 assert(css.includes('@media (prefers-reduced-motion:reduce)'));
 assert([...css.matchAll(/@keyframes\s+([\w-]+)/g)].every(m=>m[1].startsWith('acx-')));
});
