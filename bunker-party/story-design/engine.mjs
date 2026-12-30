// Proposed deterministic story state. This module has no network, timers,
// rendering, voting or elimination logic. All decisions are explicit.
const STAGES=Object.freeze(['early','mid','late']);
const own=(o,k)=>Object.hasOwn(o,k);
const arr=x=>Array.isArray(x)?x:[];
const fail=m=>{throw Error(m)};
const only=(v,what)=>typeof v==='string'&&v.trim()?v:fail('Отсутствует '+what);
const uniq=a=>[...new Set(a)];
const sorted=a=>uniq(a).sort();
const clone=x=>structuredClone(x);
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))freeze(v);}return x}
const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const pick=(items,seed,scope)=>[...items].sort((a,b)=>a.id.localeCompare(b.id))[hash(seed+'|'+scope)%items.length];
const listTags=(a,ctx)=>{if(!Array.isArray(a)||a.some(t=>typeof t!=='string'||!/^[a-z0-9][a-z0-9_-]*$/.test(t))||uniq(a).length!==a.length)fail('Неверные теги: '+ctx);return [...a]};

// Explicit semantic aliases: capability only exists if a concrete listed
// raw tag, or all tags in one listed combination, really exist. Do not equate
// generic supplies with an equipped room. Source tags themselves are preserved.
export const CAPABILITY_SOURCES=freeze({
 access:[['access-hatch'],['service-tunnel'],['service_tunnel'],['loading-tunnel'],['service-duct'],['evacuation-exit'],['c13-high-passage'],['c13-dry-corridor'],['c13-stairwell'],['access']],
 water:[['water-stock'],['water-filter'],['pump-room'],['water_tank'],['backup_water'],['c05-water-tanks'],['c05-filter'],['c05-deep-well'],['c13-water-tanks'],['c13-desalination'],['water']],
 'water-filtration':[['water-filter'],['water-filtration'],['water_filter'],['c05-filter'],['c13-desalination']],
 food:[['food-stock'],['food_storage'],['cold-store'],['c05-grow-room'],['c05-grain-store'],['c13-sealed-store'],['food']],
 energy:[['power-reserve'],['backup_generator','diesel_reserve'],['c05-battery-bank'],['c13-power-reserve'],['c13-battery-bank'],['energy']],
 medical:[['medical-room'],['medical-stock'],['medical']],
 monitoring:[['lookout'],['c05-weather-archive'],['c13-seismograph'],['c13-beacon-observatory'],['monitoring']],
 storage:[['seedbank'],['cold-store'],['supply-room'],['stored_parts'],['seed_bank'],['food_storage'],['c05-grain-store'],['c05-seed-bank'],['c13-sealed-store'],['c13-high-store'],['storage']],
 ventilation:[['air-filter'],['ventilation']],
 communications:[['radio-mast'],['radio-room'],['radio_station'],['c05-radio-room'],['c05-manual-radio'],['c13-signal-room'],['c13-radio-kit'],['communications']],
 workshop:[['workshop'],['repair_bay'],['maintenance_bench'],['c05-repair-bench']]
});
const NAMED_ROOMS=freeze({
 'Ремонтный цех':'repair_bay','Склад запчастей':'stored_parts','Служебный тоннель':'service_tunnel','Генераторная':'backup_generator',
 'Теплица':'warm_greenhouse','Семенной фонд':'seed_bank','Водонакопитель':'water_tank','Склад продуктов':'food_storage',
 'Радиорубка':'radio_station','Диспетчерский архив':'dispatch_archive','Зал путевых схем':'route_board','Мастерская связи':'maintenance_bench',
});
// The universal water-filter incident requires an actual filter, not simply
// a canister of drinking water. Extra condition protects the authored copy.
const UNIVERSAL_EXTRA_REQUIREMENTS=freeze({'u-filter-decline':['water-filtration']});
export function capabilityTags(raw){const tags=new Set(raw);return Object.keys(CAPABILITY_SOURCES).filter(key=>CAPABILITY_SOURCES[key].some(set=>set.every(t=>tags.has(t))));}
const STOCK_TAGS=new Set(['stock-food','stock-water','stock-power']);
// Stock is stored even when equipment is broken, but a stock requirement is
// satisfied only if the corresponding real source is usable. Phantom stock
// tags from author effects (or unsupported old data) are never eligible.
const allTags=s=>new Set([...s.tags.filter(tag=>!STOCK_TAGS.has(tag)||(s.supplies??[]).some(row=>row.stockTag===tag&&row.amount>0&&(row.requiredTags??[row.availableTag]).every(t=>s.tags.includes(t)))),...capabilityTags(s.tags)]);
function matches(e,s){const tags=allTags(s);return (!e.shelterIds.length||e.shelterIds.includes(s.shelterId))&&e.requires.every(t=>tags.has(t))&&!e.excludes.some(t=>tags.has(t));}
function distinct(items,ctx){if(uniq(items.map(x=>x.id)).length!==items.length)fail('Повтор идентификатора: '+ctx);}
function normalizeRooms(s){
 return arr(s.rooms).map(room=>{
  if(typeof room==='string'){
   const tag=NAMED_ROOMS[room];if(!tag||!s.initialTags.includes(tag))fail('Нет явного тега для комнаты '+room+' / '+s.id);
   return {id:tag,title:room,description:'',availabilityTag:tag};
  }
  const id=only(room?.id,'room.id'),title=only(room.title,'room.title');
  const tag=room.availabilityTag??id;
  // The explicitly described room exists, even if a separate resource is
  // consumed. A tag declared for it may mark the room as unavailable.
  return {id,title,description:typeof room.description==='string'?room.description:'',availabilityTag:s.initialTags.includes(tag)?tag:null};
 });
}
const CONTRIBUTION_CATEGORIES=freeze(['profession','hobby','skill','inventory']);
function normContribution(c,ctx){
 if(c===undefined)return null;
 if(!c||typeof c!=='object')fail('Некорректный вклад '+ctx);
 const cardTags=listTags(c.cardTags??[],ctx+' cardTags');
 const resourceTags=listTags(c.resourceTags??[],ctx+' resourceTags');
 const categories=arr(c.categories);
 if(!cardTags.length||!categories.length||categories.some(x=>!CONTRIBUTION_CATEGORIES.includes(x))||uniq(categories).length!==categories.length)fail('Некорректные категории вклада '+ctx);
 if(c.consumeInventory!==undefined&&typeof c.consumeInventory!=='boolean')fail('Некорректное расходование '+ctx);
 return {cardTags,resourceTags,categories,consumeInventory:c.consumeInventory===true};
}
function normOption(o,e,i){
 const adds=listTags(o.adds??[],e+' option '+i+' adds'),removes=listTags(o.removes??[],e+' option '+i+' removes');
 if(adds.some(t=>removes.includes(t)))fail('Противоречивый эффект '+e);
 return {id:typeof o.id==='string'&&o.id?o.id:'option-'+(i+1),label:only(o.label,'option.label'),cost:only(o.cost,'option.cost'),consequence:only(o.consequence,'option.consequence'),adds,removes,contribution:normContribution(o.contribution,e+' option '+i)};
}
function normEvent(e,universal=false,final=false){
 const id=only(e?.id,'event.id'),requires=listTags(e.requires??[],id+' requires'),excludes=listTags(e.excludes??[],id+' excludes');
 const extra=universal?UNIVERSAL_EXTRA_REQUIREMENTS[id]??[]:[];
 if(requires.some(t=>excludes.includes(t)))fail('Противоречивые требования '+id);
 const shelterIds=arr(e.shelterIds);if(shelterIds.some(x=>typeof x!=='string'))fail('Неверные убежища '+id);
 const stage=final?'late':e.stage;if(!STAGES.includes(stage))fail('Неверный этап '+id);
 const options=arr(e.options).map((o,i)=>normOption(o,id,i));distinct(options,id);
 if(!final&&![2,3].includes(options.length))fail('Нужны два или три решения '+id);
 if(!final&&options.length===3&&options.filter(o=>!o.contribution).length<2)fail('Два общих решения обязательны '+id);
 if(options.length&&!options.some(o=>!o.contribution))fail('Нужен доступный всем запасной вариант '+id);
 const title=final?(e.title||'Последнее испытание'):only(e.title,'event.title');
 const description=final?(e.question||e.description):e.description;
 return {id,title,description:only(description,'event.description'),stage,shelterIds:[...shelterIds],requires:uniq([...requires,...extra]),excludes,options,universal,final};
}
function normalizeTopology(map,rooms,shelterId){
 if(!map)return null;
 const known=new Map(rooms.map(r=>[r.id,r]));
 const placements=arr(map.rooms).map(p=>{
  const id=only(p.id,'placement.id');
  if(!Number.isInteger(p.x)||!Number.isInteger(p.y)||p.x<0||p.y<0||p.x>20||p.y>20)fail('Неверные координаты '+shelterId);
  if(!known.has(id)){
   if(p.base!==true||typeof p.title!=='string')fail('Комната карты отсутствует в убежище '+id);
   const base={id,title:p.title,description:'Общий жилой сектор.',availabilityTag:null};rooms.push(base);known.set(id,base);
  }
  return {id,x:p.x,y:p.y};
 });
 distinct(placements,shelterId+' layout');
 if(placements.length!==rooms.length||uniq(placements.map(p=>p.x+':'+p.y)).length!==placements.length)fail('Неполная карта или совпавшие координаты '+shelterId);
 if(!known.has(map.entry))fail('Неизвестный вход '+shelterId);
 const links=(rows,dependency)=>arr(rows).map(l=>{
  if(!known.has(l.from)||!known.has(l.to)||l.from===l.to)fail('Неверная связь '+shelterId);
  return {from:l.from,to:l.to,...(dependency?{kind:only(l.kind,'dependency.kind'),description:only(l.description,'dependency.description')}:{})};
 });
 return {entry:map.entry,rooms:placements,passages:links(map.passages,false),dependencies:links(map.dependencies,true)};
}
export function compileStory(catalog,universal={events:[],finales:[]},topology=null){
 if(!catalog||!Array.isArray(catalog.shelters)||!catalog.shelters.length)fail('Нет убежищ');
 const id=only(catalog.id,'story.id'),title=only(catalog.title,'story.title');
 const shelters=catalog.shelters.map(s=>{
  only(s.id,'shelter.id');only(s.title,'shelter.title');
  const initialTags=listTags(s.initialTags??[],s.id+' initialTags');
  const rooms=normalizeRooms({...s,initialTags});
  const layout=normalizeTopology(topology?.shelters?.[s.id],rooms,s.id);
  const secretRooms=arr(s.secretRooms).map(r=>({id:only(r.id,'secret.id'),title:only(r.title,'secret.title'),description:only(r.description,'secret.description'),tags:listTags(r.tags??[],r.id+' secret tags')}));
  distinct([...rooms,...secretRooms],s.id+' rooms');
  return {id:s.id,title:s.title,initialTags,rooms,secretRooms,topology:layout};
 });
 distinct(shelters,'shelters');
 const events=[...arr(catalog.events).map(e=>normEvent(e)),...arr(universal.events).map(e=>normEvent(e,true))];
 const finales=[...arr(catalog.finales).map(e=>normEvent(e,false,true)),...arr(universal.finales).map(e=>normEvent(e,true,true))];
 distinct([...events,...finales],'events & finales');
 for(const e of [...events,...finales])if(e.shelterIds.some(x=>!shelters.some(s=>s.id===x)))fail('Неизвестное убежище '+e.id);
 return freeze({id,title,shelters,events,finales});
}
function check(def,state){
 if(state?.storyId!==def?.id||!def.shelters.some(s=>s.id===state.shelterId))fail('Состояние другой истории');
}
const shelterOf=(def,s)=>def.shelters.find(x=>x.id===s.shelterId);
export function createStory(def,{seed=1,shelterId,maxEvents=2,resources=false}={}){
 if(![2,3].includes(maxEvents))fail('Только два или три крупных события');
 if(!Number.isSafeInteger(seed))fail('Неверный seed');
 const chosen=shelterId===undefined?pick(def.shelters,seed,'shelter'):def.shelters.find(x=>x.id===shelterId);
 if(!chosen)fail('Неизвестное убежище');
 const state={storyId:def.id,shelterId:chosen.id,seed,maxEvents,tags:sorted(chosen.initialTags),secretOpened:false,secretRoomId:null,secretSlot:null,secretFindings:[],pending:null,spentInventory:[],decisions:[],usedStages:[],finale:null,...(resources?{supplies:[]}:{})};
 return freeze(resources?discoverSupplies(def,state):state);
}
function unavailable(state){if(state.finale)fail('История уже завершена');if(state.pending)fail('Сначала завершите предложенное событие');}
// Two distinct generic locked doors, selected once. The seed fixes their
// hidden mapping privately; choosing a different door changes discovered tags.
function secretSlots(def,state){
 const rooms=shelterOf(def,state).secretRooms;
 return [...rooms].sort((a,b)=>hash(state.seed+'|secret|'+state.shelterId+'|'+a.id)-hash(state.seed+'|secret|'+state.shelterId+'|'+b.id)||a.id.localeCompare(b.id)).slice(0,2);
}
// Keep the first-choice fields for existing clients and the whole list for
// genuine additional discovery. No undiscovered identity enters public views.
const findings=state=>state.secretFindings??(state.secretOpened?[{slot:state.secretSlot,id:state.secretRoomId}]:[]);
function openSlot(def,state,slot){
 const slots=secretSlots(def,state);
 if(!Number.isInteger(slot)||slot<0||slot>=slots.length||findings(state).some(r=>r.slot===slot))fail('Неизвестный или уже открытый сектор');
 const secret=slots[slot],first=!state.secretOpened;
 const next={...state,secretOpened:true,secretRoomId:first?secret.id:state.secretRoomId,secretSlot:first?slot:state.secretSlot,
  secretFindings:[...findings(state),{slot,id:secret.id}],tags:sorted([...state.tags,...secret.tags])};
 return freeze(discoverSupplies(def,next));
}
export function openSecret(def,state,slot=0){
 check(def,state);unavailable(state);if(state.secretOpened)fail('Секрет уже открыт');
 return openSlot(def,state,slot);
}
export function openAdditionalSecret(def,state,slot){
 check(def,state);unavailable(state);if(!state.secretOpened)fail('Сначала откройте первый сектор');
 return openSlot(def,state,slot);
}
const RESOURCE_CAPS=Object.freeze({food:{cap:'food',title:'Запас пищи'},water:{cap:'water',title:'Запас воды'},power:{cap:'energy',title:'Резерв энергии'},communications:{cap:'communications',title:'Связь'}});
const roomSupport=(tag,cap,declared)=>CAPABILITY_SOURCES[cap]?.some(group=>group.includes(tag)&&group.every(t=>declared.has(t)))??false;
function storyRoomSpecs(def,state){
 const h=shelterOf(def,state);
 const opened=findings(state).map(x=>h.secretRooms.find(r=>r.id===x.id)).filter(Boolean);
 const declared=new Set([...h.initialTags,...opened.flatMap(r=>r.tags)]);
 return [...h.rooms.map(r=>({id:r.id,title:r.title,tags:r.availabilityTag?[r.availabilityTag]:[],secret:false})),
  ...opened.map(r=>({id:r.id,title:r.title,tags:r.tags,secret:true}))].map(r=>({...r,available:r.tags.every(t=>state.tags.includes(t)),
    support:Object.fromEntries(Object.entries(RESOURCE_CAPS).map(([id,{cap}])=>[id,r.tags.filter(tag=>roomSupport(tag,cap,declared))]))}));
}
function discoverSupplies(def,state){
 if(!state.supplies)return state;
 const supplies=[...state.supplies],tags=[...state.tags];
 for(const id of ['food','water','power']){
  if(supplies.some(r=>r.id===id))continue;
  const room=storyRoomSpecs(def,state).find(r=>r.available&&r.support[id].length&&state.tags.includes(r.support[id][0]));
  if(!room)continue;
  const stockTag='stock-'+id,availableTag=room.support[id][0];
  supplies.push({id,title:RESOURCE_CAPS[id].title,amount:2,max:3,roomId:room.id,availableTag,requiredTags:[...room.tags],stockTag});tags.push(stockTag);
 }
 return {...state,supplies,tags:sorted(tags)};
}
function supplyAvailability(def,state,row){return storyRoomSpecs(def,state).some(r=>r.id===row.roomId&&r.available)&&state.tags.includes(row.availableTag);}
function syncSupplyEffects(state,nextTags){
 if(!state.supplies)return {};
 return {supplies:state.supplies.map(row=>{
  const positive=nextTags.includes(row.stockTag);
  return {...row,amount:!positive?0:row.amount===0?1:row.amount};
 })};
}
/** A legal room/resource target is always based on already known concrete
 * shelter data. The ordinary collective ballot is never modified mid-decision. */
