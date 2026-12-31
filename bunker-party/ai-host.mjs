import adultNew from "./story-design/adult-narrator-bank.json" with {type:"json"};
import {studioNarratorCue} from './content/studio/runtime-narrative.mjs';
import {naturalCue} from "./voice-natural.mjs";
import {CATEGORY_INTROS} from "./voice-category-intros.mjs";
import {paletteFor,ADULT_EXTRA,contextualPhrases} from "./voice-phrases.mjs";
import { abilityMeta } from "./ability-catalog.ts";
import { familyTextAllowed } from "./audience.mjs";
import { DEFAULT_DIRECTOR, directorCue, directorSystem, loadDirectorProfile } from "./ai-director.mjs";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
// A local-only, bounded cinematic commentator. Input is getPublicView/view(s,null),
// NEVER the authoritative Game, a player view, a client request, or a request cookie.
// A model selects one original non-factual line from a contextual palette. All facts
// (names, counts, result, public card) come from the server, not from model output.
const DEFAULT_URL = "http://127.0.0.1:11434";
export const DEFAULT_HOST_MODEL = "qwen3:1.7b";
const categories = {
  profession: "Профессия", occupation: "Профессия", biology: "Биология", bio: "Биология", health: "Здоровье",
  hobby: "Хобби", baggage: "Багаж", facts: "Факт о себе", fact: "Факт о себе",
  body:"Телосложение",phobia:"Фобия",personality:"Характер",skill:"Дополнительный навык",
};
const abilityTitles = Object.freeze(Object.fromEntries(Object.entries(abilityMeta).map(([id,a])=>[id,a.title])));
const currentDiscovery=v=>Array.isArray(v.discoveryEntries)?v.discoveryEntries.find(x=>x.round===v.round)?.text:v.discoveries?.at(-1);
const currentDiscoveryNote=v=>Array.isArray(v.discoveryEntries)?v.discoveryEntries.find(x=>x.round===v.round)?.description:"";
const quietPhases = new Set(["defense"]);
const tidy = (x, max = 96) => String(x ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu, " ").replace(/\s+/gu, " ").trim().slice(0, max);
const quote = (x, max) => `«${tidy(x, max).replace(/[«»]/gu, "")}»`;
const n = (x, min = 0, max = 32) => Number.isInteger(x) && x >= min && x <= max ? x : 0;
const player = (v, id) => v.players?.find((p) => p.id === id);
const modeOf=v=>v.config?.audience==="adult"?"adult":"family";
const spokenPublic=(value,mode,max=1000)=>{
  const raw=typeof value==="string"?value.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu," ").replace(/\s+/gu," ").trim():"";
  if(!raw||raw.length>max||mode==="family"&&!familyTextAllowed(raw))return "";
  return raw.replace(/м²/gu,"квадратных метров").replace(/°C/gu,"градусов Цельсия");
};
const sentence=x=>x ? /[.!?…]$/u.test(x)?x:x+"." : "";

