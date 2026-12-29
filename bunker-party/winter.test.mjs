import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import classic from './classic.json' with {type:'json'};
import content from './winter-content.json' with {type:'json'};
import manifest from './winter-asset-manifest.json' with {type:'json'};
import {familyPack,adultPack,familyTextAllowed} from './audience.mjs';
import {winterPack,winterScenarioIds,winterReplacedScenarioIds,winterCatalog} from './winter.mjs';
import {lobby,view,dispatch} from './session.mjs';
import {scenario} from './scenario.mjs';
import {validatePack} from './rules.ts';
import {startServer} from './runtime.mjs';
const host={role:'host',id:'leader'};
const action=(s,actor,type,data={})=>dispatch(s,actor,{type,phaseId:view(s).phaseId,...data},1234);
const digest=b=>createHash('sha256').update(b).digest('hex');

test('all 763 original visual files remain byte-exact and seasonal copies have declared hashes',()=>{
 assert.equal(Object.keys(manifest.visuals).length,763);
 for(const [path,m] of Object.entries(manifest.visuals)){
  const neutral=readFileSync(new URL('./public/'+path,import.meta.url));const winter=readFileSync(new URL('./public/new/'+path,import.meta.url));
  assert.equal(digest(neutral),m.neutralSha256,path);assert.equal(digest(winter),m.winterSha256,path);
  assert(['PNG','WEBP'].includes(m.format)&&m.size.length===2&&m.size.every(n=>n>0),path);
  if(m.status==='duplicate-pending-redraw')assert.equal(m.neutralSha256,m.winterSha256,path);
  else assert.notEqual(m.neutralSha256,m.winterSha256,path);
 }
 for(const [path,m] of Object.entries(manifest.newVisuals??{}))assert.equal(digest(readFileSync(new URL('./public/new/'+path,import.meta.url))),m.winterSha256,path);
});
test('seasonal setting is opt-in, host-only, rejects invalid values, resets readiness and locks once game begins',()=>{
 let s=lobby('winter');assert.equal(s.config.newYear,false);assert.equal(view(s).scenarioOptions.length,14);assert(!view(s).winterCatalog);
 for(let i=0;i<5;i++){const p={role:'player',id:'p'+i};s=action(s,p,'join',{value:'Игрок '+i});s=action(s,p,'ready',{value:true});}
 assert.throws(()=>action(s,{role:'player',id:'p0'},'settings',{value:{newYear:true}}));assert.throws(()=>action(s,host,'settings',{value:{newYear:'yes'}}));
 s=action(s,host,'settings',{value:{newYear:true}});assert(s.roster.every(x=>!x.ready));assert.equal(view(s).scenarioOptions.length,14);assert.equal(view(s).scenarioOptions.filter(x=>x.startsWith('ny')).length,8);
 assert.equal(Object.keys(view(s).winterCatalog.cards).length,50);
 for(let i=0;i<5;i++)s=action(s,{role:'player',id:'p'+i},'ready',{value:true});
 s=action(s,host,'start',{scenarioId:'ny01',seed:'winter'});assert.equal(s.game.scenario.id,'ny01');assert.equal(view(s).phase,'rules');assert.throws(()=>action(s,host,'settings',{value:{newYear:false}}));
 s=action(s,host,'rule-skip');assert.throws(()=>action(s,host,'settings',{value:{newYear:false}}));assert.equal(view(s).config.newYear,true);
});
test('explicit replacement slots preserve most neutral cards, filter adult extras, and retain distinct reviewed IDs',()=>{
 for(const [audience,base,total,extra] of [['family',familyPack(classic),371,50],['adult',adultPack(classic),551,60]]){
  const winter=validatePack(winterPack(base,audience));const all=winter.categories.flatMap(c=>c.cards);assert.equal(all.length,total);assert.equal(new Set(all.map(c=>c.id)).size,total);assert.equal(all.filter(x=>x.id.startsWith('ny-')).length,extra);
  for(const [category,list] of Object.entries(content.categories))for(const c of list){const card=winter.categories.find(x=>x.id===category).cards;const allowed=audience==='adult'||c.audience==='family';assert.equal(card.some(x=>x.id===c.id),allowed,c.id);if(allowed&&c.replaces)assert(!card.some(x=>x.id===c.replaces),c.replaces);if(audience==='family'&&allowed)assert(familyTextAllowed(c.text),c.id);}
  assert.deepEqual(winter.categories.find(c=>c.id==='biology').cards,validatePack(base).categories.find(c=>c.id==='biology').cards);
  const assets=winterCatalog(audience);for(const x of Object.values(assets.cards))assert(readFileSync(new URL('./public/new/a/'+x.image,import.meta.url)).length>0);
  for(const x of Object.values(assets.scenarios)){assert(readFileSync(new URL('./public/new/'+x.art,import.meta.url)).length>0);if(x.logo)assert(readFileSync(new URL('./public/new/a/'+x.logo+'.webp',import.meta.url)).length>0);if(x.incident)assert(readFileSync(new URL('./public/new/a/'+x.incident+'.webp',import.meta.url)).length>0);}
 }
});
test('unreviewed or rejected replacement slots never display mismatched card or scenario art',()=>{
 const isMatch=(path,id)=>{const a=manifest.visuals[path]??manifest.newVisuals?.[path];return a?.status==='winter-redrawn'&&a.contentId===id;};
 for(const audience of ['family','adult']){
  const catalog=winterCatalog(audience);
  for(const list of Object.values(content.categories))for(const item of list){if(audience==='family'&&item.audience!=='family')continue;const slot=item.replacementArt??item.id;const expected=isMatch('a/'+slot+'.webp',item.id)?slot:item.art;assert.equal(catalog.cards[item.id].image,expected+'.webp',item.id);}
  for(const item of content.scenarios){const art=item.artSlot??item.art,logo=item.logoSlot??item.logo;assert.equal(catalog.scenarios[item.id].art,isMatch(art,item.id)?art:'a/bg_catastrophe_wasteland.webp',item.id);assert.equal(catalog.scenarios[item.id].logo,isMatch('a/'+logo+'.webp',item.id)?logo:null,item.id);const mm=manifest.visuals['a/'+logo+'.webp']??manifest.newVisuals?.['a/'+logo+'.webp'];assert.equal(catalog.scenarios[item.id].logoBakedTitle,!!(isMatch('a/'+logo+'.webp',item.id)&&mm?.bakedTitle===item.title),item.id);}
 }
});
test('all 60 new winter cards and 8 titles have individually reviewed matched assets',()=>{
 const c=winterCatalog('adult');assert.equal(Object.keys(c.cards).length,60);assert.equal(Object.keys(c.scenarios).length,8);for(const list of Object.values(content.categories))for(const item of list){const rel='a/'+(item.replacementArt??item.id)+'.webp';const m=manifest.visuals[rel]??manifest.newVisuals?.[rel];assert.equal(m?.contentId,item.id,item.id);assert.equal(m?.status,'winter-redrawn',item.id);assert.equal(c.cards[item.id].image,rel.slice(2),item.id);}
 for(const item of content.scenarios){const rel='a/'+(item.logoSlot??item.logo)+'.webp';const m=manifest.visuals[rel];assert.equal(m.contentId,item.id);assert.equal(m.bakedTitle,item.title);assert.equal(c.scenarios[item.id].logoBakedTitle,true);}
 assert.equal(Object.keys(manifest.newVisuals??{}).length,19);
});
test('all eight winter catastrophes have exact individually reviewed scene artwork',()=>{const catalog=winterCatalog('adult');for(const item of content.scenarios){const rel=item.artSlot??item.art;assert.equal(manifest.visuals[rel].contentId,item.id);assert.equal(manifest.visuals[rel].status,'winter-redrawn');assert.equal(catalog.scenarios[item.id].art,rel);}});
test('all eight winter scenario symbols describe their actual story, not the soundtrack category',()=>{for(const audience of ['family','adult']){const c=winterCatalog(audience);for(const item of content.scenarios){const k='ny-cat'+item.id.slice(2),p='a/'+k+'.webp',m=manifest.newVisuals[p];assert.equal(m?.contentId,item.id,item.id);assert.equal(m?.status,'winter-redrawn');assert.deepEqual(m.size,[128,128]);assert(m.alpha);assert.equal(c.scenarios[item.id].incident,k);}}});
test('all eight winter catastrophes support both audiences and 4/5/16-player shelter generation, rejected when off',()=>{
 for(const audience of ['family','adult'])for(const id of winterScenarioIds(audience))for(const n of [4,5,16]){
  const opts={audience,newYear:true,secret:true,risk:true,damage:true};const r=scenario(n,'winter-seed:'+id,id,opts);assert.equal(r.scenario.id,id);assert.equal(r.stages.length,5);assert(r.scenario.shelter.includes(String(Math.floor(n/2))+' мест'));assert(r.scenario.description.length>100);
  assert.throws(()=>scenario(n,'winter',id,{...opts,newYear:false}));
 }
 for(const id of winterReplacedScenarioIds('adult'))assert.throws(()=>scenario(5,'winter',id,{audience:'adult',newYear:true}));
});
test('real HTTP seasonal CSS aliases and image root paths work without exposing non-public content',async()=>{
 const bundled=process.env.RUBOX_RUNTIME_BUNDLE?createRequire(import.meta.url)(fileURLToPath(new URL('../desktop/server.cjs',import.meta.url))).startServer:null;
 const srv=await (bundled||startServer)({port:0,root:fileURLToPath(new URL(bundled?'../desktop/web/':'./public/',import.meta.url)),ip:'127.0.0.1'});const url='http://127.0.0.1:'+srv.port;
 try{for(const name of ['style','phone']){const a=await fetch(url+'/'+name+'.css'),b=await fetch(url+'/new/'+name+'.css');assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(await a.text(),await b.text());}
  for(const path of ['0.webp','a/c08.png','a/bg_lobby_entrance.webp']){const b=await fetch(url+'/new/'+path);assert.equal(b.status,200);assert.equal(digest(Buffer.from(await b.arrayBuffer())),manifest.visuals[path].winterSha256);}
  for(const path of ['/new/winter-content.json','/new/a/nonexistent.webp','/new/a/../nonexistent.png']){const r=await fetch(url+path);assert.equal(r.status,404);assert(!((await r.text()).includes('ENOENT')));}
 }finally{await srv.close();}
});
