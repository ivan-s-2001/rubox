import { createHash } from 'node:crypto';
import {mergeAdultCards} from './adult-content.mjs';
import cardsAllowed from './family-card-allowlist.json' with {type:'json'};
import scenarios from './sc.json' with {type:'json'};
import extraCategories from './content/extra-categories.json' with {type:'json'};
import extraAllow from './content/extra-category-family-allowlist.json' with {type:'json'};
import {ACTIVE_EXTENSION,availableCustomScenarios,mergeActiveCards} from './content/active-catalog.mjs';
import {familyTextAllowed} from './content/family-text.mjs';

// Family is a deliberately curated presentation, not a safety/age certification.
// Themes still include fictional disasters, health conditions and exclusion decisions.
import reviewedScenarios from './family-scenarios.json' with {type:'json'};
export const familyDescriptions=Object.freeze(Object.fromEntries(reviewedScenarios.map(s=>[s.id,s.intro])));
export const familySecretRooms=Object.freeze(Object.fromEntries(reviewedScenarios.map(s=>[s.id,Object.freeze([...s.secret_rooms])])));
export const familyScenarioIds=Object.freeze(Object.keys(familyDescriptions));
export function scenarioIdsFor(audience,extension=ACTIVE_EXTENSION){return [...(audience==='family'?familyScenarioIds:scenarios.map(x=>x.id)),...availableCustomScenarios(audience,extension).map(x=>x.id)];}
export const familyRooms=new Set([
  'Герметичный изолятор','Запас медикаментов','Учебный центр','Инструментальная мастерская','Кинозал','Прачечная','Склад электроники','Тренажёрный зал','Гидропонная ферма','Химическая лаборатория','Шахтёрское снаряжение','Операционная с роботом','Массажный кабинет','Зал медитации','Пост видеонаблюдения','Бассейн с имитацией солнца','Коллекция аниме','Компьютерный клуб','Архив сети с 2015 года','Выход в городские тоннели','Цех 3D-печати','Сервер с ИИ и ограниченным доступом','Подземная часовня','VR-зал на четверых','Кухня с роботами','Столярная мастерская','Кузница','Синтезатор медикаментов','Искусственное звёздное небо','Зал единоборств','Студия звукозаписи','Ферма съедобных насекомых','Радиостанция','Криокамера','Ремонтная станция','Спасательное снаряжение','Гараж с амфибией','Стоматологический робот','Пункт переливания крови'
]);
export const familyRisks=new Set(['Засорена вентиляция','Нет сменных фильтров для воды','Грибок на стенах','Плесень в помещениях','Разрушается стена','Коррозия труб','Прорыв канализации','Неисправная проводка','Крысы в бункере','Бактерии в питьевой воде','Температура ниже 15 °C','Ложные тревоги','Холодильник работает с перебоями','Клещи в матрасах','Нет внутренних дверей','Трещины на стенах','Через пролом поступает вода','В воздухе споры','Проходы завалены обломками','Промерзает водопровод','Не работает пожаротушение','Семена испорчены']);
const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
const categoryOrder=['profession','biology','body','health','hobby','phobia','personality','fact','inventory','skill'];
const extraProjection=c=>({id:c.id,text:c.text,spokenText:c.spokenText,...(c.details?{details:c.details}:{})});
function extraCards(mode){
 if(extraCategories.format!=='shlyuz-extra-categories'||extraCategories.version!==1)throw Error('Неверный встроенный набор дополнительных категорий');
 return extraCategories.categories.map(c=>({id:c.id,title:c.title,cards:c.cards.filter(card=>mode==='adult'||card.audience==='family').map(card=>{
  const projected=extraProjection(card);
  if(card.audience==='family'&&(!familyCardAllowed(c.id,projected)||!familyTextAllowed(card.text)||!familyTextAllowed(card.spokenText)))throw Error('Изменена проверенная семейная карта '+card.id);
  return {...projected,relatedTags:[...card.relatedTags]};
 })}));
}
function addBuiltins(pack,mode){
 const extra=extraCards(mode),withExtra=[...pack.categories,...extra.filter(c=>!pack.categories.some(x=>x.id===c.id))];
 return {...pack,categories:withExtra.filter(c=>categoryOrder.includes(c.id)).sort((a,b)=>categoryOrder.indexOf(a.id)-categoryOrder.indexOf(b.id)).map(c=>({...c,title:({hobby:'Хобби',fact:'Факт о себе'})[c.id]??c.title}))};
}
export function familyCardAllowed(category,card,extension=ACTIVE_EXTENSION){
 if(typeof card?.id!== 'string'||typeof card.text!=='string')return false;
 const allow=Object.hasOwn(cardsAllowed,card.id)?cardsAllowed[card.id]:null;
 if(allow&&allow.category===category&&digest(card.text)===allow.sha256)return true;
 const custom=Object.hasOwn(extraAllow,card.id)?extraAllow[card.id]:null;
 if(custom&&custom.category===category&&digest(JSON.stringify(extraProjection(card)))===custom.sha256)return true;
 const active=extension.reviewedFamilyHash&&extension.pack?.cards.find(c=>c.id===card.id&&c.categoryId===category&&(c.audience==='family'||c.audience==='both'));
 return !!(active&&active.text===card.text&&active.spokenText===card.spokenText&&(active.description||'')===(card.description||'')&&JSON.stringify(active.details??null)===JSON.stringify(card.details??null));
}
export function familyPack(pack,extension=ACTIVE_EXTENSION){
  const categories=pack.categories.map(cat=>({...cat,cards:cat.cards.filter(c=>familyCardAllowed(cat.id,c,extension))}));
  if(categories.some(cat=>cat.cards.length<16))throw Error('Для семейного режима не хватает проверенных карточек. Используйте встроенную колоду.');
  return mergeActiveCards(addBuiltins({...pack,categories},'family'),'family',extension);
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
export function adultPack(pack,extension=ACTIVE_EXTENSION){return mergeActiveCards(addBuiltins({...pack,categories:pack.categories.map(cat=>({...cat,cards:mergeAdultCards(cat.cards,cat.id,adultExtras[cat.id]||[])}))},'adult'),'adult',extension);}
export {familyTextAllowed} from './content/family-text.mjs';
