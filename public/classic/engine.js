export const ALPHABET="АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";
export const KINDS=["board","word","popular","closest","quiz"];
export function normalize(value){return String(value??"").trim().toLowerCase().replace(/ё/g,"е").replace(/[^а-яa-z0-9]+/g," ").trim().replace(/\s+/g," ")}
const fail=(s)=>{throw Error(s)};
function string(v,field,max=240){if(typeof v!=="string"||!v.trim()||v.trim().length>max)fail(field+" — от 1 до "+max+" символов.");return v.trim()}
function list(v,field,min,max){if(!Array.isArray(v)||v.length<min||v.length>max)fail(field+" — элементов: "+min+"–"+max+".");return v}
function int(v,field,min,max){if(!Number.isInteger(v)||v<min||v>max)fail(field+" — целое число от "+min+" до "+max+".");return v}
export function validatePack(kind,value){
 if(!KINDS.includes(kind)||!value||typeof value!=="object"||Array.isArray(value))fail("Неизвестный формат набора.");
 const title=string(value.title,"Название",60);
 if(kind==="board"){
  let seen=new Set();const categories=list(value.categories,"Категории",2,6).map((c,i)=>{
   const name=string(c?.name,"Категория "+(i+1),32);if(seen.has(normalize(name)))fail("Названия категорий должны отличаться.");seen.add(normalize(name));
   const used=new Set();const questions=list(c.questions,"Вопросы категории "+name,1,6).map((q,i)=>{
    const points=int(q?.points,"Стоимость",1,10000);if(used.has(points))fail("В категории "+name+" повторяется стоимость.");used.add(points);
    const base={points,question:string(q.question,"Вопрос "+(i+1),240),answer:string(q.answer,"Ответ "+(i+1),280)};
    if(q.type!==undefined){if(!["normal","cat","auction"].includes(q.type))fail("Тип вопроса: normal, cat или auction.");base.type=q.type}
    if(q.aliases!==undefined){const aliases=Array.isArray(q.aliases)?q.aliases:typeof q.aliases==="string"?q.aliases.split(","):null;if(!aliases||aliases.length>20)fail("До 20 вариантов правильного ответа.");base.aliases=[...new Set(aliases.map(a=>string(a,"Вариант ответа",120)).filter(normalize))]}
    if(q.catCategory!==undefined&&q.catCategory!==""){if(q.type!=="cat")fail("Скрытая тема только для кота в мешке.");base.catCategory=string(q.catCategory,"Скрытая тема",32)}
    return base;
   }).sort((a,b)=>a.points-b.points);return {name,questions};
  });const result={title,categories};if(value.finalQuestion!==undefined){const q=value.finalQuestion;if(!q||typeof q!=="object")fail("Некорректный финальный вопрос.");result.finalQuestion={category:string(q.category,"Тема финала",32),question:string(q.question,"Финальный вопрос",240),answer:string(q.answer,"Ответ финала",280),aliases:Array.isArray(q.aliases)?q.aliases.slice(0,20).map(a=>string(a,"Вариант финального ответа",120)):[]}}return result;
 }
 const items=list(value.items,"Задания",1,40).map((v,i)=>{
  const question=string(v?.question,"Задание "+(i+1),240);
  if(kind==="word"){const answer=string(v.answer,"Слово "+(i+1),24).toUpperCase();if(!/^[А-ЯЁ]+(?:[ -][А-ЯЁ]+)*$/.test(answer))fail("Слово: только русские буквы, дефис или пробел.");return {question,answer}}
  if(kind==="popular"){
   let seen=new Set();const answers=list(v.answers,"Ответы",3,6).map(a=>{
    const text=string(a?.text,"Ответ",42),points=int(a.points,"Очки",1,1000),aliases=typeof a.aliases==="string"?a.aliases.trim():"";
    if(aliases.length>160)fail("Синонимы — не более 160 символов.");
    let names=[text,...aliases.split(",")].map(normalize).filter(Boolean);if(!names.length||!normalize(text))fail("Ответ должен содержать буквы или цифры.");
    if(names.some(n=>seen.has(n)))fail("В одном вопросе ответы и синонимы не должны пересекаться.");names.forEach(n=>seen.add(n));return {text,points,aliases};
   });return {question,answers:answers.sort((a,b)=>b.points-a.points)}
  }
  if(kind==="closest"){
    if(typeof v.answer!=="number"||!Number.isFinite(v.answer)||Math.abs(v.answer)>1e12)fail("Ответ — число от −1 трлн до 1 трлн.");
    return {question,answer:v.answer,unit:v.unit?string(v.unit,"Единица измерения",18):""};
  }
  if(kind==="quiz"){
   const options=list(v.options,"Варианты ответа",4,4).map(o=>string(o,"Вариант",80));
   if(new Set(options.map(normalize)).size!==4)fail("Все четыре варианта должны различаться.");
   return {question,options,correct:int(v.correct,"Правильный вариант",0,3)};
  }
 });return {title,items}
}
export function setup(kind,pack,names){
 if(!Array.isArray(names)||names.length<2||names.length>10)fail("Нужно от двух до десяти игроков.");
 const players=names.map((name,i)=>({name:string(name,"Имя игрока",24),id:i,score:0}));if(new Set(players.map(p=>normalize(p.name))).size!==players.length)fail("Участникам нужны разные имена.");
 pack=validatePack(kind,pack);
 return {kind,pack,players,index:0,turn:0,phase:kind==="board"?"board":"prompt",used:[],current:null,guessed:[],matched:[],guesses:{},awarded:[],penalized:[],resolved:false,misses:0,last:""};
}
export function current(s){if(s.kind==="board"){if(s.boardFinal)return s.pack.finalQuestion;if(!s.current)return null;let [ci,qi]=s.current;return {...s.pack.categories[ci].questions[qi],category:s.pack.categories[ci].name}}
return s.pack.items[s.index]}
export function count(s){return s.kind==="board"?s.pack.categories.reduce((n,c)=>n+c.questions.length,0):s.pack.items.length}
export function select(s,c,q){if(s.phase!=="board"||!s.pack.categories[c]?.questions[q]||s.used.includes(c+":"+q))return false;s.current=[c,q];s.phase="prompt";resetRound(s);return true}
function resetRound(s){s.guessed=[];s.matched=[];s.guesses={};s.awarded=[];s.penalized=[];s.resolved=false;s.misses=0;s.last=""}
export function reveal(s){if(s.phase!=="prompt")return false;s.phase="revealed";if(s.kind==="closest"){
 const q=current(s), answered=s.players.filter(p=>Object.hasOwn(s.guesses,p.id));if(answered.length){const distance=p=>decimalDistance(s.guesses[p.id],q.answer),d=answered.map(distance).reduce((a,b)=>a<b?a:b);answered.filter(p=>distance(p)===d).forEach(p=>{p.score+=100;s.awarded.push(p.id)})}}
return true}
export function award(s,id,sign=1){const p=s.players.find(p=>p.id===id);if(!p||s.phase!=="revealed"||!["board","word","quiz"].includes(s.kind)||s.resolved)return false;
 const q=current(s);if(sign===-1&&s.kind==="board"){if(s.penalized.includes(id))return false;p.score-=q.points;s.penalized.push(id);return true}
 if(sign!==1||s.awarded.includes(id))return false;
 p.score+=s.kind==="board"?q.points:s.kind==="word"?500:100;s.awarded.push(id);if(s.kind!=="quiz")s.resolved=true;return true}
