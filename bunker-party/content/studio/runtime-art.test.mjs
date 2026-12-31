import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readApprovedSources} from '../../approved-source/source-manifest.mjs';
import {readFileSync} from 'node:fs';
import {loadStudioPack} from './catalog.mjs';
import {createActiveStudioRecord} from './active-record.mjs';
import {compileExtension,EMPTY_EXTENSION,publicContentArt,publicContentAvatars} from '../active-catalog.mjs';
import {studioContentArt,studioContentAvatars,studioAvatarSlots,studioCardIllustration,STATIC_CARD_ART_IDS} from './runtime-art.mjs';
import sample from '../extension.example.json' with {type:'json'};
const base=await loadStudioPack();
function append(pack,section,spec){
 const file=section+'/'+spec.id+'.json';
 pack.files[file]={id:spec.id,source:'custom',spec:structuredClone(spec)};
 pack.files[section+'/index.json'].records.push({id:spec.id,file});
}
function remove(pack,section,id){
 const file=section+'/'+id+'.json';delete pack.files[file];
 pack.files[section+'/index.json'].records=pack.files[section+'/index.json'].records.filter(x=>x.id!==id);
}
const active=pack=>createActiveStudioRecord(pack,{approveFamily:true});
test('inactive studio preserves extension; active studio replaces extension unchanged baseline',()=>{
 const extension=compileExtension(sample,{approveFamily:true});
 assert.deepEqual(studioContentArt('family',null,extension),publicContentArt('family',extension));
 assert.deepEqual(studioContentAvatars(null,extension),publicContentAvatars(extension));
 assert.equal(studioAvatarSlots(null,extension).length,17);
 const s=active(base);assert.equal(studioContentArt('family',s,extension),undefined);assert.equal(studioContentAvatars(s,extension),undefined);
 assert.deepEqual(studioAvatarSlots(s,extension),Array.from({length:16},(_,i)=>i+1));
});
test('actual Studio custom add/delete project yields public-only geometry and sorted slots; native unchanged',()=>{
 const draft=structuredClone(base);
 for(const art of sample.art.filter(x=>x.kind==='portrait'||x.kind==='prop'))append(draft,'art',art);
 append(draft,'avatars',sample.avatars[0]);
 const s=active(draft),art=studioContentArt('family',s,EMPTY_EXTENSION),avatars=studioContentAvatars(s,EMPTY_EXTENSION);
 assert.deepEqual(art,studioContentArt('adult',s,EMPTY_EXTENSION));
 assert.deepEqual(art,studioContentArt('family',s.compiled,EMPTY_EXTENSION));
 assert.deepEqual(avatars,studioContentAvatars(s.compiled,EMPTY_EXTENSION));
 assert.equal(studioAvatarSlots(s.compiled,EMPTY_EXTENSION).length,17);
 assert.deepEqual(Object.keys(avatars),['17']);assert.equal(avatars[17].id,sample.avatars[0].id);
 assert.equal(studioAvatarSlots(s,EMPTY_EXTENSION).length,17);
 for(const record of Object.values(art)){assert.deepEqual(Object.keys(record).sort(),['kind','componentId','width','height','layers','style'].sort());}
 assert(!JSON.stringify(art).includes('sourceRefs'));assert(!JSON.stringify(art).includes('description'));
 assert.equal(studioCardIllustration('prop-med',s),'prop-med');assert.equal(studioCardIllustration('head-01',s),undefined);
 const prop=sample.art.find(x=>x.kind==='prop');assert.equal(studioCardIllustration(prop.id,s),prop.id);
 assert.equal(studioCardIllustration('constructor',s),undefined);
 remove(draft,'avatars',sample.avatars[0].id);
 for(const a of sample.art.filter(x=>x.kind==='portrait'||x.kind==='prop'))remove(draft,'art',a.id);
 const end=active(draft);assert.equal(studioAvatarSlots(end,EMPTY_EXTENSION).length,16);assert.equal(studioContentArt('family',end,EMPTY_EXTENSION),undefined);
 assert.equal(studioContentAvatars(end,EMPTY_EXTENSION),undefined);
});
test('all static card kinds have actual fixed drawing; custom CSS and native biology remain safe',()=>{
 const s=active(base),ctx=vm.createContext({window:{},document:{},console});
 const src=readApprovedSources();
 vm.runInContext(src+'\nthis.draw=approvedCardDrawing;this.kind=approvedCardKind;this.static=[...approvedStaticCardKinds];',ctx);
 assert.deepEqual(Array.from(ctx.static),STATIC_CARD_ART_IDS);
 for(const id of STATIC_CARD_ART_IDS){
  assert.equal(studioCardIllustration(id,s),id);
  const card={categoryId:id.startsWith('biology-')?'biology':'fact',text:id==='biology-m'?'Мужчина, 40 лет':id==='biology-f'?'Женщина, 40 лет':'Пример',illustration:id};
  const html=ctx.draw(card);
  assert.match(html,new RegExp('data-css-drawing="'+id+'"'));assert(html.length>600,id);
  assert(!/<(?:svg|img)\b|\burl\(/i.test(html),id);
 }
 assert.equal(ctx.kind({categoryId:'biology',text:'Мужчина, 40 лет',illustration:'room-plants'}),'biology-m');
 assert.equal(ctx.kind({categoryId:'fact',text:'Пример',illustration:'constructor'}),'dossier');
});
