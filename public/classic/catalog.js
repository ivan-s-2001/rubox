// Local, private content catalog. Only a sampled game pack is handed to the TV engine.
import {KINDS,normalize,validatePack} from "./engine.js";
export const CATALOG_SCHEMA="rubox-classic-catalog", CATALOG_VERSION=1, CATALOG_LIMIT=5000;
const DB="rubox-classic-content-v1", KEY="rubox-classic-catalog-v1:";
const clone=v=>JSON.parse(JSON.stringify(v));
const fail=(s)=>{throw new Error(s)};
const ensureKind=k=>{if(!KINDS.includes(k))fail("Неизвестная игра.")};
const int=(v,label,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)fail(label+": целое число от "+min+" до "+max+".");return v};
function title(v){if(typeof v!=="string"||!v.trim()||v.trim().length>60)fail("Название банка: от 1 до 60 символов.");return v.trim()}
function row(kind,v){
 if(!v||typeof v!=="object"||Array.isArray(v))fail("Ожидается объект задания.");
 if(kind==="board"){
   // Temporary category is distinct even if a real category happens to use this name.
   const other=normalize(v.category)==="временная категория"?"Другая категория":"Временная категория";
   const c=validatePack("board",{title:"Проверка",categories:[{name:v.category,questions:[{points:v.points,question:v.question,answer:v.answer,type:v.type,aliases:v.aliases,catCategory:v.catCategory}]},{name:other,questions:[{points:1,question:"Проверка",answer:"Ответ"}]}]});
   if(!normalize(c.categories[0].name))fail("Название категории должно содержать буквы или цифры.");
   return {category:c.categories[0].name,...c.categories[0].questions[0]};
 }
 return validatePack(kind,{title:"Проверка",items:[v]}).items[0];
}
function groups(items){const g=new Map();for(const item of items){const key=normalize(item.category);let c=g.get(key);if(!c){c={name:item.category,byPoint:new Map()};g.set(key,c)}if(!c.byPoint.has(item.points))c.byPoint.set(item.points,[]);c.byPoint.get(item.points).push(item)}return [...g.values()]}
function legacy(kind,value){
 if(kind==="board"&&Array.isArray(value.categories))return {...value,items:value.categories.flatMap(c=>Array.isArray(c?.questions)?c.questions.map(q=>({...q,category:c.name})): [{category:c?.name}])};
 return value;
}
function inferred(kind,items){
 if(kind!=="board")return {count:Math.max(1,Math.min(10,items.length))};
 const g=groups(items),amounts=g.map(c=>c.byPoint.size).sort((a,b)=>b-a);
 let categoryCount=Math.max(2,Math.min(4,g.length));let rows=Math.max(1,Math.min(5,amounts[categoryCount-1]??1));
 // Use a larger row/column grid only if the existing bank actually has it.
 return {categoryCount,rows};
}
function options(kind,value,items){const d=inferred(kind,items),s=value&&typeof value==="object"?value:{};
 return kind==="board"?{categoryCount:int(s.categoryCount??d.categoryCount,"Категорий в игре",2,6),rows:int(s.rows??d.rows,"Вопросов на категорию",1,6)}:{count:int(s.count??d.count,"Раундов в игре",1,40)};
}
export function catalogFromPack(kind,pack){ensureKind(kind);return validateCatalog(kind,legacy(kind,pack))}
export function validateCatalog(kind,input){
 ensureKind(kind);
 if(Array.isArray(input))input={title:"Мои вопросы",items:input};
 if(!input||typeof input!=="object")fail("Ожидается JSON-объект или массив заданий.");
 if(input.schema!==undefined&&(input.schema!==CATALOG_SCHEMA||input.version!==CATALOG_VERSION))fail("Неизвестная версия формата.");
 if(input.kind!==undefined&&input.kind!==kind)fail("Этот банк предназначен для другой игры.");
 input=legacy(kind,input);
 const name=title(input.title);if(!Array.isArray(input.items)||!input.items.length||input.items.length>CATALOG_LIMIT)fail("Заданий должно быть от 1 до "+CATALOG_LIMIT+".");
 const items=[],seen=new Map(),errors=[];let errorsTotal=0;
 for(let i=0;i<input.items.length;i++){
   try{const item=row(kind,input.items[i]);const key=normalize(item.question);
    if(!key)fail("Вопрос должен содержать буквы или цифры.");
    if(seen.has(key))fail("Повтор вопроса из строки "+(seen.get(key)+1)+".");
    seen.set(key,i);items.push(item);
   }catch(e){errorsTotal++;if(errors.length<16)errors.push("items[" +(i+1)+"]: "+e.message)}
 }
 if(errorsTotal)fail(errors.join("\n")+(errorsTotal>errors.length?"\n… ещё ошибок: "+(errorsTotal-errors.length):""));
 const result={schema:CATALOG_SCHEMA,version:CATALOG_VERSION,kind,title:name,items,settings:options(kind,input.settings,items)};
 if(kind==="board"&&input.finalQuestion){result.finalQuestion=validatePack("board",{title:name,categories:[{name:"Временная категория",questions:[{points:1,question:"Проверка",answer:"Ответ"}]},{name:"Другая категория",questions:[{points:1,question:"Другое",answer:"Ответ"}]}],finalQuestion:input.finalQuestion}).finalQuestion}
 return result;
}
function rngFor(seed){let n=2166136261;for(const c of String(seed))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return ()=>{n=(n+0x6D2B79F5)|0;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function shuffle(array,rng){const a=[...array];for(let i=a.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[a[i],a[j]]=[a[j],a[i]]}return a}
export function sampleCatalog(kind,catalog,settings={}){
 const c=validateCatalog(kind,catalog),s=options(kind,{...c.settings,...settings},c.items),rng=typeof settings.rng==="function"?settings.rng:settings.seed!==undefined?rngFor(settings.seed):Math.random;
 if(kind!=="board"){
  if(s.count>c.items.length)fail("Для "+s.count+" раундов нужно больше заданий: сейчас "+c.items.length+".");
  return validatePack(kind,{title:c.title,items:shuffle(c.items,rng).slice(0,s.count)});
 }
 const eligible=groups(c.items).filter(x=>x.byPoint.size>=s.rows);
 if(eligible.length<s.categoryCount)fail("Для табло "+s.categoryCount+" × "+s.rows+" нужно столько категорий с "+s.rows+" разными стоимостями. Сейчас подходит "+eligible.length+".");
 // Prefer identical cost levels across the chosen categories. The classic board
 // also permits different cost sets, with each column independently sorted.
 let chosen=shuffle(eligible,rng).slice(0,s.categoryCount),common=[...chosen[0].byPoint.keys()].filter(p=>chosen.every(x=>x.byPoint.has(p)));
 if(common.length<s.rows){
  // Try a few random category draws before using valid, independent cost sets.
  for(let i=0;i<32;i++){const trial=shuffle(eligible,rng).slice(0,s.categoryCount),shared=[...trial[0].byPoint.keys()].filter(p=>trial.every(x=>x.byPoint.has(p)));if(shared.length>=s.rows){chosen=trial;common=shared;break}}
 }
 const grid=common.length>=s.rows?shuffle(common,rng).slice(0,s.rows):null;
 const categories=chosen.map(cat=>({name:cat.name,questions:(grid??shuffle([...cat.byPoint.keys()],rng).slice(0,s.rows)).map(p=>{const {category,...q}=shuffle(cat.byPoint.get(p),rng)[0];return q})}));
 const selected=new Set(categories.flatMap(cat=>cat.questions.map(q=>normalize(q.question)))),unused=shuffle(c.items.filter(q=>!selected.has(normalize(q.question))),rng)[0];
 const finalQuestion=c.finalQuestion??(unused?{category:unused.category,question:unused.question,answer:unused.answer,aliases:unused.aliases||[]}:undefined);
 return validatePack(kind,{title:c.title,categories,...(finalQuestion?{finalQuestion}:{})});
}
export function template(kind){
 ensureKind(kind);
 const examples={
 board:[{category:"Природа",points:100,question:"Какая планета ближе всего к Солнцу?",answer:"Меркурий",type:"normal",aliases:["планета Меркурий"]},{category:"География",points:100,question:"Столица Италии?",answer:"Рим"}],
 word:[{question:"Зимняя одежда на руки",answer:"ВАРЕЖКИ"}],
 popular:[{question:"Что берут на пикник?",answers:[{text:"Еда",points:35,aliases:"бутерброды,продукты"},{text:"Плед",points:25,aliases:"одеяло"},{text:"Вода",points:20,aliases:"напитки"}]}],
 closest:[{question:"Сколько минут в одном часе?",answer:60,unit:"мин."}],
 quiz:[{question:"Сколько ног у паука?",options:["4","6","8","10"],correct:2}]};
 return {schema:CATALOG_SCHEMA,version:CATALOG_VERSION,kind,title:"Мой набор",items:examples[kind],settings:kind==="board"?{categoryCount:2,rows:1}:{count:1}};
}
export function aiPrompt(kind){
 const spec={
 board:"Каждая строка items — category (до 32 символов), points (целое 1–10000), question (до 240), answer (до 280). Необязательные type (normal, cat, auction), aliases (массив альтернатив правильного ответа, до 20), catCategory (скрытая тема до 32 символов только для cat). Сделай не менее 20 категорий, в каждой минимум 5 разных стоимостей (100,200,300,400,500) и несколько альтернатив для каждой стоимости. Табло выбирает разные категории и одну случайную карточку для стоимости.",
 word:"Каждая строка items — question (загадка до 240 символов), answer (1–24 символа: только русские буквы, дефис или пробел; ответ в верхнем регистре).",
 popular:"Каждая строка items — question (до 240), answers (3–6 объектов text до 42 символов, points целое 1–1000, aliases строка до 160 символов: синонимы через запятую). Не повторяй ни ответы, ни синонимы внутри одного задания. Очки — условные игровые веса, не данные реального опроса.",
 closest:"Каждая строка items — question (до 240), answer JSON-число от -1000000000000 до 1000000000000, unit строка до 18 символов или пустая. В вопросе должна быть однозначная единица измерения и фактически проверяемый ответ.",
 quiz:"Каждая строка items — question (до 240), options (ровно 4 разные строки до 80 символов), correct (целый индекс 0,1,2 или 3; первый вариант имеет индекс 0)."};
 return "Создай 1000 уникальных заданий для русскоязычной компании взрослых. Верни только JSON без Markdown, комментариев и пояснений, по образцу ниже. Не повторяй формулировки; правильные ответы должны быть корректными. "+spec[kind]+"\n\n"+JSON.stringify(template(kind),null,2)+"\n\nСохрани поля schema, version и kind. В settings укажи "+(kind==="board"?'{"categoryCount":5,"rows":4}':'{"count":20}')+".";
}
function idb(){
 return new Promise((resolve,reject)=>{
  if(typeof indexedDB==="undefined"){reject(new Error("IndexedDB недоступна"));return}
  let rq;try{rq=indexedDB.open(DB,1)}catch(e){reject(e);return}
  rq.onupgradeneeded=()=>{if(!rq.result.objectStoreNames.contains("catalogs"))rq.result.createObjectStore("catalogs")};
  rq.onsuccess=()=>resolve(rq.result);rq.onerror=()=>reject(rq.error||new Error("Не удалось открыть хранилище"));rq.onblocked=()=>reject(new Error("Хранилище занято"));
 });
}
async function dbAction(mode,fn){
 const d=await idb();try{return await new Promise((resolve,reject)=>{let tx=d.transaction("catalogs",mode),rq=fn(tx.objectStore("catalogs")),result;rq.onsuccess=()=>{result=rq.result};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||rq.error);tx.onabort=()=>reject(tx.error||new Error("Операция отменена"))})}finally{d.close()}
}
export async function loadCatalog(kind){
 ensureKind(kind);let old=null;try{old=loadFallback(kind)}catch{};
 // A fallback may be newer than an old IDB entry after a quota failure.
 if(old){try{await dbAction("readwrite",o=>o.put(old,kind));localStorage.removeItem(KEY+kind)}catch{}return old}
 let data;try{data=await dbAction("readonly",o=>o.get(kind))}catch{return null}
 return data===undefined?null:validateCatalog(kind,data);
}
function loadFallback(kind){const raw=localStorage.getItem(KEY+kind);return raw?validateCatalog(kind,JSON.parse(raw)):null}
export async function saveCatalog(kind,value){
 const c=validateCatalog(kind,value);try{await dbAction("readwrite",o=>o.put(c,kind));try{localStorage.removeItem(KEY+kind)}catch{}}catch(e){try{localStorage.setItem(KEY+kind,JSON.stringify(c))}catch{throw new Error("Не удалось сохранить банк. Хранилище переполнено; экспортируйте JSON.")}}return c;
}
export async function clearCatalog(kind){
 ensureKind(kind);try{await dbAction("readwrite",o=>o.delete(kind))}catch(e){if(typeof indexedDB!=="undefined")throw new Error("Не удалось удалить банк: "+e.message)}
 localStorage.removeItem(KEY+kind);
}