export function next(s){if(s.phase!=="revealed")return false;if(s.kind==="board"){s.used.push(s.current.join(":"));s.current=null;s.phase=s.used.length===count(s)?"final":"board"}else{s.index++;s.phase=s.index>=count(s)?"final":"prompt"}resetRound(s);return true}
export function setTurn(s,id){if(!s.players.some(p=>p.id===id))return false;s.turn=id;return true}
export function letter(s,value){if(s.kind!=="word"||s.phase!=="prompt"||!ALPHABET.includes(value)||value.length!==1||s.guessed.includes(value))return false;
 s.guessed.push(value);let n=current(s).answer.split("").filter(c=>c===value).length;
 if(n){s.players.find(p=>p.id===s.turn).score+=100*n;s.last=value+" · "+n+" × 100";if(current(s).answer.split("").every(c=>!ALPHABET.includes(c)||s.guessed.includes(c)))s.phase="revealed"}
 else{s.last=value+" · такой буквы нет";s.turn=(s.turn+1)%s.players.length}return true}
export function popularGuess(s,raw){if(s.kind!=="popular"||s.phase!=="prompt"||!normalize(raw))return false;const a=current(s).answers;let i=a.findIndex(v=>[v.text,...v.aliases.split(",")].map(normalize).includes(normalize(raw)));
 if(i<0){s.misses++;s.last="Нет на табло";s.turn=(s.turn+1)%s.players.length;return true}
 if(s.matched.includes(i)){s.last="Этот ответ уже открыт";return true}
 s.matched.push(i);s.players.find(p=>p.id===s.turn).score+=a[i].points;s.last="+"+a[i].points+" очков";if(s.matched.length===a.length)s.phase="revealed";else s.turn=(s.turn+1)%s.players.length;return true}
