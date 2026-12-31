import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadStudioPack,activateStudioPack} from './catalog.mjs';
import {sixth} from './test-fixture.mjs';
import sample from '../extension.example.json' with {type:'json'};
import {startServer} from '../../runtime.mjs';
const ROOT=fileURLToPath(new URL('../../public/',import.meta.url));
const baseline=await loadStudioPack();
const draft=sixth(structuredClone(baseline));
draft.files['manifest.json'].catastrophes=draft.files['manifest.json'].catastrophes.filter(c=>c.id!=='05');
for(const path of Object.keys(draft.files))if(path.startsWith('catastrophes/05/'))delete draft.files[path];
const cards=draft.files['cards/profession.json'];
const removed=cards.cards[0].id;
cards.cards=cards.cards.filter(c=>c.audience==='both').slice(1,16);
const prop=sample.art.find(x=>x.kind==='prop'),avatar=sample.avatars[0];
function append(section,spec){const path=section+'/'+spec.id+'.json';draft.files[path]={id:spec.id,source:'custom',spec:structuredClone(spec)};draft.files[section+'/index.json'].records.push({id:spec.id,file:path});}
append('art',prop);
for(const art of sample.art.filter(x=>x.kind==='portrait'))append('art',art);
append('avatars',avatar);
cards.cards.push({id:'studio-http-job',audience:'both',text:'Мастер радиосвязи · стаж 7 лет',spokenText:'Мастер радиосвязи. Стаж — семь лет.',details:{occupation:'Мастер радиосвязи',experienceYears:7},relatedTags:['communications'],illustration:prop.id});
function client(base,screen='mobile'){
 let cookie='';return {async call(action){const r=await fetch(base+'/api',{method:action?'POST':'GET',headers:{Origin:base,Cookie:cookie,'X-Screen':screen},body:action?JSON.stringify(action):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return {status:r.status,...await r.json()};},async rejoin(){assert(cookie);const r=await fetch(base+'/api',{headers:{Origin:base,Cookie:cookie,'X-Screen':screen}});return {status:r.status,...await r.json()};}};
}
test('real HTTP active studio external file: deletion/addition, custom art/avatar, privacy/rejoin, secret and event',async t=>{
 const dir=await fs.mkdtemp(join(tmpdir(),'studio-http-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=join(dir,'active.json');await activateStudioPack(draft,{approveFamily:true},file);
 const server=await startServer({root:ROOT,port:0,studioCatalogPath:file,voiceConfig:null,narratorSelector:null});t.after(()=>server.close());
 const base='http://127.0.0.1:'+server.port,tv=client(base,'tv'),p=Array.from({length:16},()=>client(base));let v=await tv.call();
 assert.equal(v.status,200);assert(!v.scenarioOptions.includes('05'));assert(v.scenarioOptions.includes('test-new'));
 assert.equal(v.contentAvatars[17].id,avatar.id);assert(v.contentArt[prop.id]);
 assert(!JSON.stringify(v.contentArt).includes('sourceRefs'));assert(!JSON.stringify(v.contentArt).includes('description'));
 const send=async(i,type,x={})=>{const r=await p[i].call({type,phaseId:v.phaseId,...x});assert.equal(r.status,200,JSON.stringify(r));v=await tv.call();return r;};
 for(let i=0;i<16;i++)await send(i,'join',{avatar:i===0?17:i+1,value:'Участник '+(i+1)});
 await send(0,'settings',{value:{rulesGuide:false,specialMode:'off'}});
 for(let i=0;i<16;i++)await send(i,'ready',{value:true});
 const rejected=await p[0].call({type:'start',phaseId:v.phaseId,scenarioId:'05'});assert.equal(rejected.status,400);
 await send(0,'start',{scenarioId:'test-new',seed:123});assert.equal(v.scenario.title,'Испытание связи');
 assert.equal(v.story,null);assert(!JSON.stringify(v).includes('test-archive'));
 await send(0,'advance');assert.equal(v.story.shelterId,'test-new-bunker');assert(v.story.rooms.some(r=>r.id==='test-radio'));
 assert(!JSON.stringify(v.story).includes('test-archive'));assert(!JSON.stringify(v.story).includes('test-event-late'));
 await send(0,'advance');
 const hands=await Promise.all(p.map(c=>c.call())),owner=hands.findIndex(h=>h.me.cards.some(c=>c.id.endsWith('studio-http-job')));
 assert(owner>=0);assert(hands.every(h=>!h.me.cards.some(c=>c.id.endsWith(removed))));
 const privateCard=hands[owner].me.cards.find(c=>c.id.endsWith('studio-http-job'));assert.equal(privateCard.illustration,prop.id);
 assert(!JSON.stringify(v.players).includes('studio-http-job'));
 const rejoined=await p[owner].rejoin();assert.equal(rejoined.mine,hands[owner].mine);assert.equal(rejoined.me.cards.find(c=>c.id===privateCard.id).illustration,prop.id);
 for(const [i,h] of hands.entries())if(i!==owner){assert(!JSON.stringify(h.me.cards).includes(privateCard.id));assert(!JSON.stringify(h.players).includes(privateCard.id));}
 await send(0,'advance');await send(0,'advance');
 while(v.phase==='reveal'){
  const i=hands.findIndex(h=>h.mine===v.activeId),me=(await p[i].call()).me;assert(i>=0);
  if(v.speakerStage==='choose')await send(i,'reveal',{cardId:me.cards.find(c=>!c.revealed&&c.categoryId==='profession').id});
  else await send(i,'done');
 }
 assert(v.players.find(x=>x.id===hands[owner].mine).revealed.find(c=>c.id===privateCard.id).illustration===prop.id);
 await send(0,'advance',{confirm:true});assert.equal(v.phase,'story-vote');assert.equal(v.story.ballot.kind,'secret');
 const option=v.story.ballot.options[0].id;
 for(let i=0;i<16;i++)await send(i,'story-vote',{targetId:option});
 assert.equal(v.phase,'story-result');assert.equal(v.story.result.counts[option],16);assert.equal(v.story.rooms.filter(r=>r.secret).length,1);
 await send(0,'advance');await send(0,'advance');
 while(v.phase==='reveal'){
  const i=hands.findIndex(h=>h.mine===v.activeId),me=(await p[i].call()).me;
  if(v.speakerStage==='choose')await send(i,'reveal',{cardId:me.cards.find(c=>!c.revealed).id});
  else await send(i,'done');
 }
 await send(0,'advance',{confirm:true});assert.equal(v.phase,'story-vote');assert.equal(v.story.pending.id,'test-event-early');
 const selected=v.story.ballot.options[0].id;
 for(let i=0;i<16;i++)await send(i,'story-vote',{targetId:selected});
 assert.equal(v.phase,'story-result');assert.equal(v.story.result.consequence,'Группа согласовала новый порядок.');
 assert.equal(v.story.decisions.length,1);assert(!JSON.stringify(v).includes('test-event-late'));assert(!JSON.stringify(v).includes('test-final'));assert.equal(v.me,undefined);
});
test('tampered or malformed active file refuses HTTP startup instead of silently reverting to baseline',async t=>{
 const dir=await fs.mkdtemp(join(tmpdir(),'studio-http-invalid-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const file=join(dir,'active.json'),record=await activateStudioPack(draft,{approveFamily:true},file);
 record.pack.files['cards/profession.json'].cards[0].text='Подмена';
 await fs.writeFile(file,JSON.stringify(record));await assert.rejects(()=>startServer({root:ROOT,port:0,studioCatalogPath:file,voiceConfig:null,narratorSelector:null}),/изменилось/);
 await fs.writeFile(file,'not json');await assert.rejects(()=>startServer({root:ROOT,port:0,studioCatalogPath:file,voiceConfig:null,narratorSelector:null}));
 await fs.rm(file);await fs.symlink(join(dir,'missing.json'),file);await assert.rejects(()=>startServer({root:ROOT,port:0,studioCatalogPath:file,voiceConfig:null,narratorSelector:null}));
});
