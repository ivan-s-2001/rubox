import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readApprovedSources,readPrototypeStyles,readCatastropheStyles} from '../../approved-source/source-manifest.mjs';
import {validateArtCatalog,artReferences,editArtCatalog} from './art-validator.mjs';
const catalog=new URL('../catalog/',import.meta.url),bunker=new URL('../../',import.meta.url);
const read=p=>JSON.parse(readFileSync(new URL(p,catalog),'utf8'));
const records=section=>{const index=read(section+'/index.json');assert.equal(index.section,section);assert.equal(index.format,'shlyuz-catalog-section');return index.records.map(x=>{assert.equal(x.file,section+'/'+x.id+'.json');const r=read(x.file);assert.equal(r.id,x.id);return r;});};
const baseline=()=>({art:records('art'),avatars:records('avatars'),references:[]});
const layer=(id='base')=>({id,shape:'ellipse',x:20,y:12,w:160,h:144,fill:'mint',stroke:8,radius:36,rotation:0,shadow:'two-tone',texture:'halftone',animation:'none',delayMs:0,durationMs:0});
const customArt=(id='authored-mask',kind='portrait',componentId='custom-mask')=>({id,source:'custom',spec:{id,kind,componentId,description:'Авторская фигура из безопасных CSS-слоёв.',width:200,height:184,layers:[layer()],style:'approved-ink-css'}});
const customAvatar=()=>({id:'custom-avatar',source:'custom',spec:{id:'custom-avatar',title:'Авторский персонаж',componentId:'custom-mask',states:['idle','mini','ready','eliminated'].map(id=>({id,art:'authored-mask',animation:id==='mini'?'none':'headbob'}))}});
test('approved registry is exact: 16 original slots, real source symbols and actual keyframes',()=>{
 const c=baseline();assert.equal(c.art.length,64);assert.equal(c.avatars.length,16);assert.equal(validateArtCatalog(c).valid,true);
 assert.deepEqual(c.avatars.map(a=>a.slot),Array.from({length:16},(_,i)=>i+1));
 const allStyles=readPrototypeStyles()+readCatastropheStyles();
 const keys=new Set([...allStyles.matchAll(/@keyframes\s+([\w-]+)/g)].map(x=>x[1]));
 for(const r of [...c.art,...c.avatars]){
  assert.equal(r.source,'approved-static');
  for(const s of r.sourceRefs){
   const code=readFileSync(new URL(s.file,bunker),'utf8');assert(code.includes(s.symbol),r.id+' '+s.file+' '+s.symbol);
  }
  for(const a of r.animations??[])assert(keys.has(a),r.id+' '+a);
 }
 for(const a of c.avatars){assert.equal(a.art,'head-'+String(a.slot).padStart(2,'0'));assert.equal(a.states.find(s=>s.id==='mini').animations.length,0);assert(a.states.every(s=>s.art===a.art));}
 assert.equal(c.art.filter(x=>x.kind==='portrait').length,16);
 assert.equal(c.art.filter(x=>x.scenarioId).length,5);
 assert.equal(c.art.find(x=>x.id==='dossier').fallback,true);
});
test('new authored prop and avatar are added, edited, and then removed without changing approved sources',()=>{
 let c=baseline(),r=editArtCatalog(c,{section:'art',op:'add',id:'authored-mask',record:customArt()});assert(r.valid,JSON.stringify(r.errors));c=r.catalog;
 r=editArtCatalog(c,{section:'avatars',op:'add',id:'custom-avatar',record:customAvatar()});assert(r.valid,JSON.stringify(r.errors));c=r.catalog;
 r=editArtCatalog(c,{section:'art',op:'add',id:'custom-wrench',record:customArt('custom-wrench','prop','custom-wrench')});assert(r.valid,JSON.stringify(r.errors));c=r.catalog;
 const update=customArt('custom-wrench','prop','custom-wrench');update.spec.layers[0].fill='yellow';
 r=editArtCatalog(c,{section:'art',op:'update',id:'custom-wrench',record:update});assert(r.valid);c=r.catalog;
 const used=artReferences({categories:[{categoryId:'profession',cards:[{id:'p',categoryId:'profession',illustration:'custom-wrench'}]}]});
 c.references=used;assert.equal(validateArtCatalog(c).valid,true);
 // Cannot delete referenced custom prop; cannot delete avatar portrait while used.
 r=editArtCatalog(c,{section:'art',op:'delete',id:'custom-wrench'});assert.equal(r.valid,false);assert(r.errors.some(e=>e.path.endsWith('.illustration')));
 r=editArtCatalog(c,{section:'art',op:'delete',id:'authored-mask'});assert.equal(r.valid,false);assert(r.errors.some(e=>e.path.includes('.states')));
 // Deletion succeeds only after removing references in the same complete draft.
 r=editArtCatalog(c,{section:'avatars',op:'delete',id:'custom-avatar'});assert(r.valid);c=r.catalog;
 r=editArtCatalog(c,{section:'art',op:'delete',id:'authored-mask'});assert(r.valid);c=r.catalog;c.references=[];
 r=editArtCatalog(c,{section:'art',op:'delete',id:'custom-wrench'});assert(r.valid);assert.deepEqual(r.catalog,baseline());
});
test('static components, arbitrary source/HTML/CSS, invalid animation and references fail safely',()=>{
 const c=baseline();
 assert.equal(editArtCatalog(c,{section:'art',op:'delete',id:'dossier'}).valid,false);
 let x=structuredClone(c);x.art.find(r=>r.id==='head-01').sourceRefs[0].file='untrusted.js';assert.equal(validateArtCatalog(x).valid,false);
 x=structuredClone(c);x.art=x.art.filter(r=>r.id!=='head-01');assert(validateArtCatalog(x).errors.some(e=>e.path.includes('avatar-01')));
 x=structuredClone(c);const bad=customArt();bad.spec.layers[0].animation='evil-css';bad.spec.layers[0].css='background:url(https://example.test)';x.art.push(bad);assert.equal(validateArtCatalog(x).valid,false);
 x=structuredClone(c);const injected=customArt();injected.spec.description='<img src=x>';x.art.push(injected);assert.equal(validateArtCatalog(x).valid,false);
 x=structuredClone(c);x.art.push(customArt());const av=customAvatar();av.spec.states[1].animation='blink';x.avatars.push(av);assert.equal(validateArtCatalog(x).valid,false);
 x=structuredClone(c);x.references=[{id:'missing',path:'cards/profession.cards[0].illustration',kinds:['prop']}];assert.equal(validateArtCatalog(x).valid,false);
 x.references=[{id:'head-01',path:'cards/profession.cards[0].illustration',kinds:['prop','symbol']}];assert.equal(validateArtCatalog(x).valid,false);
});
test('actual original renderer uses the same sixteen head IDs and deliberately shared card art',async()=>{
 const vm=(await import('node:vm')).default;
 const {adultPack}=await import('../../audience.mjs');
 const {normalizedCatalogue}=await import('../card-definitions.mjs');
 const c=baseline(),known=new Set(c.art.map(x=>x.id));
 const context=vm.createContext({window:{},document:{},console});
 const source=readApprovedSources();
 vm.runInContext(source+'\navatars=Array.from({length:16},(_,i)=>i);this.getHead=face;this.cardKind=approvedCardKind;',context);
 for(const a of c.avatars){
  const main=context.getHead(a.slot-1,'main'),mini=context.getHead(a.slot-1,'mini');
  assert(main.includes('data-art="'+a.art+'"'));assert(mini.includes('data-art="'+a.art+'-mini"'));
  for(const name of ['headbob','blink','gaze']){assert(main.includes('animation:'+name),a.id+' '+name);assert(!mini.includes('animation:'+name),a.id+' mini '+name);}
 }
 const original=JSON.parse(readFileSync(new URL('classic.json',bunker),'utf8'));
 const cards=normalizedCatalogue(adultPack(original)).categories.flatMap(cat=>cat.cards.map(card=>({...card,categoryId:cat.id})));
 assert.equal(cards.length,900);
 const used=new Map();for(const card of cards){const kind=context.cardKind(card);assert(known.has(kind),kind);used.set(kind,(used.get(kind)||0)+1);}
 assert(used.size<=13);assert(used.get('dossier')>0);
 console.log('Card art usage:',Object.fromEntries(used));
});
