/** Proposed server-only effects. Never pass this state to a client. Pure, atomic;
 * bridge must project private views, serialize commands and enforce game phase. */
const fail=m=>{throw Error(m)};
const clone=structuredClone;
const ops=new Set(['heal','removePhobia','stealInventory','voteBan','discoverSecret','supplies','roomRepair','roomBreak','grantSpecial','cancelSpecial']);
const check=(x,m)=>{if(!x)fail(m)};
const uniq=a=>[...new Set(a)];
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);Object.values(o).forEach(freeze)}return o};
const cardBy=(p,id)=>p.cards.find(c=>c.id===id);
const playerBy=(s,id)=>s.players.find(p=>p.id===id&&p.alive===true);
const activePhases=new Set(['discussion','round']);
const reserveId=x=>String(x.id??'');
/** @typedef {{id:string, op:string, params?:object, status:'ready'|'pending'|'used'|'cancelled', pending?:{sequence:number}, reversible?:boolean}} Special */
/** State includes server-only players/cards, next expulsion identity, authored
 * shelter slots/rooms and explicit finite supplies. Secret slot IDs are opaque.
 * `tags` are actual story engine tags; `spentInventory` shares its exact IDs.
 * The reserve is precompiled, not derived from user input. */
export function createSpecialState(input){
 const s=clone(input);s.events??=[];s.bannedVoters??=[];s.usedReserveIds??=[];s.grants??=0;s.maxGrants??=Math.min(4,Math.floor(s.players.length/4));s.spentInventory??=[];s.reserve??=[];s.tags??=[];s.rooms??=[];s.secrets??=[];s.supplies??=[];
 check(Number.isSafeInteger(s.maxGrants)&&s.maxGrants>=0&&s.maxGrants<=4,'Некорректный лимит выдачи');
 check(uniq(s.players.map(p=>p.id)).length===s.players.length,'Повтор участника');
 const cards=s.players.flatMap(p=>p.cards.map(c=>c.id));check(uniq(cards).length===cards.length,'Повтор карты');
 const powers=s.players.flatMap(p=>p.specials.map(c=>c.id));check(uniq(powers).length===powers.length,'Повтор спецкарты');
 check(uniq(s.reserve.map(reserveId)).length===s.reserve.length,'Повтор резервной спецкарты');
 for(const row of s.supplies){check(Number.isSafeInteger(row.amount)&&Number.isSafeInteger(row.max)&&row.amount>=0&&row.amount<=row.max,'Некорректный запас');if(row.stockTag){check(row.stockTag!==row.availableTag,'Запас и помещение должны иметь разные теги');check(s.tags.includes(row.stockTag)===(row.amount>0),'Запас не согласован с тегом истории');}}
 return freeze(s);
}
function editableCard(s,actor,target,cardId,category){
 const card=cardBy(target,cardId);check(card?.categoryId===category,'Нет такой карты');
 // Eligibility must never communicate concealed medical/fear data to opponents.
 check(target.id===actor.id||card.revealed===true,'Сначала откройте нужную карту');return card;
}
function chosenTarget(s,actor,params,args){
 const target=playerBy(s,params.scope==='self'?actor.id:args.targetId);check(target,'Участник недоступен');
 if(params.scope==='other')check(target.id!==actor.id,'Выберите другого участника');return target;
}
function storyReady(s){check(s.storyEnabled===true&&!s.storyPending&&!s.storyFinal,'Сначала завершите текущее событие убежища');}
function emit(s,actor,power,extra={},privateChange=false){const event={id:'special-'+(s.events.length+1),actorId:actor.id,op:privateChange?'privateChange':power.op,...extra};s.events.push(event);return event}
/** `command` contains owned special ID, phase ID and target only, never effect.
 * Rejection throws, original state untouched. Public event has no hidden values. */
