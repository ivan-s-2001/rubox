/** Canonical server-side voice bank; never serve this source or full index to controllers. */
import {writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadStudioPack} from './content/studio/catalog.mjs';
import {compileStudioPack} from './content/studio/validator.mjs';
import {DUTY_PREVIEW_TEXT} from './duty-preview-text.mjs';
import {compileStory} from './story-design/engine.mjs';
import {renderCatalogRules} from './content/studio/narrator-validator.mjs';
import {normalize,segmentId,createSegmenter,generatePlan} from './voice-bank-plan.mjs';
export {createSegmenter};
const ones=['ноль','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
const tens=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'];
const hundreds=['','сто','двести','триста','четыреста','пятьсот','шестьсот','семьсот','восемьсот','девятьсот'];
const gen=['нуля','одного','двух','трёх','четырёх','пяти','шести','семи','восьми','девяти','десяти','одиннадцати','двенадцати','тринадцати','четырнадцати','пятнадцати','шестнадцати','семнадцати','восемнадцати','девятнадцати'];
function words(n){n=Number(n);if(n<20)return ones[n];if(n<100)return [tens[Math.floor(n/10)],n%10?words(n%10):''].filter(Boolean).join(' ');if(n<1000)return [hundreds[Math.floor(n/100)],n%100?words(n%100):''].filter(Boolean).join(' ');throw Error('Неподдерживаемое число для озвучки: '+n);}
const ordinal=['','первый','второй','третий','четвёртый','пятый'];
const collective=['','одного','двоих','троих','четверых','пятерых','шестерых','семерых','восьмерых'];
const numberUnit=(n,unit)=>{n=Number(n);return words(n)+' '+unit;};
export function speechText(input){
 return normalize(input)
 .replace(/\bVR-зал/gu,'Зал виртуальной реальности')
 .replace(/с 1000 литров/gu,'с тысячью литров')
 .replace(/с 2015 года/gu,'с две тысячи пятнадцатого года')
 .replace(/3D/giu,'трёхмерной')
 .replace(/18\s*\+/gu,'восемнадцать плюс')
 .replace(/№\s*(\d+)/gu,(_,n)=>'номер '+words(n))
 .replace(/Убежище рассчитано на (\d+) из (\d+) участников/gu,(_,cap,total)=>'Убежище рассчитано на '+(collective[cap]||words(cap))+' из '+(gen[total]||words(total))+' участников')
 .replace(/Раунд (\d+) из (\d+)/gu,(_,r,total)=>'Раунд '+(ordinal[r]||words(r))+' из '+(gen[total]||words(total)))
 .replace(/(до) (\d+) секунд/giu,(_,prefix,n)=>prefix+' '+(gen[n]||({20:'двадцати',30:'тридцати'}[n])||words(n))+' секунд')
 .replace(/(\d+) участников/gu,(_,n)=>words(n)+' '+plural(n,'участник','участника','участников'))
 .replace(/(\d+) из (\d+)/gu,(_,n,total)=>words(n)+' из '+(gen[total]||words(total)))
 .replace(/(\d+)\s*%/gu,(_,n)=>numberUnit(n,Number(n)%100>=11&&Number(n)%100<=14?'процентов':Number(n)%10===1?'процент':[2,3,4].includes(Number(n)%10)?'процента':'процентов'))
 .replace(/(\d+) квадратных метров/gu,(_,n)=>numberUnit(n,plural(n,'квадратный метр','квадратных метра','квадратных метров')))
 .replace(/(\d+) см/gu,(_,n)=>numberUnit(n,plural(n,'сантиметр','сантиметра','сантиметров')))
 .replace(/ниже (\d+) градусов/gu,(_,n)=>'ниже '+(gen[n]||words(n))+' градусов')
 .replace(/ × (\d+)/gu,(_,n)=>', количество: '+words(n))
 .replace(/(\d+)\s*мес\./gu,(_,n)=>numberUnit(n,n==='1'?'месяц':['2','3','4'].includes(n)?'месяца':'месяцев')+'.')
 .replace(/\b(\d+)\b/gu,(_,n)=>words(n));
}
const sentence=x=>x?/[.!?…]$/u.test(x)?x:x+'.':'';
const plural=(n,a,b,c)=>{n=Number(n);return n%100>=11&&n%100<=14?c:n%10===1?a:[2,3,4].includes(n%10)?b:c;};
const SPECS=[['Запас пищи'],['Запас воды'],['Резерв энергии']];
export async function generateStudioPlan(sourceRoot){
 const compiled=compileStudioPack(await loadStudioPack(join(sourceRoot,'content/catalog')));
 return planForStudio(compiled,{sourceRoot});
}
export function planForStudio(compiled,{sourceRoot}={}){
 const entries=new Map(),renders=new Map();
 function add(input,kind,ref={},punct=false,voiceOverride){
   if(typeof input!=='string'||!input.trim())return;
   const text=punct?sentence(normalize(input)):normalize(input);
   if(text.length>1600)throw Error('Слишком длинная реплика '+kind);
   const renderText=speechText(voiceOverride||text);
   if(!renderText||/\d/u.test(renderText))throw Error('Не разобрано число: '+text);
   const id=segmentId(text),audioId=segmentId(renderText);
   if(!renders.has(audioId))renders.set(audioId,{id:audioId,text:renderText,kind});
   if(!entries.has(id))entries.set(id,{id,text,kind,audioId,renderText,pauseMs:/[.!?…]$/u.test(text)?220:/,$/u.test(text)?110:75,uses:[]});
   const uses=entries.get(id).uses;if(!uses.some(x=>JSON.stringify(x)===JSON.stringify({kind,...ref})))uses.push({kind,...ref});
 }
 const s=(text,kind,ref)=>add(text,kind,ref,true);
 for(const {value:b} of compiled.extras.narrator){
   if(b.activation!=='active')continue;
   for(const r of b.records)add(r.spokenText,'narrator',{cue:b.cue,audience:b.audience,recordId:r.id,placement:r.placement,...(r.conditions?{conditions:r.conditions}:{})});
 }
 for(const c of compiled.cards){
   s(c.title,'category',{category:c.categoryId});
   for(const card of c.cards){const ref={category:c.categoryId,cardId:card.id,audience:card.audience};
    s(card.spokenText||card.text,'card',ref);s(card.description,'card-detail',ref);
   }
 }
 for(const sc of compiled.scenarios){
   s(sc.title,'catastrophe',{id:sc.id});
   for(const [audience,desc] of Object.entries(sc.descriptions))s(desc,'catastrophe',{id:sc.id,audience});
 }
 const storyDefs=compiled.stories.map(story=>compileStory(story,compiled.universal,compiled.topology));
 for(const story of storyDefs){
   for(const shelter of story.shelters){
    s(shelter.title,'shelter',{id:shelter.id});
    for(const room of [...shelter.rooms,...shelter.secretRooms]){
      const ref={id:room.id,shelter:shelter.id};s(room.title,'room',ref);s(room.description,'room',ref);
      // Public room-context comments consist of three actual authored sentences.
      for(const text of ['Сопоставьте эту карту с доступным помещением: «'+room.title+'».','Подумайте, пригодится ли она там, где уже работает «'+room.title+'».','Есть рабочее помещение «'+room.title+'». Обсудите, как эта карта может в нём помочь.'])add(text,'room-context',ref);
      s(room.title+' снова работает','room-effect',ref);s(room.title+' временно не работает','room-effect',ref);
    }
   }
 }
 for(const def of storyDefs){
  for(const event of def.events){
   const ref={id:event.id};s(event.title,'event',ref);s(event.description,'event',ref);
   for(const o of event.options){s(o.label,'event-option',ref);s(o.consequence,'event-consequence',ref);}
  }
  for(const f of def.finales){s(f.title,'finale',{id:f.id});s(f.question||f.description,'finale',{id:f.id});}
 }
 for(const [shelterId,t] of Object.entries(compiled.topology.shelters)){
   for(const r of t.rooms||[])if(r.base)s(r.title,'room',{shelterId});
   for(const l of t.dependencies||[])s(l.description,'dependency',{shelterId});
 }
 for(const {value:v} of compiled.extras.specialCards){
   if(v.kind!=='abilities'||v.mode==='off')continue;
   for(const a of v.records.filter(x=>x.enabled)){
    const ref={id:a.id,effectId:a.effectId,audience:a.audience};
    add('Спецкарта «'+a.spokenTitle+'».','ability-title',ref);add(a.spokenEffect,'ability-effect',ref);
   }
 }
 for(const {value:guide} of compiled.extras.rules){
  for(let players=4;players<=16;players++)for(const audience of ['family','adult'])for(const pace of ['fast','standard'])for(const campVotes of [true,false])for(const specialMode of ['mixed','abilities','off'])for(const storyMode of [true,false])for(const secret of [true,false])for(const anonymousVote of [true,false]){
   const config={audience,pace,campVotes,specialMode,storyMode,secret,anonymousVote};
   for(const p of renderCatalogRules(guide,config,players)){s(p.title,'guide',{key:p.key});s(p.lead,'guide',{key:p.key});for(const i of p.items){s(i.title,'guide',{key:p.key});s(i.text,'guide',{key:p.key});}}
  }
 }
 for(let total=4;total<=16;total++)add('Убежище рассчитано на '+Math.floor(total/2)+' из '+total+' участников.','count');
 for(let n=0;n<=16;n++){add('Изгнаний в этом раунде: '+n+'.','count');if(n)add('Бюллетеней: '+n+'.','count');if(n<=8)add('Партия завершена. В убежище: '+n+' участников.','count');}
 for(let rounds=1;rounds<=5;rounds++)for(let round=1;round<=rounds;round++)add('Раунд '+round+' из '+rounds+'.','count');
 for(let n=1;n<=2;n++)s('Закрытый сектор '+n,'secret-slot');
 for(const [title] of SPECS){s(title,'resource');for(let i=0;i<=3;i++)add(title+': '+i+' из 3 условных единиц.','resource-effect');}
 for(const t of ['Цель игры.','Личное досье.','Устройство убежища.','Обсуждение.','Голосование.','Катастрофа объявлена.','Есть закрытые сектора. Содержимое пока неизвестно.','Изучите план убежища перед раскрытием карт.','Ограниченный ресурс. Не все смогут попасть внутрь.','В первом раунде открывайте профессию.','В первом раунде откройте профессию, затем по одной закрытой карте. Убедите группу оставить вас в убежище.','В этом раунде никого не изгоняют.','Следующее досье.','Обсудите открытые сведения.','Все готовы перейти к голосованию.','Все готовы продолжить раунд.','Закрытое распоряжение. Подробности доступны владельцу.','Началось тайное голосование.','Началось повторное голосование.','Решено: один участник уходит на поверхность.','Голосование завершено.','Исход определён жребием.','Выберите один из закрытых секторов.','Появилась задача для убежища.','Выберите решение на телефоне. Голосование тайное.','Загадка закрытого сектора раскрыта.','Решение группы принято.','Предложите вклад открытой карты, если он доступен. Затем голосуем.','Последнее испытание. Отправьте свой совет с телефона.','Как обе группы справятся с условиями? Назовите конкретный план.','Как группа в убежище и лагерь на поверхности справятся с условиями? Назовите конкретного человека и его ресурс.','Никто не проголосовал: выбран первый доступный вариант.','Голоса разделились поровну: сработала заранее установленная жеребьёвка.','За этот вариант подано больше голосов, чем за остальные.','План на следующий этап.','Новые условия не требуют отдельного происшествия. Группа решает, как учитывать уже открытые сведения.','Сверить общие обязанности.','Сохранить текущий порядок.','Зафиксирован совместный порядок обсуждения.','Работа продолжается по предыдущим договорённостям.','Как обе группы применят уже открытые сведения и договорённости в следующем совместном шаге?'])add(t,'phase-fact');
 // Legacy classic mode uses bounded generated room lists, not complete utterance
 // combinations. The existing extractor provides the same punctuation units;
 // drop obsolete data, legacy commentary, and impossible durations >49 years.
 if(sourceRoot){
   const legacy=generatePlan(sourceRoot);
   for(const row of legacy.segments){
     if(!['room','risk','duration','shelter','label'].includes(row.kind))continue;
     if(/^family(?: \(требуется ремонт\))?[.,;]?$/iu.test(row.text))continue; // implementation key, not a generated room
     if(row.kind==='duration'&&/^\d+ (?:лет|год)/u.test(row.text)&&Number(row.text.match(/^\d+/u)[0])>49)continue;
     if(row.kind==='shelter'&&/^Убежище рассчитано/u.test(row.text))continue;
     add(row.text,'classic-'+row.kind,{},false,row.renderText);
   }
 }
 add(DUTY_PREVIEW_TEXT,'preview');
 const sort=(a,b)=>a.id.localeCompare(b.id);
 return {version:1,segments:[...entries.values()].sort(sort),renders:[...renders.values()].sort(sort)};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const root=resolve(process.argv[2]||'.'),out=process.argv[3];if(!out)throw Error('Usage: node --experimental-strip-types studio-voice-plan.mjs <sourceRoot> <out.json>');
 const plan=await generateStudioPlan(root);writeFileSync(out,JSON.stringify(plan,null,2));console.log(JSON.stringify({segments:plan.segments.length,renders:plan.renders.length}));
}
