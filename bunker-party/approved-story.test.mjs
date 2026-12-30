import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {compileStory,createStory,openSecret,offerEvent,resolveEvent,publicStoryView} from './story-design/engine.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const readJSON=p=>JSON.parse(read(p));
const files=['art.js','world.js','approved-custom-art.js','approved-category-props.js','approved-icons.js','approved-card-art.js','approved-story-part.js'];
const c=vm.createContext({window:{},document:{querySelector(){return null},querySelectorAll(){return []}},console});
vm.runInContext(files.map(f=>read('./approved-source/'+f)).join('\n')+'\nwindow.renderStory=(v,c)=>{ppl.splice(0,ppl.length,...(c.players||[]).map(p=>p.name));avatars=(c.players||[]).map(p=>p.avatar-1);return approvedStory(v,c)};',c);
const render=c.window.renderStory;
const topology=readJSON('./story-design/topology.json'),universal=readJSON('./story-design/story-universal.json');
const ps=n=>Array.from({length:n},(_,i)=>({id:'player-'+i,name:i===0?'Участник <script>':'Игрок '+(i+1),avatar:i+1,alive:true,online:true}));
function context(players){return {players,index:id=>players.findIndex(p=>p.id===id),name:id=>players.find(p=>p.id===id)?.name}}
function paint(story,phase,players,extra={}){
 return render({phase,tv:true,introBeat:'shelter',story,capacity:Math.floor(players.length/2),config:{},scenario:{shelter:'Убежище'},...extra},context(players));
}
const count=(html,re)=>Array.from(html.matchAll(re)).length;
for(const id of ['05','13','23','26','28'])test('story '+id+' actual maps, hidden slots, ballot and outcome',()=>{
 const def=compileStory(readJSON('./story-design/story-'+id+'.json'),universal,topology);
 for(const shelter of def.shelters){
  let s=createStory(def,{seed:12,shelterId:shelter.id});
  const story=publicStoryView(def,s);
  const h=paint(story,'intro',ps(5));assert(h?.includes('data-story-field="true"'));assert(!/<(?:svg|img)\b|(?:NaN|undefined)px/.test(h));
  assert.equal(count(h,/data-story-room="/g),story.rooms.length);assert(!h.includes('data-story-art-kind="dossier"'),shelter.id+' known room not illustrated');
  for(const secret of shelter.secretRooms)assert(!h.includes(secret.title),secret.title+' leaked');
  assert.equal(count(h,/data-story-status="locked"/g),2);assert.equal(count(h,/data-story-link="passage"/g),story.topology.passages.length);assert.equal(count(h,/data-story-link="dependency"/g),story.topology.dependencies.length);
  const opts=[{id:'slot-0',label:'Закрытый сектор 1',enabled:true},{id:'slot-1',label:'Закрытый сектор 2',enabled:true}];
  const ballot={kind:'secret',id:'secret',options:opts,submitted:2,eligible:16,submittedIds:['player-0','player-1']};
  const voting=paint({...story,ballot},'story-vote',ps(16));
  assert(voting.includes('id="timer"'));assert.equal(count(voting,/data-story-voter="/g),16);assert.equal(count(voting,/data-submitted="true"/g),2);
  assert(!voting.includes('<script>'));assert(voting.includes('&lt;script&gt;'));
  const opened=openSecret(def,s,0),openedView=publicStoryView(def,opened);
  const result={kind:'secret',id:'secret',label:'Открываем сектор 1',consequence:'Новая комната обнаружена.',counts:{'slot-0':9,'slot-1':7},options:opts,method:'majority'};
  const settled=paint({...openedView,result},'story-result',ps(16));
  assert.equal(count(settled,/data-story-status="locked"/g),1);assert.equal(count(settled,/data-story-status="discovered"/g),1);
  assert(settled.includes('Закрытый сектор 1 — 9'));assert(!settled.includes('data-story-voter'));
  assert.equal(paint(story,'discussion',ps(5)),null);
  s=offerEvent(def,opened,'early');const event=publicStoryView(def,s),vballot={kind:'event',id:event.pending.id,options:event.pending.options,eligible:5,submitted:0,submittedIds:[]};
  const prep=paint({...event,pending:{...event.pending,contribution:{playerId:'player-0',text:'Публичная карта'}}},'story-prepare',ps(5));assert(prep.includes('Публичная карта')&&!prep.includes('id="timer"'));
  const evHtml=paint({...event,ballot:vballot},'story-vote',ps(5));assert(evHtml.includes('data-story-option'));assert.equal(count(evHtml,/data-story-voter="/g),5);
  const i=event.pending.options.findIndex(o=>o.enabled);const done=resolveEvent(def,s,event.pending.id,i);const view=publicStoryView(def,done),last=view.decisions.at(-1),result2={kind:'event',id:last.eventId,label:last.label,consequence:last.consequence,counts:Object.fromEntries(event.pending.options.map((o,j)=>[o.id,j===i?4:1])),options:event.pending.options,method:'majority'};
  assert(paint({...view,result:result2},'story-result',ps(5)).includes('План обновлён'));
 }
});
test('does not draw a story stage when no public projection exists',()=>assert.equal(render({phase:'story-vote',story:null},{}),null));
test('three meaningful options fit and disabled reason is public, tally hidden before resolution',()=>{
 const def=compileStory(readJSON('./story-design/story-23.json'),universal,topology);
 const s=createStory(def,{seed:12,shelterId:'botanic-archive'}),story=publicStoryView(def,s);
 const options=[{id:'a',label:'Использовать запасные материалы',cost:'Часть общего запаса уйдёт на восстановление.',enabled:true},
 {id:'b',label:'Предложить помощь открытой картой',reason:'Нужен подтверждённый вклад.',cost:'Время на обслуживание.',enabled:false},
 {id:'c',label:'Отложить решение до следующего этапа',cost:'Сохранить резерв, но подготовка откладывается.',enabled:true}];
 const html=paint({...story,pending:{title:'Что делать дальше?',description:'Нужно учитывать состояние комнат.',options},ballot:{kind:'event',id:'test',options,counts:{a:9,b:4,c:3},submitted:16,eligible:16,submittedIds:ps(16).map(p=>p.id)}},'story-vote',ps(16));
 assert.equal(count(html,/data-story-option="/g),3);assert(html.includes('Нужен подтверждённый вклад.'));assert(!html.includes('— 9'));
});
