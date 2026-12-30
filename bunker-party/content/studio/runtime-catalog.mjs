import {abilityKinds} from '../../ability-catalog.ts';
import {generatedSpecialAbilities} from './special-template-validator.mjs';
/** Server-only adapter for a previously validated compiled studio catalogue.
 * Never expose the compiled object itself to LAN clients or accept it in actions. */
import {compileStory} from '../../story-design/engine.mjs';
import {scenario} from '../../scenario.mjs';
import classic from '../../classic.json' with {type:'json'};
import {familyPack,adultPack,scenarioIdsFor} from '../../audience.mjs';
import {ACTIVE_EXTENSION,EMPTY_EXTENSION,publicScenarioCatalog} from '../active-catalog.mjs';
import {studioContentArt,studioContentAvatars} from './runtime-art.mjs';
import {rng,hash} from '../../rules.ts';
import builtinScenarios from '../../sc.json' with {type:'json'};
const classicIds=new Set(builtinScenarios.map(s=>s.id));
const visible=(card,mode)=>card.audience==='both'||card.audience===mode;
export function studioScenarioOptions(studio,storyMode=true){
 return studio.scenarios.filter(s=>storyMode||classicIds.has(s.id)).map(s=>s.id);
}
export function studioPublicScenarioCatalog(studio,storyMode=true){
 const ids=new Set(studioScenarioOptions(studio,storyMode));
 return Object.fromEntries(studio.scenarios.filter(s=>ids.has(s.id)).map(s=>[s.id,{title:s.title,mood:s.mood,...(s.scene?{art:s.scene}:{})}]));
}
export function studioSelectedScenario(studio,scenarioId,storyMode=true,random){
 const choices=studioScenarioOptions(studio,storyMode);
 if(!choices.length)throw Error('Для этого каталога включите сюжетный режим: нет классических катастроф.');
 if(scenarioId!==undefined&&scenarioId!==null&&!choices.includes(scenarioId)){
  if(studio.scenarios.some(s=>s.id===scenarioId)&&!storyMode)throw Error('Эта авторская катастрофа доступна только в сюжетном режиме.');
  throw Error('Катастрофа отсутствует в активном каталоге.');
 }
 const id=scenarioId??choices[Math.floor(random()*choices.length)];
 return studio.scenarios.find(s=>s.id===id);
}
export function studioGamePack(studio,mode,scenario){
 return {schema:'rubox-bunker-pack',version:1,title:'Шлюз — редактируемый каталог',scenarios:[scenario],categories:studio.cards.map(c=>({id:c.categoryId,title:c.title,cards:c.cards.filter(card=>visible(card,mode)).map(({audience,...card})=>structuredClone(card))}))};
}
// A local cache only keyed by immutable compiled studio object, never by global
// scenario ID. Different rooms/catalogs may reuse the same public ID safely.
const definitionsByStudio=new WeakMap();
export function studioStoryDefinition(studio,id){
 let definitions=definitionsByStudio.get(studio);
 if(!definitions){definitions=new Map();definitionsByStudio.set(studio,definitions);}
 if(!definitions.has(id)){
  const story=studio.stories.find(s=>s.id===id);if(!story)throw Error('Для выбранной катастрофы не найден сюжет.');
  const topology={version:1,shelters:Object.fromEntries(story.shelters.map(s=>[s.id,studio.topology.shelters[s.id]]))};
  definitions.set(id,compileStory(story,studio.universal,topology));
 }
 return definitions.get(id);
}
export function studioSpecialProfile(studio,audience,requested='mixed',options={}){
 const sections=studio.extras.specialCards;
 const abilities=sections.find(x=>x.value.kind==='abilities').value,goals=sections.find(x=>x.value.kind==='goals').value;
 const abilityRecords=abilities.records.filter(x=>x.enabled&&visible(x,audience));
 const goalRecords=goals.records.filter(x=>x.enabled&&visible(x,audience));
 const specialMode=requested==='off'||abilities.mode==='off'?'off':requested==='mixed'&&goals.mode==='mixed'?'mixed':'abilities';
 const templates=studio.extras.specialTemplates?.find(x=>x.value.format==='shlyuz-special-templates')?.value;
 const generated=templates?.mode==='generated'&&specialMode!=='off';
 const pool=generated?generatedSpecialAbilities(templates,{audience,legacyRecords:abilityRecords,...options}):Object.fromEntries(abilityRecords.filter(x=>abilityKinds.includes(x.effectId)).map(x=>[x.effectId,{title:x.title,description:x.description,text:x.effectText}]));
 return {specialMode,abilities:pool,
 goals:Object.fromEntries(goalRecords.map(x=>[x.effectId,{title:x.title,descriptionTemplate:x.descriptionTemplate}]))};
}

/** Single public catalog boundary; no authoring records, private cards or
 * future story content are projected into a room. */
export function sessionCatalogView({studio,extension=ACTIVE_EXTENSION,config}){
 const contentArt=studioContentArt(config.audience,studio,extension),contentAvatars=studioContentAvatars(studio,extension);
 return {
  scenarioOptions:studio?studioScenarioOptions(studio,config.storyMode):scenarioIdsFor(config.audience,extension),
  scenarioCatalog:studio?studioPublicScenarioCatalog(studio,config.storyMode):publicScenarioCatalog(config.audience,extension),
  ...(contentArt?{contentArt}:{}),...(contentAvatars?{contentAvatars}:{})
 };
}
/** Resolve the selected content profile before the rules engine deals any
 * cards. Both legacy extension fallback and canonical studio selection share
 * this boundary; Session only supplies roster/settings and owns transitions. */
export function prepareSessionContent({studio,extension=ACTIVE_EXTENSION,config,players,seed,scenarioId,randomSource}){
 if(studio){
  const selected=studioSelectedScenario(studio,scenarioId,config.storyMode,randomSource??rng(hash("studio-scenario:"+seed)));
  const studioSpecial=studioSpecialProfile(studio,config.audience,config.specialMode,{storyMode:config.storyMode===true,secret:config.secret!==false,seed:typeof seed==='number'?seed>>>0:hash(String(seed))});
  if(config.storyMode){
   const storyDefinition=studioStoryDefinition(studio,selected.id);
   const cat={id:selected.id,title:selected.title,description:selected.descriptions[config.audience],mood:selected.mood,shelter:"Убежище",threat:"Последнее испытание"};
   return {pack:studioGamePack(studio,config.audience,cat),scenarioId:cat.id,stages:[],studioCards:true,storyDefinition,studioSpecial};
  }
  const {scenario:cat,stages,stageDetails}=scenario(players,seed,selected.id,config,EMPTY_EXTENSION,selected);
  return {pack:studioGamePack(studio,config.audience,cat),scenarioId:cat.id,stages,stageDetails,studioCards:true,studioSpecial};
 }
 const {scenario:cat,stages,stageDetails}=scenario(players,seed,scenarioId,config,extension);
 const pack=config.audience==="family"?familyPack(classic,extension):adultPack(classic,extension);
 return {pack:{...pack,scenarios:[cat]},scenarioId:cat.id,stages,stageDetails};
}