export function applySpecial(state,actorId,command){
 const s=clone(state),actor=playerBy(s,actorId);check(actor,'Участник недоступен');
 check(command.phaseId===s.phaseId&&!s.paused&&activePhases.has(s.phase)&&s.round>=2,'Сейчас спецкарта недоступна');
 const power=actor.specials.find(x=>x.id===command.abilityId);check(power?.status==='ready'&&ops.has(power.op),'Спецкарта недоступна');
 const params=power.params??{};let extra={},privateChange=false;
 switch(power.op){
 case 'heal':{const target=chosenTarget(s,actor,params,command),card=editableCard(s,actor,target,command.cardId,'health');
  check(['condition','injury'].includes(card.details?.healthKind)&&card.details?.condition,'Нет заболевания или травмы для лечения.');
  if(params.condition)check(card.details.healthKind===(params.condition==='illness'?'condition':params.condition),'Эта карта лечения не подходит к состоянию');
  card.details={condition:'Здоров',healthKind:'healthy'};card.text='Здоров';card.spokenText='Здоров.';delete card.description;delete card.illustration;delete card.relatedTags;
  if(card.revealed)extra={targetId:target.id,categoryId:'health'};else privateChange=true;break;}
 case 'removePhobia':{const target=chosenTarget(s,actor,params,command),card=editableCard(s,actor,target,command.cardId,'phobia');
  check(typeof card.details?.fear==='string'&&card.details.fear.trim()&&!card.phobiaRemoved&&!/^(нет|без фобий|фобий нет|не выявлено)[.!]?$/iu.test(card.details.fear.trim()),'Нет фобии для снятия');
  card.details={fear:'Фобий нет'};card.text='Фобий нет';card.spokenText='Фобий нет.';card.phobiaRemoved=true;delete card.description;delete card.illustration;delete card.relatedTags;
  if(card.revealed)extra={targetId:target.id,categoryId:'phobia'};else privateChange=true;break;}
 case 'stealInventory':{const target=playerBy(s,command.targetId);check(target&&target.id!==actor.id,'Выберите другого участника');
  const card=cardBy(target,command.cardId);check(card?.categoryId==='inventory'&&card.revealed&&!s.spentInventory.includes(card.id),'Выберите открытый, не израсходованный предмет');
  check(actor.cards.filter(c=>c.categoryId==='inventory'&&!s.spentInventory.includes(c.id)).length<2,'Дополнительное место багажа занято');
  target.cards=target.cards.filter(c=>c.id!==card.id);actor.cards.push(card);extra={targetId:target.id,categoryId:'inventory',cardId:card.id};break;}
 case 'voteBan':{const target=chosenTarget(s,actor,params,command);check(typeof s.nextExpulsionId==='string'&&s.nextExpulsionId,'Нет следующего голосования');
  check(!s.bannedVoters.some(b=>b.playerId===target.id&&b.ballotId===s.nextExpulsionId),'Уже лишён голоса');
  const remaining=s.players.filter(p=>p.alive&&p.id!==target.id&&!s.bannedVoters.some(b=>b.playerId===p.id&&b.ballotId===s.nextExpulsionId));
  check(remaining.length>0,'Нужен хотя бы один голосующий');s.bannedVoters.push({playerId:target.id,ballotId:s.nextExpulsionId});extra={targetId:target.id};break;}
 case 'discoverSecret':{storyReady(s);check(s.allowSecret===true,'Секретные сектора отключены');
  check(s.secrets.some(x=>x.opened===true),'Сначала откройте первый сектор');
  const secret=s.secrets.find(x=>x.slotId===command.slotId&&!x.opened&&x.allowed!==false);check(secret,'Нет второго доступного сектора');
  secret.opened=true;s.tags=uniq([...s.tags,...secret.tags]).sort();extra={slotId:secret.slotId,roomId:secret.id,title:secret.title};break;}
 case 'supplies':{storyReady(s);const row=s.supplies.find(x=>x.id===command.resourceId);check(row&&row.availableTag&&s.tags.includes(row.availableTag),'Запас недоступен');
  const delta=params.delta;check(delta===1||delta===-1,'Некорректное изменение запаса');check(row.amount+delta>=0&&row.amount+delta<=row.max,'Запас на пределе');row.amount+=delta;if(row.stockTag){if(row.amount===0)s.tags=s.tags.filter(t=>t!==row.stockTag);else s.tags=uniq([...s.tags,row.stockTag]).sort();}extra={resourceId:row.id,delta,amount:row.amount};break;}
 case 'roomRepair':case 'roomBreak':{storyReady(s);const room=s.rooms.find(x=>x.id===command.roomId);check(room?.availabilityTag&&room.breakable===true,'Помещение нельзя изменить');
  check(!room.secretSlotId||s.secrets.some(x=>x.slotId===room.secretSlotId&&x.opened),'Сектор закрыт');
  const repair=power.op==='roomRepair',available=s.tags.includes(room.availabilityTag);check(repair!==available,'Состояние помещения уже такое');
  if(repair)s.tags=uniq([...s.tags,room.availabilityTag]).sort();else s.tags=s.tags.filter(t=>t!==room.availabilityTag);
  extra={roomId:room.id,available:repair};break;}
 case 'grantSpecial':{const target=chosenTarget(s,actor,params,command);check(s.grants<s.maxGrants&&target.specials.length<3,'Лимит дополнительных спецкарт');
  const occupied=new Set([...s.players.flatMap(p=>p.specials.map(x=>x.id)),...s.usedReserveIds]);
  const candidate=s.reserve.find(c=>c.safeGrant===true&&c.op!=='grantSpecial'&&c.op!=='cancelSpecial'&&!occupied.has(c.id));check(candidate,'Нет безопасных резервных спецкарт');
  target.specials.push({...candidate,status:'ready'});s.usedReserveIds.push(candidate.id);s.grants++;extra={targetId:target.id};break;}
 case 'cancelSpecial':{const target=playerBy(s,command.targetId);check(target&&target.id!==actor.id,'Выберите другого участника');
  const pending=target.specials.find(c=>c.id===command.pendingId);check(pending?.status==='pending'&&pending.reversible===true&&pending.pending&&!pending.committed,'Отменить можно только ещё не применённую спецкарту');
  pending.status='cancelled';delete pending.pending;extra={targetId:target.id};break;}
 default:fail('Неизвестный эффект');
 }
 power.status='used';const event=emit(s,actor,power,extra,privateChange);return freeze({state:s,event});
}
/** Only next ordinary expulsion consumes ban; story/runoff leave it alone. */
export function expulsionVoters(state,{kind,ballotId,eligibleIds}){
 if(kind!=='expulsion')return [...eligibleIds];
 const result=eligibleIds.filter(id=>!state.bannedVoters.some(b=>b.ballotId===ballotId&&b.playerId===id));
 // A later elimination / disconnected voter policy may change eligibility.
 return result.length?result:[...eligibleIds];
}
export function finishExpulsion(state,{kind,ballotId,completed}){
 if(kind!=='expulsion'||!completed)return state;
 return freeze({...clone(state),bannedVoters:state.bannedVoters.filter(x=>x.ballotId!==ballotId)});
}
