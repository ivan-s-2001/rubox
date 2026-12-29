// Bundled seasonal add-on. Neutral source decks and artwork are never changed.
import {createHash} from 'node:crypto';
import content from './winter-content.json' with {type:'json'};
import manifest from './winter-asset-manifest.json' with {type:'json'};
const categories=['profession','health','hobby','inventory','fact'];
const musicKeys=new Set(['climate','conflict','mystery','cosmic','technology','anomaly','final']);
const idFormat=/^ny-[a-z0-9-]+$/;
const scenarioIdFormat=/^ny\d{2}$/;
const keyFormat=/^[\w-]+$/;
const sha=(text,description='')=>createHash('sha256').update(`${text}\n${description}`,'utf8').digest('hex');
function fail(){throw Error('Некорректный встроенный новогодний набор');}
const text=(x,max)=>typeof x==='string'&&x.trim()&&x.length<=max;
if(content.version!==1||!content.categories||!Array.isArray(content.scenarios))fail();
const seen=new Set();
for(const key of categories){const cards=content.categories[key];if(!Array.isArray(cards))fail();for(const c of cards){if(!idFormat.test(c.id)||seen.has(c.id)||!text(c.text,200)||c.description!==undefined&&!text(c.description,500)||!['family','adult'].includes(c.audience)||!keyFormat.test(c.art)||c.replacementArt!==undefined&&!keyFormat.test(c.replacementArt)||c.replaces!==undefined&&(!keyFormat.test(c.replaces)||c.replaces.startsWith('ny-'))||c.sha256!==sha(c.text,c.description??''))fail();seen.add(c.id);}}
const storyIds=new Set();
for(const c of content.scenarios){if(!scenarioIdFormat.test(c.id)||storyIds.has(c.id)||!text(c.title,100)||!Array.isArray(c.duration)||c.duration.length!==2||!c.duration.every(x=>Number.isSafeInteger(x)&&x>=1&&x<=1200)||c.duration[0]>c.duration[1]||![0,1,2,3].includes(c.riskGroup)||!/^ny\d{2}\.webp$/.test(c.art)||!/^ny-logo\d{2}$/.test(c.logo)||!musicKeys.has(c.music)||c.replaces!==undefined&&!/^\d{2}$/.test(c.replaces)||c.artSlot!==undefined&&!/^\d+\.webp$/.test(c.artSlot)||c.logoSlot!==undefined&&!/^logo\d{2}$/.test(c.logoSlot))fail();storyIds.add(c.id);for(const v of [c.family,c.adult])if(v!==null&&(!v||!text(v.intro,1500)||!Array.isArray(v.secret_rooms)||!v.secret_rooms.every(x=>text(x,100))))fail();if(!c.adult)fail();if(c.family&&createHash('sha256').update(JSON.stringify({title:c.title,intro:c.family.intro,secret_rooms:c.family.secret_rooms}),'utf8').digest('hex')!==c.familySha256)fail();}
export const winterScenarios=content.scenarios;
export const winterScenarioIds=audience=>winterScenarios.filter(x=>audience==='adult'||x.family).map(x=>x.id);
export const winterReplacedScenarioIds=audience=>winterScenarios.filter(x=>audience==='adult'||x.family).map(x=>x.replaces).filter(Boolean);
const cardsFor=(category,audience)=>content.categories[category]?.filter(c=>audience==='adult'||c.audience==='family')??[];
export function winterPack(pack,audience){
 const existing=new Set(pack.categories.flatMap(c=>c.cards.map(x=>x.id)));
 return {...pack,categories:pack.categories.map(cat=>{
  const added=cardsFor(cat.id,audience),removed=new Set();
  for(const c of added)if(c.replaces){if(removed.has(c.replaces)||!cat.cards.some(x=>x.id===c.replaces))fail();removed.add(c.replaces);}
  return {...cat,cards:[...cat.cards.filter(c=>!removed.has(c.id)),...added.map(c=>{if(existing.has(c.id))fail();existing.add(c.id);return {id:c.id,text:c.text,...(c.description?{description:c.description}:{})};})]};
 })};
}
const available=path=>Object.hasOwn(manifest.visuals,path)||Object.hasOwn(manifest.newVisuals??{},path);
// A replacement slot can have old art or an ordinary winter redraw, which
// must not misrepresent the new content. Only confirmed matching contentId
// releases a replaced illustration. Until then use a true generic symbol.
const matches=(path,id)=>{const a=manifest.visuals[path]??manifest.newVisuals?.[path];return a?.contentId===id&&a.status==='winter-redrawn';};
export function winterCatalog(audience){
 const cards={};for(const category of categories)for(const c of cardsFor(category,audience)){
  const proposed=c.replacementArt??c.id, exact='a/'+proposed+'.webp';
  const chosen=matches(exact,c.id)?proposed:c.art;
  if(available('a/'+chosen+'.webp'))cards[c.id]={category,image:chosen+'.webp'};
 }
 const scenarios={};for(const c of winterScenarios.filter(x=>audience==='adult'||x.family)){
  const slot=c.artSlot??c.art, logoSlot=c.logoSlot??c.logo;
  const logoPath='a/'+logoSlot+'.webp',logo=matches(logoPath,c.id)?logoSlot:null;
  const logoMeta=manifest.visuals[logoPath]??manifest.newVisuals?.[logoPath];
  scenarios[c.id]={title:c.title,art:matches(slot,c.id)?slot:'a/bg_catastrophe_wasteland.webp',logo,logoBakedTitle:!!(logo&&logoMeta?.bakedTitle===c.title),music:c.music,riskGroup:c.riskGroup};
 }
 return {cards,scenarios};
}
