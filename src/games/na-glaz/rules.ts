
/** Independent rules for На глаз!, written from scratch. Server-only. */
export type Item={id:string;question:string;answer:number;unit:string;explanation:string;source:string;category:string};
export type Pack={schema:'na-glaz-pack';version:1;game:'na-glaz';title:string;items:Item[]};
export type Phase='prompt'|'reveal'|'score'|'final';
export type Actor={role:'host'|'player';id:string};
export type Action={type:'submit';phaseId:string;value:unknown}|{type:'advance'|'tick';phaseId:string};
export type RosterEntry={id:string;name:string;seat:number};
export type ResultRow={id:string;guess:number|null;distance:number|null;points:number;rank:number|null;exact:boolean};
export type Rank={id:string;score:number;rank:number};
export type Game={phase:Phase;phaseId:string;round:number;totalRounds:number;deadlineAt:number|null;playerIds:string[];items:Item[];scores:Record<string,number>;guesses:Record<string,number>;result:ResultRow[]|null};
export type Applied={ok:true;game:Game}|{ok:false;game:Game;error:string};
export const MIN_GUESS=-1_000_000_000,MAX_GUESS=1_000_000_000;
export const PROMPT_MS=25_000,REVEAL_MS=8_000,SCORE_MS=5_000;
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).length===expected.length&&expected.every(k=>own(v,k));
const numberOK=(x:unknown):x is number=>Number.isSafeInteger(x)&&Number(x)>=MIN_GUESS&&Number(x)<=MAX_GUESS;
function str(v:unknown,min:number,max:number,label:string){if(typeof v!=='string'||v.trim().length<min||v.length>max||/[\u0000-\u001f]/u.test(v))throw Error(label);return v.trim();}
export function validatePack(input:unknown):Pack{
 if(!plain(input)||!keys(input,['schema','version','game','title','items'])||input.schema!=='na-glaz-pack'||input.version!==1||input.game!=='na-glaz')throw Error('Неверный формат набора «На глаз!»');
 const title=str(input.title,1,100,'Укажите название набора');if(!Array.isArray(input.items)||input.items.length<4||input.items.length>5000)throw Error('Нужно от 4 до 5000 вопросов');
 const ids=new Set<string>(),prompts=new Set<string>();
 const items=input.items.map((v,i):Item=>{
  const label='Вопрос '+(i+1)+': ';
  if(!plain(v)||!keys(v,['id','question','answer','unit','explanation','source','category']))throw Error(label+'неверные поля');
  const id=str(v.id,1,64,label+'некорректный ID');if(!/^[a-zA-Z0-9_-]+$/u.test(id)||ids.has(id))throw Error(label+'повторный или неверный ID');ids.add(id);
  const question=str(v.question,1,240,label+'текст не должен быть пустым или длиннее 240 знаков');
  const canonical=question.toLocaleLowerCase('ru').replace(/\s+/gu,' ').trim();if(prompts.has(canonical))throw Error(label+'повторный вопрос');prompts.add(canonical);
  if(!numberOK(v.answer))throw Error(label+'ответ должен быть целым числом от −1 000 000 000 до 1 000 000 000');
  const unit=str(v.unit,1,30,label+'укажите единицу');
  const explanation=str(v.explanation,1,280,label+'укажите объяснение');
  const source=str(v.source,0,500,label+'неверный источник');
  if(source){try{let u=new URL(source);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{throw Error(label+'источник должен быть HTTPS-ссылкой');}}
  const category=str(v.category,1,50,label+'укажите категорию');
  return {id,question,answer:v.answer,unit,explanation,source,category};
 });
 return {schema:'na-glaz-pack',version:1,game:'na-glaz',title,items};
}
function seeded(seed:number){let x=(seed>>>0)||0x9e3779b9;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
function clockOK(now:number){if(!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-PROMPT_MS)throw Error('Некорректное время сервера');}
function identifier(round:number,phase:Phase){return round+':'+phase;}
function transition(g:Game,phase:Phase,now:number,round=g.round):Game{
 const length=phase==='prompt'?PROMPT_MS:phase==='reveal'?REVEAL_MS:phase==='score'?SCORE_MS:0;
 return {...g,phase,phaseId:identifier(round,phase),round,deadlineAt:length?now+length:null};
}
export function createGame({items,playerIds,seed,roundCount=4,now}:{items:unknown;playerIds:string[];seed:number;roundCount?:number;now:number}):Game{
 clockOK(now);if(!Number.isSafeInteger(seed))throw Error('Некорректный seed');
 if(!Array.isArray(playerIds)||playerIds.length<4||playerIds.length>10||new Set(playerIds).size!==playerIds.length||!playerIds.every(id=>typeof id==='string'&&id.length>0&&id.length<=128))throw Error('Нужно от 4 до 10 разных игроков');
 if(!Number.isInteger(roundCount)||roundCount<3||roundCount>5)throw Error('Нужно от 3 до 5 раундов');
 const valid=validatePack({schema:'na-glaz-pack',version:1,game:'na-glaz',title:'Партия',items}).items;
 if(valid.length<roundCount)throw Error('Недостаточно вопросов для выбранных раундов');
 const next=seeded(seed);for(let i=valid.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[valid[i],valid[j]]=[valid[j],valid[i]];}
 return {phase:'prompt',phaseId:identifier(1,'prompt'),round:1,totalRounds:roundCount,deadlineAt:now+PROMPT_MS,playerIds:[...playerIds],items:valid.slice(0,roundCount),scores:Object.fromEntries(playerIds.map(id=>[id,0])),guesses:{},result:null};
}
export function scoreRound(playerIds:readonly string[],guesses:Readonly<Record<string,number>>,answer:number,multiplier=1):ResultRow[]{
 if(!numberOK(answer)||![1,2].includes(multiplier))throw Error('Неверное число или множитель');
 const accepted=playerIds.filter(id=>own(guesses,id)&&numberOK(guesses[id])).map(id=>({id,guess:guesses[id],distance:Math.abs(guesses[id]-answer)}));
 const byId=new Map(accepted.map(row=>[row.id,row]));
 // Strict comparisons guarantee equal distance -> identical gain and rank.
 const rows=playerIds.map((id):ResultRow=>{
  const row=byId.get(id);if(!row)return {id,guess:null,distance:null,points:0,rank:null,exact:false};
  const closer=accepted.filter(r=>r.distance<row.distance).length;
  const farther=accepted.filter(r=>r.distance>row.distance).length;
  return {id,guess:row.guess,distance:row.distance,points:(1+farther+(row.distance===0?2:0))*multiplier,rank:1+closer,exact:row.distance===0};
 });
 return rows.sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)||playerIds.indexOf(a.id)-playerIds.indexOf(b.id));
}
function reveal(g:Game,now:number):Game{
 const result=scoreRound(g.playerIds,g.guesses,g.items[g.round-1].answer,g.round===g.totalRounds?2:1);
 const scores=Object.fromEntries(g.playerIds.map(id=>[id,g.scores[id]+(result.find(r=>r.id===id)?.points??0)]));
 return transition({...g,scores,result},'reveal',now);
}
function advance(g:Game,now:number):Game{
 if(g.phase==='reveal')return transition(g,'score',now);
 if(g.phase==='score')return g.round===g.totalRounds?transition(g,'final',now):transition({...g,guesses:{},result:null},'prompt',now,g.round+1);
 return g;
}
export function applyGameAction(g:Game,actor:Actor,action:Action,now:number):Applied{
 const fail=(error:string,game=g):Applied=>({ok:false,game,error});const pass=(game:Game):Applied=>({ok:true,game});
 clockOK(now);if(!action||action.phaseId!==g.phaseId)return fail('Этот этап уже закончился');
 if(action.type==='submit'){
  if(actor.role!=='player'||!g.playerIds.includes(actor.id))return fail('Нет доступа к ответам');
  if(g.phase!=='prompt')return fail('Приём ответов завершён');
  if(g.deadlineAt!==null&&now>=g.deadlineAt)return fail('Время вышло');
  if(own(g.guesses,actor.id))return g.guesses[actor.id]===action.value?pass(g):fail('Ответ уже принят');
  if(!numberOK(action.value))return fail('Введите целое число от −1 000 000 000 до 1 000 000 000');
  const next={...g,guesses:{...g.guesses,[actor.id]:action.value}};
  return pass(g.playerIds.every(id=>own(next.guesses,id))?reveal(next,now):next);
 }
 if(actor.role!=='host')return fail('Действие доступно ведущему');
 if(action.type==='tick'){
  if(g.deadlineAt===null||now<g.deadlineAt)return pass(g);
  return pass(g.phase==='prompt'?reveal(g,now):advance(g,now));
 }
 if(action.type==='advance'){
  if(g.phase!=='reveal'&&g.phase!=='score')return fail('Сейчас нельзя перейти дальше');
  return pass(advance(g,now));
 }
 return fail('Неизвестное действие');
}
function ranks(g:Game):Rank[]{return g.playerIds.map(id=>({id,score:g.scores[id],rank:1+g.playerIds.filter(other=>g.scores[other]>g.scores[id]).length})).sort((a,b)=>a.rank-b.rank||g.playerIds.indexOf(a.id)-g.playerIds.indexOf(b.id));}
function question(g:Game){const q=g.items[g.round-1];return {text:q.question,unit:q.unit,category:q.category};}
function publicResult(g:Game){if(!g.result||!['reveal','score'].includes(g.phase))return undefined;const q=g.items[g.round-1];return {answer:q.answer,explanation:q.explanation,source:q.source,rows:g.result.map(r=>({...r}))};}
export function getPublicView(g:Game,roster:readonly RosterEntry[]){
 return {phase:g.phase,phaseId:g.phaseId,round:g.round,totalRounds:g.totalRounds,deadlineAt:g.deadlineAt,multiplier:g.round===g.totalRounds?2:1,
  question:g.phase==='final'?undefined:question(g),
  players:g.playerIds.map((id,i)=>{const entry=roster.find(r=>r.id===id);return {id,name:entry?.name??'Игрок '+(i+1),seat:entry?.seat??i,submitted:own(g.guesses,id),score:g.scores[id]};}),
  result:publicResult(g),ranks:ranks(g)};
}
export function getPlayerView(g:Game,id:string){
 if(!g.playerIds.includes(id))throw Error('Игрок не участвует в партии');
 const submitted=own(g.guesses,id);
 return {phase:g.phase,phaseId:g.phaseId,round:g.round,totalRounds:g.totalRounds,deadlineAt:g.deadlineAt,multiplier:g.round===g.totalRounds?2:1,
  question:g.phase==='final'?undefined:question(g),submitted,guess:submitted?g.guesses[id]:null,score:g.scores[id],result:publicResult(g),ranks:g.phase==='final'?ranks(g):undefined};
}
