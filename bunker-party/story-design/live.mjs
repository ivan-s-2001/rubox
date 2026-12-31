import {abilityMeta} from "../ability-catalog.ts";
import {compileStory,createStory,publicStoryView,offerEvent,eligibleEvents,openSecret,storyResourceOptions,storyResourcePossible,applyStoryResource,resolveEvent,offerContribution,finishStory} from './engine.mjs';
import s05 from './story-05.json' with {type:'json'};
import s13 from './story-13.json' with {type:'json'};
import s23 from './story-23.json' with {type:'json'};
import s26 from './story-26.json' with {type:'json'};
import s28 from './story-28.json' with {type:'json'};
import universal from './story-universal.json' with {type:'json'};
import topology from './topology.json' with {type:'json'};
import cardCapabilities from './card-capabilities.json' with {type:'json'};
const permittedTags=new Set(['repair','cultivation','food','routes','communications','planning','medical','materials','power','water']);
const contributionCategories=new Set(['profession','hobby','skill','inventory']);
export function storyCardTags(card,fromStudio=false){
 if(!contributionCategories.has(card.categoryId))return [];
 if(fromStudio)return [...new Set((card.relatedTags??[]).filter(t=>permittedTags.has(t)))];
 const id=String(card.id).split(':').at(-1),reviewed=Object.hasOwn(cardCapabilities.cards,id)?cardCapabilities.cards[id]:null;
 if(reviewed)return reviewed.text===card.text?reviewed.tags.filter(t=>permittedTags.has(t)):[];
 return [...new Set((card.relatedTags??[]).filter(t=>permittedTags.has(t)))];
}

const definitions=new Map([s05,s13,s23,s26,s28].map(s=>[s.id,compileStory(s,universal,topology)]));
export const supportsStory=id=>definitions.has(id);
const def=story=>story.definition??definitions.get(story.state.storyId);
function firstEventStage(story){
 if(!story.state.secretOpened)return 'early';
 const d=def(story),eligible=eligibleEvents(d,story.state,'mid'),secrets=d.shelters.find(s=>s.id===story.state.shelterId)?.secretRooms.filter(r=>(story.state.secretFindings??[{id:story.state.secretRoomId}]).some(x=>x.id===r.id))??[];
 const relevant=eligible.some(e=>!e.universal&&e.requires.some(t=>secrets.some(r=>r.tags.includes(t))));
 // Most secret-dependent eligible paths reach the mid-stage branch, but not
 // every run: the original early incident is still possible.
 const draw=(Math.imul(story.state.seed^0x9e3779b9,2654435761)>>>0)%3;
 return eligible.some(e=>!e.universal)&&(relevant?draw!==0:draw===0)?'mid':'early';
}

