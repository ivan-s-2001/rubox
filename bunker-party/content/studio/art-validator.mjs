/** Data-only authoring contract. Static refs describe checked source, never load
 *  or execute files. Custom specs use extension.schema.json through its normal
 *  validator and the finite current CSS renderer; no raw HTML/CSS/JS. */
import {validateExtension} from '../catalog-validator.mjs';
import baseline from './approved-art-baseline.json' with {type:'json'};

const own=(o,k)=>Object.hasOwn(o,k);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,62}$/.test(x)&&!['constructor','prototype'].includes(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;

// The static baseline is content integrity, not an executable trust boundary.
// Unknown fields in authored specs are independently rejected by the schema.
export function artFingerprint(x){
 const s=JSON.stringify(canonical(x));let h=0xcbf29ce484222325n;
 for(const byte of new TextEncoder().encode(s)){h^=BigInt(byte);h=BigInt.asUintN(64,h*0x100000001b3n);}
 return h.toString(16).padStart(16,'0');
}
function extensionPayload(art,avatars){return {format:'shlyuz-extension',version:1,id:'studio-art',title:'Графика редактора',tags:[],categories:[],rooms:[],hazards:[],shelters:[],catastrophes:[],cards:[],avatars,events:[],narrator:[],art};}

/** Map explicit public content references to existing illustrated components.
 *  Story files may omit art entirely (runtime applies checked neutral fallback).
 *  No guessed mappings are created from private card values.
 */
export function artReferences(catalog={}){
 const refs=[];
 const scan=(v,path,depth=0)=>{
  if(depth>32||!v||typeof v!=='object')return;
  if(Array.isArray(v)){v.forEach((x,i)=>scan(x,path+'['+i+']',depth+1));return;}
  for(const [k,x] of Object.entries(v)){
    if(typeof x==='string'&&['illustration','scene','art'].includes(k)){
      const kinds=k==='scene'?['scene']:k==='illustration'&&v.categoryId?['prop','symbol']:['scene','prop','symbol','portrait'];
      refs.push({id:x,path:path+'.'+k,kinds});
    }else if(typeof x==='object')scan(x,path+'.'+k,depth+1);
  }
 };
 for(const key of ['categories','catastrophes','universal','specialCards','narrator'])scan(catalog[key],key);
 return refs;
}

/** Validate wrappers, immutable native IDs, authored JSON shapes and cross refs.
 *  references contains explicit {id,path,kinds?} references from other sections.
 *  Returns stable human-readable path errors. */
export function validateArtCatalog({art,avatars,references=[]}={}){
 const errors=[],add=(path,message)=>{if(errors.length<500)errors.push({path,message});};
 if(!Array.isArray(art)||!Array.isArray(avatars)){add('art','ожидаются массивы art и avatars');return {valid:false,errors};}
 if(!Array.isArray(references)){add('references','ожидается массив ссылок');references=[];}
 const ids={art:new Map(),avatars:new Map()},custom={art:[],avatars:[]};
 const customPaths={art:[],avatars:[]};
 for(const [section,rows] of [['art',art],['avatars',avatars]]){
  const staticIds=baseline[section];
  rows.forEach((x,i)=>{
   const path=section+'['+i+']';
   if(!object(x)||!safeId(x.id)){add(path+'.id','неверный ID записи');return;}
   if(ids[section].has(x.id)){add(path+'.id','повторный ID «'+x.id+'»');return;}
   ids[section].set(x.id,x);
   if(x.source==='approved-static'){
     if(!own(staticIds,x.id)){add(path+'.source','неизвестный утверждённый компонент');return;}
     if(artFingerprint(x)!==staticIds[x.id])add(path,'утверждённый компонент неизменяем; создайте авторскую запись');
   }else if(x.source==='custom'){
    if(own(staticIds,x.id))add(path+'.id','ID утверждённого компонента занят');
    if(Object.keys(x).sort().join(',')!=='id,source,spec'||!object(x.spec)||x.spec.id!==x.id){add(path,'авторская запись: только id, source, spec с тем же id');return;}
    custom[section].push(x.spec);customPaths[section].push(path+'.spec');
   }else add(path+'.source','нужно approved-static или custom');
  });
  // All shipped components are part of the working renderer and may be
  // referenced indirectly by props, states or fallback. Do not silently drop one.
  for(const id of Object.keys(staticIds))if(!ids[section].has(id))add(section,'не хватает обязательного утверждённого компонента «'+id+'»');
 }
 if(custom.art.length>512)add('art','не более 512 авторских иллюстраций в текущем CSS-рендерере');
 if(custom.avatars.length>16)add('avatars','не более 16 дополнительных аватаров (слоты 17–32)');
 const nativeComponents=new Set(art.filter(x=>x?.source==='approved-static').map(x=>x.componentId));
 for(const section of ['art','avatars'])custom[section].forEach((spec,i)=>{if(nativeComponents.has(spec.componentId))add(customPaths[section][i]+'.componentId','идентификатор утверждённого компонента занят');});
 // Existing schema is authoritative for shape enums, mandatory states,
 // finite timings, palette, positions, collision-safe refs and unique IDs.
 const checked=validateExtension(extensionPayload(custom.art,custom.avatars));
 for(const e of checked.errors){
  const m=/^\$\.(art|avatars)\[(\d+)\](.*)$/.exec(e.path);
  add(m?(customPaths[m[1]][+m[2]]??m[1])+m[3]:e.path,e.message);
 }
 // Verify exact existing references including explicit card/room/scene
 // references from other sections and approved original avatar art.
 for(const x of avatars)if(x?.source==='approved-static'){
  const artId=x.art;
  if(!ids.art.has(artId))add('avatars.'+x.id+'.art','не найдена иллюстрация «'+artId+'»');
  for(const [i,state] of (Array.isArray(x.states)?x.states:[]).entries())if(!ids.art.has(state.art))add('avatars.'+x.id+'.states['+i+'].art','не найдена иллюстрация «'+state.art+'»');
 }
 for(const [i,r] of references.entries()){
  const path=typeof r?.path==='string'?r.path:'references['+i+']';
  const record=ids.art.get(r?.id);
  if(!record){add(path,'не найдена иллюстрация «'+String(r?.id)+'»');continue;}
  const kind=record.source==='custom'?record.spec?.kind:record.kind;
  if(Array.isArray(r.kinds)&&r.kinds.length&&!r.kinds.includes(kind))add(path,'ожидается вид иллюстрации: '+r.kinds.join(', '));
 }
 return {valid:errors.length===0,errors};
}

/** Atomic CRUD preparation: never mutate caller arrays, never silently delete
 *  referenced art. A caller may edit referring records and delete in a single
 *  transaction by validating the complete new draft. */
export function editArtCatalog(catalog,{section,id,op,record}={}){
 if(!['art','avatars'].includes(section)||!safeId(id)||!['add','update','delete'].includes(op))return {valid:false,errors:[{path:'$',message:'неверная операция'}]};
 const next=structuredClone(catalog),list=next[section];
 if(!Array.isArray(list))return {valid:false,errors:[{path:section,message:'нет раздела'}]};
 const index=list.findIndex(x=>x?.id===id);
 if(index>=0&&list[index].source==='approved-static')return {valid:false,errors:[{path:section+'.'+id,message:'утверждённый компонент доступен только для чтения'}]};
 if(op==='add'){if(index!==-1||record?.id!==id)return {valid:false,errors:[{path:section+'.'+id,message:'ID уже занят или не совпадает'}]};list.push(structuredClone(record));}
 else if(index===-1)return {valid:false,errors:[{path:section+'.'+id,message:'запись не найдена'}]};
 else if(op==='update'){if(record?.id!==id)return {valid:false,errors:[{path:section+'.'+id,message:'ID неизменяем'}]};list[index]=structuredClone(record);}
 else list.splice(index,1);
 const result=validateArtCatalog(next);
 return result.valid?{...result,catalog:next}:result;
}
