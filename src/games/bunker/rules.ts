/** Original secure TypeScript adaptation of the gameplay flow documented by
 * H0-B0/Bunker @777bd180f65ffc18d2e1a5937d665c8bdb39f6bc (MIT).
 * No upstream code, card catalog, artwork or database is copied. */
export type Card={id:string;text:string;description?:string}
export type Category={id:string;title:string;cards:Card[]}
export type Scenario={id:string;title:string;description:string;shelter:string;threat:string;finalChallenge?:string}
export type Pack={schema:'rubox-bunker-pack';version:1;title:string;scenarios:Scenario[];categories:Category[]}
export type Pace='standard'|'fast'
export type Timing={speechMs?:number;discussionMs?:number}
export type IntroBeat='catastrophe'|'shelter'|'briefing'
export type Phase='intro'|'reveal'|'discussion'|'vote'|'runoff'|'elimination'|'threat'|'final'
export type Actor={role:'host'|'player';id:string}
export type GameAction={type:'advance'|'tick'|'pause'|'resume'|'reveal'|'vote'|'advice'|'done'|'ability';confirm?:boolean;phaseId?:string;cardId?:string;categoryId?:string;targetId?:string;value?:unknown}
export type DealtCard=Card&{categoryId:string;title:string;revealed:boolean}
export type AbilityKind='revealOwn'|'revealOther'|'rerollOwn'|'peekOther'|'swapHidden'|'doubleVote'
export type AbilityOption={targetId?:string;categoryId?:string}
export type AbilityEvent={id:string;playerId:string;kind:AbilityKind;title:string;text:string;targetId?:string;categoryId?:string;categoryTitle?:string;round:number}
type AbilityState={kind:AbilityKind;used:boolean;inspected?:{targetId:string;card:DealtCard}}
export type GoalKind='together'|'outlast'|'sponsor'
type GoalState={kind:GoalKind;targetId:string}
export type SpecialMode='abilities'|'mixed'
type Player={id:string;alive:boolean;cards:DealtCard[];ability:AbilityState|null;goal:GoalState|null}
const goalMeta:Record<GoalKind,{title:string;description:(name:string)=>string}>={
 together:{title:'По одну сторону двери',description:name=>'Вы и «'+name+'» должны попасть в убежище.'},
 outlast:{title:'Пропуск на одного',description:name=>'Попадите в убежище, а «'+name+'» не должен туда попасть.'},
 sponsor:{title:'Обещание',description:name=>'Помогите «'+name+'» попасть в убежище. Ваша собственная судьба не влияет на выполнение цели.'}
}
function goalAchieved(g:Game,p:Player):boolean|null{
 if(g.phase!=='final'||!p.goal)return null;
 const target=g.players.find(x=>x.id===p.goal!.targetId);
 if(!target)return false;
 return p.goal.kind==='together'?p.alive&&target.alive:p.goal.kind==='outlast'?p.alive&&!target.alive:target.alive
}
const abilityMeta:Record<AbilityKind,{title:string;description:string;text:string}>={
 revealOwn:{title:'Козырь на стол',description:'Откройте ещё одну свою закрытую характеристику, кроме профессии.',text:'Дополнительную характеристику теперь видят все.'},
 revealOther:{title:'Без секретов',description:'Выберите участника и одну его закрытую характеристику, кроме профессии. Она станет видна всем.',text:'Теперь все видят дополнительную характеристику участника.'},
 rerollOwn:{title:'Переписать досье',description:'Замените одну свою закрытую характеристику, кроме профессии, случайной картой той же категории.',text:'Одна закрытая характеристика заменена.'},
 peekOther:{title:'Чужой секрет',description:'Посмотрите одну закрытую характеристику другого участника, кроме профессии. Остальные её не увидят.',text:'Участник получил конфиденциальную информацию.'},
 swapHidden:{title:'Секретный обмен',description:'Обменяйтесь закрытой характеристикой одной и той же категории с выбранным участником. Профессии не меняются.',text:'Две закрытые характеристики обменялись владельцами.'},
 doubleVote:{title:'Весомый голос',description:'Перед обычным голосованием активируйте двойной вес своего голоса. Только один участник может применить такой эффект за голосование; в переголосовании не действует.',text:'Один голос в предстоящем голосовании будет иметь двойной вес.'}
}
type VoteResult={counts:Record<string,number>;abstained:number;eliminatedId:string|null;tiedIds:string[];method:'majority'|'runoff'|'draw';ballots:number;weightBonus?:{playerId:string;applied:boolean}}
export type Game={gameId:string;pace:Pace;timing:{speechMs:number;discussionMs:number};revision:number;phaseId:string;phase:Phase;introBeat:IntroBeat|null;round:number;rounds:number;capacity:number;scenario:Scenario;players:Player[];deadline:number|null;paused:boolean;remainingMs:number|null;revealedThisRound:string[];speakerIndex:number;activeId:string|null;speakerStage:'choose'|'speaking'|null;lastRevealed:{playerId:string;card:DealtCard}|null;votes:Record<string,string>;candidates:string[];result:VoteResult|null;seed:number;advice:Record<string,string>;abilityEvents:AbilityEvent[];unusedCards:Record<string,DealtCard[]>;weightBonus:string|null}
export type Roster=readonly {id:string;name:string;online?:boolean;seat?:number;ready?:boolean}[]
const fail=(s:string):never=>{throw new Error(s)}
const obj=(x:unknown):Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:fail('Ожидается объект')
function str(x:unknown,name:string,max=500):string {if(typeof x!=='string'||!x.trim()||x.length>max) return fail('Некорректное поле: '+name);return x.trim()}
function safeId(x:unknown):string{const id=str(x,'id',80);if(!/^[A-Za-z0-9_-]{1,80}$/.test(id))return fail('Идентификатор: только латинские буквы, цифры, дефис и подчёркивание');return id}
function uniqueText<T>(xs:T[],key:(x:T)=>string,name:string):T[]{const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');if(new Set(xs.map(x=>norm(key(x)))).size!==xs.length)return fail('Повторяются тексты: '+name);return xs}
function optional(x:unknown,name:string,max=500):string|undefined{return x===undefined?undefined:str(x,name,max)}
function array(x:unknown,min:number,max:number,name:string):unknown[]{if(!Array.isArray(x)||x.length<min||x.length>max)return fail('Некорректное количество: '+name);return x}
function unique<T extends{id:string}>(xs:T[],name:string):T[]{if(new Set(xs.map(x=>x.id)).size!==xs.length)return fail('Повторяются идентификаторы: '+name);return xs}
export function validatePack(raw:unknown):Pack{
 const a=obj(raw); if(a.schema!=='rubox-bunker-pack'||a.version!==1)fail('Неподдерживаемый формат набора');
 const categories=unique(array(a.categories,4,20,'категории').map(v=>{const c=obj(v);return{id:safeId(c.id),title:str(c.title,'название',80),cards:uniqueText(unique(array(c.cards,4,10000,'карты').map(w=>{const d=obj(w);return{id:safeId(d.id),text:str(d.text,'карта',200),description:optional(d.description,'описание',500)}}),'карты'),x=>x.text,'карты')}}),'категории');
 const scenarios=unique(array(a.scenarios,1,1000,'сценарии').map(v=>{const s=obj(v);return{id:safeId(s.id),title:str(s.title,'название',100),description:str(s.description,'катастрофа',1500),shelter:str(s.shelter,'убежище',1500),threat:str(s.threat,'угроза',1500),finalChallenge:optional(s.finalChallenge,'финальная задача',1000)}}),'сценарии');
 return{schema:'rubox-bunker-pack',version:1,title:str(a.title,'название набора',120),scenarios,categories}
}
function hash(s:string):number{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function rng(seed:number){let n=seed>>>0;return()=>{n=(n+0x6d2b79f5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function shuffle<T>(xs:readonly T[],random:()=>number):T[]{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const voteDuration:Record<Pace,number>={standard:30000,fast:20000}
const alive=(g:Game)=>g.players.filter(p=>p.alive)
function phase(g:Game,p:Phase,now:number){g.phase=p;g.revision++;g.phaseId=g.gameId+':'+g.revision;g.deadline=p==='vote'||p==='runoff'?now+voteDuration[g.pace]:null;g.paused=false;g.remainingMs=null;if(p!=='intro')g.introBeat=null;if(p!=='reveal'){g.activeId=null;g.speakerStage=null}return g}
export function createGame({pack,playerIds,seed,now,gameId,pace='standard',timing={},specialMode='abilities'}:{pack:unknown;playerIds:readonly string[];seed:number|string;now:number;gameId:string;pace?:Pace;timing?:Timing;specialMode?:SpecialMode}):Game{
 const bank=validatePack(pack);if(specialMode!=='abilities'&&specialMode!=='mixed')fail('Некорректный набор особых условий');if(pace!=='standard'&&pace!=='fast')fail('Некорректный темп игры');if(playerIds.length<4||playerIds.length>10||new Set(playerIds).size!==playerIds.length||playerIds.some(id=>!id||id==='__proto__'||id==='constructor'||id==='prototype'))fail('Нужно от 4 до 10 разных участников');
 if(timing.speechMs!==undefined&&![30000,45000,60000].includes(timing.speechMs))fail('Некорректное время выступления');if(timing.discussionMs!==undefined&&![45000,60000,90000].includes(timing.discussionMs))fail('Некорректное время обсуждения');
 // Deprecated timing fields kept in DTO for older local clients; only voting is timed.
 const configured={speechMs:timing.speechMs??45000,discussionMs:timing.discussionMs??60000};
 const capacity=Math.floor(playerIds.length/2),rounds=1+playerIds.length-capacity;
 if(bank.categories.length<rounds||bank.categories.some(c=>c.cards.length<playerIds.length))fail('В наборе не хватает разных характеристик для этой компании');
 const nseed=typeof seed==='number'?seed>>>0:hash(seed);const random=rng(nseed);
 const kinds=(Object.keys(abilityMeta) as AbilityKind[]).filter(k=>k!=='rerollOwn'||bank.categories.some(c=>c.id!=='profession'&&c.cards.length>playerIds.length));
 const assigned:AbilityKind[]=[];while(assigned.length<playerIds.length)assigned.push(...shuffle(kinds,random));
 const players:Player[]=playerIds.map((id,i)=>({id,alive:true,cards:[],ability:{kind:assigned[i],used:false},goal:null}));
 if(specialMode==='mixed'){const holders=shuffle(playerIds,random).slice(0,Math.ceil(playerIds.length/3));const types=shuffle(Object.keys(goalMeta) as GoalKind[],random);holders.forEach((id,i)=>{const p=players.find(x=>x.id===id)!;const targetIds=playerIds.filter(x=>x!==id);p.ability=null;p.goal={kind:types[i%types.length],targetId:targetIds[Math.floor(random()*targetIds.length)]}})}
 const unusedCards:Record<string,DealtCard[]>=Object.create(null);
 for(const c of bank.categories){const shuffled=shuffle(c.cards,random).map(x=>({...x,id:c.id+':'+x.id,categoryId:c.id,title:c.title,revealed:false}));players.forEach((p,i)=>p.cards.push(shuffled[i]));unusedCards[c.id]=shuffled.slice(players.length,players.length*2)}
 return{gameId,pace,timing:configured,revision:0,phaseId:gameId+':0',phase:'intro',introBeat:'catastrophe',round:1,rounds,capacity,scenario:bank.scenarios[Math.floor(random()*bank.scenarios.length)],players,deadline:null,paused:false,remainingMs:null,revealedThisRound:[],speakerIndex:0,activeId:null,speakerStage:null,lastRevealed:null,votes:{},candidates:[],result:null,seed:nseed,advice:{},abilityEvents:[],unusedCards,weightBonus:null}
}
function voteFinished(g:Game,now:number){
 const counts:Record<string,number>=Object.fromEntries(g.candidates.map(id=>[id,0]));const bonus=g.phase==='vote'&&g.weightBonus?{playerId:g.weightBonus,applied:Object.hasOwn(g.votes,g.weightBonus)}:undefined;for(const [voter,id] of Object.entries(g.votes)){if(Object.hasOwn(counts,id))counts[id]+=bonus?.playerId===voter?2:1}const ballots=Object.keys(g.votes).length;g.weightBonus=null
 const max=Math.max(...Object.values(counts));const tiedIds=g.candidates.filter(id=>counts[id]===max);const abstained=alive(g).length-Object.keys(g.votes).length;
 if(tiedIds.length>1&&g.phase==='vote'){g.result={counts,abstained,eliminatedId:null,tiedIds,method:'runoff',ballots,weightBonus:bonus};g.votes={};g.candidates=tiedIds;return phase(g,'runoff',now)}
 const winner=tiedIds.length===1?tiedIds[0]:shuffle(tiedIds,rng(g.seed^hash(g.phaseId)))[0];
 g.players.find(p=>p.id===winner)!.alive=false;
 g.result={counts,abstained,eliminatedId:winner,tiedIds,method:tiedIds.length===1?'majority':'draw',ballots,weightBonus:bonus};g.votes={};g.candidates=[];return phase(g,'elimination',now)
}
function beginReveal(g:Game,now:number){g.speakerIndex=0;g.activeId=alive(g)[0].id;g.speakerStage=alive(g)[0].cards.some(c=>!c.revealed)?'choose':'speaking';g.lastRevealed=null;return phase(g,'reveal',now)}
function nextSpeaker(g:Game,now:number){g.speakerIndex++;const next=alive(g)[g.speakerIndex];if(!next){return phase(g,'discussion',now)}g.activeId=next.id;g.speakerStage=next.cards.some(c=>!c.revealed)?'choose':'speaking';g.lastRevealed=null;return phase(g,'reveal',now)}
function newRound(g:Game,now:number){g.round++;g.revealedThisRound=[];g.result=null;return beginReveal(g,now)}
function nextIntro(g:Game,now:number){if(g.introBeat==='briefing')return beginReveal(g,now);g.introBeat=g.introBeat==='catastrophe'?'shelter':'briefing';return phase(g,'intro',now)}
function advance(g:Game,now:number){switch(g.phase){case'intro':return nextIntro(g,now);case'reveal':return nextSpeaker(g,now);case'discussion':if(g.round===1)return newRound(g,now);g.votes={};g.candidates=alive(g).map(p=>p.id);g.result=null;return phase(g,'vote',now);case'vote':case'runoff':return voteFinished(g,now);case'elimination':return alive(g).length<=g.capacity?phase(g,'threat',now):newRound(g,now);case'threat':return phase(g,'final',now);case'final':return g}}
function nonprofession(c:DealtCard){return c.categoryId!=='profession'&&!/^професси/iu.test(c.title)}
function closed(p:Player){return p.cards.filter(c=>!c.revealed&&nonprofession(c))}
function abilityOptions(g:Game,p:Player):AbilityOption[]{
 if(!p.alive||!p.ability||p.ability.used||g.phase!=='discussion'||g.paused)return [];
 const kind=p.ability.kind;
 if(kind==='doubleVote')return g.round>=2&&!g.weightBonus?[{}]:[];
 const others=alive(g).filter(t=>t.id!==p.id);
 if(kind==='revealOwn'||kind==='rerollOwn')return closed(p).filter(c=>kind!=='rerollOwn'||(g.unusedCards[c.categoryId]?.length??0)>0).map(c=>({targetId:p.id,categoryId:c.categoryId}));
 return others.flatMap(t=>closed(t).filter(c=>kind!=='swapHidden'||closed(p).some(x=>x.categoryId===c.categoryId)).map(c=>({targetId:t.id,categoryId:c.categoryId})));
}
function playAbility(g:Game,p:Player,a:GameAction):Game{
 if(a.confirm!==true)fail('Подтвердите применение способности');
 const options=abilityOptions(g,p);const option=options.find(o=>o.targetId===a.targetId&&o.categoryId===a.categoryId);
 if(!option)return fail('Эту способность сейчас нельзя применить');
 const kind=p.ability!.kind,meta=abilityMeta[kind];
 const target=option.targetId?g.players.find(x=>x.id===option.targetId):undefined;
 const card=target?.cards.find(c=>c.categoryId===option.categoryId);
 if(kind==='doubleVote')g.weightBonus=p.id;
 else {
  if(!target||!card)return fail('Карта недоступна');
  if(kind==='revealOwn'||kind==='revealOther')card.revealed=true;
  else if(kind==='peekOther')p.ability!.inspected={targetId:target.id,card:{...card}};
  else if(kind==='rerollOwn'){const pool=g.unusedCards[card.categoryId];const replacement=pool.shift();if(!replacement)return fail('Нет свободных карт');target.cards[target.cards.indexOf(card)]=replacement;}
  else if(kind==='swapHidden'){const own=p.cards.find(c=>c.categoryId===card.categoryId)!;const aIndex=p.cards.indexOf(own),bIndex=target.cards.indexOf(card);p.cards[aIndex]=card;target.cards[bIndex]=own;}
 }
 p.ability!.used=true;
 g.abilityEvents.push({id:g.gameId+':ability:'+g.abilityEvents.length,playerId:p.id,kind,title:meta.title,text:meta.text,targetId:target?.id,categoryId:option.categoryId,categoryTitle:card?.title,round:g.round});
 return g
}
export function applyGameAction(state:Game,actor:Actor,action:GameAction,now:number):Game{
 if(action.phaseId!==undefined&&action.phaseId!==state.phaseId)fail('Этот этап уже завершён');
 if(!Number.isFinite(now))fail('Некорректное время')
 if(actor.role!=='host'&&actor.role!=='player')fail('Нет прав');
 if(action.type==='tick'){if(actor.role!=='host')fail('Нет прав');if(state.paused||state.deadline===null||now<state.deadline)return state;return advance(structuredClone(state),now)}
 const g=structuredClone(state);
 if(actor.role==='host'){if(action.type==='pause'){if(g.paused||g.deadline===null)return state;g.paused=true;g.remainingMs=Math.max(0,g.deadline-now);g.deadline=null;return g}if(action.type==='resume'){if(!g.paused)return state;g.paused=false;g.deadline=now+(g.remainingMs??0);g.remainingMs=null;return g}if(action.type==='advance'){if(g.paused)fail('Сначала снимите паузу');return advance(g,now)}return fail('Команда только для участника')}
 const p=g.players.find(x=>x.id===actor.id);if(!p||(!p.alive&&action.type!=='advice'))return fail('Вы уже не участвуете в отборе');
 if(g.paused)fail('Игра на паузе');if(g.deadline!==null&&now>=g.deadline)fail('Время вышло');
 switch(action.type){
 case'reveal':{if(g.phase!=='reveal'||g.activeId!==p.id||g.speakerStage!=='choose'||g.revealedThisRound.includes(p.id))fail('Сейчас нельзя открывать карту');const card=p.cards.find(c=>action.cardId?c.id===action.cardId:c.categoryId===action.categoryId);if(!card||card.revealed)return fail('Карта недоступна');card.revealed=true;g.revealedThisRound.push(p.id);g.speakerStage='speaking';g.lastRevealed={playerId:p.id,card:{...card}};return phase(g,'reveal',now)}
 case'ability':return playAbility(g,p,action);
 case'done':if(g.phase!=='reveal'||g.activeId!==p.id||g.speakerStage!=='speaking')fail('Сейчас не ваша очередь');return nextSpeaker(g,now);
 case'vote':{if(g.phase!=='vote'&&g.phase!=='runoff')fail('Голосование закрыто');if(Object.hasOwn(g.votes,p.id))fail('Ваш голос уже принят');const target=action.targetId;if(!target||target===p.id||!g.candidates.includes(target))return fail('Нельзя голосовать за этого участника');g.votes[p.id]=target;return alive(g).every(x=>Object.hasOwn(g.votes,x.id))?voteFinished(g,now):g}
 case'advice':if(g.phase!=='threat')fail('Сейчас нельзя отвечать');if(Object.hasOwn(g.advice,p.id))fail('Ответ уже принят');g.advice[p.id]=str(action.value,'совет',240);return alive(g).every(x=>Object.hasOwn(g.advice,x.id))?advance(g,now):g;
 default:return fail('Команда недоступна')
 }
}
export function getPublicView(g:Game,roster:Roster){
 const threatVisible=g.phase==='threat'||g.phase==='final';
 const votePhase=g.phase==='vote'||g.phase==='runoff';
 const ready=(id:string)=>g.phase==='reveal'?g.revealedThisRound.includes(id):votePhase?Object.hasOwn(g.votes,id):g.phase==='threat'?Object.hasOwn(g.advice,id):false;
 return{gameId:g.gameId,pace:g.pace,timing:{...g.timing},revision:g.revision,phaseId:g.phaseId,phase:g.phase,introBeat:g.introBeat,round:g.round,rounds:g.rounds,capacity:g.capacity,deadline:g.deadline,paused:g.paused,remainingMs:g.remainingMs,activeId:g.activeId,speakerStage:g.speakerStage,lastRevealed:g.lastRevealed?structuredClone(g.lastRevealed):null,
 scenario:{id:g.scenario.id,title:g.scenario.title,description:g.scenario.description,...(g.introBeat==='catastrophe'?{}:{shelter:g.scenario.shelter}),...(threatVisible?{threat:g.scenario.threat,finalChallenge:g.scenario.finalChallenge}:{})},
 categories:(g.players[0]?.cards??[]).map(c=>({id:c.categoryId,title:c.title})),
 players:g.players.map(p=>{const r=roster.find(x=>x.id===p.id);return{id:p.id,name:r?.name??'Участник',online:r?.online??true,seat:r?.seat,alive:p.alive,ready:votePhase?false:ready(p.id),revealed:p.cards.filter(c=>c.revealed).map(c=>({...c}))}}),
 abilityEvents:structuredClone(g.abilityEvents),lastAbility:g.abilityEvents.length?structuredClone(g.abilityEvents.at(-1)!):null,candidates:votePhase?[...g.candidates]:[],submitted:alive(g).filter(p=>ready(p.id)).length,eligible:alive(g).length,result:g.result?structuredClone(g.result):null,
 survivors:threatVisible?alive(g).map(p=>p.id):[],goalResults:g.phase==='final'?g.players.flatMap(p=>p.goal?[{playerId:p.id,kind:p.goal.kind,title:goalMeta[p.goal.kind].title,targetId:p.goal.targetId,achieved:goalAchieved(g,p)!}]:[]):[],advice:g.phase==='final'?{...g.advice}:{} }
}
export function getPlayerView(g:Game,id:string,roster:Roster){
 const p=g.players.find(x=>x.id===id);if(!p)fail('Игрок не найден');
 const submitted=Object.hasOwn(g.votes,id);const options=abilityOptions(g,p!);const ability=p!.ability,goal=p!.goal;const meta=ability?abilityMeta[ability.kind]:null;const visible=g.phase!=='intro'||g.introBeat==='briefing';
 return{...getPublicView(g,roster),me:{id,alive:p!.alive,cards:g.phase==='intro'&&g.introBeat!=='briefing'?[]:p!.cards.map(c=>({...c})),ability:visible&&ability&&meta?{kind:ability.kind,title:meta.title,description:meta.description,used:ability.used,canUse:options.length>0,options,inspected:ability.inspected?structuredClone(ability.inspected):undefined}:null,goal:visible&&goal?{kind:goal.kind,title:goalMeta[goal.kind].title,description:goalMeta[goal.kind].description(roster.find(x=>x.id===goal.targetId)?.name??'назначенный участник'),targetId:goal.targetId,achieved:goalAchieved(g,p!)}:null,voteTargetId:g.votes[id],canReveal:p!.alive&&!g.paused&&g.phase==='reveal'&&g.activeId===id&&g.speakerStage==='choose'&&!g.revealedThisRound.includes(id),canDone:p!.alive&&!g.paused&&g.phase==='reveal'&&g.activeId===id&&g.speakerStage==='speaking',canVote:p!.alive&&!g.paused&&(g.phase==='vote'||g.phase==='runoff')&&!submitted,canAdvise:!g.paused&&g.phase==='threat'&&!Object.hasOwn(g.advice,id),advice:g.advice[id]}}
}