export function createLiveStory(id,seed,{secret=true,definition:authored}={}){
 const definition=authored??definitions.get(id);if(!definition)return null;
 if(definition.id!==id)throw Error('Каталог сюжета не соответствует выбранной катастрофе.');
 return {state:createStory(definition,{seed,maxEvents:2,resources:true}),...(authored?{definition:authored}:{}),secret,handledRounds:[],ballot:null,result:null};
}
export function storyWorld(story){return publicStoryView(def(story),story.state);}
export function setupStoryScenario(cat,population,story){
 const w=storyWorld(story),rooms=w.rooms.filter(r=>r.status!=='locked');
 return {...cat,shelter:w.shelterTitle+' · '+Math.floor(population/2)+' '+(Math.floor(population/2)<5?'места':'мест'),
 shelterDescription:'Открытые помещения: '+rooms.map(r=>r.title).join(', ')+'.'+(story.secret&&w.rooms.some(r=>r.status==='locked')?' Есть закрытые секторы, содержимое неизвестно.':''),
 threat:'Последнее испытание',finalChallenge:'Как обе группы справятся с условиями? Назовите конкретный план.'};
}
export function prepareStoryBallot(story,round){
 if(!story||story.handledRounds.includes(round))return false;
 const w=storyWorld(story);let kind,id,options;
 if(round===1&&story.secret&&!w.secretOpened&&w.rooms.some(r=>r.selectable)){
  kind='secret';id='secret';options=w.rooms.filter(r=>r.selectable).map(r=>({id:r.id,label:r.title,enabled:true}));
 }else if(round===2||round===4){
  story.state=offerEvent(def(story),story.state,round===2?firstEventStage(story):'late');
  const pending=storyWorld(story).pending;kind='event';id=pending.id;options=pending.options;
 }else return false;
 story.handledRounds.push(round);story.result=null;
 story.ballot={kind,id,options,choices:{}};
 return true;
}
// Only cards which have already been disclosed by their current active owner
// are eligible. No hidden hand or client-supplied descriptions enter the engine.
export function storyContributionOptions(story,publicView,actorId){
 if(!story?.ballot||story.ballot.kind!=='event'||story.state.pending?.contribution)return [];
 const event=def(story).events.find(e=>e.id===story.ballot.id);
 if(!event)return [];
 const p=publicView.players.find(p=>p.id===actorId&&p.alive===true);if(!p)return [];
 return event.options.flatMap((option,index)=>{
  if(!option.contribution||story.ballot.options[index]?.enabled)return [];
  return p.revealed.flatMap(card=>{
   try{
    offerContribution(def(story),story.state,{eventId:event.id,optionIndex:index,actorId,cardRef:{playerId:actorId,cardId:card.id},publicView});
    return [{optionId:option.id,cardId:card.id,label:card.text}];
   }catch{return [];}
  });
 });
}
export function storyOffer(story,publicView,actorId,optionId,cardId){
 if(!storyContributionOptions(story,publicView,actorId).some(o=>o.optionId===optionId&&o.cardId===cardId))throw Error('Эта открытая карта сейчас не подходит для вклада.');
 const optionIndex=story.ballot.options.findIndex(o=>o.id===optionId);
 story.state=offerContribution(def(story),story.state,{eventId:story.ballot.id,optionIndex,actorId,cardRef:{playerId:actorId,cardId},publicView});
 story.ballot.options=storyWorld(story).pending.options;
}
export function storyCast(story,actorId,targetId){
 const b=story.ballot;
 if(!b||Object.hasOwn(b.choices,actorId)||!b.options.some(o=>o.id===targetId&&o.enabled))throw Error('Выберите доступное решение. Повторный голос не принимается.');
 b.choices[actorId]=targetId;
}
export function storyResolve(story,round,hash,publicView){
 const b=story.ballot;
 if(!b)throw Error('Нет голосования по истории');
 const available=b.options.filter(o=>o.enabled),counts=Object.fromEntries(b.options.map(o=>[o.id,0]));
 for(const id of Object.values(b.choices))counts[id]++;
 const n=Object.keys(b.choices).length,max=Math.max(...available.map(o=>counts[o.id])),tied=available.filter(o=>counts[o.id]===max);
 const selected=n?tied[hash(story.state.seed+'|'+b.id+'|'+round)%tied.length]:available[0];
 let consequence;
 if(b.kind==='secret'){
  const slot=storyWorld(story).rooms.find(r=>r.id===selected.id).slot;
  story.state=openSecret(def(story),story.state,slot);
  const discovered=storyWorld(story).rooms.find(r=>r.secret&&r.slot===slot);
  consequence=discovered.title+'. '+discovered.description;
 }else{
  story.state=resolveEvent(def(story),story.state,b.id,b.options.findIndex(o=>o.id===selected.id),{publicView});
  consequence=story.state.decisions.at(-1).consequence;
 }
 const method=!n?'abstained':tied.length>1?'tie':'majority';
 story.result={kind:b.kind,id:b.id,optionId:selected.id,label:selected.label,consequence,counts,method,round,options:structuredClone(b.options),
 rationale:method==='abstained'?'Никто не проголосовал: выбран первый доступный вариант.':method==='tie'?'Голоса разделились поровну: сработала заранее установленная жеребьёвка.':'За этот вариант подано больше голосов, чем за остальные.'};
 story.ballot=null;
}
export function finishLiveStory(story){
 if(!story.state.finale)story.state=finishStory(def(story),story.state);
 return storyWorld(story).finale;
}
export function projectStory(story,eligibleIds){
 if(!story)return null;
 const w=storyWorld(story),b=story.ballot;
 return {...w,spentInventory:[...story.state.spentInventory],rooms:story.secret?w.rooms:w.rooms.filter(r=>r.status!=='locked'),ballot:b?{kind:b.kind,id:b.id,options:structuredClone(b.options),submitted:Object.keys(b.choices).length,eligible:eligibleIds.length,submittedIds:eligibleIds.filter(id=>Object.hasOwn(b.choices,id))}:null,result:story.result?structuredClone(story.result):null};
}

const STORY_OPERATIONS=new Set(['discoverSecret','supplies','roomRepair','roomBreak']);
function storySpecialSpec(kind){
 const spec=Object.hasOwn(abilityMeta,kind)?abilityMeta[kind]:null;
 return spec&&STORY_OPERATIONS.has(spec.op)?{op:spec.op,...spec.params}:null;
}
export function storySpecialPossible(story,kind){
 const spec=storySpecialSpec(kind);
 return !!(story&&spec&&storyResourcePossible(def(story),story.state,spec.op,{...spec,includeSecrets:story.secret===true}));
}
export function storySpecialOptions(story,kind){
 const spec=storySpecialSpec(kind);
 if(!story||!spec||story.ballot||story.state.pending||story.state.finale||spec.op==='discoverSecret'&&!story.secret)return [];
 return storyResourceOptions(def(story),story.state,spec.op,spec);
}
export function applyStorySpecial(story,kind,cardId){
 const spec=storySpecialSpec(kind);
 if(!spec||!storySpecialOptions(story,kind).some(option=>option.cardId===cardId))throw Error('Сектор или ресурс сейчас недоступен. Спецкарта не потрачена.');
 const {state,event}=applyStoryResource(def(story),story.state,spec.op,spec,cardId);
 story.state=state;
 return event;
}
