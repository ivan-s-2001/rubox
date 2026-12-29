import { createHash } from 'node:crypto';
import {mergeAdultCards} from './adult-content.mjs';
import cardsAllowed from './family-card-allowlist.json' with {type:'json'};
import scenarios from './sc.json' with {type:'json'};

// Family is a deliberately curated presentation, not a safety/age certification.
// Themes still include fictional disasters, health conditions and exclusion decisions.
import reviewedScenarios from './family-scenarios.json' with {type:'json'};
export const familyDescriptions=Object.freeze(Object.fromEntries(reviewedScenarios.map(s=>[s.id,s.intro])));
export const familySecretRooms=Object.freeze(Object.fromEntries(reviewedScenarios.map(s=>[s.id,Object.freeze([...s.secret_rooms])])));
export const familyScenarioIds=Object.freeze(Object.keys(familyDescriptions));
export function scenarioIdsFor(audience){return audience==='family'?[...familyScenarioIds]:scenarios.map(x=>x.id);}
export const familyRooms=new Set([
  'Герметичный изолятор','Запас медикаментов','Учебный центр','Инструментальная мастерская','Кинозал','Прачечная','Склад электроники','Тренажёрный зал','Гидропонная ферма','Химическая лаборатория','Шахтёрское снаряжение','Операционная с роботом','Массажный кабинет','Зал медитации','Пост видеонаблюдения','Бассейн с имитацией солнца','Коллекция аниме','Компьютерный клуб','Архив сети с 2015 года','Выход в городские тоннели','Цех 3D-печати','Сервер с ИИ и ограниченным доступом','Подземная часовня','VR-зал на четверых','Кухня с роботами','Столярная мастерская','Кузница','Синтезатор медикаментов','Искусственное звёздное небо','Зал единоборств','Студия звукозаписи','Ферма съедобных насекомых','Радиостанция','Криокамера','Ремонтная станция','Спасательное снаряжение','Гараж с амфибией','Стоматологический робот','Пункт переливания крови'
]);
export const familyRisks=new Set(['Засорена вентиляция','Нет сменных фильтров для воды','Грибок на стенах','Плесень в помещениях','Разрушается стена','Коррозия труб','Прорыв канализации','Неисправная проводка','Крысы в бункере','Бактерии в питьевой воде','Температура ниже 15 °C','Ложные тревоги','Холодильник работает с перебоями','Клещи в матрасах','Нет внутренних дверей','Трещины на стенах','Через пролом поступает вода','В воздухе споры','Проходы завалены обломками','Промерзает водопровод','Не работает пожаротушение','Семена испорчены']);
const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
export function familyCardAllowed(category,card){const allow=typeof card?.id==='string'&&Object.hasOwn(cardsAllowed,card.id)?cardsAllowed[card.id]:null;return !!(allow&&allow.category===category&&typeof card.text==='string'&&digest(card.text)===allow.sha256);}
export function familyPack(pack){
  const categories=pack.categories.map(cat=>({...cat,cards:cat.cards.filter(c=>familyCardAllowed(cat.id,c))}));
  if(categories.some(cat=>cat.cards.length<16))throw Error('Для семейного режима не хватает проверенных карточек. Используйте встроенную колоду.');
  return {...pack,categories};
}
// Distinct adult-only fictional comic cards; never refer to actual participants.
const adultExtras=Object.freeze({
  fact:[
    {id:'fact-adult-01',text:'При поломке сначала говорит «Да ё-моё!», затем достаёт инструменты.'},
    {id:'fact-adult-02',text:'Считает фразу «Ну и хер с ним» универсальным планом Б.'},
    {id:'fact-adult-03',text:'На корпоративе однажды спорил с кофемашиной и проиграл.'},
    {id:'fact-adult-04',text:'При виде сметы выдыхает «Пиздец», зато умеет пересчитать бюджет.'},
    {id:'fact-adult-05',text:'Ругается на сломанные табуретки, а чинит их лучше всех.'}
  ],
  hobby:[{id:'hobby-adult-01',text:'Собирает идиотские тосты с корпоративов.'},{id:'hobby-adult-02',text:'Записывает самые нелепые отмазки после вечеринки.'}],
  inventory:[{id:'inventory-adult-01',text:'Пачка салфеток с неприличными шутками.'}]
});
export function adultPack(pack){return {...pack,categories:pack.categories.map(cat=>({...cat,cards:mergeAdultCards(cat.cards,cat.id,adultExtras[cat.id]||[])}))};}
// Conservative guard for user-entered names/advice; no automatic claim that all
// free conversation or arbitrary obfuscated text can be moderated.
export function familyTextAllowed(value){
  if(typeof value!=='string')return false;
  const x=value.normalize('NFKC').toLowerCase().replace(/ё/g,'е');
  const tokens=x.match(/[\p{L}\p{N}]+/gu)||[];
  const bad=/^(?:бля(?:д|т|ха|$)|пизд|ху(?:й|е|и|я)|еб(?:а|л|у|н|е|$)|заеб|наеб|выеб|отъеб|подъеб|долбоеб|съеб|нахуй|похуй|херн|хрен|дерьм|говн|сран|fuck|shit|bitch|porn|cunt|сука$|суки$|мудак|гандон|порно|секс(?:уальн|$))/u;
  return !tokens.some(t=>bad.test(t))&&!bad.test(tokens.join(''));
}
