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
    return {points,question:string(q.question,"Вопрос "+(i+1),240),answer:string(q.answer,"Ответ "+(i+1),280)};
   }).sort((a,b)=>a.points-b.points);return {name,questions};
  });return {title,categories};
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
export function current(s){if(s.kind==="board"){if(!s.current)return null;let [ci,qi]=s.current;return {...s.pack.categories[ci].questions[qi],category:s.pack.categories[ci].name}}
return s.pack.items[s.index]}
export function count(s){return s.kind==="board"?s.pack.categories.reduce((n,c)=>n+c.questions.length,0):s.pack.items.length}
export function select(s,c,q){if(s.phase!=="board"||!s.pack.categories[c]?.questions[q]||s.used.includes(c+":"+q))return false;s.current=[c,q];s.phase="prompt";resetRound(s);return true}
function resetRound(s){s.guessed=[];s.matched=[];s.guesses={};s.awarded=[];s.penalized=[];s.resolved=false;s.misses=0;s.last=""}
export function reveal(s){if(s.phase!=="prompt")return false;s.phase="revealed";if(s.kind==="closest"){
 const q=current(s), answered=s.players.filter(p=>Object.hasOwn(s.guesses,p.id));if(answered.length){const d=Math.min(...answered.map(p=>Math.abs(s.guesses[p.id]-q.answer)));answered.filter(p=>Math.abs(Math.abs(s.guesses[p.id]-q.answer)-d)<=Math.max(1e-8,d*1e-12)).forEach(p=>{p.score+=100;s.awarded.push(p.id)})}}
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
export function numericGuess(s,id,raw){if(s.kind!=="closest"||s.phase!=="prompt"||!s.players.some(p=>p.id===id))return false;const str=String(raw).trim().replace(",",".");if(!/^-?\d+(?:\.\d+)?$/.test(str)||!Number.isFinite(Number(str))||Math.abs(Number(str))>1e12)return false;s.guesses[id]=Number(str);return true}
export function clearNumeric(s,id){if(s.kind!=="closest"||s.phase!=="prompt")return false;delete s.guesses[id];return true}
export function ranking(s){return [...s.players].sort((a,b)=>b.score-a.score||a.id-b.id).map((p,i,all)=>({...p,rank:i&&p.score===all[i-1].score?all.findIndex(a=>a.score===p.score)+1:i+1}))}
