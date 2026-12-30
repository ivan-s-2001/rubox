// Only the explicitly activated local JSON is consumed at process startup.
// This file is also bundled into the Windows source build. No network import,
// runtime code evaluation or installation from player requests is performed.
import {createHash} from 'node:crypto';
import disk from './active-extension.json' with {type:'json'};
import baseStories from '../sc.json' with {type:'json'};
import {validateExtension} from './catalog-validator.mjs';
import {familyTextAllowed} from './family-text.mjs';
const sha=pack=>createHash('sha256').update(JSON.stringify(pack),'utf8').digest('hex');
const own=(o,k)=>Object.hasOwn(o,k);
const familyVisible=x=>x.audience==='family'||x.audience==='both';
const visible=(x,audience)=>x.audience==='both'||x.audience===audience;
const norm=x=>x.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');
const reserved=new Set(['constructor','prototype','__proto__','tostring','valueof']);
const cleanId=id=>!reserved.has(String(id).toLowerCase());
export const EMPTY_EXTENSION=Object.freeze({version:1,reviewedFamilyHash:null,pack:null});
function fail(message){throw Error('Расширение: '+message);}
export function compileExtension(pack,{approveFamily=false}={}){
 const result=validateExtension(pack);if(!result.valid)fail(result.errors.map(e=>`${e.path}: ${e.message}`).join('\n'));
 for(const list of Object.values(pack).filter(Array.isArray))for(const item of list)if(!cleanId(item.id))fail(`зарезервированный ID «${item.id}»`);
 const ids=new Set(baseStories.map(x=>x.id));for(const c of pack.catastrophes)if(ids.has(c.id))fail(`ID катастрофы «${c.id}» уже занят`);
 // The explicit review is required for every scenario, because each supplies
 // its own family description. For family card values the same applies.
 if(pack.avatars.length>16)fail('допускается максимум 16 дополнительных аватаров');
 const needsFamily=pack.catastrophes.length>0||pack.cards.some(familyVisible)||pack.avatars.length>0;
 if(needsFamily&&!approveFamily)fail('проверьте семейные тексты и укажите --approve-family');
 if(approveFamily){
  const texts=[];
  for(const c of pack.catastrophes)texts.push(c.title,c.descriptions.family,c.finalQuestion.family);
  for(const c of pack.shelters)texts.push(c.title,c.descriptions.family);
  for(const group of ['rooms','hazards','events'])for(const c of pack[group].filter(familyVisible))texts.push(c.title,c.descriptions.family);
  for(const c of pack.cards.filter(familyVisible))texts.push(c.text,c.description||'',c.spokenText);
  for(const c of pack.narrator)texts.push(c.prompt.family,...c.phrases.family);
  for(const avatar of pack.avatars)texts.push(avatar.title);
  if(texts.some(x=>x&&!familyTextAllowed(x)))fail('есть неприемлемое выражение в семейном содержании');
 }
 // A matching shelter must have a room and hazard consistent with that
 // catastrophe and audience. This prevents a contradictory cross-pool draw.
 for(const c of pack.catastrophes)for(const audience of ['family','adult']){
  if(!compatibleShelters(pack,c,audience).length)fail(`нет совместимого убежища с разрешёнными комнатой и угрозой для «${c.id}» (${audience})`);
 }
 return {version:1,reviewedFamilyHash:approveFamily?sha(pack):null,pack:structuredClone(pack)};
}
export function validateActiveRecord(raw){
 if(!raw||raw.version!==1||Object.keys(raw).sort().join(',')!=='pack,reviewedFamilyHash,version')fail('неверный файл активного каталога');
 if(raw.pack===null){if(raw.reviewedFamilyHash!==null)fail('неверный пустой каталог');return EMPTY_EXTENSION;}
 const approved=raw.reviewedFamilyHash!==null;
 if(approved&&(typeof raw.reviewedFamilyHash!=='string'||raw.reviewedFamilyHash!==sha(raw.pack)))fail('семейные тексты изменились после проверки; повторите активацию');
 return compileExtension(raw.pack,{approveFamily:approved});
}
export const ACTIVE_EXTENSION=validateActiveRecord(disk);
export function approvedPack(extension=ACTIVE_EXTENSION){return extension?.pack??null;}
export function availableCustomScenarios(audience,extension=ACTIVE_EXTENSION){
 if(audience==='family'&&!extension.reviewedFamilyHash)return [];
 return approvedPack(extension)?.catastrophes??[];
}
export function customScenario(id,audience,extension=ACTIVE_EXTENSION){return availableCustomScenarios(audience,extension).find(x=>x.id===id)??null;}
export function publicScenarioCatalog(audience,extension=ACTIVE_EXTENSION){return Object.fromEntries([...baseStories,...availableCustomScenarios(audience,extension)].map(s=>[s.id,{title:s.title,mood:s.mood,...(s.scene?{art:s.scene}:{})}]));}
// Only reviewed declarative geometry, never art description, prompts, card
// texts, assignments or hidden rooms. All possible art is a public palette.
export function publicContentArt(audience,extension=ACTIVE_EXTENSION){
 const pack=approvedPack(extension);if(!pack)return undefined;
 // Art needed by enabled cards, scenarios and public selectable avatars.
 // Arbitrary authored events remain private drafts.
 const used=new Set(pack.cards.filter(c=>visible(c,audience)&&(audience!=='family'||extension.reviewedFamilyHash)).map(c=>c.illustration));
 for(const c of availableCustomScenarios(audience,extension))used.add(c.scene);
 for(const a of Object.values(publicContentAvatars(extension)??{}))for(const state of Object.values(a.states))used.add(state.art);
 return Object.fromEntries(pack.art.filter(a=>used.has(a.id)).map(a=>[a.id,{kind:a.kind,componentId:a.componentId,width:a.width,height:a.height,layers:structuredClone(a.layers),style:a.style}]));
}
// Assignment is deterministic by authored stable ID, independent of JSON
// list ordering. Participant capacity remains 16; only the choice grows.
export function publicContentAvatars(extension=ACTIVE_EXTENSION){
 const pack=approvedPack(extension);if(!pack?.avatars.length||!extension.reviewedFamilyHash)return undefined;
 return Object.fromEntries([...pack.avatars].sort((a,b)=>a.id.localeCompare(b.id,'en')).map((a,i)=>[i+17,{id:a.id,title:a.title,states:Object.fromEntries(a.states.map(s=>[s.id,{art:s.art,animation:s.animation}]))}]));
}
export function allowedAvatarSlots(extension=ACTIVE_EXTENSION){return Array.from({length:16+Object.keys(publicContentAvatars(extension)??{}).length},(_,i)=>i+1);}
export function compatibleShelters(pack,story,audience){
 const any=(a,b)=>a.some(x=>b.includes(x));
 return pack.shelters.flatMap(s=>{
  if(!any(story.compatibleShelterTags,s.tags)||any(story.incompatibleShelterTags,s.tags))return [];
  const allowed=(group,ids)=>pack[group].filter(x=>ids.includes(x.id)&&visible(x,audience));
  const rooms=allowed('rooms',s.roomIds.filter(id=>story.roomIds.includes(id)));
  const hazards=allowed('hazards',s.hazardIds.filter(id=>story.hazardIds.includes(id)));
  if(!rooms.length||!hazards.length)return [];
  return [{shelter:s,rooms,hazards}];
 });
}
export function mergeActiveCards(pack,audience,extension=ACTIVE_EXTENSION){
 const ext=approvedPack(extension);if(!ext)return pack;
 const cards=ext.cards.filter(c=>visible(c,audience)&&(audience!=='family'||extension.reviewedFamilyHash));
 const existingIDs=new Set(pack.categories.flatMap(c=>c.cards.map(x=>x.id)));
 for(const card of cards){
  if(existingIDs.has(card.id))fail(`ID карточки «${card.id}» уже занят`);
  const base=pack.categories.find(c=>c.id===card.categoryId);
  if(!base)fail(`категория «${card.categoryId}» ещё не подключена в движке`);
  if(base.cards.some(c=>norm(c.text)===norm(card.text)))fail(`повтор карточки «${card.text}» в ${card.categoryId}`);
  existingIDs.add(card.id);
 }
 const categories=pack.categories.map(cat=>({...cat,cards:[...cat.cards,...cards.filter(c=>c.categoryId===cat.id).map(c=>({id:c.id,text:c.text,...(c.description?{description:c.description}:{}),spokenText:c.spokenText,illustration:c.illustration,relatedTags:[...c.relatedTags],...(c.details?{details:structuredClone(c.details)}:{})}))]}));
 if(categories.some(c=>c.cards.length<16))fail('для игры необходимо минимум 16 уникальных карт каждой категории');
 return {...pack,categories};
}