/** Deal-time capability check uses the entire authored possibility set of
 * the public shelter, not the seed-selected sealed slots. Two games with the
 * same shelter and settings therefore never disclose secret contents through
 * the dealt special-card pool. */
export function storyResourcePossible(def,state,op,{resource,includeSecrets=false}={}){
 check(def,state);
 const h=shelterOf(def,state);
 if(op==='discoverSecret')return includeSecrets&&h.secretRooms.length>=2;
 if(!['supplies','roomRepair','roomBreak'].includes(op)||!Object.hasOwn(RESOURCE_CAPS,resource))return false;
 if(op==='supplies'&&resource==='communications')return false;
 const secrets=includeSecrets?h.secretRooms:[];
 const declared=new Set([...h.initialTags,...secrets.flatMap(r=>r.tags)]);
 const candidates=[...h.rooms.flatMap(r=>r.availabilityTag?[r.availabilityTag]:[]),...secrets.flatMap(r=>r.tags)];
 return candidates.some(tag=>roomSupport(tag,RESOURCE_CAPS[resource].cap,declared));
}
export function storyResourceOptions(def,state,op,{resource,delta}={}){
 check(def,state);if(state.pending||state.finale)return [];
 if(op==='discoverSecret')return state.secretOpened?secretSlots(def,state).flatMap((_,i)=>findings(state).some(r=>r.slot===i)?[]:[{cardId:'secret-slot-'+(i+1),label:'Закрытый сектор '+(i+1)}]):[];
 if(op==='supplies'){
  if(delta!==1&&delta!==-1)return [];
  return (state.supplies??[]).filter(row=>row.id===resource&&supplyAvailability(def,state,row)&&row.amount+delta>=0&&row.amount+delta<=row.max).map(row=>({cardId:row.id,label:row.title+' · '+row.amount+' из '+row.max}));
 }
 if(op!=='roomRepair'&&op!=='roomBreak'||!RESOURCE_CAPS[resource])return [];
 return storyRoomSpecs(def,state).flatMap(room=>{
  const candidates=room.support[resource],missing=room.tags.filter(tag=>!state.tags.includes(tag));
  const tag=op==='roomRepair'&&missing.length===1&&candidates.includes(missing[0])?missing[0]:op==='roomBreak'&&room.available?candidates[0]:null;
  return tag?[{cardId:room.id,label:room.title}]:[];
 });
}
export function applyStoryResource(def,state,op,params,cardId){
 check(def,state);unavailable(state);
 if(!storyResourceOptions(def,state,op,params).some(o=>o.cardId===cardId))fail('Сектор или ресурс сейчас недоступен');
 if(op==='discoverSecret'){
  const slot=Number(cardId.split('-').at(-1))-1,next=openAdditionalSecret(def,state,slot),room=publicStoryView(def,next).rooms.find(r=>r.secret&&r.slot===slot);
  return freeze({state:next,event:{slotId:cardId,roomId:room.id,title:room.title,text:room.description}});
 }
 if(op==='supplies'){
  const row=state.supplies.find(r=>r.id===cardId),amount=row.amount+params.delta;
  const tags=amount>0?sorted([...state.tags,row.stockTag]):state.tags.filter(t=>t!==row.stockTag);
  return freeze({state:{...state,tags,supplies:state.supplies.map(r=>r.id===cardId?{...r,amount}:r)},event:{resourceId:row.id,title:row.title,delta:params.delta,amount,text:row.title+': '+amount+' из '+row.max+' условных единиц.'}});
 }
 const room=storyRoomSpecs(def,state).find(r=>r.id===cardId),repair=op==='roomRepair',tag=repair?room.tags.find(t=>!state.tags.includes(t)):room.support[params.resource][0];
 const tags=repair?sorted([...state.tags,tag]):state.tags.filter(t=>t!==tag);
 const next=discoverSupplies(def,{...state,tags});
 return freeze({state:next,event:{roomId:room.id,title:room.title,available:repair,text:room.title+(repair?' снова работает.':' временно не работает.')}});
}
export function eligibleEvents(def,state,stage){
 check(def,state);if(!STAGES.includes(stage))fail('Неизвестный этап');
 if(state.finale||state.pending||state.decisions.length>=state.maxEvents||state.usedStages.some(s=>STAGES.indexOf(s)>=STAGES.indexOf(stage)))return [];
 return def.events.filter(e=>e.stage===stage&&!state.decisions.some(d=>d.eventId===e.id)&&matches(e,state));
}
function fallbackEvent(stage){
 return freeze({id:'fallback-'+stage,title:'План на следующий этап',description:'Новые условия не требуют отдельного происшествия. Группа решает, как учитывать уже открытые сведения.',stage,shelterIds:[],requires:[],excludes:[],universal:true,final:false,options:[
  {id:'option-1',label:'Сверить общие обязанности',cost:'Нужно время на разговор.',consequence:'Зафиксирован совместный порядок обсуждения.',adds:['fallback-coordination-'+stage],removes:[]},
  {id:'option-2',label:'Сохранить текущий порядок',cost:'Спорные вопросы останутся открытыми.',consequence:'Работа продолжается по предыдущим договорённостям.',adds:['fallback-continuity-'+stage],removes:[]}
 ]});
}
function eventById(def,state,id){return def.events.find(e=>e.id===id)??(id==='fallback-'+state.pending?.stage?fallbackEvent(state.pending.stage):null);}
export function offerEvent(def,state,stage){
 check(def,state);unavailable(state);
 if(!STAGES.includes(stage))fail('Неизвестный этап');
 if(state.decisions.length>=state.maxEvents)fail('Лимит крупных событий достигнут');
 if(state.usedStages.some(s=>STAGES.indexOf(s)>=STAGES.indexOf(stage)))fail('Этап уже завершён');
 const eligible=eligibleEvents(def,state,stage);
 const allLocal=eligible.filter(e=>!e.universal);
 const shelterLocal=allLocal.filter(e=>e.shelterIds.includes(state.shelterId));
 const local=shelterLocal.length?shelterLocal:allLocal;
 // Specific authored story takes precedence, generic dilemmas are fallback.
 // Among locals, prioritize a branch unlocked/created by a prior decision
 // or discovery, otherwise a stable seeded order over all eligible choices.
 const unlocked=new Set([...state.decisions.flatMap(d=>d.adds),...secretTags(def,state)]);
 const novel=local.filter(e=>e.requires.some(t=>unlocked.has(t)));
 const pool=novel.length?novel:local.length?local:eligible;
 const event=pool.length?pick(pool,state.seed,state.shelterId+'|'+stage+'|'+state.decisions.map(d=>d.eventId+':'+d.optionId).join('|')):fallbackEvent(stage);
 return freeze({...state,pending:{eventId:event.id,stage,contribution:null}});
}
function secretTags(def,s){return findings(s).flatMap(x=>shelterOf(def,s).secretRooms.find(r=>r.id===x.id)?.tags??[]);}
function publicCardRecord(publicView,playerId,cardId){
 if(!publicView||['me','votes','seed','game','privateCards'].some(k=>own(publicView,k))||!Array.isArray(publicView.players))fail('Требуется публичное представление');
 const player=publicView.players.find(p=>p.id===playerId);
 const card=player?.revealed?.find(c=>c.id===cardId&&c.revealed===true);
 if(!card||typeof card.text!=='string')fail('Карточка ещё не открыта');
 return {player,card};
}
function cardArguments(publicView,refs){
 if(!Array.isArray(refs)||refs.length>16)fail('Некорректные ссылки на карточки');
 if(!refs.length)return [];
 if(!publicView||['me','votes','seed','game','privateCards'].some(k=>own(publicView,k))||!Array.isArray(publicView.players))fail('Требуется публичное представление');
 const seen=new Set(),result=[];
 for(const ref of refs){
  if(typeof ref?.playerId!=='string'||typeof ref?.cardId!=='string')fail('Некорректная ссылка на карточку');
  const key=ref.playerId+'|'+ref.cardId;if(seen.has(key))fail('Повтор аргумента');seen.add(key);
  const {player,card}=publicCardRecord(publicView,ref.playerId,ref.cardId);
  // No name, private properties or untrusted supplied text. Just the public
  // reference and the actual visible text at this decision.
  result.push({playerId:player.id,cardId:card.id,categoryId:card.categoryId??null,text:card.text});
 }
 return result;
}
function validateContribution(state,spec,publicView,ref){
 const {player,card}=publicCardRecord(publicView,ref.playerId,ref.cardId);
 if(player.alive!==true)fail('Вклад может подтвердить только активный владелец');
 if(!spec.categories.includes(card.categoryId)||!arr(card.relatedTags).some(t=>spec.cardTags.includes(t)))fail('У открытой карточки нет нужного подтверждённого тега');
 if(card.categoryId==='inventory'&&state.spentInventory.includes(card.id))fail('Этот предмет уже использован');
 return {playerId:player.id,cardId:card.id,categoryId:card.categoryId,text:card.text};
}
function accessOption(state,option){
 const spec=option.contribution;if(!spec)return {enabled:true};
 const tags=allTags(state);
 if(spec.resourceTags.length&&spec.resourceTags.every(t=>tags.has(t)))return {enabled:true,source:'shelter'};
 if(state.pending?.contribution?.optionId===option.id)return {enabled:true,source:'public-card'};
 return {enabled:false,reason:'Нужно подтверждение владельца подходящей открытой карты или доступный ресурс убежища'};
}
export function offerContribution(def,state,{eventId,optionIndex,actorId,cardRef,publicView}={}){
 check(def,state);
 if(state.finale||!state.pending||state.pending.eventId!==eventId||state.pending.contribution)fail('Вклад сейчас недоступен');
 const event=eventById(def,state,eventId);
 const option=Number.isInteger(optionIndex)&&event?.options[optionIndex];
 if(!option?.contribution||actorId!==cardRef?.playerId)fail('Подтвердить вклад должен владелец');
 const ref=validateContribution(state,option.contribution,publicView,cardRef);
 return freeze({...state,pending:{...state.pending,contribution:{optionId:option.id,...ref}}});
}
export function resolveEvent(def,state,eventId,optionIndex,{publicView,cardRefs=[]}={}){
 check(def,state);
 if(state.finale||!state.pending||state.pending.eventId!==eventId||state.decisions.some(d=>d.eventId===eventId))fail('Событие не ожидает решения');
 const event=eventById(def,state,eventId);
 if(!event||!matches(event,state)||!Number.isInteger(optionIndex)||optionIndex<0||optionIndex>=event.options.length)fail('Решение недоступно');
 const args=cardArguments(publicView,cardRefs),option=event.options[optionIndex],access=accessOption(state,option);
 if(!access.enabled)fail('Нужен ресурс или подтверждённый вклад');
 const pledge=state.pending.contribution?.optionId===option.id?state.pending.contribution:null;
 const contribution=pledge?validateContribution(state,option.contribution,publicView,pledge):null;
 const spent=contribution?.categoryId==='inventory'&&option.contribution.consumeInventory?[...state.spentInventory,contribution.cardId]:state.spentInventory;
 // Effects cannot invent physical rooms. Raw state records authored outcome
 // tags. Room view only reads actual declared room ids and discovery result.
 const newTags=sorted([...state.tags.filter(t=>!option.removes.includes(t)),...option.adds]).filter(tag=>!STOCK_TAGS.has(tag)||(state.supplies??[]).some(row=>row.stockTag===tag));
 const decision={eventId,stage:event.stage,optionId:option.id,label:option.label,cost:option.cost,consequence:option.consequence,adds:[...option.adds],removes:[...option.removes],arguments:args,...(contribution?{contribution}:{}),...(access.source?{accessSource:access.source}:{})};
 return freeze({...state,...syncSupplyEffects(state,newTags),tags:newTags,pending:null,spentInventory:spent,decisions:[...state.decisions,decision],usedStages:[...state.usedStages,event.stage]});
}
const FALLBACK_FINALE=freeze({id:'fallback-finale',title:'Последнее испытание',description:'Как обе группы применят уже открытые сведения и договорённости в следующем совместном шаге?',requires:[],options:[]});
export function finishStory(def,state){
 check(def,state);unavailable(state);
 const eligible=def.finales.filter(e=>matches(e,state)),local=eligible.filter(e=>!e.universal),pool=local.length?local:eligible;
 const unlocked=new Set([...state.decisions.flatMap(d=>d.adds),...secretTags(def,state)]);
 const rank=e=>e.requires.filter(t=>unlocked.has(t)).length*100+e.requires.length;
 const max=pool.length?Math.max(...pool.map(rank)):0;
 const finale=pool.length?pick(pool.filter(e=>rank(e)===max),state.seed,'finale|'+state.shelterId+'|'+state.decisions.map(d=>d.optionId).join('|')):FALLBACK_FINALE;
 return freeze({...state,finale:{id:finale.id,title:finale.title,question:finale.description,options:finale.options.map(o=>({id:o.id,label:o.label,cost:o.cost,consequence:o.consequence}))}});
}
export function publicStoryView(def,state){
 check(def,state);const shelter=shelterOf(def,state),tags=new Set(state.tags);
 const roomCaps=r=>Object.entries(CAPABILITY_SOURCES).filter(([,groups])=>groups.some(group=>group.includes(r)&&group.every(tag=>tags.has(tag)))).map(([key])=>key);
 const rooms=shelter.rooms.map(r=>{const available=!r.availabilityTag||tags.has(r.availabilityTag);return {id:r.id,title:r.title,description:r.description,available,status:available?'available':'disabled',capabilities:available?roomCaps(r.availabilityTag??r.id):[]}});
 const discovered=findings(state);
 for(let i=0;i<secretSlots(def,state).length;i++)if(!discovered.some(x=>x.slot===i))rooms.push({id:'secret-slot-'+(i+1),slot:i,title:'Закрытый сектор '+(i+1),description:state.secretOpened?'Содержимое пока неизвестно. Может быть открыт спецкартой.':'Содержимое пока неизвестно.',available:false,status:'locked',selectable:!state.secretOpened,capabilities:[]});
 for(const opened of discovered){const secret=shelter.secretRooms.find(r=>r.id===opened.id);if(secret)rooms.push({id:secret.id,title:secret.title,description:secret.description,available:secret.tags.every(t=>tags.has(t)),status:secret.tags.every(t=>tags.has(t))?'discovered':'disabled',capabilities:secret.tags.every(t=>tags.has(t))?uniq(secret.tags.flatMap(roomCaps)):[],secret:true,slot:opened.slot});}
 const layout=shelter.topology;
 let map=null;
 if(layout){
  const byId=new Map(rooms.map(r=>[r.id,r]));
  const usable=l=>byId.get(l.from)?.available===true&&byId.get(l.to)?.available===true;
  for(const p of layout.rooms){const r=byId.get(p.id);r.x=p.x;r.y=p.y;r.support=[];}
  const dependencies=layout.dependencies.map(l=>({...l,available:usable(l),status:usable(l)?'available':'disabled'}));
  for(const l of dependencies)byId.get(l.to).support.push({roomId:l.from,kind:l.kind,available:l.available,description:l.description});
  map={entry:layout.entry,passages:layout.passages.map(l=>({...l,available:usable(l)})),dependencies};
 }
 const pending=state.pending?eventById(def,state,state.pending.eventId):null;
 return freeze({storyId:state.storyId,shelterId:shelter.id,shelterTitle:shelter.title,rooms,topology:map,capabilities:capabilityTags(state.tags),secretOpened:state.secretOpened,
  ...(state.supplies?{supplies:state.supplies.map(row=>({id:row.id,title:row.title,amount:row.amount,max:row.max,roomId:row.roomId,available:supplyAvailability(def,state,row)}))}:{}),
  pending:pending?{id:pending.id,title:pending.title,description:pending.description,stage:pending.stage,options:pending.options.map(o=>({id:o.id,label:o.label,cost:o.cost,...accessOption(state,o)})),contribution:state.pending.contribution?clone(state.pending.contribution):null}:null,
  decisions:state.decisions.map(d=>({eventId:d.eventId,stage:d.stage,optionId:d.optionId,label:d.label,cost:d.cost,consequence:d.consequence,arguments:clone(d.arguments),...(d.contribution?{contribution:clone(d.contribution)}:{}),...(d.accessSource?{accessSource:d.accessSource}:{})})),
  finale:state.finale?clone(state.finale):null});
}
