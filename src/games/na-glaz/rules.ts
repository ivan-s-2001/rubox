
/** Four independent measurement tests. Server-only, deterministic and immutable. */
export type Item={id:string;question:string;answer:number;unit:string;explanation:string;source:string;category:string};
export type Comparison={id:string;leftId:string;rightId:string};
export type Pack={schema:'na-glaz-pack';version:2;game:'na-glaz';title:string;items:Item[];comparisons:Comparison[]};
export type Phase='prompt'|'hint'|'revise'|'reveal'|'score'|'final';
export type RoundKind='single'|'range'|'recheck'|'difference';
export type Direction='left'|'right'|'equal';
export type Interval={lower:number;upper:number};
export type Difference={direction:Direction;gap:number};
export type Actor={role:'host'|'player';id:string};
export type Action={type:'submit';phaseId:string;value:unknown}|{type:'keep'|'advance'|'tick';phaseId:string};
export type RosterEntry={id:string;name:string;seat:number};
export type ResultRow={id:string;guess:number|null;distance:number|null;points:number;rank:number|null;exact:boolean;range?:Interval&{width:number;hit:boolean};firstGuess?:number|null;direction?:Direction;directionCorrect?:boolean};
export type Rank={id:string;score:number;rank:number};
type Test={kind:'single'|'range'|'recheck';item:Item}|{kind:'difference';pair:Comparison;left:Item;right:Item};
export type Game={gameId:string;phase:Phase;phaseId:string;round:number;totalRounds:number;deadlineAt:number|null;playerIds:string[];tests:Test[];scores:Record<string,number>;guesses:Record<string,number|Interval|Difference>;revisions:Record<string,number>;kept:Record<string,boolean>;result:ResultRow[]|null};
export type Applied={ok:true;game:Game}|{ok:false;game:Game;error:string};
export const MIN_GUESS=-1_000_000_000,MAX_GUESS=1_000_000_000;
export const PROMPT_MS=25_000,REVEAL_MS=9_000,SCORE_MS=5_000,HINT_MS=4_000,REVISE_MS=15_000;
const LIMITS:Record<RoundKind,number>={single:PROMPT_MS,range:30_000,recheck:22_000,difference:30_000};
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
const plain=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).length===expected.length&&expected.every(k=>own(v,k));
const numberOK=(x:unknown):x is number=>Number.isSafeInteger(x)&&Number(x)>=MIN_GUESS&&Number(x)<=MAX_GUESS;
function str(v:unknown,min:number,max:number,label:string){if(typeof v!=='string'||v.trim().length<min||v.length>max||/[\u0000-\u001f]/u.test(v))throw Error(label);return v.trim();}
export function validatePack(input:unknown):Pack{
 if(!plain(input)||input.schema!=='na-glaz-pack'||input.game!=='na-glaz'||!((input.version===1&&keys(input,['schema','version','game','title','items']))||(input.version===2&&keys(input,['schema','version','game','title','items','comparisons']))))throw Error('Неверный формат набора «На глаз!»');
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
 const comparisons=input.version===1?inferComparisons(items):validateComparisons(input.comparisons,items);
 return {schema:'na-glaz-pack',version:2,game:'na-glaz',title,items,comparisons};
}