export function numericGuess(s,id,raw){if(s.kind!=="closest"||s.phase!=="prompt"||!s.players.some(p=>p.id===id))return false;const str=String(raw).trim().replace(",",".");if(str.length>18||!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(str)||!Number.isFinite(Number(str))||Math.abs(Number(str))>1e12)return false;const value=Number(str);try{if(decimalInteger(str)!==decimalInteger(value))return false}catch{return false}s.guesses[id]=value;return true}
export function clearNumeric(s,id){if(s.kind!=="closest"||s.phase!=="prompt")return false;delete s.guesses[id];return true}
export function ranking(s){return [...s.players].sort((a,b)=>b.score-a.score||a.id-b.id).map((p,i,all)=>({...p,rank:i&&p.score===all[i-1].score?all.findIndex(a=>a.score===p.score)+1:i+1}))}

// A true linear measuring scale, independent of rendering and scoring.
// Reserve separate rows when markers would collide; equal values stay at equal x.
export function numericAxis(s){
 const answer=current(s).answer,marks=s.players.flatMap((p,i)=>Object.hasOwn(s.guesses,p.id)?[{id:p.id,index:i+1,value:s.guesses[p.id],winner:s.awarded.includes(p.id)}]:[]);
 const values=[answer,...marks.map(m=>m.value)],low=Math.min(...values),high=Math.max(...values);
 const span=high-low,ratio=v=>span===0?.5:(v-low)/span,groups=[];
 for(const m of [...marks].sort((a,b)=>a.value-b.value||a.index-b.index)){
   m.ratio=ratio(m.value);
   let g=groups.at(-1);
   // One readable label for points that cannot be separated visually. Actual
   // individual marker ticks remain at the true x, not the cluster midpoint.
   if(!g||m.ratio-g.first>=.055){g={first:m.ratio,marks:[]};groups.push(g)}
   m.lane=g.marks.length;
   g.marks.push(m);
   g.ratio=g.marks.reduce((sum,p)=>sum+p.ratio,0)/g.marks.length;
   g.winner=g.marks.some(p=>p.winner);
 }
 return {low,high,answer,answerRatio:ratio(answer),marks,groups,lanes:Math.max(1,...groups.map(g=>g.marks.length))};

}

function decimalInteger(n){
 const [mantissa,exponent="0"]=String(n).toLowerCase().split("e");
 const negative=mantissa.startsWith("-"),[whole,fraction=""]=mantissa.replace(/^-/,"").split(".");
 const digits=BigInt(whole+fraction);if(digits===0n)return 0n;const power=324+Number(exponent)-fraction.length;if(power<0||power>400)throw new RangeError("Число вне точности");return (negative?-1n:1n)*digits*10n**BigInt(power);
}
export function decimalDistance(a,b){const d=decimalInteger(a)-decimalInteger(b);return d<0n?-d:d}
export function displayDistance(a,b){
 const digits=decimalDistance(a,b).toString().padStart(325,"0"),whole=digits.slice(0,-324),fraction=digits.slice(-324).replace(/0+$/,"");
 // Keep the exact canonical-decimal difference. Convert exceptionally long
 // fractions to exact exponent notation, rather than silently round.
 const grouped=whole.replace(/\B(?=(\d{3})+(?!\d))/g,"\u00a0");
 if(!fraction)return grouped;
 if(whole==="0"&&fraction.length>18){const at=fraction.search(/[1-9]/),significant=fraction.slice(at);return significant[0]+(significant.length>1?","+significant.slice(1):"")+"e-"+(at+1)}
 return grouped+","+fraction;
}

export function compactDistance(a,b){const exact=displayDistance(a,b);if(exact.length<=24)return {text:exact,exact};const approximate=Number(exact.replace(/\s/g,"").replace(",","."));const compact=approximate.toLocaleString("ru-RU",{maximumSignificantDigits:9});return {text:"≈ "+(compact.length>21||approximate<1e-6?approximate.toExponential(6).replace(".",","):compact),exact}}