const events = {
  "rules-survival": {fact:()=>"Цель игры.",quips:["Начинаем с самого главного.","Главное — помнить, что это роль.","У каждого будет шанс."]},
  "rules-cards": {fact:()=>"Личное досье.",quips:["Остальное узнаете по ходу партии.","Не надо раскрывать всё сразу.","Информация — тоже ресурс."]},
  "rules-shelter": {fact:()=>"Устройство убежища.",quips:["Каждое помещение имеет свои возможности.","План будет меняться по вашим решениям.","Закрытые комнаты пока остаются тайной."]},
  "rules-discussion": {fact:()=>"Обсуждение.",quips:["Услышьте аргументы друг друга.","Пусть каждый успеет высказаться.","Говорите по делу, а не наперегонки."]},
  "rules-vote": {fact:()=>"Голосование.",quips:["Думайте до того, как нажать кнопку.","Не торопитесь с выводами.","Теперь можно начинать."]},
  catastrophe: {
    quips: ["Спокойствие. Пока ещё есть время.", "Приятного в сводке мало.", "План Б становится планом А."],
    fact: () => "Катастрофа объявлена.",
  },
  shelter: {
    quips: ["Здесь пригодится не только оптимизм.", "Места ценнее обещаний.", "Придётся познакомиться поближе."],
    fact: (v) => `Убежище рассчитано на ${n(v.capacity)} из ${n(v.players?.length)} участников.`,
  },
  briefing: {
    quips: ["Убедительный аргумент пригодится каждому.", "Досье иногда удивляет владельца.", "Слова тоже могут спасать."],
    fact: () => "В первом раунде открывайте профессию.",
  },
  round: {
    quips: ["Теперь ставки чуть выше.", "Не торопитесь с выводами.", "Иногда важна самая неожиданная деталь."],
    fact: (v) => `Раунд ${n(v.round)} из ${n(v.rounds)}.`,
  },
  turn: {
    quips: ["Любопытно, чем удивит новое досье.", "Слушаем внимательно.", "Время для хорошего аргумента."],
    fact: () => "Следующее досье.",
  },
  discussion: {
    quips: ["Соберите аргументы, а не ярлыки.", "Редкий талант порой оказывается самым ценным.", "Сомнения сейчас полезнее уверенности."],
    fact: () => "Обсудите открытые сведения.",
  },
  ready: {
    quips: ["Пора перестать гадать.", "Делаем вдох и собираемся.", "Решения требуют ответственности."],
    fact: (v) => v.hasVote ? "Все готовы перейти к голосованию." : "Все готовы продолжить раунд.",
  },
  ability: {
    quips: ["Поворот, которого никто не планировал.", "Протокол потребует поправки.", "Ах вот как. Принято к сведению."],
    fact: (_v,e) => e.abilityKind==="privateChange"?"Закрытое распоряжение. Подробности доступны владельцу.":`Особое условие: ${quote(abilityTitles[e.abilityKind] || "Спецкарта")}.`,
  },
  vote: {
    quips: ["Коллективная ответственность — вещь неудобная.", "Теперь аргументы проверяются выбором.", "Никто не обещал лёгкого решения."],
    fact: v => v.config?.anonymousVote===false?"Голосование.":"Началось тайное голосование.",
  },
  runoff: {
    quips: ["С первого раза не договорились.", "Ещё один шанс подумать.", "Протокол возвращается на досмотр."],
    fact: () => "Началось повторное голосование.",
  },
  elimination: {
    quips: ["Решение принято. Движемся дальше.", "Трудный выбор, и он уже сделан.", "Да уж. Условия суровые."],
    fact: (v) => v.result?.eliminatedId && player(v,v.result.eliminatedId)
      ? "Решено: один участник уходит на поверхность." : "Голосование завершено.",
  },
  "story-secret":{fact:()=>"Выберите один из закрытых секторов.",quips:["Какую дверь откроем?","За дверью пока неизвестность. Выбор за вами."]},
  "story-prepare":{fact:()=>"Появилась задача для убежища.",quips:["Обсудите варианты. Открытая карта может дать новый способ.","Посмотрите, какие возможности есть у команды."]},
  "story-choice":{fact:()=>"Выберите решение на телефоне. Голосование тайное.",quips:["У каждого решения свои последствия.","Речь об общем плане, а не об изгнании."]},
  "story-discovery":{fact:()=>"Загадка закрытого сектора раскрыта.",quips:["На плане появилось новое помещение.","Проверьте, как находка меняет ваш план."]},
  "story-consequence":{fact:()=>"Решение группы принято.",quips:["Состояние убежища изменилось.","Учитывайте это в следующих раундах."]},
  threat: {
    quips: ["Последний совет может оказаться решающим.", "Теперь пригодится хороший план.", "Здесь уже не до красивых обещаний."],
    fact: () => "Последнее испытание. Отправьте свой совет с телефона.",
  },
  final: {
    quips: ["Протокол закрыт. Спасибо за службу.", "Двери закрываются. Остальное — новая история.", "Вот и всё. До следующего испытания."],
    fact: (v) => `Партия завершена. В убежище: ${n(v.survivors?.length)} участников.`,
  },
};
const revealQuips = {
  ...Object.fromEntries(Object.entries(CATEGORY_INTROS).map(([id,modes])=>[id,modes.family])),
  occupation: ["Одной записи в трудовой мало.", "Профессия — хороший повод для разговора.", "Навыки важнее красивого диплома."],
  bio: ["Биология любит преподносить сюрпризы.", "В досье всё сложнее, чем кажется.", "Факты стоят внимания."],
  health: ["Медицина — аргумент серьёзный.", "Здесь важно не делать поспешных выводов.", "Досье требует аккуратного чтения."],
  hobby: ["Вот откуда берутся неожиданные аргументы.", "Увлечение иногда становится навыком выживания.", "Не каждая привычка бесполезна."],
  baggage: ["Интересная находка в багаже.", "Важно понять, что с этим можно сделать.", "Ресурсы ценят не по размеру чемодана."],
  facts: ["Теперь у досье есть ещё одна деталь.", "Здесь стоит быть внимательнее.", "Необычный аргумент тоже аргумент."],
};
// Original reviewed banks: family is never derived by censoring adult language.
const adultQuips=Object.freeze({
  catastrophe:["Сводка оптимизма не вселяет. Хорошо, что план эвакуации пока не отменили.","План Б только что стал планом А. Хрен теперь разберёт, где был план А.","Судя по прогнозу, отпуск придётся перенести."],
  shelter:["Койки в дефиците. Отличный момент вспомнить, чем вы полезны.","Прогноз жизнерадостный: на всех хватит только очереди.","Мест меньше, чем желающих. Вот хрень, но халявных мест не будет."],
  briefing:["В резюме пишут «стрессоустойчивость». Вот и проверим.","Сначала открываем профессию. Написать «хрен знает» в графе опыта уже поздно.","Трудовая книжка сегодня неожиданно пригодилась."],
  round:["Убежище опять подкинуло задачку. Оптимизма бы столько же.","Новый сектор — новые заботы. Ремонт, блин, сам себя не сделает.","В архиве ещё один повод переписать план."],
  turn:["Рекламная пауза отменяется. Смотрим следующее досье.","Следующая заявка на место. Без канцелярского ада, пожалуйста.","Профиль кандидата загружается. Блин, без зависаний."],
  discussion:["Ресурсы складываем, амбиции оставляем за дверью.","С красивыми речами трубы не починишь. Давайте по делу.","Убежище не групповой чат. Чёрт, всё-таки придётся договориться."],
  ready:["Собрались. Осталось принять решение, за которое не захочется краснеть.","Протокол дождался согласия. Вот это, блин, сюрприз.","Репетиция закончена. Переходим к делу."],
  ability:["Пункт мелким шрифтом оказался не таким уж мелким.","У протокола появился неожиданный поворот. Вот хрень, придётся пересчитать.","А я-то думал, заявление уже обработано."],
  vote:["Бюллетень короткий, последствия длинные.","Ну вот, чёрт возьми, пора выбрать, а не спорить.","Голосование секретное. Никаких обещаний за кулисами."],
  runoff:["Голоса разошлись. Протоколу понадобится ещё один лист.","Ничья. Вот хрень, снова считать.","Не все аргументы пережили первую проверку. Второй шанс."],
  elimination:["Итог уже не переписать. Оставим спор протоколу.","Хреновое решение, но оно принято. Дальше по процедуре.","Места распределены не окончательно. Продолжаем спокойно."],
  threat:["Последняя задача. Надеюсь, у кого-нибудь остался запасной план.","Вопрос на засыпку. Чёрт, а хотелось уже закрыть архив.","На словах выживают все. Теперь нужен конкретный план."],
  final:["Дверь закрыта, бюллетени в архиве. Спасибо всем.","План эвакуации выдержал проверку. Блин, даже не пришлось перепечатывать его в третий раз.","Протокол закрыт. В следующий раз начнём с запасного выхода."],
});
const adultRevealQuips=Object.freeze({
  ...Object.fromEntries(Object.entries(CATEGORY_INTROS).map(([id,modes])=>[id,modes.adult])),
  occupation:["Проверим, пригодится ли опыт за пределами резюме.","Диплом в рамку не поставишь: стены ещё надо построить.","Трудовая книжка — не швейцарский нож. Но, чёрт, иногда помогает."],
  bio:["Досье не инструкция к человеку. Оценивать будем полезные возможности.","В условиях задачи хватает переменных. Ещё одна, блин.","У архива свои сюрпризы. Не торопимся с выводами."],
  health:["Медицинское досье требует аккуратности, не шуточек.","Пункт серьёзный. Чёрт с формальностями, важна взаимная помощь.","В уравнении появился ещё один фактор. Учтём его."],
  hobby:["Вот почему иногда важнее увлечение, чем строка в дипломе.","В мирной жизни это хобби. Тут, блин, может стать работой.","Не все полезные навыки выдаются вместе с удостоверением."],
  baggage:["Чемодан интересный. Посмотрим, чего он стоит не на кассе.","Вот куда уходил багажный лимит. Чёрт, теперь пригодится каждый предмет.","Оценим находку: запас места в убежище ограничен."],
  facts:["В архиве нашлась сноска. Иногда сноски меняют весь смысл.","Досье опять распухло. Блин, надо будет подшить ещё один лист.","Факт необычный. Важнее понять, когда он пригодится."],
});
const categoryKey = (c) => ({profession:"occupation",biology:"bio",fact:"facts",inventory:"baggage"}[c?.categoryId] || (Object.hasOwn(categories,c?.categoryId) ? c.categoryId : "facts"));
function publicCardRoomContext(v,card){
 if(card?.revealed!==true||!["profession","hobby","skill","inventory"].includes(card.categoryId))return null;
 const aliases={power:"energy",repair:"repair",cultivation:"cultivation",food:"food",water:"water",communications:"communications",medical:"medical",materials:"materials",routes:"routes",planning:"planning"};
 const tags=new Set((Array.isArray(card.relatedTags)?card.relatedTags:[]).filter(t=>Object.hasOwn(aliases,t)).map(t=>aliases[t]));
 const room=(v.story?.rooms||[]).filter(r=>r.status!=="locked"&&r.available===true&&r.capabilities?.some(c=>tags.has(c))).sort((a,b)=>String(a.id).localeCompare(String(b.id)))[0];
 const title=room&&spokenPublic(room.title,modeOf(v),120);
 return title?{roomTitle:title}:null;
}
function revealEvent(v,card) {
  const key = categoryKey(card);
  const mode=modeOf(v),value=card?.revealed===true?sentence(spokenPublic(card.text,mode,500)):"";
  // A separately authored spoken form belongs only to the same revealed card.
  // Never read a hidden card, private projection or display-unapproved text.
  const spokenValue=value?(sentence(spokenPublic(card.spokenText,mode,500))||value):"";
  const specific=Object.hasOwn(CATEGORY_INTROS,key);
  const baseReadout=[specific?categories[key]+".":`Характеристика: ${categories[key]}.`,spokenValue].filter(Boolean).join(" ");
  const detail=card?.revealed===true?sentence(spokenPublic(card.description,mode,500)):"";
  return { kind:"reveal", mode, category:key,cardVoice:{category:key,value,spokenValue,detail},roomContext:publicCardRoomContext(v,card),context:publicContext(v), fields:{"revealed-category":categories[key],"revealed-card":tidy(card?.text,90)}, fact:`Открыта карта «${categories[key]}».`, readout:[baseReadout,detail].filter(Boolean).join(" "),...(detail?{editorialDetail:true,legacyReadout:baseReadout}:{}), quips:mode==="adult"?(adultRevealQuips[key]??adultRevealQuips.facts):(revealQuips[key]??revealQuips.facts),
    // Only the just-disclosed text, never the card object or full player projection.
    disclosed: tidy(card?.text,90) };
}
// A committed ability may expose a concrete new fact, but never a closed
// card, a granted card identity, a private inspection, or draft effect data.
function publicAbilityNarrative(v,a){
 const mode=modeOf(v),read=x=>sentence(spokenPublic(x,mode,500));
 const known=Object.hasOwn(abilityMeta,a.kind)?abilityMeta[a.kind]:null;
 const op=a.effectKind==='privateChange'||a.kind==='privateChange'?'privateChange':known?.op;
 if(!op)return null;
 const bankCue='bunker.ability.'+op.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
 if(op==='privateChange')return {bankCue,extraText:'',extraSpeech:''};
 const facts=[],spoken=[];
 for(const item of Array.isArray(a.revealed)?a.revealed.slice(0,16):[]){
  const actual=player(v,item.playerId)?.revealed?.find(c=>c.id===item.card?.id&&c.revealed===true);
  if(!actual)continue;
  const title=read(categories[categoryKey(actual)]),display=read(actual.text),value=read(actual.spokenText)||display;
  if(!display)continue;
  facts.push(title+' '+display);spoken.push(title+' '+value);
 }
 for(const item of Array.isArray(a.discovered)?a.discovered.slice(0,6):[]){
  const published=v.discoveryEntries?.some(x=>x.text===item.text)||v.discoveries?.includes(item.text);
  if(published&&read(item.text)){facts.push(read(item.text));spoken.push(read(item.text));}
 }
 const story=a.storyEffect;
 if(story&&['discoverSecret','supplies','roomRepair','roomBreak'].includes(op)){
  const label=read(story.title),description=read(story.text);
  if(label&&!description.startsWith(label.replace(/[.!?…]$/u,"")))facts.push(label);if(description)facts.push(description);
  if(label&&!description.startsWith(label.replace(/[.!?…]$/u,"")))spoken.push(label);if(description)spoken.push(description);
 }
 return {bankCue,extraText:facts.join(' '),extraSpeech:spoken.join(' ')};
}
function publicContext(v){return {alive:n(v.players?.filter(p=>p.alive===true).length),total:n(v.players?.length),capacity:n(v.capacity),rounds:n(v.rounds),submitted:n(v.submitted),eligible:n(v.eligible),hasVote:v.hasVote===true};}
function semanticFields(v,kind) {
  switch(kind) {
    case "rules-survival":case "rules-cards":case "rules-shelter":case "rules-discussion":case "rules-vote":return {"guide-page":n(v.rulesGuide?.page),"guide-total":n(v.rulesGuide?.total)};
    case "catastrophe": return {"scenario-title":tidy(v.scenario?.title,72),"scenario-description":tidy(v.scenario?.description,120)};
    case "shelter": return {shelter:tidy(v.scenario?.shelter,120),capacity:n(v.capacity),total:n(v.players?.length)};
    case "briefing": return {"round-rules":"В первом раунде открывают профессию."};
    case "round": return {round:n(v.round),rounds:n(v.rounds),discovery:tidy(currentDiscovery(v),90)};
    case "turn": return {round:n(v.round)};
    case "discussion": return {round:n(v.round)};
    case "ready": return {submitted:n(v.submitted),eligible:n(v.eligible),"has-vote":v.hasVote===true};
    case "ability": return {"ability-kind":Object.hasOwn(abilityTitles,v.lastAbility?.kind)?v.lastAbility.kind:null,round:n(v.round)};
    case "vote": return {round:n(v.round),eligible:n(v.eligible)};
    case "runoff": return {ballot:n(v.ballot)};
    case "elimination": return {"decision-method":["majority","runoff","draw"].includes(v.result?.method)?v.result.method:null,"result-counts":Object.values(v.result?.counts??{}).map(x=>n(x)).sort((a,b)=>b-a).slice(0,16)};
    case "story-prepare":return {"story-title":tidy(v.story?.pending?.title,72),"story-description":tidy(v.story?.pending?.description,120)};
    case "story-choice":return {"story-title":tidy(v.story?.pending?.title,72)};
    case "story-discovery":case "story-consequence":return {"story-result":tidy(v.story?.result?.consequence,120)};
    case "threat": return {challenge:tidy(v.scenario?.finalChallenge,120)};
    case "final": return {"survivor-count":n(v.survivors?.length),round:n(v.round)};
    default:return {};
  }
}
function fullReadout(v,kind,fact,details={},editorial=true,studio=false){
  const mode=modeOf(v), read=(x,max)=>sentence(spokenPublic(x,mode,max));
  switch(kind){
    case "rules-survival":case "rules-cards":case "rules-shelter":case "rules-discussion":case "rules-vote": {
      const guide=v.rulesGuide;
      if(guide?.key!==kind.slice(6))return fact;
      // Open ballots have new visible rule copy. Reuse verified, mode-neutral
      // Duty recordings for the guide rather than announcing a false secret.
      if(!studio&&kind==="rules-vote"&&v.config?.anonymousVote===false&&!v.config?.storyMode)
        return [read(guide.title,120),"Голосование.","Выбор.","Откройте список кандидатов на телефоне. Выберите, против кого голосуете.",...(Array.isArray(guide.items)?guide.items.slice(1).flatMap(x=>[read(x.title,120),read(x.text,320)]):[])].filter(Boolean).join(" ");
      return [read(guide.title,120),read(guide.lead,300),...(Array.isArray(guide.items)?guide.items.slice(0,4).flatMap(x=>[read(x.title,120),read(x.text,320)]):[])].filter(Boolean).join(" ")||fact;
    }
    case "catastrophe": return [read(v.scenario?.title,120),read(v.scenario?.description,1000)].filter(Boolean).join(" ")||fact;
    case "shelter": {
      if(v.story){const rooms=v.story.rooms||[],open=rooms.filter(room=>room.status!=="locked");const links=v.story.topology?.dependencies||[];
        return [fact,read(v.story.shelterTitle,120),...open.map(r=>read(r.title,120)),...links.map(l=>read(l.description,250)),rooms.some(r=>r.status==="locked")?"Есть закрытые сектора. Содержимое пока неизвестно.":"", "Изучите план убежища перед раскрытием карт."].filter(Boolean).join(" ");
      }
      return [fact,read(editorial&&v.scenario?.shelterDescription?String(v.scenario.shelter||"").replace(/^\d+\s+мест(?:а)?,\s*/u,""):v.scenario?.shelter,500),"Ограниченный ресурс. Не все смогут попасть внутрь.",editorial?read(v.scenario?.shelterDescription,600):""].filter(Boolean).join(" ");}
    case "briefing": return "В первом раунде откройте профессию, затем по одной закрытой карте. Убедите группу оставить вас в убежище.";
    case "round": return [fact,read(currentDiscovery(v),500),editorial?read(currentDiscoveryNote(v),500):"",v.hasVote?"Изгнаний в этом раунде: "+n(v.schedule?.[v.round-1])+".":"В этом раунде никого не изгоняют."].filter(Boolean).join(" ");
    case "story-prepare":return [read(v.story?.pending?.title,100),read(v.story?.pending?.description,500),"Предложите вклад открытой карты, если он доступен. Затем голосуем."].filter(Boolean).join(" ");
    case "story-choice":return [read(v.story?.pending?.title,100),fact].filter(Boolean).join(" ");
    case "story-discovery":case "story-consequence":return [fact,read(v.story?.result?.label,200),read(v.story?.result?.consequence,500),read(v.story?.result?.rationale,250)].filter(Boolean).join(" ");
    case "threat": return [fact,read(v.scenario?.finalChallenge,500)].filter(Boolean).join(" ");
    case "elimination": return [fact,v.result?.method==="draw"?"Исход определён жребием.":"", n(v.result?.ballots)>0?"Бюллетеней: "+n(v.result.ballots)+".":""].filter(Boolean).join(" ");
    default:return fact;
  }
}
function event(v,kind,details={},studio=false) {
  const def=events[kind];
  if(!def)return null;
  const mode=modeOf(v);
  const fact=def.fact(v,details),readout=fullReadout(v,kind,fact,details,true,studio),legacyReadout=fullReadout(v,kind,fact,details,false,studio);
  const newKey={"story-secret":"bunker.story.secret","story-prepare":"bunker.story.choice","story-choice":"bunker.story.choice","story-discovery":"bunker.story.discovery","story-consequence":"bunker.story.consequence"}[kind];
  const extra=mode==="adult"&&newKey?adultNew[newKey]||[]:[];
  return {kind,mode,fact,readout,...(readout!==legacyReadout?{legacyReadout}:{}),...(readout!==legacyReadout&&["shelter","round"].includes(kind)?{editorialDetail:true}:{}),quips:mode==="adult"?[...(adultQuips[kind]??def.quips),...extra]:def.quips,round:n(v.round),context:publicContext(v),fields:semanticFields(v,kind),...details};
}
function seenKey(v) {
  return [v.gameId||"lobby",v.phase??"",v.introBeat??"",v.phaseId||"",v.activeId||"",v.speakerStage||""] .join("|");
}
function stageKey(v) {
  return [v.gameId||"lobby",v.phase,v.introBeat||v.rulesGuide?.key||"",v.round||0, v.phase==="vote"||v.phase==="runoff"||v.phase==="elimination"?v.ballot||0:0].join("|");
}
function publicCard(v) {
  const r=v.lastRevealed;
  if (!r?.card?.revealed) return null;
  return player(v,r.playerId)?.revealed?.find(c=>c.id===r.card.id&&c.revealed===true)??null;
}
export function isTalking(v) { return quietPhases.has(v.phase) || (v.phase==="reveal"&&v.speakerStage==="speaking"); }
function makePublicPrompt(e,cloud=false) {
  // No raw names, IDs, secrets, input cookies, or votes. Only safe enums/numbers,
  // plus the one already explicitly public card as untrusted quoted data.
  const scene=directorCue(e), raw=e.context||{}, fields={};
  const context={alive:n(raw.alive),total:n(raw.total),capacity:n(raw.capacity)};
  for(const key of scene.fields){
    const val=e.fields?.[key]??(key==="revealed-card"?e.disclosed:undefined);
    if(typeof val==="number")fields[key]=n(val);
    else if(typeof val==="boolean")fields[key]=val;
    else if(key==="result-counts"&&Array.isArray(val))fields[key]=val.slice(0,16).map(x=>n(x));
    else if(key==="ability-kind"&&Object.hasOwn(abilityTitles,val))fields[key]=val;
    else if(key==="decision-method"&&["majority","runoff","draw"].includes(val))fields[key]=val;
    else if(!cloud&&typeof val==="string")fields[key]=tidy(val,120);
  }
  return JSON.stringify({ event:e.kind, cueKey:scene.cueKey, mode:e.mode==="adult"?"adult":"family", round:n(e.round), ...(Object.hasOwn(revealQuips,e.category)?{category:e.category}:{}), publicContext:context, publicFields:fields, options:e.quips });
}
export function localOllama({url=DEFAULT_URL, model=DEFAULT_HOST_MODEL, fetcher=fetch, timeoutMs=2200, director=DEFAULT_DIRECTOR} = {}) {
  const dest=new URL(url);
  if(dest.protocol!=="http:" || !["127.0.0.1","[::1]"].includes(dest.hostname) || dest.username || dest.password || (dest.pathname!=="/"&&dest.pathname!=="") || dest.search || dest.hash)
    throw new Error("ИИ-ведущий: разрешён только локальный Ollama (127.0.0.1 или ::1)");
  if(!["qwen3:1.7b","qwen3:4b-instruct","qwen3.5:2b","qwen3.5:2b-q4_K_M"].includes(model)) throw new Error("Недопустимая локальная модель");
  return { label:"ollama", async select(e,signal) {
    const max=e.quips.length-1;
    const ctl=new AbortController();
    const forward=()=>ctl.abort();
    if(signal?.aborted)ctl.abort(); else signal?.addEventListener("abort",forward,{once:true});
    const timer=setTimeout(()=>ctl.abort(),timeoutMs);
    try {
      const res=await fetcher(new URL("/api/chat",dest),{method:"POST",redirect:"error",signal:ctl.signal,
        headers:{"content-type":"application/json"},body:JSON.stringify({model,stream:false,think:false,keep_alive:"15m",format:{type:"object",properties:{choice:{type:"integer",minimum:0,maximum:max}},required:["choice"],additionalProperties:false},options:{num_ctx:1024,num_predict:14,temperature:0.35},messages:[{role:"system",content:directorSystem(e,director)},{role:"user",content:makePublicPrompt(e)}]})});
      if(!res.ok)throw Error("Ollama unavailable");
      const raw=await res.text();
      if(raw.length>16000)throw Error("Ответ слишком длинный");
      const body=JSON.parse(raw);
      if(body?.remote===true || body?.model?.toLowerCase?.().includes("cloud"))throw Error("Модель не локальная");
      const content=body.message?.content;
      if(typeof content!=="string"||content.length>120)throw Error("Неверный ответ");
      const val=JSON.parse(content);
      if(Object.keys(val||{}).length!==1 || !Number.isInteger(val.choice) || val.choice<0 || val.choice>max)throw Error("Неверный выбор");
      return val.choice;
    } finally {clearTimeout(timer);signal?.removeEventListener("abort",forward);}
  }};
}
// Only explicit opt-in can enable cloud selection. No text from imported cards,
// no player names, IDs, scenario titles, secrets or actual player speech leave PC.
// Local cap (8/min, 80 UTC/day) is conservative but does not prove provider billing
// state or protect concurrent use of the same key outside the game.
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GROQ_HOST_MODEL = "qwen/qwen3.8-27b";
const quota = (path, clock, daily=80, minute=8, maxDaily=80, maxMinute=8) => {
  if(typeof path!=="string"||!path.trim())throw Error("Файл лимита обязателен для облачной озвучки");
  daily=Math.min(maxDaily,Math.max(1,Math.trunc(daily)));minute=Math.min(maxMinute,Math.max(1,Math.trunc(minute)));
  if(!Number.isFinite(daily)||!Number.isFinite(minute))throw Error("Некорректный лимит");
  return (cost=1) => {
    if(!Number.isInteger(cost)||cost<1)throw Error("Некорректная стоимость");
    const t=clock(), day=new Date(t).toISOString().slice(0,10);
    let state={day,count:0,requests:[]};
    try{state=JSON.parse(readFileSync(path,"utf8"));}
    catch(e){if(e.code!=="ENOENT")throw Error("Не удалось прочитать локальный лимит");}
    if(typeof state.day!=="string"||!Number.isInteger(state.count)||state.count<0||!Array.isArray(state.requests)||state.requests.some(x=>!Number.isFinite(x)))throw Error("Некорректный локальный лимит");
    if(state.day!==day){state.day=day;state.count=0;}
    state.requests=state.requests.filter(x=>t-x<60000); // backwards clocks fail closed
    if(state.count+cost>daily||state.requests.length>=minute)throw Error("Локальный лимит запросов исчерпан");
    state.count+=cost;state.requests.push(t);
    mkdirSync(dirname(path),{recursive:true});
    const temp=path+"."+randomUUID()+".tmp";
    writeFileSync(temp,JSON.stringify(state),{mode:0o600});renameSync(temp,path);
  };
};
export function groqHost({ apiKey, consent=false, freeTierConfirmed=false, budgetPath, clock=Date.now, fetcher=fetch, timeoutMs=1500, daily=80, minute=8, director=DEFAULT_DIRECTOR }={}) {
  if(consent!==true||freeTierConfirmed!==true||typeof apiKey!=="string"||apiKey.length<12||apiKey.length>512||/[\r\n]/.test(apiKey))
    throw Error("Требуются добровольное согласие, бесплатный тариф и локальный ключ Groq");
  const consume=quota(budgetPath,clock,daily,minute);
  let cooldownUntil=0;
  return {label:"groq",async select(e,signal) {
    if(signal?.aborted)throw Error("Отменено");
    if(clock()<cooldownUntil)throw Error("Пауза облачного ведущего");
    consume();
    const max=e.quips.length-1,ctl=new AbortController(),forward=()=>ctl.abort();
    if(signal?.aborted)ctl.abort();else signal?.addEventListener("abort",forward,{once:true});
    const timer=setTimeout(()=>ctl.abort(),timeoutMs);
    try {
      const res=await fetcher(GROQ_URL,{method:"POST",redirect:"error",signal:ctl.signal,
        headers:{authorization:"Bearer "+apiKey,"content-type":"application/json"},body:JSON.stringify({model:GROQ_HOST_MODEL,stream:false,reasoning_effort:"none",max_completion_tokens:18,temperature:0.3,response_format:{type:"json_schema",json_schema:{name:"comment",strict:true,schema:{type:"object",properties:{choice:{type:"integer",minimum:0,maximum:max}},required:["choice"],additionalProperties:false}}},messages:[{role:"system",content:directorSystem(e,director)},{role:"user",content:makePublicPrompt(e,true)}]})});
      if(!res.ok){cooldownUntil=clock()+(res.status===429?60000:5000);throw Error("Облачный ведущий недоступен");}
      const raw=await res.text();if(raw.length>16000)throw Error("Ответ слишком длинный");
      const content=JSON.parse(raw).choices?.[0]?.message?.content;
      if(typeof content!=="string"||content.length>120)throw Error("Неверный ответ");
      const val=JSON.parse(content);
      if(Object.keys(val||{}).length!==1||!Number.isInteger(val.choice)||val.choice<0||val.choice>max)throw Error("Неверный выбор");
      return val.choice;
    } catch {throw Error("Облачный ведущий недоступен");}
    finally{clearTimeout(timer);signal?.removeEventListener("abort",forward);}
  }};
}
export const CF_HOST_MODEL = "@cf/zai-org/glm-4.7-flash";
export function cloudflareHost({accountId,apiToken,consent=false,freeTierConfirmed=false,budgetPath,clock=Date.now,fetcher=fetch,timeoutMs=1800,daily=8000,minute=16,director=DEFAULT_DIRECTOR}={}) {
  if(consent!==true||freeTierConfirmed!==true||typeof accountId!=="string"||!(/^[a-f0-9]{32}$/i).test(accountId)||typeof apiToken!=="string"||apiToken.length<12||apiToken.length>512||/[\r\n]/.test(apiToken))
    throw Error("Требуются добровольное согласие, бесплатный тариф и локальные данные Cloudflare");
  const consume=quota(budgetPath,clock,daily,minute,8000,16);
  let cooldownUntil=0;
  return {label:"cloudflare",async select(e,signal){
    if(signal?.aborted||clock()<cooldownUntil)throw Error("Облачный ведущий недоступен");
    const messages=[{role:"system",content:directorSystem(e,director)},{role:"user",content:makePublicPrompt(e,true)}];
    const max=e.quips.length-1,ctl=new AbortController(),forward=()=>ctl.abort();
    // Conservative upper estimate: UTF-8 bytes + protocol overhead per input token
    // and up to 24 output tokens. Cloudflare account must remain on Workers Free.
    consume(Math.ceil((Buffer.byteLength(JSON.stringify(messages),"utf8")+128)*0.0055+24*0.0364));
    if(signal?.aborted)ctl.abort();else signal?.addEventListener("abort",forward,{once:true});
    const timer=setTimeout(()=>ctl.abort(),timeoutMs);
    try {
      const res=await fetcher("https://api.cloudflare.com/client/v4/accounts/"+accountId+"/ai/v1/chat/completions",{method:"POST",redirect:"error",signal:ctl.signal,
        headers:{authorization:"Bearer "+apiToken,"content-type":"application/json"},body:JSON.stringify({model:CF_HOST_MODEL,stream:false,max_completion_tokens:24,reasoning_effort:"none",temperature:0.3,messages})});
      if(!res.ok){cooldownUntil=clock()+(res.status===429?60000:5000);throw Error("Недоступен");}
      const raw=await res.text();if(raw.length>16000)throw Error("Ответ слишком длинный");
      const content=JSON.parse(raw).choices?.[0]?.message?.content;
      if(typeof content!=="string"||content.length>120)throw Error("Неверный ответ");
      const val=JSON.parse(content);
      if(Object.keys(val||{}).length!==1||!Number.isInteger(val.choice)||val.choice<0||val.choice>max)throw Error("Неверный выбор");
      return val.choice;
    } catch {throw Error("Облачный ведущий недоступен");}
    finally{clearTimeout(timer);signal?.removeEventListener("abort",forward);}
  }};
}
export function narratorSelectorFromEnv(env=process.env,opts={}) {
  const provider=env.RUBOX_AI_PROVIDER;
  const director=loadDirectorProfile(env.RUBOX_AI_DIRECTOR_PROFILE);
  if(provider==="ollama")return localOllama({url:env.RUBOX_OLLAMA_URL||DEFAULT_URL,model:env.RUBOX_OLLAMA_MODEL||DEFAULT_HOST_MODEL,director,...opts});
  if(provider==="groq"||provider==="cloudflare"){
    const cfg={consent:env.RUBOX_AI_CLOUD_CONSENT==="1",freeTierConfirmed:env.RUBOX_AI_FREE_TIER==="1",budgetPath:env.RUBOX_AI_BUDGET_PATH&&env.RUBOX_AI_BUDGET_PATH+"."+provider,director,...opts};
    return provider==="groq"?groqHost({...cfg,apiKey:env.RUBOX_GROQ_API_KEY}):cloudflareHost({...cfg,accountId:env.RUBOX_CF_ACCOUNT_ID,apiToken:env.RUBOX_CF_API_TOKEN});
  }
  return undefined;
}
function hash(s) {let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
export function createNarrator({enabled=false, nicknames=false, natural=false, completionDriven=false, selector, now=Date.now, cooldownMs=3200, onCue=()=>{}, onClear=()=>{}, timeoutMs=2400,studioCatalog=null} = {}) {
  const authoredEvent=(v,kind,details)=>event(v,kind,details,!!studioCatalog);
  let revision=0, cue=null, pending=null, serial=0, prevStage="", prevShot="", prevGame="", lastAt=-Infinity, lastRevealKey="", heldReveal=null, lastAbility="", readyRound="", closed=false;
  const seenAbilities=new Set(), deferredAbilities=new Map(), used=new Set(), phraseHistory=new Map(),naturalHistory=new Map();let lastPhrase="",lastNatural="",queued=[],captionOnly=false;
  function setNicknames(value,isHost){if(!isHost||typeof value!=="boolean")throw Error("Настройка доступна только ведущему");if(closed||value===nicknames)return;nicknames=value;revision++;}
  function nickname(v,id){
    if(!nicknames||!id)return "";
    const name=player(v,id)?.name;
    if(typeof name!=="string"||name.length>24||!/^[А-Яа-яЁё]+(?:[ -][А-Яа-яЁё]+)?$/u.test(name.trim())||!familyTextAllowed(name))return "";
    return name.trim();
  }

  function clear(resetQueue=true){captionOnly=false;if(resetQueue)queued=[];const existed=!!pending||!!cue;if(pending){pending.abort(); pending=null;} if(cue){cue=null;revision++;}if(existed)try{onClear();}catch{} }
  function setEnabled(value,isHost){ if(!isHost || typeof value!=="boolean")throw Error("Настройка доступна только ведущему");if(closed)return; if(value===enabled)return;enabled=value;clear();deferredAbilities.clear();revision++;prevStage="";prevShot="";heldReveal=null; }
  function emit(e,v,key,major=false,subjectId=null,fromQueue=false) {
    if(!e||!enabled||closed||!key||used.has(key))return;
    if(!major&&now()-lastAt<cooldownMs&&!fromQueue)return;
    if(completionDriven&&!fromQueue&&((cue&&!captionOnly)||pending)){
      if(!queued.some(x=>x.key===key)){
        const priority=e.kind==="ability"?2:e.kind==="ready"?1:0;
        queued.push({e,v,key,major,subjectId,priority,shot:prevShot,phaseId:String(v.phaseId||"")});
        if(queued.length>40){const removable=queued.findIndex(x=>x.priority<2);if(removable>=0)queued.splice(removable,1);}
      }
      return;
    }
    used.add(key); // bounded per game; reset at lobby/new game
    lastAt=now();
    clear(!fromQueue); const ctrl=new AbortController(); pending=ctrl;
    const id=`voice-${++serial}`, phaseId=String(v.phaseId||"");
    const bankKey=e.category||e.kind, historyKey=e.mode+"|"+bankKey;
    const contextual=contextualPhrases(e);
    const bank=paletteFor(bankKey,e.mode,[...e.quips,...contextual]), remembered=phraseHistory.get(historyKey)||new Set();
    if(bank.every(line=>remembered.has(line)||line===lastPhrase))for(const line of bank)remembered.delete(line);
    phraseHistory.set(historyKey,remembered);
    const fresh=bank.filter(x=>!remembered.has(x)&&x!==lastPhrase);
    const candidates=fresh.length?fresh:bank.filter(x=>x!==lastPhrase);
    const ordered=[...candidates].sort((a,b)=>Number(contextual.includes(b))-Number(contextual.includes(a))||hash(key+"|"+a)-hash(key+"|"+b));
    // Keep requests small, not a thirty-item prompt. Include one adult-only option
    // when it is still fresh, but never require profanity.
    let options=ordered.slice(0,3);
    if(e.mode==="adult"){
      const adult=ordered.find(x=>(ADULT_EXTRA[bankKey]||[]).includes(x));
      if(adult&&!options.includes(adult)&&options.length>=2)options[options.length-1]=adult;
    }
    if(!options.length)options=bank.slice(0,3);
    e={...e,quips:options};
    const fallback=contextual.includes(e.quips[0])?0:hash(key)%e.quips.length;
    const localName=nickname(v,subjectId);
    // Fact prefix never model-generated. Model may only choose a vetted palette line.
    // For ordinary turns, skip the joke if unavailable to keep game moving.
    const finish=(choice,source)=>{if(closed||!enabled||pending!==ctrl)return; pending=null;
      const picked=e.quips[choice];remembered.add(picked);lastPhrase=picked;
      // Nickname is inserted only AFTER model selection. No name in provider payload.
      const prefix=localName?(["reveal","card-open"].includes(e.kind)?"Досье: "+localName+".":e.kind==="turn"?localName+", ваш ход.":e.kind==="elimination"?"Игровой персонаж: "+localName+".":""):"";
      const categorySpecific=Object.hasOwn(CATEGORY_INTROS,e.category);
      const fallbackSubtitle=(categorySpecific?[prefix,categories[e.category]+" — "+e.cardVoice.value,e.cardVoice.detail,picked]:[prefix,e.fact,picked]).filter(Boolean).join(" ").slice(0,340);
      // The exact previous bank-compatible phrase stays as fallback; nicknames are
      // excluded from built-in voice because arbitrary names have no recorded clip.
      // Legacy audio bank lacks the off-mode-only special-card rule. Do not
      // silence the entire page or read an incorrect active-ability rule.
      // The visible rule and live voice remain full and authoritative.
      const cachedReadout=e.kind==="rules-discussion"&&v.config?.specialMode==="off"
        ? (e.readout||e.fact).replace("Спецкарта. В этой партии специальные карты отключены. ","")
        : e.readout||e.fact;
      const fallbackText=(categorySpecific?[picked,e.cardVoice.spokenValue,e.cardVoice.detail]:[cachedReadout,e.editorialDetail?"":picked]).filter(Boolean).join(" ").slice(0,1600);
      // All additional editorial text is truthful and separately recorded. An
      // older bank still reads the unchanged base description, not a wrong card.
      const baseFallbackText=e.legacyReadout?[e.legacyReadout,picked].filter(Boolean).join(" ").slice(0,1600):undefined;
      const chooseNatural=(group,lines)=>{
        if(!lines.length)return "";
        const k=e.mode+"|"+group,seen=naturalHistory.get(k)||new Set();
        if(lines.every(x=>seen.has(x)||x===lastNatural))seen.clear();
        let fresh=lines.filter(x=>!seen.has(x)&&x!==lastNatural);if(!fresh.length)fresh=lines;
        const chosen=fresh[hash(key+"|"+group)%fresh.length];seen.add(chosen);naturalHistory.set(k,seen);lastNatural=chosen;return chosen;
      };
      const authored=studioNarratorCue(studioCatalog,directorCue(e).cueKey,e,v,localName,chooseNatural);
      const rendered=authored??(natural?naturalCue(e,v,localName,chooseNatural):{text:fallbackSubtitle,spokenText:(categorySpecific?[prefix,picked,e.cardVoice.spokenValue,e.cardVoice.detail]:[prefix,e.readout||e.fact,picked]).filter(Boolean).join(" ").slice(0,1600)});
      const narrative=!authored&&e.abilityNarrative;
      cue={id,phaseId,cueKey:directorCue(e).cueKey,...(rendered.commentText?{commentText:rendered.commentText}:{}),text:[rendered.text,narrative?.extraText].filter(Boolean).join(" ").slice(0,340),spokenText:[rendered.spokenText,narrative?.extraSpeech].filter(Boolean).join(" ").slice(0,1600),...(!authored&&natural?{fallbackText,...(baseFallbackText?{baseFallbackText}:{})}:{}),source,...(e.kind==="ability"&&e.publicEventId?{publicEventId:e.publicEventId}:{})};revision++;
      try{Promise.resolve(onCue({...cue,...(e.cardVoice?{cardVoice:{...e.cardVoice}}:{})})).catch(()=>{});}catch{}
    };
    if(studioCatalog||!selector){finish(fallback,"script");return;}
    let timer;const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{ctrl.abort();reject(Error("deadline"));},timeoutMs);});
    Promise.race([Promise.resolve().then(()=>selector.select(e,ctrl.signal)),deadline]).then(choice=>{
      if(!Number.isInteger(choice)||choice<0||choice>=e.quips.length)throw Error("Invalid selection"); finish(choice,["groq","cloudflare","ollama"].includes(selector.label)?selector.label:"script");
    }).catch(()=>finish(fallback,"script")).finally(()=>clearTimeout(timer));
  }
  function completeCue(id,{retainCaption=false}={}){
    if(!completionDriven||!cue||cue.id!==id||captionOnly)return false;
    const phaseId=cue.phaseId,shot=prevShot;
    // Discard stale queue entries before deciding whether to retain a completed
    // caption. A missing voice is a valid visual-only cue, not a blocking audio.
    queued=queued.filter(x=>x.phaseId===phaseId&&x.shot===shot);
    if(retainCaption&&!queued.length){
      captionOnly=true;
      return true;
    }
    clear(false);
    if(queued.length){
      // Chronological order for public abilities; readiness after pending abilities.
      const high=Math.max(...queued.map(x=>x.priority)),idx=queued.findIndex(x=>x.priority===high);
      const next=queued.splice(idx,1)[0];
      emit(next.e,next.v,next.key,next.major,next.subjectId,true);
    }
    return true;
  }
  function observe(v) {
    // Refuse obvious private projections accidentally supplied by caller.
    if(!v || typeof v!=="object" || Object.hasOwn(v,"me") || Object.hasOwn(v,"votes") || Object.hasOwn(v,"seed") || Object.hasOwn(v,"game"))throw Error("Требуется только публичное представление игры");
    if(v.phase==="lobby" || !v.gameId){
      if(prevGame){clear();seenAbilities.clear();deferredAbilities.clear();used.clear();phraseHistory.clear();naturalHistory.clear();lastPhrase="";lastNatural="";heldReveal=null;lastRevealKey="";lastAbility="";readyRound="";}
      prevGame="";prevStage="";prevShot="";return;
    }
    const freshGame=v.gameId!==prevGame;
    if(freshGame){clear();seenAbilities.clear();deferredAbilities.clear();used.clear();phraseHistory.clear();naturalHistory.clear();lastPhrase="";lastNatural="";heldReveal=null;lastRevealKey="";lastAbility="";readyRound="";prevStage="";prevShot="";lastAt=-Infinity;prevGame=v.gameId;}
    const shot=seenKey(v),stage=stageKey(v),major=stage!==prevStage,shotChanged=shot!==prevShot;
    prevStage=stage;prevShot=shot;
    const card=publicCard(v);
    if(card){const k=[v.gameId,v.round,v.lastRevealed.playerId,card.id].join("|");if(k!==lastRevealKey){lastRevealKey=k;heldReveal={key:k,cardId:card.id,playerId:v.lastRevealed.playerId};}}
    const events=Array.isArray(v.abilityEvents)?v.abilityEvents:(v.lastAbility?[v.lastAbility]:[]);
    for(const [id,a] of deferredAbilities)if(a.round!==v.round)deferredAbilities.delete(id);
    for(const a of events){
      if(typeof a?.id!=="string"||seenAbilities.has(a.id))continue;
      seenAbilities.add(a.id); // no replay on reconnect, pause, or next phase
      if(!freshGame&&enabled&&a.round===v.round)deferredAbilities.set(a.id,a);
    }
    const emitAbilities=()=>{
      if(!["discussion","round","story-result"].includes(v.phase)||isTalking(v)||v.paused)return;
      for(const a of deferredAbilities.values()){
        deferredAbilities.delete(a.id);
        const narrative=publicAbilityNarrative(v,a);
        if(narrative)emit(authoredEvent(v,"ability",{abilityKind:a.kind,publicEventId:a.id,abilityNarrative:narrative}),v,v.gameId+"|ability|"+a.id,true);
      }
    };
    if(!enabled)return;
    // `phaseId` changes at every actual phase/reveal/speaker transition, including
    // zero-deadline speech. Pending and visible spoken cues are invalidated immediately.
    if(shotChanged||isTalking(v))clear();
    if(isTalking(v)||v.paused)return;
    if(major){
      const key=v.gameId+"|stage|"+stage;
      if(v.phase==="rules"){const page=v.rulesGuide?.key;if(["survival","cards","shelter","discussion","vote"].includes(page))emit(authoredEvent(v,"rules-"+page),v,key,true);return;}
      if(v.phase==="intro"){emit(authoredEvent(v,v.introBeat),v,key,true);return;}
      if(v.phase==="discussion"){
        const held=heldReveal;heldReveal=null;
        const shown=held&&v.roundCards?.find(x=>x.card?.id===held.cardId&&x.playerId===held.playerId&&x.card.revealed&&player(v,x.playerId)?.alive===true);
        const publicShown=shown&&player(v,shown.playerId)?.revealed?.find(c=>c.id===shown.card.id&&c.revealed===true);
        if(publicShown)emit({...revealEvent(v,publicShown),round:n(v.round)},v,v.gameId+"|discuss|"+held.key,true,shown.playerId);
        else emit(authoredEvent(v,"discussion"),v,key,true);emitAbilities();return;
      }
      if(["story-prepare","story-vote","story-result"].includes(v.phase)){
        const kind=v.phase==="story-prepare"?"story-prepare":v.phase==="story-vote"?(v.story?.ballot?.kind==="secret"?"story-secret":"story-choice"):(v.story?.result?.kind==="secret"?"story-discovery":"story-consequence");
        heldReveal=null;emit(authoredEvent(v,kind),v,key,true);emitAbilities();return;
      }
      if(["round","vote","runoff","elimination","threat","final"].includes(v.phase)){heldReveal=null;emit(authoredEvent(v,v.phase),v,key,true,v.phase==="elimination"?v.result?.eliminatedId:null);emitAbilities();return;}
    }
    if(v.phase==="reveal"&&v.speakerStage==="announcing"&&shotChanged&&card){
      heldReveal=null;
      emit({...revealEvent(v,card),kind:"card-open",round:n(v.round)},v,v.gameId+"|open|"+lastRevealKey,true,v.lastRevealed.playerId);
      return;
    }
    if(v.phase==="reveal"&&v.speakerStage==="choose"&&shotChanged){
      if(!completionDriven)emit(authoredEvent(v,"turn"),v,v.gameId+"|turn|"+v.round+"|"+v.activeId,false,v.activeId);
      emitAbilities();return;
    }
    emitAbilities();
    if(v.phase==="discussion" && v.eligible>0 && v.submitted===v.eligible && readyRound!==stage){readyRound=stage;emit(authoredEvent(v,"ready"),v,v.gameId+"|ready|"+stage,true);}
  }
  return {observe,setEnabled,setNicknames,completeCue,snapshot:()=>({revision,enabled,nicknames,cue:cue?{...cue}:null}),close:()=>{closed=true;clear();}};
}
// Build-time voice bank enumeration; never called from a phone endpoint.
export function voiceBankStaticLines(){
 return [...Object.values(events).flatMap(x=>x.quips),...Object.values(revealQuips).flat(),...Object.values(adultQuips).flat(),...Object.values(adultRevealQuips).flat(),...Object.values(adultNew).flat()];
}