export function inferComparisons(items:readonly Item[]):Comparison[]{
 const groups=new Map<string,Item[]>();for(const item of items){const group=groups.get(item.unit)||[];group.push(item);groups.set(item.unit,group);}
 // Adjacent counts only: linear after sorting; never construct O(5000²) pairs.
 const result:Comparison[]=[];for(const group of groups.values()){const ordered=[...group].sort((a,b)=>a.answer-b.answer||a.id.localeCompare(b.id));for(let i=1;i<ordered.length;i++){const a=ordered[i-1],b=ordered[i];if(Math.abs(a.answer-b.answer)<=MAX_GUESS)result.push({id:'pair-'+result.length,leftId:a.id,rightId:b.id});}}
 return result;
}
function validateComparisons(raw:unknown,items:readonly Item[]):Comparison[]{
 if(!Array.isArray(raw)||raw.length>5000)throw Error('Нужно не больше 5000 пар для сравнения.');
 const byId=new Map(items.map(item=>[item.id,item])),ids=new Set<string>(),pairs=new Set<string>();
 return raw.map((v,i)=>{const label='Пара '+(i+1)+': ';if(!plain(v)||!keys(v,['id','leftId','rightId']))throw Error(label+'неверные поля');
  const id=str(v.id,1,64,label+'некорректный ID'),leftId=str(v.leftId,1,64,label+'нет первого вопроса'),rightId=str(v.rightId,1,64,label+'нет второго вопроса');
  if(!/^[a-zA-Z0-9_-]+$/u.test(id)||ids.has(id))throw Error(label+'повторный или неверный ID');ids.add(id);
  const a=byId.get(leftId),b=byId.get(rightId);if(!a||!b||a.id===b.id||a.unit!==b.unit||Math.abs(a.answer-b.answer)>MAX_GUESS)throw Error(label+'выберите два разных вопроса с одинаковой единицей и разницей до 1 млрд.');
  const canonical=[leftId,rightId].sort().join('|');if(pairs.has(canonical))throw Error(label+'повторная пара');pairs.add(canonical);
  return {id,leftId,rightId};
 });
}
function seeded(seed:number){let x=(seed>>>0)||0x9e3779b9;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
function shuffle<T>(input:readonly T[],next:()=>number){const a=[...input];for(let i=a.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function clockOK(now:number){if(!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-30_000)throw Error('Некорректное время сервера');}
function identifier(gameId:string,round:number,phase:Phase){return gameId+':'+round+':'+phase;}
function current(g:Game){return g.tests[g.round-1];}
function transition(g:Game,phase:Phase,now:number,round=g.round):Game{
 const length=phase==='prompt'?LIMITS[g.tests[round-1].kind]:phase==='hint'?HINT_MS:phase==='revise'?REVISE_MS:phase==='reveal'?REVEAL_MS:phase==='score'?SCORE_MS:0;
 return {...g,phase,phaseId:identifier(g.gameId,round,phase),round,deadlineAt:length?now+length:null};
}
export function createGame({items,comparisons,playerIds,seed,roundCount=4,now,gameId='match-'+seed+'-'+now}:{items:unknown;comparisons?:unknown;playerIds:string[];seed:number;roundCount?:number;now:number;gameId?:string}):Game{
 clockOK(now);if(!Number.isSafeInteger(seed)||typeof gameId!=='string'||!gameId||gameId.length>128)throw Error('Некорректный ID или seed');
 if(!Array.isArray(playerIds)||playerIds.length<4||playerIds.length>10||new Set(playerIds).size!==playerIds.length||!playerIds.every(id=>typeof id==='string'&&id.length>0&&id.length<=128))throw Error('Нужно от 4 до 10 разных игроков');
 if(roundCount!==4)throw Error('В этой версии четыре разных испытания.');
 const pack=validatePack(comparisons===undefined?{schema:'na-glaz-pack',version:1,game:'na-glaz',title:'Партия',items}:{schema:'na-glaz-pack',version:2,game:'na-glaz',title:'Партия',items,comparisons});
 if(pack.items.length<5||!pack.comparisons.length)throw Error('Для четырёх испытаний нужны минимум пять разных вопросов и пара с одинаковой единицей измерения. Добавьте её в редакторе.');
 const next=seeded(seed),selectedPair=shuffle(pack.comparisons,next)[0];
 // Inferred pairs are sorted by value for efficiency; randomly swap operands
 // so direction never becomes predictable from storage order.
 const pair=next()<.5?selectedPair:{...selectedPair,leftId:selectedPair.rightId,rightId:selectedPair.leftId};
 const left=pack.items.find(x=>x.id===pair.leftId)!,right=pack.items.find(x=>x.id===pair.rightId)!;
 // Pick the pair first, then three distinct questions: no seen answer repeats.
 const remaining=shuffle(pack.items.filter(x=>x.id!==left.id&&x.id!==right.id),next);
 const tests:Test[]=[{kind:'single',item:remaining[0]},{kind:'range',item:remaining[1]},{kind:'recheck',item:remaining[2]},{kind:'difference',pair,left,right}];
 return {gameId,phase:'prompt',phaseId:identifier(gameId,1,'prompt'),round:1,totalRounds:4,deadlineAt:now+LIMITS.single,playerIds:[...playerIds],tests,scores:Object.fromEntries(playerIds.map(id=>[id,0])),guesses:{},revisions:{},kept:{},result:null};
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

function intervalOK(v:unknown):v is Interval{return plain(v)&&keys(v,['lower','upper'])&&numberOK(v.lower)&&numberOK(v.upper)&&v.lower<=v.upper;}
function directionOK(v:unknown):v is Direction{return v==='left'||v==='right'||v==='equal';}
function differenceOK(v:unknown):v is Difference{return plain(v)&&keys(v,['direction','gap'])&&directionOK(v.direction)&&numberOK(v.gap)&&v.gap>=0;}
export function scoreRange(playerIds:readonly string[],guesses:Readonly<Record<string,unknown>>,answer:number):ResultRow[]{
 if(!numberOK(answer))throw Error('Некорректный ответ');
 const accepted=playerIds.filter(id=>own(guesses,id)&&intervalOK(guesses[id])).map(id=>{const {lower,upper}=guesses[id] as Interval;return{id,lower,upper,width:upper-lower,hit:answer>=lower&&answer<=upper};});
 const hits=accepted.filter(r=>r.hit),byId=new Map(accepted.map(r=>[r.id,r]));
 const rows=playerIds.map((id):ResultRow=>{const r=byId.get(id);if(!r)return{id,guess:null,distance:null,points:0,rank:null,exact:false};
  const {lower,upper,width,hit}=r;const exact=hit&&width===0;
  return {id,guess:null,distance:hit?0:Math.min(Math.abs(answer-lower),Math.abs(answer-upper)),points:hit?1+hits.filter(other=>other.width>width).length+(exact?2:0):0,rank:hit?1+hits.filter(other=>other.width<width).length:null,exact,range:{lower,upper,width,hit}};
 });
 return rows.sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||(a.distance??Infinity)-(b.distance??Infinity)||playerIds.indexOf(a.id)-playerIds.indexOf(b.id));
}
function correctDirection(left:number,right:number):Direction{return left>right?'left':left<right?'right':'equal';}
export function scoreDifference(playerIds:readonly string[],guesses:Readonly<Record<string,unknown>>,left:number,right:number):ResultRow[]{
 const target=Math.abs(left-right),direction=correctDirection(left,right);if(!numberOK(left)||!numberOK(right)||target>MAX_GUESS)throw Error('Некорректная пара');
 const valid=Object.fromEntries(playerIds.filter(id=>own(guesses,id)&&differenceOK(guesses[id])).map(id=>[id,guesses[id] as Difference]));
 const gaps=Object.fromEntries(Object.entries(valid).map(([id,v])=>[id,v.gap]));
 return scoreRound(playerIds,gaps,target,1).map(row=>{if(!own(valid,row.id))return row;const dir=valid[row.id].direction,correct=dir===direction;return {...row,direction:dir,directionCorrect:correct,points:(row.points+(correct?1:0))*2};});
}
function numericGuesses(g:Game){return Object.fromEntries(g.playerIds.filter(id=>own(g.guesses,id)&&numberOK(g.guesses[id])).map(id=>[id,g.guesses[id] as number]));}
function finalRechecked(g:Game){return Object.fromEntries(Object.entries(numericGuesses(g)).map(([id,first])=>[id,own(g.revisions,id)?g.revisions[id]:first]));}
function eligible(g:Game){return g.playerIds.filter(id=>own(g.guesses,id)&&numberOK(g.guesses[id]));}
function hint(g:Game){const first=eligible(g).map(id=>g.guesses[id] as number).sort((a,b)=>a-b),n=first.length;
 return {median:n<3?null:n%2?first[(n-1)/2]:(first[n/2-1]+first[n/2])/2,count:n};
}
function reveal(g:Game,now:number):Game{
 const t=current(g);let result:ResultRow[];
 if(t.kind==='range')result=scoreRange(g.playerIds,g.guesses,t.item.answer);
 else if(t.kind==='difference')result=scoreDifference(g.playerIds,g.guesses,t.left.answer,t.right.answer);
 else if(t.kind==='recheck')result=scoreRound(g.playerIds,finalRechecked(g),t.item.answer).map(row=>({...row,firstGuess:own(g.guesses,row.id)?g.guesses[row.id] as number:null}));
 else result=scoreRound(g.playerIds,numericGuesses(g),t.item.answer);
 const scores=Object.fromEntries(g.playerIds.map(id=>[id,g.scores[id]+(result.find(r=>r.id===id)?.points??0)]));return transition({...g,scores,result},'reveal',now);
}
function closePrompt(g:Game,now:number){return current(g).kind==='recheck'&&eligible(g).length?transition(g,'hint',now):reveal(g,now);}
function advance(g:Game,now:number):Game{
 if(g.phase==='prompt')return closePrompt(g,now);
 if(g.phase==='hint')return transition(g,'revise',now);
 if(g.phase==='revise')return reveal(g,now);
 if(g.phase==='reveal')return transition(g,'score',now);
 if(g.phase==='score')return g.round===g.totalRounds?transition(g,'final',now):transition({...g,guesses:{},revisions:{},kept:{},result:null},'prompt',now,g.round+1);
 return g;
}
function validateValue(t:Test,value:unknown){return t.kind==='range'?intervalOK(value):t.kind==='difference'?differenceOK(value):numberOK(value);}
function sameValue(a:unknown,b:unknown){if(numberOK(a)&&numberOK(b))return a===b;if(intervalOK(a)&&intervalOK(b))return a.lower===b.lower&&a.upper===b.upper;if(differenceOK(a)&&differenceOK(b))return a.direction===b.direction&&a.gap===b.gap;return false;}
function copyValue(v:number|Interval|Difference){return typeof v==='number'?v:{...v};}
function validError(t:Test){return t.kind==='range'?'Укажите две целые границы от −1 млрд до +1 млрд, нижняя не больше верхней.':t.kind==='difference'?'Укажите сторону и целую неотрицательную разницу до 1 млрд.':'Введите целое число от −1 млрд до +1 млрд.';}
export function applyGameAction(g:Game,actor:Actor,action:Action,now:number):Applied{
 const fail=(error:string):Applied=>({ok:false,game:g,error}),pass=(game:Game):Applied=>({ok:true,game});
 clockOK(now);if(!action||action.phaseId!==g.phaseId)return fail('Этот этап уже закончился');
 if(action.type==='submit'||action.type==='keep'){
  if(actor.role!=='player'||!g.playerIds.includes(actor.id))return fail('Нет доступа к ответам');
  if(g.phase!=='prompt'&&g.phase!=='revise')return fail('Приём ответов завершён');
  if(g.deadlineAt!==null&&now>=g.deadlineAt)return fail('Время вышло');
  const t=current(g),id=actor.id;
  if(g.phase==='revise'){
    if(t.kind!=='recheck'||!eligible(g).includes(id))return fail('Первый замер не был принят.');
    const kept=action.type==='keep';
    const value=kept?g.guesses[id]:action.type==='submit'?action.value:undefined;
    if(!numberOK(value))return fail(validError(t));
    if(own(g.revisions,id))return g.revisions[id]===value&&!!g.kept[id]===kept?pass(g):fail('Перепроверка уже принята.');
    const next={...g,revisions:{...g.revisions,[id]:value},kept:{...g.kept,[id]:kept}};
    return pass(eligible(g).every(p=>own(next.revisions,p))?reveal(next,now):next);
  }
  if(action.type!=='submit')return fail('Сначала сделайте замер.');
  if(own(g.guesses,id))return sameValue(g.guesses[id],action.value)?pass(g):fail('Ответ уже принят.');
  if(!validateValue(t,action.value))return fail(validError(t));
  const next={...g,guesses:{...g.guesses,[id]:copyValue(action.value as number|Interval|Difference)}};
  return pass(g.playerIds.every(p=>own(next.guesses,p))?closePrompt(next,now):next);
 }
 if(actor.role!=='host')return fail('Действие доступно ведущему.');
 if(action.type==='tick')return pass(g.deadlineAt===null||now<g.deadlineAt?g:advance(g,now));
 if(action.type==='advance')return g.phase==='reveal'||g.phase==='score'?pass(advance(g,now)):fail('Сейчас нельзя перейти дальше.');
 return fail('Неизвестное действие.');
}
function ranks(g:Game):Rank[]{return g.playerIds.map(id=>({id,score:g.scores[id],rank:1+g.playerIds.filter(other=>g.scores[other]>g.scores[id]).length})).sort((a,b)=>a.rank-b.rank||g.playerIds.indexOf(a.id)-g.playerIds.indexOf(b.id));}
function question(g:Game){const t=current(g);if(t.kind==='difference')return {text:'Какая величина больше и на сколько?',unit:t.left.unit,category:'Контрольная',kind:t.kind,comparison:{leftText:t.left.question,rightText:t.right.question}};
 return {text:t.item.question,unit:t.item.unit,category:t.item.category,kind:t.kind};}
function publicResult(g:Game){if(!g.result||!['reveal','score'].includes(g.phase))return undefined;const t=current(g),rows=g.result.map(r=>({...r,range:r.range?{...r.range}:undefined}));
 if(t.kind==='difference')return {answer:Math.abs(t.left.answer-t.right.answer),explanation:'Разница между двумя величинами.',source:'',comparison:{direction:correctDirection(t.left.answer,t.right.answer),left:{answer:t.left.answer,explanation:t.left.explanation,source:t.left.source},right:{answer:t.right.answer,explanation:t.right.explanation,source:t.right.source}},rows};
 return {answer:t.item.answer,explanation:t.item.explanation,source:t.item.source,rows};}
function isSubmitted(g:Game,id:string){return g.phase==='revise'?own(g.revisions,id):own(g.guesses,id);}
/** Public readiness only; never returns values or accuracy before reveal. */
function publicStatus(g:Game,id:string):'thinking'|'accepted'|'skipped'|'done'{
 if(g.phase==='final')return 'done';
 if(g.phase==='prompt')return own(g.guesses,id)?'accepted':'thinking';
 if(g.phase==='hint')return own(g.guesses,id)?'accepted':'skipped';
 if(g.phase==='revise')return !own(g.guesses,id)?'skipped':own(g.revisions,id)?'accepted':'thinking';
 return own(g.guesses,id)?'accepted':'skipped';
}
function shared(g:Game){return {phase:g.phase,phaseId:g.phaseId,round:g.round,totalRounds:g.totalRounds,deadlineAt:g.deadlineAt,multiplier:current(g).kind==='difference'?2:1,roundKind:current(g).kind,question:g.phase==='final'?undefined:question(g),hint:['hint','revise'].includes(g.phase)&&current(g).kind==='recheck'?hint(g):undefined};}
export function getPublicView(g:Game,roster:readonly RosterEntry[]){
 return {...shared(g),players:g.playerIds.map((id,i)=>{const entry=roster.find(r=>r.id===id);return {id,name:entry?.name??'Игрок '+(i+1),seat:entry?.seat??i,submitted:isSubmitted(g,id),status:publicStatus(g,id),score:g.scores[id]};}),result:publicResult(g),ranks:ranks(g)};
}
export function getPlayerView(g:Game,id:string){
 if(!g.playerIds.includes(id))throw Error('Игрок не участвует в партии');
 const t=current(g),submitted=isSubmitted(g,id),first=own(g.guesses,id)?g.guesses[id]:null;
 const guess=numberOK(first)?(t.kind==='recheck'&&own(g.revisions,id)?g.revisions[id]:first):differenceOK(first)?first.gap:null;
 const range=intervalOK(first)?{...first}:undefined,direction=differenceOK(first)?first.direction:undefined,firstGuess=t.kind==='recheck'&&numberOK(first)?first:undefined;
 const canSubmit=g.phase==='prompt'?!submitted:g.phase==='revise'&&numberOK(first)&&!submitted;
 return {...shared(g),submitted,canSubmit,guess,range,direction,firstGuess,retained:t.kind==='recheck'&&numberOK(first)&&(!own(g.revisions,id)||!!g.kept[id]),score:g.scores[id],result:publicResult(g),ranks:g.phase==='final'?ranks(g):undefined};
}

