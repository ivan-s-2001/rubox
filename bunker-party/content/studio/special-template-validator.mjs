import {abilityMeta} from '../../ability-catalog.ts';
import trusted from './special-template-contract.json' with {type:'json'};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canon=x=>Array.isArray(x)?x.map(canon):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const same=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const fail=(errors,path,message)=>errors.push({path,message});
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,80}$/.test(s);
function listCount(doc){return (doc.templates??[]).reduce((n,t)=>n+(Array.isArray(t?.selectors)?t.selectors.length:0)*(Array.isArray(t?.parameterSets)?t.parameterSets.length:0),0);}
export function validateTemplates(doc,{verifiedEffects=VERIFIED_NEW_TEMPLATE_EFFECTS}={}){
 const errors=[];
 if(!obj(doc)||doc.format!=='shlyuz-special-templates'||doc.version!==1||!['draft','generated'].includes(doc.mode)||!Array.isArray(doc.templates))return [{path:'special-cards/templates.json',message:'Ожидается версия один, mode=draft или generated, массив шаблонов'}];
 if(Object.keys(doc).some(k=>!['format','version','mode','templates'].includes(k)))fail(errors,'special-cards/templates.json','Неизвестное поле');
 const all=new Set();
 for(const [i,t] of doc.templates.entries()){
  const p='special-cards/templates.json.templates['+i+']';
  const base=obj(t)&&trusted.templates.find(x=>x.id===t.id);
  if(!base||all.has(t.id)){fail(errors,p+'.id','Неизвестный или повторный механический шаблон');continue;}all.add(t.id);
  const immutable=['id','domain','operation','timing','preconditions'];
  const validStatus=t.status===base.status||doc.mode==='draft'&&['planned','partial'].includes(t.status);
  if(Object.keys(t).some(k=>![...immutable,'status','selectors','parameterSets'].includes(k))||!validStatus||immutable.some(k=>!same(t[k],base[k])))fail(errors,p,'Механика, время и предпосылки утверждены движком и неизменяемы');
  for(const field of ['selectors','parameterSets']){
   const seen=new Set(),rows=t[field];
   if(!Array.isArray(rows)||!rows.length){fail(errors,p+'.'+field,'Нужен непустой список утверждённых вариантов');continue;}
   for(const [j,row] of rows.entries()){
    if(!obj(row)||!idOk(row.id)||seen.has(row.id)||!base[field].some(x=>same(x,row)))fail(errors,p+'.'+field+'['+j+']','Неизвестный/изменённый параметр либо повтор');
    else seen.add(row.id);
   }
  }
 }
 if(all.size!==14)fail(errors,'special-cards/templates.json.templates','Сохраняются четырнадцать базовых шаблонов; избирательно удаляйте их варианты');
 if(listCount(doc)<40)fail(errors,'special-cards/templates.json.templates','Для полного проекта оставьте не менее сорока различных сочетаний');
 if(doc.mode==='generated'){
  if(!verifiedEffects.length)fail(errors,'special-cards/templates.json.mode','Новые механики ещё не прошли проверку; используйте режим эскиза.');
  if(!errors.length){
   const available=doc.templates.filter(t=>!storyOnlyTemplate(t.id)).flatMap(t=>t.selectors.flatMap(s=>t.parameterSets.filter(p=>s.legacyEffectId||verifiedEffects.includes(effectIdFor(t,s,p)))));
   if(available.length<32)fail(errors,'special-cards/templates.json.templates','В классической партии требуется не менее тридцати двух проверенных вариантов');
  }
 }
 return errors;
}
export function validateSpecialTemplatesFiles(files,manifest){
 const map=files instanceof Map?files:new Map(Object.entries(files??{})),m=manifest?.specialTemplates??manifest;
 if(m?.format!=='shlyuz-special-templates'||!same(m.files,['special-cards/templates.json']))return [{path:'manifest.specialTemplates',message:'Неверный список механических шаблонов'}];
 return validateTemplates(map.get('special-cards/templates.json'));
}
const resourceName={food:'продовольствия',water:'воды',power:'питания',communications:'связи'};
const target=(s)=>s.target==='self'?'свою':s.target==='other'?'одного выбранного участника':'группы';
function plannedCopy(t,s,p){
 const v=p.values,who=target(s);
 switch(t.id){
  case 'heal':return {title:v.condition==='injury'?'Перевязочная':'Медпункт',description:'Излечить '+(v.condition==='injury'?'травму':'заболевание')+' '+(s.target==='self'?'своего персонажа':'выбранного персонажа')+', только если соответствующая карта здоровья уже открыта. Новое заболевание не появляется.',effectText:'Открытая карта здоровья обновлена.'};
  case 'remove-phobia':return {title:'Преодоление страха',description:'Снять одну уже открытую фобию '+(s.target==='self'?'своего персонажа':'выбранного персонажа')+'. Карта сохраняется как нейтральная запись; ничего не раскрывается принудительно.',effectText:'Открытая фобия снята.'};
  case 'take-baggage':return {title:s.selection==='random'?'Случайная находка':'Передача багажа',description:'Получить один подходящий открытый предмет другого участника '+(s.selection==='random'?'по случайному выбору из допустимых владельцев.':'по выбору владельца.')+' Предмет не копируется и не может быть уже израсходован.',effectText:'Открытый предмет передан; второй экземпляр не создаётся.'};
  case 'remove-vote':return {title:'Отведённый бюллетень',description:'Выбранный живой участник пропускает ближайшее обычное голосование, если оно ещё не началось и сохраняется допустимый выбор.',effectText:'Одна ближайшая возможность голосовать отведена.'};
  case 'discover-room':return {title:s.selection==='random'?'Неожиданная дверь':'Дополнительный сектор',description:'Открыть для группы '+(s.selection==='random'?'случайный':'выбранный')+' ещё закрытый настоящий сектор убежища, если предусмотрен второй слот. Вместимость не меняется.',effectText:'Раскрыт дополнительный сектор.'};
  case 'change-supplies':return {title:(v.direction==='replenish'?'Пополнение ':'Недостача ')+(resourceName[v.resource]??'запаса'),description:(v.direction==='replenish'?'Восстановить одну условную единицу ':'Потерять одну условную единицу ')+(resourceName[v.resource]??'ресурса')+' только из реально существующего запаса. Нельзя создать новый вид запаса.',effectText:'Доступный запас изменён.'};
  case 'change-equipment':return {title:(v.direction==='repair'?'Ремонт ':'Отказ ')+(resourceName[v.resource]??'оборудования'),description:(v.direction==='repair'?'Вернуть в работу ':'Временно отключить ')+'существующее связанное с '+(resourceName[v.resource]??'ресурсом')+' оборудование. Никаких новых помещений.',effectText:'Доступность оборудования изменена.'};
  case 'grant-special':return {title:'Дополнительное распоряжение',description:'Выдать '+(s.target==='self'?'себе':'выбранному живому участнику')+' одну уникальную спецкарту из доступного резерва. При пустом резерве эффект не применяется.',effectText:'Из резерва выдана дополнительная спецкарта.'};
  case 'cancel-special':return {title:'Отвод распоряжения',description:'Отменить один подтверждённый ещё не применившийся специальный эффект, если это разрешено его типом. Нельзя отменить уже открытые карты или состоявшийся результат.',effectText:'Ожидающий эффект отменён.'};
  default:return {title:'Проектируемый эффект',description:'Требуется подключение утверждённой механики.',effectText:'Эффект ещё не подключён.'};
 }
}
// Every combination maps to one stable registry effect. There is no author
// script, dynamic executable payload, or duplicate alias in a generated deck.
const newEffectIds={
 'heal|self|illness':'healSelfIllness','heal|other|illness':'healOtherIllness',
 'heal|self|injury':'healSelfInjury','heal|other|injury':'healOtherInjury',
 'remove-phobia|self|default':'removePhobiaSelf','remove-phobia|other|default':'removePhobiaOther',
 'take-baggage|other-chosen|default':'stealInventoryChosen','take-baggage|other-random|default':'stealInventoryRandom',
 'remove-vote|other-ban|default':'banVoteOther',
 'discover-room|sector-chosen|default':'discoverRoomChosen','discover-room|sector-random|default':'discoverRoomRandom',
 'change-supplies|existing-stock|replenish-food':'supplyReplenishFood',
 'change-supplies|existing-stock|replenish-water':'supplyReplenishWater',
 'change-supplies|existing-stock|replenish-power':'supplyReplenishPower',
 'change-supplies|existing-stock|lose-food':'supplyLoseFood',
 'change-supplies|existing-stock|lose-water':'supplyLoseWater',
 'change-supplies|existing-stock|lose-power':'supplyLosePower',
 'change-equipment|existing-equipment|repair-power':'repairPower',
 'change-equipment|existing-equipment|repair-water':'repairWater',
 'change-equipment|existing-equipment|repair-communications':'repairCommunications',
 'change-equipment|existing-equipment|break-power':'breakPower',
 'change-equipment|existing-equipment|break-water':'breakWater',
 'change-equipment|existing-equipment|break-communications':'breakCommunications',
 'grant-special|self|default':'grantSpecialSelf','grant-special|other|default':'grantSpecialOther',
 'cancel-special|queued-effect|default':'cancelPendingSpecial'
};
export const newTemplateEffectIds=Object.freeze(Object.values(newEffectIds));
const effectIdFor=(t,s,p)=>s.legacyEffectId??newEffectIds[t.id+'|'+s.id+'|'+p.id]??null;
export const storyOnlyTemplate=(t)=>['discover-room','change-supplies','change-equipment'].includes(t);
// Flip only after real rules/story reducer + browser QA verifies these IDs.
export const VERIFIED_NEW_TEMPLATE_EFFECTS=Object.freeze([...newTemplateEffectIds]);
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;};
export function generateSpecialCards(doc,{seed=1,limit,verifiedEffects=VERIFIED_NEW_TEMPLATE_EFFECTS}={}){
 const errors=validateTemplates(doc,{verifiedEffects});if(errors.length)throw Error(errors.map(x=>x.path+': '+x.message).join('\n'));
 if(!Number.isSafeInteger(seed))throw Error('Неверный seed');
 const groups=doc.templates.map(t=>t.selectors.flatMap(s=>t.parameterSets.map(p=>{
  const id='draft-'+t.id+'-'+s.id+'-'+p.id;
  const legacy=s.legacyEffectId&&abilityMeta[s.legacyEffectId];
  const effectId=effectIdFor(t,s,p),meta=effectId&&abilityMeta[effectId],verified=VERIFIED_NEW_TEMPLATE_EFFECTS.includes(effectId);
  const copy=legacy?{title:legacy.title,description:legacy.description,effectText:legacy.text}:verified&&meta?{title:meta.title,description:meta.description,effectText:meta.text}:plannedCopy(t,s,p);
  return {id,templateId:t.id,selectorId:s.id,parameters:structuredClone(p.values),domain:t.domain,operation:legacy?legacy.op:t.operation,scope:legacy?legacy.scope:s.id,preconditions:[...t.preconditions],timing:t.timing,audience:'both',...copy,spokenTitle:copy.title,spokenDescription:copy.description,spokenEffect:copy.effectText,effectId,legacyEffectId:legacy?s.legacyEffectId:null,implementation:legacy?'legacy-supported':verified?'server-supported':'requires-server-integration'};
 })).sort((a,b)=>hash(seed+'|'+a.id)-hash(seed+'|'+b.id)||a.id.localeCompare(b.id)));
 const total=groups.reduce((n,a)=>n+a.length,0),n=limit??total;
 if(!Number.isInteger(n)||n<14||n>total)throw Error('Неверный объём проекта');
 // Round-robin across fourteen templates ensures a smaller preview still has
 // every mechanical family. Deterministic shuffle inside each family.
 const ordered=[];for(let i=0;ordered.length<total;i++)for(const g of groups)if(g[i])ordered.push(g[i]);
 return ordered.slice(0,n);
}

