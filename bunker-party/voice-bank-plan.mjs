import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath,pathToFileURL} from "node:url";
import {join} from "node:path";
import {voiceBankStaticLines} from "./ai-host.mjs";
import {PHRASES,ADULT_EXTRA,contextualPhrases} from "./voice-phrases.mjs";
import {abilityMeta} from "./ability-catalog.ts";
import {familyPack,adultPack,familyDescriptions,familyScenarioIds,familySecretRooms} from "./audience.mjs";
import {adultScenarioVariants} from "./adult-content.mjs";
import {rulesGuidePages} from "./rules-guide.mjs";
import {normalizedCatalogue} from "./content/card-definitions.mjs";
import classic from "./classic.json" with {type:"json"};
import sc from "./sc.json" with {type:"json"};
export const normalize=t=>String(t??"").normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu," ").replace(/\s+/gu," ").trim().replace(/м²/gu,"квадратных метров").replace(/°C/gu,"градусов Цельсия");
export const segmentId=text=>createHash("sha256").update(normalize(text),"utf8").digest("hex");
const sentence=x=>/[.!?…]$/u.test(x)?x:x+".";
const unique=(a)=>[...new Set(a)];
function quoted(source){return [...source.matchAll(/"(?:[^"\\]|\\.)*"/g)].map(x=>JSON.parse(x[0])).filter(Boolean).flatMap(x=>x.split("|"));}
function sourceValues(path,start,end){const source=readFileSync(path,"utf8"),a=source.indexOf(start),b=source.indexOf(end,a+start.length);if(a<0||b<0)throw Error("Scenario catalogue syntax changed: "+start);return quoted(source.slice(a,b));}
export function generatePlan(sourceRoot){
 const entries=new Map();
 function add(text,kind="static",punct=false){
  const t=normalize(text);if(!t||t.length>1600)return;
  const x=punct?sentence(t):t,id=segmentId(x);
  if(!entries.has(id)){
    let renderText=x;
    // Punctuation variants of a list item share spoken words; assembler supplies
    // pauses. Preserve full sentence intonation for all authored narrative text.
    if(["room","risk","duration"].includes(kind))renderText=renderText.replace(/[,.]$/u,"");
    if(kind==="duration")renderText=renderText.replace(/^(\d+) мес$/u,(_,n)=>n+" "+(n==="1"?"месяц":["2","3","4"].includes(n)?"месяца":"месяцев"));
    renderText=renderText.replace(/ × (\d+)/gu,", количество: $1");
    if(!renderText||renderText==="family")return; // reject nonspoken source-parsing placeholders
    const audioId=segmentId(renderText);
    const pauseMs=/[.!?…]$/u.test(x)?140:/,$/u.test(x)?65:/—$/u.test(x)?50:35;
    entries.set(id,{id,text:x,kind,audioId,renderText,pauseMs});
  }
 }
 const addList=(values,kind,p=false)=>values.forEach(x=>add(x,kind,p));
 addList([...voiceBankStaticLines(),...Object.values(PHRASES).flat(),...Object.values(ADULT_EXTRA).flat()],"reaction");
 // Every branch of contextualPhrases with representative public fictional values.
 for(const [category,examples] of Object.entries({occupation:["врач","инженер","повар","педагог"],hobby:["музык","ремонт","рыбалка"],baggage:["еда","радио","инструмент"]}))
  for(const text of examples)addList(contextualPhrases({category,fields:{"revealed-card":text}}),"reaction");
 for(const abilityKind of ["reveal","vote","swap"])addList(contextualPhrases({kind:"ability",abilityKind}),"reaction");
 addList(contextualPhrases({kind:"elimination",fields:{"decision-method":"draw"}}),"reaction");
 const cards=new Map();
 for(const pack of [familyPack(classic),adultPack(classic),normalizedCatalogue(familyPack(classic)),normalizedCatalogue(adultPack(classic))])for(const cat of pack.categories)for(const card of cat.cards)cards.set(card.id+"|"+card.text,card);
 for(const card of cards.values()){add(card.text,"card",true);if(card.spokenText)add(card.spokenText,"card",true);if(card.description)add(card.description,"card-detail",true);}
 for(const c of ["Профессия","Биология","Здоровье","Хобби","Багаж","Факт о себе"]){add("Характеристика: "+c+".","category");add("Открыта карта «"+c+"».","category");}
 for(const c of ["Телосложение","Фобия","Характер","Дополнительный навык"]){add(c+".","category");add("Открыта карта «"+c+"».","category");}
 for(const a of Object.values(abilityMeta))add("Особое условие: «"+a.title+"».","ability");
 add("Особое условие: «Спецкарта».","ability");
 for(const c of sc){
  add(c.title,"scenario-title",true);
  add(adultScenarioVariants[c.id]?.intro||c.intro,"scenario",true);
  if(familyScenarioIds.includes(c.id))add(familyDescriptions[c.id],"scenario",true);
 }
 for(let n=4;n<=16;n++)for(const audience of ["family","adult"])for(const pace of ["fast","standard"])for(const campVotes of [true,false])for(const specialMode of ["mixed","abilities","off"])for(const storyMode of [false,true]){
  const pages=rulesGuidePages({audience,pace,campVotes,specialMode,storyMode},n);
  for(const p of pages){add(p.title,"guide",true);add(p.lead,"guide",true);for(const item of p.items){add(item.title,"guide",true);add(item.text,"guide",true);}}
 }
 for(let n=4;n<=16;n++){
  const cap=Math.floor(n/2);add("Убежище рассчитано на "+cap+" из "+n+" участников.","shelter");add(cap+(cap<5?" места,":" мест,"),"shelter");
 }
 for(let area=60;area<=560;area+=5)add(area+" квадратных метров.","shelter");
 for(const label of ["Изоляция —","Еда на всех —","Резерв продовольствия —","Жилой сектор —","Секретная комната —","Инженерный сектор —","Угрозы —","Оснащение —"])add(label,"label");
 for(let y=1;y<=199;y++){
  const unit=y%100>=11&&y%100<=14?"лет":y%10===1?"год":[2,3,4].includes(y%10)?"года":"лет";
  add(y+" "+unit,"duration");add(y+" "+unit+".","duration");
 }
 for(let m=1;m<=11;m++)add(m+" мес.","duration");
 const source=join(sourceRoot,"scenario.mjs");
 const pool=sourceValues(source,"let pool","if(family)pool"),farms=sourceValues(source,"const farms","const base"),base=sourceValues(source,"const base","const risks"),risks=sourceValues(source,"const risks","const pick");
 const rooms=unique([...pool,...farms,...base,...sc.flatMap(c=>c.secret_rooms||[]),...Object.values(adultScenarioVariants).flatMap(x=>x.secret_rooms),...Object.values(familySecretRooms).flat()]);
 // Room item with grammatical punctuation, not standalone word fragments.
 for(const item of rooms){
  const maxQty=item==="Отдельные спальни"?8:/^(Туалет|Компостный туалет|Душ с холодной водой|Душ с горячей водой|Общая ванная|Общая спальня|Матрасы на полу|Спальные капсулы)$/u.test(item)?2:1;
  const variants=[item,...Array.from({length:maxQty-1},(_,i)=>item+" × "+(i+2))];
  for(const v of variants)for(const suffix of [""," (требуется ремонт)"])for(const mark of [",","."])add(v+suffix+mark,"room");
 }
 for(const risk of [...risks,...Array.from({length:13},(_,i)=>"Высота потолка всего "+(177+i)+" см"),"Радиационный фон в 4 раза выше нормы",...[35,55,60,65,70].map(n=>"Генератор выдаёт "+n+"% мощности"),"не обнаружены"])
   for(const mark of [",","."])add(risk+mark,"risk");
 for(let round=1;round<=5;round++)add("Раунд "+round+" из 5.","round");
 for(let n=0;n<=16;n++){add("Изгнаний в этом раунде: "+n+".","round");if(n) add("Бюллетеней: "+n+".","result");if(n<=8)add("Партия завершена. В убежище: "+n+" участников.","result");}
 addList(["Катастрофа объявлена.","Ограниченный ресурс. Не все смогут попасть внутрь.","В первом раунде откройте профессию, затем по одной закрытой карте. Убедите группу оставить вас в убежище.","В первом раунде открывайте профессию.","В этом раунде никого не изгоняют.","Следующее досье.","Обсудите открытые сведения.","Все готовы перейти к голосованию.","Все готовы продолжить раунд.","Началось тайное голосование.","Началось повторное голосование.","Решено: один участник уходит на поверхность.","Голосование завершено.","Исход определён жребием.","Последнее испытание. Отправьте свой совет с телефона.","Как группа в убежище и лагерь на поверхности справятся с условиями? Назовите конкретного человека и его ресурс.","Цель игры.","Личное досье.","Обсуждение.","Голосование."],"fact");
 const storyDir=join(sourceRoot,"story-design");
 for(const id of ["05","13","23","26","28","universal"]){
   const data=JSON.parse(readFileSync(join(storyDir,"story-"+id+".json"),"utf8"));
   for(const shelter of data.shelters||[]){
     add(shelter.title,"story-room",true);
     for(const room of shelter.secretRooms||[]){add(room.title,"story-room",true);add(room.description,"story-room",true);}
   }
   for(const e of data.events||[]){
     add(e.title,"story-event",true);add(e.description,"story-event",true);
     for(const option of e.options||[]){add(option.label,"story-option",true);add(option.cost,"story-option",true);add(option.consequence,"story-consequence",true);}
   }
   for(const ending of data.finales||[]){if(ending.title)add(ending.title,"story-final",true);add(ending.question,"story-final",true);}
 }
 addList(["Выберите один из закрытых секторов.","Появилась задача для убежища.","Выберите решение на телефоне. Голосование тайное.","Загадка закрытого сектора раскрыта.","Решение группы принято.","Предложите вклад открытой карты, если он доступен. Затем голосуем."],"story-cue");
 const segments=[...entries.values()].sort((a,b)=>a.id.localeCompare(b.id));
 const renders=[...new Map(segments.map(x=>[x.audioId,{id:x.audioId,text:x.renderText,kind:x.kind}])).values()].sort((a,b)=>a.id.localeCompare(b.id));
 return {version:1,segments,renders};
}
// Exact, bounded, multiword longest-match segmentation via token trie; no fallback
// to fragments or partial audio. Internal whitespace normalization is explicit.
export function createSegmenter(plan){
 const tree=new Map();
 for(const entry of plan.segments){let node=tree;for(const word of normalize(entry.text).split(" ")){if(!node.has(word))node.set(word,new Map());node=node.get(word);}node.set(null,entry.id);}
 return text=>{
   const full=normalize(text);if(!full||full.length>1600)return null;
   const words=full.split(" "),memo=new Map();
   function walk(i){if(i===words.length)return [];if(memo.has(i))return memo.get(i);let node=tree,matches=[];
    for(let j=i;j<words.length;j++){node=node.get(words[j]);if(!node)break;if(node.has(null))matches.push([node.get(null),j+1]);}
    for(const [id,j] of matches.reverse()){const rest=walk(j);if(rest){const result=[id,...rest];memo.set(i,result);return result;}}
    memo.set(i,null);return null;
   }
   const result=walk(0);
   return result&&result.length<=64?result:null;
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const sourceRoot=process.argv[2];if(!sourceRoot)throw Error("sourceRoot required");
 const plan=generatePlan(sourceRoot),out=process.argv[3]||fileURLToPath(new URL("segments.json",import.meta.url));
 writeFileSync(out,JSON.stringify(plan,null,2));const counts={};for(const e of plan.segments)counts[e.kind]=(counts[e.kind]||0)+1;console.log(plan.segments.length,"exact segments,",plan.renders.length,"unique rendered clips",counts);
}
