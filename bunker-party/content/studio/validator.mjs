/** Pure validator and deterministic compiler, safe to bundle into the editor.
 * Files contain data only; no paths become executable code. */
import {compileStory,CAPABILITY_SOURCES,createStory,eligibleEvents,finishStory} from '../../story-design/engine.mjs';
import {validateSpecialTemplatesFiles,generatedSpecialAbilities} from './special-template-validator.mjs';
import {abilityKinds} from '../../ability-catalog.ts';
import {validateNarrationFiles,validateSpecialCardFiles,validateAudioFiles,validateRulesFiles} from './narrator-validator.mjs';
import {validateArtCatalog,artReferences} from './art-validator.mjs';
import {detailsByCategory} from '../catalog-validator.mjs';
import {familyTextAllowed} from '../family-text.mjs';
import schema from '../extension.schema.json' with {type:'json'};
export const CATEGORY_TITLES=Object.freeze({profession:'Профессия',biology:'Биология',body:'Телосложение',health:'Здоровье',hobby:'Хобби',phobia:'Фобия',personality:'Характер',fact:'Факт о себе',inventory:'Багаж',skill:'Дополнительный навык'});
const CATEGORY_IDS=Object.keys(CATEGORY_TITLES);
const CAPABILITIES=new Set(['repair','cultivation','food','routes','communications','planning','medical','materials','power','water']);
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>Object.hasOwn(o,k);
const safeID=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(x)&&!['constructor','prototype','__proto__','tostring','valueof'].includes(x.toLowerCase());
export const safePath=x=>typeof x==='string'&&x.length<=240&&/^(?:[a-zA-Z0-9][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9][a-zA-Z0-9_.-]*\.json$/.test(x)&&!x.split('/').some(s=>s==='.'||s==='..');
const clean=x=>typeof x==='string'&&x.trim()&&x.length<=5000&&!/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(x);
const norm=x=>String(x).normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');
const choose=(arr,mode)=>arr.filter(c=>c.audience==='both'||c.audience===mode);
export function canonical(value){if(Array.isArray(value))return value.map(canonical);if(isObj(value))return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
const schoolAge=x=>/хирург|патологоанатом/iu.test(x)?26:/врач|терапевт|стоматолог|психиатр|ветеринар/iu.test(x)?24:/инженер|уч[её]н|психолог|юрист|адвокат|судь[яьи]|фармацевт|учитель|метеоролог|геолог/iu.test(x)?21:18;
const validTags=x=>Array.isArray(x)&&x.every(t=>typeof t==='string'&&/^[a-z0-9][a-z0-9_-]*$/.test(t))&&new Set(x).size===x.length;
const familyCheck=(x,path,add)=>{if(typeof x==='string'&&x&&!familyTextAllowed(x))add(path,'проверьте лексику семейного режима');};
function scanFamily(v,p,add){if(Array.isArray(v))v.forEach((x,i)=>scanFamily(x,p+'['+i+']',add));else if(isObj(v))for(const [k,x] of Object.entries(v)){if(['title','description','question','label','cost','consequence'].includes(k))familyCheck(x,p+'.'+k,add);else if(typeof x==='object')scanFamily(x,p+'.'+k,add);}}
function onlyFields(x,allowed,path,add){if(!isObj(x)){add(path,'ожидается объект');return false;}for(const k of Object.keys(x))if(!allowed.includes(k))add(path+'.'+k,'неизвестное поле');return true;}
function validateCard(c,category,path,add){
 if(!onlyFields(c,['id','text','spokenText','audience','details','relatedTags','illustration','description'],path,add))return;
 if(!safeID(c.id))add(path+'.id','неверный ID');
 if(!clean(c.text)||c.text.length>200)add(path+'.text','текст 1–200 символов');
 if(!clean(c.spokenText)||c.spokenText.length>500||/\d/u.test(c.spokenText))add(path+'.spokenText','произносимый текст 1–500 символов, числа словами');
 if(!['both','family','adult'].includes(c.audience))add(path+'.audience','нужен both, family или adult');
 if(c.description!==undefined&&(!clean(c.description)||c.description.length>500))add(path+'.description','описание 1–500 символов');
 if(c.illustration!==undefined&&!safeID(c.illustration))add(path+'.illustration','неверный ID иллюстрации');
 if(!validTags(c.relatedTags)||c.relatedTags.some(t=>!CAPABILITIES.has(t)))add(path+'.relatedTags','незнакомый или повторный тег вклада');
 if(!['profession','hobby','skill','inventory'].includes(category)&&c.relatedTags?.length)add(path+'.relatedTags','эта категория не участвует в ресурсном вкладе');
 const fields=detailsByCategory[category],d=c.details;
 if(!onlyFields(d,fields,path+'.details',add))return;
 for(const f of fields){
  const v=d[f],constraint=schema.$defs.cardDetails.properties[f];
  if(v===undefined){add(path+'.details.'+f,'обязательное поле');continue;}
  if(constraint.type==='integer'&&(!Number.isSafeInteger(v)||v<constraint.minimum||v>constraint.maximum))add(path+'.details.'+f,'целое число '+constraint.minimum+'–'+constraint.maximum);
  if(constraint.type==='string'&&(!clean(v)||v.length>(constraint.maxLength??500)))add(path+'.details.'+f,'неверная строка');
  if(constraint.enum&&!constraint.enum.includes(v))add(path+'.details.'+f,'допустимые: '+constraint.enum.join(', '));
 }
 const text=String(c.text),contains=x=>norm(text).includes(norm(x)),num=n=>new RegExp('(?:^|[^0-9])'+String(n)+'(?:$|[^0-9])').test(text);
 if(category==='profession'&&(!contains(d.occupation)||!num(d.experienceYears)||d.experienceYears>80))add(path+'.text','должны совпадать профессия и стаж до 80 лет');
 if(category==='hobby'&&(!contains(d.hobby)||!num(d.experienceYears)))add(path+'.text','должны совпадать хобби и опыт');
 if(category==='body'){
  if(!contains(d.bodyType)||!num(d.heightCm)||!num(d.weightKg))add(path+'.text','должны совпадать рост, вес и тип');
  const ratio=d.weightKg/(d.heightCm/100)**2,ranges={'компактное':[16,29],'стройное':[16,29],'среднее':[17,31],'крепкое':[20,40],'мускулистое':[20,40],'плотное':[22,50],'крупное':[22,50]},[lo,hi]=ranges[norm(d.bodyType)]??[14,65];if(ratio<lo||ratio>hi)add(path+'.details','некорректное сочетание роста, веса и телосложения');
 }
 if(category==='biology'){
  if(!num(d.age)||!contains(d.sex==='male'?'Мужчина':'Женщина')||!(new RegExp(d.reproductiveStatus==='unknown'?'неизвест':d.reproductiveStatus==='fertile'?'фертилен|фертильна':'бесплоден|бесплодна','iu')).test(text))add(path+'.text','должны совпадать пол, возраст и статус');
 }
 const simple={health:'condition',phobia:'fear',personality:'trait',fact:'circumstance',inventory:'item',skill:'skill'}[category];if(simple&&!contains(d[simple]))add(path+'.text','текст не совпадает с заданным значением');
 if(c.audience!=='adult')for(const [field,v] of Object.entries({text:c.text,spokenText:c.spokenText,description:c.description,...d}))familyCheck(v,path+'.'+field,add);
}
function storyShapes(story,universal,path,add){
 for(const [section,rows] of [['events',story.events],['finales',story.finales],['universal.events',universal.events],['universal.finales',universal.finales]]){
  if(!Array.isArray(rows))continue;
  for(const [i,e] of rows.entries()){
   const p=path+'.'+section+'['+i+']';
   if(!onlyFields(e,['id','title','description','question','stage','shelterIds','requires','excludes','options','scene','illustration'],p,add))continue;
   if(!safeID(e.id))add(p+'.id','неверный ID события');
   for(const f of ['scene','illustration'])if(e[f]!==undefined&&!safeID(e[f]))add(p+'.'+f,'неверный ID иллюстрации');
   for(const [j,o] of (Array.isArray(e.options)?e.options:[]).entries()){
    const q=p+'.options['+j+']';if(!onlyFields(o,['id','label','cost','consequence','adds','removes','contribution'],q,add))continue;
    if(o.id!==undefined&&!safeID(o.id))add(q+'.id','неверный ID решения');
    if(o.contribution!==undefined)onlyFields(o.contribution,['cardTags','resourceTags','categories','consumeInventory'],q+'.contribution',add);
   }
  }
 }
 for(const [i,h] of story.shelters.entries()){
  const p=path+'.shelters['+i+']';
  if(!onlyFields(h,['id','title','initialTags','rooms','secretRooms','scene','illustration'],p,add))continue;
  for(const [j,r] of (Array.isArray(h.rooms)?h.rooms:[]).entries())if(typeof r!=='string')onlyFields(r,['id','title','description','availabilityTag','illustration'],p+'.rooms['+j+']',add);
  for(const [j,r] of (Array.isArray(h.secretRooms)?h.secretRooms:[]).entries())onlyFields(r,['id','title','description','tags','illustration'],p+'.secretRooms['+j+']',add);
 }
}
const stockTags=new Set(['stock-food','stock-water','stock-power']);
function graphTags(story,universal,add,path){
 const all=[...story.events,...story.finales,...universal.events,...universal.finales];
 const known=new Set([...stockTags,...Object.keys(CAPABILITY_SOURCES),...story.shelters.flatMap(s=>[...s.initialTags,...s.secretRooms.flatMap(r=>r.tags)]),...all.flatMap(e=>(e.options??[]).flatMap(o=>o.adds??[]))]);
 for(const shelter of story.shelters){for(const tag of [...shelter.initialTags,...shelter.secretRooms.flatMap(r=>r.tags)])if(stockTags.has(tag))add(path+'.'+shelter.id,'тег запаса создаётся только реальным ресурсом: '+tag);}
 for(const e of [...story.events,...story.finales]){
  for(const t of [...(e.requires??[]),...(e.excludes??[]),...(e.options??[]).flatMap(o=>o.removes??[])])if(!known.has(t))add(path+'.'+e.id,'необъявленный тег '+t);
  for(const option of e.options??[])if(option.contribution){
   for(const t of option.contribution.cardTags??[])if(!CAPABILITIES.has(t))add(path+'.'+e.id,'неподдерживаемый тег вклада '+t);
   for(const t of option.contribution.resourceTags??[])if(!known.has(t))add(path+'.'+e.id,'необъявленный тег ресурса '+t);
  }
 }
}
function secureWalk(v,p,add,depth=0){
 if(depth>32){add(p,'слишком глубокая вложенность');return;}
 if(typeof v==='string'){if(v.length>5000||/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))add(p,'HTML, управляющие символы или слишком длинное значение');return;}
 if(Array.isArray(v)){if(v.length>10000){add(p,'слишком длинный список');return;}v.forEach((x,i)=>secureWalk(x,p+'['+i+']',add,depth+1));return;}
 if(isObj(v)){for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))add(p+'.'+k,'зарезервированный ключ');else secureWalk(x,p+'.'+k,add,depth+1);}return;}
 if(v!==null&&typeof v!=='boolean'&&!(typeof v==='number'&&Number.isFinite(v)))add(p,'значение не является JSON');
}
export function validateStudioPack(pack){
 const errors=[],add=(path,message)=>{if(errors.length<300)errors.push({path,message});};
 if(!isObj(pack)||pack.format!=='shlyuz-studio-pack'||pack.version!==1||!isObj(pack.files)||Object.keys(pack).some(k=>!['format','version','files'].includes(k)))return {valid:false,errors:[{path:'$',message:'Неверный формат полного каталога'}]};
 const files=pack.files,paths=Object.keys(files);
 if(paths.length>2000){return {valid:false,errors:[{path:'files',message:'Слишком много файлов'}]};}
 paths.forEach(p=>{if(!safePath(p))add(p,'небезопасный путь');else secureWalk(files[p],p,add);});
 const used=new Set(),take=(path,ctx)=>{if(!safePath(path)||!own(files,path)){add(ctx,'файл не найден или небезопасный путь: '+String(path));return null;}if(used.has(path))add(ctx,'файл указан несколько раз: '+path);used.add(path);return files[path];};
 const m=take('manifest.json','manifest.json');if(!onlyFields(m,['format','version','categories','catastrophes','universal','art','avatars','narrator','specialCards','audio','rules','specialTemplates'],'manifest.json',add)||m.format!=='shlyuz-catalog'||m.version!==1)return {valid:false,errors:[...errors,{path:'manifest.json',message:'неверный манифест'}]};
 const normalized={categories:[],catastrophes:[],universal:{},art:[],avatars:[],narrator:[],specialCards:[],audio:[],rules:[],specialTemplates:[]},allCardIds=new Set(),catIds=new Set(),scenarioIds=new Set(),allShelters=new Set();
 if(!Array.isArray(m.categories)||m.categories.length!==10)add('manifest.json.categories','ровно десять категорий обязательно');
 for(const e of Array.isArray(m.categories)?m.categories:[]){
  const p='manifest.json.categories';if(!onlyFields(e,['id','title','path'],p,add)||!CATEGORY_IDS.includes(e.id)||CATEGORY_TITLES[e.id]!==e.title||catIds.has(e.id)){add(p,'неизвестная или повторная категория');continue;}
  catIds.add(e.id);const c=take(e.path,p);if(!onlyFields(c,['categoryId','title','cards'],e.path,add)||c.categoryId!==e.id||c.title!==e.title||!Array.isArray(c.cards)){add(e.path,'неверный файл категории');continue;}
  c.cards.forEach((card,i)=>{const p=e.path+'.cards['+i+']';validateCard(card,e.id,p,add);if(card&&allCardIds.has(card.id))add(p+'.id','повторный ID карточки');if(card)allCardIds.add(card.id);});
  for(const mode of ['family','adult']){const rows=choose(c.cards.filter(isObj),mode);if(rows.length<16)add(e.path,'минимум 16 карт для '+mode);const texts=new Set();for(const card of rows){const t=norm(card.text);if(texts.has(t))add(e.path,'повтор текста для '+mode+': '+card.text);texts.add(t);}}
  normalized.categories.push(c);
 }
 // Age compatibility is a deck constraint, not a score for a character.
 for(const mode of ['family','adult']){
  const rows=id=>choose(normalized.categories.find(c=>c.categoryId===id)?.cards.filter(isObj)??[],mode),top=a=>a.sort((a,b)=>b-a).slice(0,16);
  const age=top(rows('biology').map(c=>c.details?.age??0)),needs=top([...rows('profession').map(c=>schoolAge(c.details?.occupation??'')+(c.details?.experienceYears??0)),...rows('hobby').map(c=>5+(c.details?.experienceYears??0))]);
  if(age.length>=16&&needs.some((v,i)=>v>age[i]))add('cards/biology','не хватает возрастов для согласованного стажа в '+mode);
 }
 if(!isObj(m.universal))add('manifest.json.universal','нет универсального каталога');
 for(const k of ['events','finales']){const a=take(m.universal?.[k],'manifest.json.universal.'+k);if(!Array.isArray(a)||!a.length)add(m.universal?.[k]??'universal','непустой список обязателен');normalized.universal[k]=Array.isArray(a)?a:[];scanFamily(normalized.universal[k],m.universal?.[k]??'universal',add);}
 if(!Array.isArray(m.catastrophes)||!m.catastrophes.length||m.catastrophes.length>100)add('manifest.json.catastrophes','нужна 1–100 катастроф');
 for(const entry of Array.isArray(m.catastrophes)?m.catastrophes:[]){
  if(!onlyFields(entry,['id','path'],'manifest.json.catastrophes',add)||!safeID(entry.id)||scenarioIds.has(entry.id)){add('manifest.json.catastrophes','неверный или повторный ID');continue;}
  scenarioIds.add(entry.id);const s=take(entry.path,'manifest.json.catastrophes');if(!onlyFields(s,['id','title','descriptions','mood','description','classic','shelters','events','finales','topology','scene','designNotes'],entry.path,add)||s.id!==entry.id||!clean(s.title)||!Array.isArray(s.shelters)||!s.shelters.length){add(entry.path,'неверная катастрофа/пустой список убежищ');continue;}
  if(s.scene!==undefined&&!safeID(s.scene))add(entry.path+'.scene','неверный ID иллюстрации');
  if(s.designNotes!==undefined&&(!Array.isArray(s.designNotes)||!s.designNotes.every(clean)))add(entry.path+'.designNotes','список заметок автора');
  if(!['climate','conflict','mystery','cosmic','technology','anomaly','final'].includes(s.mood))add(entry.path+'.mood','неизвестное настроение');
  for(const mode of ['family','adult'])if(!clean(s.descriptions?.[mode])||s.descriptions[mode].length>1500)add(entry.path+'.descriptions.'+mode,'обязательное описание 1–1500 символов');
  familyCheck(s.title,entry.path+'.title',add);familyCheck(s.descriptions?.family,entry.path+'.descriptions.family',add);
  if(!isObj(s.classic)||typeof s.classic.duration!=='string'||!/[0-9]+.*[0-9]+/.test(s.classic.duration)||!Number.isInteger(s.classic.riskGroup)||s.classic.riskGroup<0||s.classic.riskGroup>2||!['family','adult'].every(mode=>Array.isArray(s.classic.secretRooms?.[mode])&&s.classic.secretRooms[mode].every(clean)))add(entry.path+'.classic','неверные данные классического режима');
  const story={id:s.id,title:s.title,shelters:[],events:take(s.events,entry.path+'.events'),finales:take(s.finales,entry.path+'.finales')},topology=take(s.topology,entry.path+'.topology');
  if(!Array.isArray(story.events)||!story.events.length||!Array.isArray(story.finales)||!story.finales.length)add(entry.path,'непустые события и финалы обязательны');
  const shelterIds=new Set();
  for(const x of s.shelters){if(!onlyFields(x,['id','path'],entry.path+'.shelters',add)||!safeID(x.id)||(shelterIds.has(x.id)||allShelters.has(x.id))){add(entry.path+'.shelters','неверный/повторный ID');continue;}shelterIds.add(x.id);allShelters.add(x.id);const h=take(x.path,entry.path+'.shelters');if(!isObj(h)||h.id!==x.id||!h.rooms?.length||!h.secretRooms?.length){add(x.path,'нет помещения/секретного сектора');continue;}story.shelters.push(h);}
  if(!isObj(topology)||!isObj(topology.shelters)||Object.keys(topology.shelters).length!==story.shelters.length||story.shelters.some(h=>!own(topology.shelters,h.id)))add(s.topology,'карта обязательна для каждого убежища');
  try{storyShapes(story,normalized.universal,entry.path,add);const def=compileStory(story,normalized.universal,topology);graphTags(story,normalized.universal,add,entry.path);for(const h of def.shelters){const state=createStory(def,{seed:1,shelterId:h.id});if(!eligibleEvents(def,state,'early').length&&!eligibleEvents(def,state,'mid').length)add(entry.path,'нет начальных событий для '+h.id);if(!finishStory(def,state).finale)add(entry.path,'нет финала для '+h.id);}}catch(e){add(entry.path,'граф истории: '+e.message);}
  // All shared story passages are used in both modes. Adult-specific intro is
  // separate. Validate only human-visible text, never identifiers or tags.
  scanFamily(story,entry.path,add);
  (s.classic?.secretRooms?.family??[]).forEach?.((x,i)=>familyCheck(x,entry.path+'.classic.secretRooms.family['+i+']',add));normalized.catastrophes.push({scenario:s,story,topology});
 }
 for(const [section,path] of [['art',m.art],['avatars',m.avatars]]){
  const index=take(path,'manifest.json.'+section);if(!isObj(index)||index.format!=='shlyuz-catalog-section'||index.version!==1||index.section!==section||!Array.isArray(index.records)){add(path??section,'неверный индекс раздела');continue;}
  for(const record of index.records){if(!isObj(record)||!safeID(record.id)){add(path,'неверная ссылка на запись');continue;}const x=take(record.file,path);if(x){if(x.id!==record.id)add(record.file,'ID не совпадает с индексом');normalized[section].push(x);}}
 }
 for(const section of ['narrator','specialCards','audio','rules','specialTemplates']){
  const index=m[section];if(!isObj(index)||!Array.isArray(index.files)||!index.files.length){add('manifest.json.'+section,'непустой раздел обязателен');continue;}
  for(const path of index.files){const x=take(path,section);if(x)normalized[section].push({path,value:x});}
 }
 if(!errors.length){
  const refs=artReferences(normalized);
  for(const category of normalized.categories)for(const card of category.cards)if(card.illustration){
   refs.push({id:card.illustration,path:'cards/'+category.categoryId+'/'+card.id+'.illustration',kinds:['prop','symbol']});
   if(category.categoryId==='biology'){
    const art=normalized.art.find(a=>a.id===card.illustration),component=art?.source==='custom'?art.spec?.componentId:art?.componentId;
    if(component!==(card.details.sex==='male'?'biology-m':'biology-f'))add('cards/'+category.categoryId+'/'+card.id+'.illustration','биология использует только знак М/Ж');
   }
  }
  for(const e of validateArtCatalog({art:normalized.art,avatars:normalized.avatars,references:refs}).errors)add(e.path,e.message);
 }
 if(!errors.length)for(const validate of [validateNarrationFiles,validateSpecialCardFiles,validateAudioFiles,validateRulesFiles,validateSpecialTemplatesFiles])for(const error of validate(files,m))add(error.path,error.message);
 const abilityFile=normalized.specialCards.find(x=>x.value?.kind==='abilities')?.value;
 const templates=normalized.specialTemplates.find(x=>x.value?.format==='shlyuz-special-templates')?.value,generated=templates?.mode==='generated';
 if(!errors.length&&abilityFile?.mode==='enabled'&&Array.isArray(abilityFile.records))for(const audience of ['family','adult']){
  let eligible;
  try{eligible=new Set(generated?Object.keys(generatedSpecialAbilities(templates,{audience,legacyRecords:abilityFile.records,storyMode:false})):abilityKinds);}
  catch(err){add('special-cards/templates.json',err.message);continue;}
  const reserveSizes=normalized.categories.filter(c=>c.categoryId!=='profession'&&(!generated||!['biology','health'].includes(c.categoryId))).map(c=>Math.max(0,choose(c.cards.filter(isObj),audience).length-16));
  const enabled=abilityFile.records.filter(x=>eligible.has(x?.effectId)&&x?.enabled===true&&(x.audience==='both'||x.audience===audience));
  const hasBoost=enabled.some(x=>["doubleVote","boostOther"].includes(x.effectId));
  const usable=enabled.filter(x=>{
   if(!hasBoost&&["cancelBoost","banBoost"].includes(x.effectId))return false;
   const op=x.effect?.kind,scope=x.effect?.scope;
   if(op==='discover')return false; // narrative uses a separate collective secret mechanism
   if(op==='reroll'||op==='reserve'){
    const positive=reserveSizes.filter(n=>n>0).length,double=reserveSizes.some(n=>n>=2);
    if(!positive||(['selfPair','otherPair'].includes(scope)&&positive<2)||(scope==='selfAll'&&positive<3)||(['mutualExact','categoryAll','categoryReservePair'].includes(scope)&&!double))return false;
   }
   return true;
  });
  if(new Set(usable.map(x=>x.effectId)).size<32)add('special-cards/abilities.json','для партии на 16 человек в сюжетном режиме нужно минимум 32 применимые спецкарты: '+audience);
 }
 for(const path of paths)if(!used.has(path))add(path,'файл не указан в манифесте, удалите или добавьте ссылку');
 if(errors.length)return {valid:false,errors};
 return {valid:true,errors:[],catalog:normalized};
}
export function compileStudioPack(pack){const result=validateStudioPack(pack);if(!result.valid)throw Error(result.errors.map(x=>x.path+': '+x.message).join('\n'));const c=result.catalog;return canonical({cards:c.categories,scenarios:c.catastrophes.map(x=>x.scenario),stories:c.catastrophes.map(x=>x.story),universal:c.universal,topology:{version:1,shelters:Object.assign({},...c.catastrophes.map(x=>x.topology.shelters))},extras:Object.fromEntries(['art','avatars','narrator','specialCards','audio','rules','specialTemplates'].map(k=>[k,c[k]]))});}