/** Runtime deck composition is separate from preview. All author records (legacy and new)
 * restrict/copy their matching generated effect; only verified new IDs pass.
 * Throws rather than silently dealing a short or unsupported deck. */
export function generatedSpecialAbilities(doc,{audience,legacyRecords=[],storyMode=false,secret=true,seed=1,verifiedEffects=VERIFIED_NEW_TEMPLATE_EFFECTS}={}){
 if(!['family','adult'].includes(audience))throw Error('Неверный режим спецкарт');
 if(doc.mode!=='generated')throw Error('Генератор спецкарт пока в режиме эскиза');
 const verified=new Set(verifiedEffects),out={};
 if(!verified.size)throw Error('Новые механики ещё не прошли проверку; используйте режим эскиза.');
 const legacyById=new Map(legacyRecords.filter(r=>r.enabled&&(r.audience===audience||r.audience==='both')).map(r=>[r.effectId,r]));
 for(const c of generateSpecialCards(doc,{seed,verifiedEffects})){
  if(!c.effectId||Object.hasOwn(out,c.effectId)||storyOnlyTemplate(c.templateId)&&!storyMode||c.templateId==='discover-room'&&!secret)continue;
  const meta=abilityMeta[c.effectId];
  if(!meta)continue;
  if(!c.legacyEffectId&&!verified.has(c.effectId))continue;
  const record=legacyById.get(c.effectId);if(!record)continue;
  out[c.effectId]={title:record.title,description:record.description,text:record.effectText};
 }
 if(Object.keys(out).length<32)throw Error('Генератор: меньше тридцати двух доступных различных спецкарт; восстановите варианты или отключите спецкарты.');
 return out;
}
