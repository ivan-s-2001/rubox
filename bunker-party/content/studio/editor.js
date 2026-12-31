/* Local studio, no runtime mutation or executable author content. All submitted
   data is represented as JSON, validated by the same portable compiler. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id), data=window.ShlyuzStudioData;
 if(!data?.defaultPack||typeof data.validateStudioPack!=='function'){$('status').textContent='Не собран редактор. Выполните node content/studio/build-editor.mjs.';return;}
 const initial=data.defaultPack, validate=data.validateStudioPack, detailDefs=data.detailsByCategory||{};
 const sections=[['cards','Карточки'],['catastrophes','Катастрофы'],['universal','Общие события'],['narrator','Ведущий'],['special-cards','Спецкарты'],['rules','Правила'],['audio','Звук'],['art','CSS-графика'],['avatars','Персонажи'],['manifest','Структура']];
 const labels={id:'Идентификатор',title:'Название',text:'Текст',spokenText:'Текст для озвучки',categoryId:'Категория',description:'Описание',descriptions:'Описания по режимам',family:'Семейный режим',adult:'Взрослый режим 18+',audience:'Режим игры',details:'Сведения карточки',occupation:'Профессия',experienceYears:'Стаж, лет',sex:'Пол',age:'Возраст, лет',reproductiveStatus:'Репродуктивный статус',heightCm:'Рост, см',weightKg:'Вес, кг',bodyType:'Телосложение',condition:'Состояние здоровья',healthKind:'Вид состояния',hobby:'Хобби',fear:'Страх',trait:'Черта характера',circumstance:'Обстоятельство или факт',item:'Предмет багажа',skill:'Навык',relatedTags:'Связанные теги',illustration:'CSS-иллюстрация',mood:'Музыкальное настроение',classic:'Классический сценарий',duration:'Длительность',riskGroup:'Группа рисков',secretRooms:'Секретные комнаты',shelters:'Убежища',rooms:'Комнаты',initialTags:'Начальные факты',tags:'Факты открытия',availabilityTag:'Тег доступности',stage:'Этап истории',shelterIds:'Подходящие убежища',requires:'Обязательные факты',excludes:'Исключающие факты',options:'Варианты решения',label:'Подпись варианта',cost:'Цена решения',consequence:'Последствие',adds:'Добавляемые факты',removes:'Удаляемые факты',question:'Финальный вопрос',contribution:'Условие вклада',cardTags:'Подходящие теги карт',resourceTags:'Ресурсы убежища',categories:'Категории',consumeInventory:'Расходовать предмет',entry:'Идентификатор входа',passages:'Проходы',dependencies:'Зависимости',from:'Откуда (ID комнаты)',to:'Куда (ID комнаты)',kind:'Тип',x:'Координата X',y:'Координата Y',base:'Базовая комната',file:'Путь к файлу',path:'Путь к файлу',format:'Формат',version:'Версия',cue:'Сигнал ведущего',activation:'Активация',placement:'Тип реплики',conditions:'Условия',anonymousVote:'Тайное голосование',hasVote:'Есть голосование',storyMode:'Сюжетный режим',effectId:'Тип эффекта',enabled:'Включена',effectText:'Текст эффекта',spokenTitle:'Озвучиваемое название',spokenDescription:'Озвучиваемое описание',spokenEffect:'Озвучиваемый эффект',effect:'Механика эффекта',descriptionTemplate:'Шаблон описания',target:'Цель',scope:'Область действия',timing:'Момент применения',visibility:'Видимость',mode:'Режим набора',source:'Источник',spec:'Описание компонента',componentId:'CSS-компонент',states:'Состояния',art:'Графика',animation:'Анимация',layers:'Графические слои',width:'Ширина',height:'Высота',shape:'Форма',w:'Ширина',h:'Высота',fill:'Заливка',stroke:'Обводка',radius:'Радиус',rotation:'Поворот',shadow:'Тень',texture:'Фактура',delayMs:'Задержка, мс',durationMs:'Длительность, мс',style:'Стиль',recordKey:'Ключ записи',lead:'Вступление',leadVariants:'Варианты вступления',titleVariants:'Варианты заголовка',textVariants:'Варианты текста',when:'Условие',icon:'Значок',items:'Пункты',templates:'Шаблоны эффектов',domain:'Область',operation:'Операция',status:'Статус',preconditions:'Условия применения',selectors:'Допустимые цели',parameterSets:'Варианты параметров',selection:'Способ выбора',amount:'Количество',legacyEffectId:'Совместимый эффект',values:'Параметры',mapping:'Назначение аудио',assets:'Аудиоресурсы',provenanceDocs:'Документы происхождения'};
 const enums={audience:['family','adult','both'],mood:['climate','conflict','mystery','cosmic','technology','anomaly','final'],stage:['early','mid','late'],sex:['male','female'],reproductiveStatus:['fertile','infertile','unknown'],healthKind:['healthy','condition','injury','dependence'],placement:['intro','comment','instruction'],shape:['rect','ellipse','ring','burst','tape'],fill:['ink','cream','yellow','coral','mint','violet','orange','teal','pink','lavender','paper','none'],animation:['none','headbob','blink','pop','land','punch','up','zip','woosh','flip','stamp','fly','bubble'],shadow:['none','ink-offset','two-tone'],texture:['none','halftone'],style:['approved-ink-css']};
 const translations={family:'Семейный',adult:'18+',both:'Оба режима',early:'Ранний',mid:'Средний',late:'Поздний',male:'Мужской (М)',female:'Женский (Ж)',fertile:'Фертилен / фертильна',infertile:'Бесплоден / бесплодна',unknown:'Неизвестно',healthy:'Здоров',condition:'Заболевание / состояние',injury:'Травма',dependence:'Зависимость',intro:'Вступление',comment:'Комментарий',instruction:'Инструкция',climate:'Климат',conflict:'Конфликт',mystery:'Тайна',cosmic:'Космос',technology:'Технологии',anomaly:'Аномалия',final:'Финал',none:'Нет',rect:'Прямоугольник',ellipse:'Эллипс',ring:'Кольцо',burst:'Вспышка',tape:'Лента',ink:'Чернила',cream:'Кремовый',yellow:'Жёлтый',coral:'Коралловый',mint:'Мятный',violet:'Фиолетовый',orange:'Оранжевый',teal:'Бирюзовый',pink:'Розовый',lavender:'Лавандовый',paper:'Бумага',headbob:'Качание головы',blink:'Моргание',pop:'Появление',land:'Приземление',punch:'Удар',up:'Вверх',zip:'Рывок',woosh:'Пролёт',flip:'Переворот',stamp:'Печать',fly:'Полёт',bubble:'Пузырь','ink-offset':'Чёрная смещённая','two-tone':'Двухцветная',halftone:'Точки CSS','approved-static':'Утверждённый · только чтение',custom:'Авторский',active:'Активные',quiet:'Не озвучиваются',enabled:'Включены',off:'Выключены',mixed:'С личными целями'};
 const boolKeys=new Set(['enabled','base','consumeInventory','anonymousVote','hasVote','storyMode']);
 const numbers=new Set(['riskGroup','experienceYears','age','heightCm','weightKg','x','y','w','h','width','height','stroke','radius','rotation','delayMs','durationMs']);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const stable=x=>JSON.stringify(Array.isArray(x)?x.map(v=>JSON.parse(stable(v))):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,JSON.parse(stable(x[k]))])):x);
 const own=(o,k)=>Object.hasOwn(o,k);
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(x)&&!['constructor','prototype','__proto__','tostring','valueof'].includes(x.toLowerCase());
 const pathOK=x=>data.safePath(x)&&!x.split('/').some(s=>['..','.','constructor','prototype','__proto__'].includes(s));
 function el(tag,text='',attrs={}){const n=document.createElement(tag);if(text)n.textContent=text;for(const [k,v] of Object.entries(attrs)){if(k==='class')n.className=v;else n.setAttribute(k,String(v));}return n;}
 function btn(text,fn,cls=''){const e=el('button',text,{type:'button',class:cls});e.addEventListener('click',fn);return e;}
 function packOK(x){return obj(x)&&x.format==='shlyuz-studio-pack'&&x.version===1&&obj(x.files)&&obj(x.files['manifest.json'])&&Object.keys(x.files).length<=2000&&Object.keys(x.files).every(pathOK);}
 let pack=clone(initial),section='cards',path='',recordKey=null,draft=null,dirty=false,changed=false,previous=null,page=0,scenario='',seq=0,revision=0,validationCache=null;
 try{const x=JSON.parse(localStorage.getItem('shlyuz-studio-v1')||'null');if(packOK(x)){pack=x;changed=true;}}catch{}
 const files=()=>pack.files,manifest=()=>files()['manifest.json'];
 const labelOf=r=>typeof r==='string'?r:r?.title||r?.text||r?.label||r?.question||r?.spec?.title||r?.spec?.description||r?.id||r?.recordKey||'Без названия';
 const remember=()=>{try{localStorage.setItem('shlyuz-studio-v1',JSON.stringify(pack));}catch{}};
 function mark(){dirty=true;status();artPreview();}
 function status(){$('save-status').textContent=dirty?'Есть несохранённые правки записи.':changed?'Каталог изменён. Экспортируйте JSON.':'Исходный каталог открыт.';$('undo').disabled=!previous;}
 function mayLeave(){return !dirty||confirm('Отменить несохранённые правки записи?');}
 function mayReplace(){return mayLeave()&&(!changed||confirm('Заменить каталог без экспорта его текущих изменений?'));}
 function snapshot(){previous=clone(pack);}
 function persisted(){revision++;validationCache=null;dirty=false;changed=true;remember();render();report('Изменения сохранены в черновике. Проверьте связи перед экспортом.');}
 function report(message,type=''){$('status').textContent=message;$('status').className=type;}
 function check(){
  if(dirty){report('Сначала сохраните запись или отмените правки.','error');return false;}
  let r=validationCache?.revision===revision?validationCache.result:null;
  if(!r){try{const full=validate(pack);r={valid:full.valid,errors:full.errors};}catch(e){r={valid:false,errors:[{path:'$',message:String(e.message||e)}]};}validationCache={revision,result:r};}
  const errors=Array.isArray(r?.errors)?r.errors:[];$('errors').replaceChildren();
  for(const z of errors.slice(0,250)){const t=typeof z==='string'?z:[z.path,z.message].filter(Boolean).join(': ');const row=el('li','');const file=Object.keys(files()).find(k=>t.includes(k));if(file){row.append(btn(t,()=>gotoFile(file)));}else row.textContent=t;$('errors').append(row);}
  const valid=r?.valid===true;
  report(valid?'Каталог соответствует общей схеме и связям.':'Найдено ошибок: '+errors.length+(errors.length>250?' (показано 250)':''),valid?'ok':'error');return valid;
 }
 function fileSection(p){return p==='manifest.json'?'manifest':p.split('/')[0];}
 function scenarioId(p){return p.startsWith('catastrophes/')?p.split('/')[1]:'';}
 function filesFor(g){
  const paths=Object.keys(files()).filter(p=>fileSection(p)===g);
  if(g==='catastrophes')return paths.filter(p=>!scenario||scenarioId(p)===scenario).sort((a,b)=>{const weight=p=>p.endsWith('/scenario.json')?0:p.includes('/shelters/')?1:p.endsWith('/topology.json')?2:p.endsWith('/events.json')?3:4;return weight(a)-weight(b)||a.localeCompare(b);});
  if(g==='cards')return (manifest().categories||[]).map(x=>x.path).filter(p=>paths.includes(p));
  if(g==='art'||g==='avatars')return paths.filter(p=>p.endsWith('/index.json')).sort();
  return paths.sort((a,b)=>a.localeCompare(b));
 }
 function fileLabel(p){
  const v=files()[p],tail=p.split('/').at(-1);
  if(p==='manifest.json')return 'Манифест каталога';
  if(p.endsWith('/scenario.json'))return v?.title||'Катастрофа';
  if(p.includes('/shelters/'))return v?.title||'Убежище';
  if(p.endsWith('/topology.json'))return 'Схемы убежищ';
  if(p.endsWith('/events.json'))return 'События и решения';
  if(p.endsWith('/finales.json'))return 'Финальные задачи';
  if(p.startsWith('cards/'))return v?.title||tail;
  if(p.startsWith('narrator/')){
   const cue=v?.cue||tail,parts=cue.split('.'),key=parts.at(-1),prefix=parts.slice(0,-1).join('.');
   const card=(manifest().categories||[]).find(c=>c.id===key);
   const titles={lobby:'Лобби','rules-survival':'Правила: выживание','rules-cards':'Правила: карты','rules-discussion':'Правила: обсуждение','rules-vote':'Правила: голосование','round-open':'Начало раунда','intro-catastrophe':'Катастрофа','intro-shelter':'Убежище','intro-briefing':'Брифинг','reveal-turn':'Очередь игрока','reveal-reaction':'Реакция на карту','story-choice':'Выбор решения','story-consequence':'Последствие','story-discovery':'Секретный сектор','vote-close':'Итоги голосования','vote-tie':'Ничья','ability-used':'Спецкарта',paused:'Пауза'};
   const human=card&&cue.includes('card-open')?'Открытие: '+card.title:titles[tail.split('.')[0]]||titles[key]||cue;
   return human+' · '+(translations[v?.audience]||v?.audience||'')+(v?.activation==='quiet'?' · Тихий этап':'');
  }
  if(p==='special-cards/templates.json')return 'Шаблоны эффектов · '+(v?.mode==='generated'?'генеративная колода':'совместимый набор');
  if(p.startsWith('special-cards/'))return v?.kind==='goals'?'Личные цели':'Способности';
  if(p.startsWith('rules/'))return 'Правила игры';if(p.startsWith('audio/'))return 'Аудиоресурсы';
  if(p.startsWith('art/'))return 'Компоненты';if(p.startsWith('avatars/'))return 'Аватары';
  return tail;
 }
 function adapter(p){
  const v=files()[p];if(v===undefined)return {type:'single',entries:[]};
  if((p==='art/index.json'||p==='avatars/index.json')&&Array.isArray(v?.records))return {type:'index',entries:v.records.map((r,i)=>({key:i,value:files()[r.file]||r,ref:r}))};
  if(Array.isArray(v))return {type:'array',entries:v.map((r,i)=>({key:i,value:r}))};
  if(p.endsWith('/topology.json')&&obj(v?.shelters))return {type:'map',prop:'shelters',entries:Object.entries(v.shelters).map(([k,r])=>({key:k,value:{recordKey:k,...r}}))};
  for(const key of ['cards','records','events','finales','groups','abilities','goals','pages','templates'])if(Array.isArray(v?.[key]))return {type:'prop',prop:key,entries:v[key].map((r,i)=>({key:i,value:r}))};
  if(p.startsWith('narrator/')&&obj(v)&&Object.values(v).every(Array.isArray))return {type:'map',entries:Object.entries(v).map(([k,r])=>({key:k,value:{recordKey:k,phrases:r}}))};
  return {type:'single',entries:[{key:'one',value:v}]};
 }
 function current(){return adapter(path);}
 function selectedEntry(){return current().entries.find(r=>r.key===recordKey);}
 function readonly(){return current().type==='index'&&draft?.source!=='custom'||path==='manifest.json';}
 function renderSections(){
  $('sections').replaceChildren();for(const [k,l] of sections){const b=btn(l,()=>changeSection(k));b.setAttribute('aria-current',String(section===k));$('sections').append(b);}
  const count=Object.keys(files()).length,cards=Object.entries(files()).filter(([k])=>k.startsWith('cards/')).reduce((n,[,v])=>n+(v.cards?.length||0),0);
  $('catalog-count').textContent=count+' файлов · '+cards+' карточек';
 }
 function renderFiles(){
  $('files-title').textContent=sections.find(x=>x[0]===section)?.[1]||'Файлы';
  $('scenario-filter').replaceChildren();
  if(section==='catastrophes'){
   const ids=(manifest().catastrophes||[]).map(r=>[r.id,files()[r.path]?.title||r.id]);
   const sel=el('select','',{id:'scenario-filter-select'});for(const [id,title] of ids)sel.append(el('option',title,{value:id}));
   if(!ids.some(([id])=>id===scenario))scenario=ids[0]?.[0]||'';
   sel.value=scenario;sel.onchange=()=>{if(!mayLeave()){sel.value=scenario;return;}scenario=sel.value;path='';recordKey=null;draft=null;dirty=false;page=0;render();};
   $('scenario-filter').append(el('label','Катастрофа',{for:'scenario-filter-select'}),sel);
  }
  $('add-file').hidden=section!=='catastrophes';$('add-shelter').hidden=section!=='catastrophes'||!scenario;
  const list=filesFor(section);if(!list.includes(path)){path=list[0]||'';recordKey=null;draft=null;dirty=false;page=0;}
  $('file-list').replaceChildren();
  for(const p of list){const b=btn(fileLabel(p),()=>gotoFile(p));b.setAttribute('aria-current',String(p===path));b.append(el('small',p));$('file-list').append(b);}
  if(!list.length)$('file-list').append(el('p','Нет файлов в разделе.',{class:'empty'}));
  $('delete-file').hidden=!(section==='catastrophes'&&(path.endsWith('/scenario.json')||path.includes('/shelters/')));
 }
 function renderRecords(){
  const a=current(),q=$('query').value.toLocaleLowerCase('ru').trim(),hasAudience=a.entries.some(e=>['family','adult','both'].includes(e.value?.audience));
  $('audience-filter').hidden=!hasAudience;const mode=hasAudience?$('audience-select').value:'';
  const all=a.entries.filter(r=>(!q||JSON.stringify(r.value).toLocaleLowerCase('ru').includes(q))&&(!mode||r.value?.audience===mode||r.value?.audience==='both')),max=Math.max(0,Math.ceil(all.length/60)-1);page=Math.min(page,max);
  $('records-title').textContent=fileLabel(path||'');$('record-count').textContent=all.length+' / '+a.entries.length+' записей';
  $('record-list').replaceChildren();
  for(const entry of all.slice(page*60,(page+1)*60)){const r=entry.value,b=btn(labelOf(r),()=>choose(entry.key));b.setAttribute('aria-current',String(recordKey===entry.key));b.dataset.recordKey=String(entry.key);b.append(el('small',String(r?.id||r?.recordKey|| (typeof entry.key==='number'?'Запись '+(entry.key+1):entry.key))+(r?.source==='approved-static'?' · Только чтение':'')+(r?.audience?' · '+(translations[r.audience]||r.audience):'')));$('record-list').append(b);}
  if(!all.length)$('record-list').append(el('p',q?'Ничего не найдено.':'Записей пока нет.',{class:'empty'}));
  $('prev').disabled=page===0;$('next').disabled=page===max;$('page-count').textContent=(page+1)+' / '+(max+1);
  $('add-record').disabled=!path||a.type==='single'||path==='special-cards/templates.json';
 }
 function changeSection(g){if(section===g)return;if(!mayLeave())return;section=g;path='';recordKey=null;draft=null;dirty=false;page=0;$('query').value='';$('audience-select').value='';render();}
 function gotoFile(p){if(!files()[p])return;if(!mayLeave())return;section=fileSection(p);if(section==='catastrophes')scenario=scenarioId(p);path=p;recordKey=null;draft=null;dirty=false;page=0;$('query').value='';$('audience-select').value='';render();}
 function choose(key){if(!mayLeave())return;const r=current().entries.find(x=>x.key===key);if(!r)return;recordKey=key;draft=clone(r.value);if(!obj(draft))draft={value:draft};dirty=false;for(const b of $('record-list').querySelectorAll('button[data-record-key]'))b.setAttribute('aria-current',String(b.dataset.recordKey===String(key)));renderFields();status();if(innerWidth<600)$('record-title').scrollIntoView({block:'start'});}
 const newId=(prefix,values)=>{let i=1;while(values.some(x=>x.id===prefix+'-'+i))i++;return prefix+'-'+i;};
 function cardDetails(category){return Object.fromEntries((detailDefs[category]||[]).map(k=>[k,numbers.has(k)?null:'']));}
 const prototypes={
  rooms:{id:'',title:'',description:''},
  items:{id:'',icon:'',title:'',text:''},textVariants:{when:'',text:''},leadVariants:{when:'',text:''},titleVariants:{when:'',text:''},
  secretRooms:{id:'',title:'',description:'',tags:[]},
  options:{id:'',label:'',cost:'',consequence:'',adds:[],removes:[]},
  passages:{from:'',to:''},dependencies:{from:'',to:'',kind:'',description:''},
  layers:{id:'',shape:'rect',x:0,y:0,w:40,h:40,fill:'cream',stroke:2,radius:0,rotation:0,shadow:'none',texture:'none',animation:'none',delayMs:0,durationMs:0},
  states:{id:'idle',art:'',animation:'none'}
 };
 function newEvent(final){return {id:newId(final?'finale':'event',current().entries.map(e=>e.value)),...(final?{title:'',question:''}:{title:'',description:'',stage:'early'}),shelterIds:[],requires:[],excludes:[],options:final?[]:[{...clone(prototypes.options),id:'option-1'},{...clone(prototypes.options),id:'option-2'}]};}
 function newRecord(){
  const a=current();if(a.type==='single'||path==='special-cards/templates.json'||!mayLeave())return;
  const values=a.entries.map(e=>e.value);let r;
  if(path.startsWith('cards/')){const category=files()[path].categoryId;r={id:newId(category+'-new',values),text:'',spokenText:'',audience:'both',details:cardDetails(category),relatedTags:[]};}
  else if(path.endsWith('/events.json')||path.endsWith('/finales.json'))r=newEvent(path.endsWith('/finales.json'));
  else if(path.startsWith('rules/')&&a.type==='prop'){r={id:newId('rule',values),key:'',illustration:'',title:'',lead:'',items:[]};}
  else if(path.startsWith('narrator/')&&a.type==='prop'){r={id:newId('line',values),text:'',spokenText:'',placement:'comment'};}
  else if(path.startsWith('special-cards/')){
   const pool=initial.files[path]?.records||[],base=pool.find(x=>!values.some(v=>v.effectId===x.effectId&&v.enabled))||pool[0];
   if(!base){report('Нет доступных типов эффектов.','error');return;}
   r={...clone(base),id:newId('custom-effect',values),title:'',enabled:false};
  }else if(a.type==='index'){
   const k=section==='art'?'art':'avatars',id=newId(k+'-custom',values);
   r={id,source:'custom',spec:k==='art'?{id,kind:'prop',componentId:id,description:'',width:200,height:200,layers:[{...clone(prototypes.layers),id:'layer-1'}],style:'approved-ink-css'}:{id,title:'',componentId:id,states:['idle','mini','ready','eliminated'].map(id=>({id,art:'',animation:'none'}))}};
  }else if(a.type==='map')r=path.endsWith('/topology.json')?{recordKey:'',entry:'',rooms:[],passages:[],dependencies:[]}:{recordKey:'',phrases:[]};
  else r=obj(values[0])?Object.fromEntries(Object.keys(values[0]).map(k=>[k,typeof values[0][k]==='string'?'':Array.isArray(values[0][k])?[]:typeof values[0][k]==='boolean'?false:typeof values[0][k]==='number'?0:{}])):{id:newId('new',values),text:''};
  recordKey=null;draft=r;dirty=true;render();if(innerWidth<600)$('record-title').scrollIntoView({block:'start'});
 }
 function templateForArray(key,parentPath,values){
  if(path==='special-cards/templates.json'&&['selectors','parameterSets'].includes(key)){const t=(initial.files[path]?.templates||[]).find(x=>x.id===draft?.id);return t?.[key]?.[0]?clone(t[key][0]):null;}
  if(key==='rooms'&&parentPath.includes('topology'))return {id:'',x:0,y:0};
  if(key==='options'&&values.length)return {...clone(prototypes.options),id:'option-'+(values.length+1)};
  if(prototypes[key])return clone(prototypes[key]);
  if(values.length&&obj(values[0]))return Object.fromEntries(Object.entries(values[0]).map(([k,v])=>[k,typeof v==='string'?'':Array.isArray(v)?[]:typeof v==='number'?0:typeof v==='boolean'?false:{}]));
  return null;
 }
 function immutable(key,parentPath){if(readonly())return true;if(path.startsWith('rules/')&&key==='when'&&parentPath===path)return true;if(path==='special-cards/templates.json')return !['selectors','parameterSets'].includes(key)||parentPath!==path;if(path.startsWith('audio/')&&(key==='assets'||key==='provenanceDocs'||parentPath.includes('.assets')||parentPath.includes('.provenanceDocs')||['format','version'].includes(key)))return true;if(path.endsWith('/scenario.json')&&(key==='shelters'||['events','finales','topology'].includes(key)||parentPath.includes('.shelters')))return true;if(path==='manifest.json')return true;if(path.startsWith('special-cards/')&&(parentPath.includes('.effect')||key==='effect'||(key==='effectId'&&recordKey!==null)))return true;if(current().type==='index'&&(key==='source'||key==='id'&&recordKey!==null||parentPath.includes('.spec')&&key==='id'))return true;if(path.startsWith('cards/')&&key==='categoryId')return true;return false;}
 function changeValue(target,key,value){if(value===undefined)delete target[key];else target[key]=value;mark();}
 function showField(container,target,key,parentPath,depth=0){
  if(depth>9){container.append(el('p','Сложное поле: используйте JSON записи.',{class:'empty'}));return;}
  const value=target[key],name=labels[key]||key,isArray=Array.isArray(value),isObj=obj(value),isBool=typeof value==='boolean'||boolKeys.has(key),isNumber=typeof value==='number'||numbers.has(key);
  const field=el('div','',{class:'field'+(isArray||isObj||typeof value==='string'&&value.length>100||['text','spokenText','description','question','cost','consequence','label','effectText','spokenEffect','spokenDescription','descriptionTemplate'].includes(key)?' full':'')});
  const fieldId='fld-'+(++seq),nameEl=el('label',name,{for:fieldId});field.append(nameEl);
  const lock=immutable(key,parentPath);
  if(path.startsWith('audio/')&&key==='assets'&&isArray){
   const fold=el('details','');fold.append(el('summary',value.length+' аудиоресурсов · только просмотр'));const pre=el('pre',JSON.stringify(value,null,2),{class:'readonly-json'});fold.append(pre);field.append(fold);
  }else if(isObj){
   nameEl.removeAttribute('for');const nested=el('div','',{class:'nested'});
   const ks=Object.keys(value);
   for(const k of ks)showField(nested,value,k,parentPath+'.'+key,depth+1);
   if(!ks.length)nested.append(el('p','Нет вложенных полей. Используйте JSON при необходимости.',{class:'empty'}));
   field.append(nested);
  }else if(isArray){
   const nested=templateForArray(key,parentPath,value);
   const collection=value.some(obj)||(nested&&value.length===0);
   if(collection){
    const stack=el('div','',{class:'collection'});
    value.forEach((v,i)=>{
     if(!obj(v)){stack.append(el('p','Неверный тип записи. Исправьте JSON.',{class:'empty'}));return;}
     const card=el('section','',{class:'collection-item'}),head=el('div','',{class:'collection-head'});
     head.append(el('strong',labelOf(v)==='Без названия'?name+' '+(i+1):labelOf(v)));
     if(!lock)head.append(btn('Удалить',()=>{if(confirm('Удалить вложенную запись?')){value.splice(i,1);mark();renderFields();}},'danger'));
     const g=el('div','',{class:'nested'});for(const k of Object.keys(v))showField(g,v,k,parentPath+'.'+key+'.'+i,depth+1);
     if(key==='options'&&!v.contribution&&!lock)g.append(btn('+ Условие вклада',()=>{v.contribution={cardTags:[],resourceTags:[],categories:[],consumeInventory:false};mark();renderFields();}));
     if(key==='options'&&v.contribution&&!lock)g.append(btn('Убрать условие вклада',()=>{delete v.contribution;mark();renderFields();},'danger'));
     if(key==='items'&&path.startsWith('rules/')&&!v.textVariants&&!lock)g.append(btn('+ Варианты текста',()=>{v.textVariants=[];mark();renderFields();}));
     card.append(head,g);stack.append(card);
    });field.append(stack);if(!lock&&nested&&path!=='special-cards/templates.json')field.append(btn('+ Добавить',()=>{value.push(clone(nested));mark();renderFields();}));
    if(!lock&&path==='special-cards/templates.json'&&['selectors','parameterSets'].includes(key)){
     const original=(initial.files[path]?.templates||[]).find(t=>t.id===draft.id),missing=(original?.[key]||[]).filter(x=>!value.some(y=>y.id===x.id));
     if(missing.length){const picker=el('select','',{id:fieldId+'-restore'});for(const r of missing)picker.append(el('option',r.id,{value:r.id}));field.append(el('label','Вернуть утверждённый вариант',{for:fieldId+'-restore'}),picker,btn('Вернуть выбранное',()=>{const r=missing.find(x=>x.id===picker.value);if(r){value.push(clone(r));mark();renderFields();}}));}
    }
   }else{
    const ta=el('textarea','',{id:fieldId,rows:Math.min(10,Math.max(3,value.length))});ta.value=value.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('\n');ta.disabled=lock;
    ta.oninput=()=>changeValue(target,key,ta.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean));field.append(ta,el('small','Одна запись на строку.'));
   }
  }else{
   let input,vals=enums[key];
   if(key==='effectId'&&path.startsWith('special-cards/')&&path!=='special-cards/templates.json'){
    vals=[...new Set((initial.files[path]?.records||[]).map(x=>x.effectId))];
   }else if(key==='kind'&&parentPath.includes('.spec')&&section==='art')vals=['prop','portrait','scene','symbol'];
   else if(key==='id'&&parentPath.includes('.states.'))vals=['idle','thinking','ready','speaking','voted','survived','eliminated','happy','worried','surprised','mini'];
   if(vals){
    input=el('select','',{id:fieldId});input.append(el('option','Выберите значение',{value:''}));
    if(value&&!vals.includes(value))vals=[value,...vals];
    for(const v of vals)input.append(el('option',translations[v]||v,{value:v}));input.value=value??'';
   }else if(isBool){input=el('input','',{id:fieldId,type:'checkbox'});input.checked=Boolean(value);}
   else if(isNumber){input=el('input','',{id:fieldId,type:'number',step:'1'});input.value=value??'';const ranges={experienceYears:[0,path.endsWith('/profession.json')?80:100],age:[18,110],heightCm:[100,250],weightKg:[25,300],x:[-300,1600],y:[-300,900],riskGroup:[0,2]};if(ranges[key]){input.min=ranges[key][0];input.max=ranges[key][1];}}
   else if(field.classList.contains('full')){input=el('textarea','',{id:fieldId,rows:4});input.value=value??'';}
   else{input=el('input','',{id:fieldId,type:'text',autocomplete:'off'});input.value=value??'';}
   input.disabled=lock;
   input.addEventListener(input.tagName==='SELECT'||isBool?'change':'input',()=>{
    const v=isBool?input.checked:isNumber?(input.value===''?null:Number(input.value)):input.value;
    if(path.startsWith('special-cards/')&&target===draft&&key==='effectId'&&recordKey===null){const base=(initial.files[path]?.records||[]).find(x=>x.effectId===v);if(!base)return;draft.effectId=v;draft.effect=clone(base.effect);mark();renderFields();return;}
    changeValue(target,key,v);
    if(current().type==='index'&&target===draft&&key==='id'&&draft.spec){draft.spec.id=v;}
   });field.append(input);
  }
  container.append(field);
 }
 const ink={ink:'#100f18',cream:'#ffefca',yellow:'#ffc134',coral:'#f64a28',mint:'#66edce',violet:'#545182',orange:'#fc8b42',teal:'#286a60',pink:'#ef98b5',lavender:'#b2a1e2',paper:'#e9e1ce',none:'transparent'};
 function artPreview(){
  const target=$('art-canvas'),s=draft?.spec;if(!target||section!=='art'||draft?.source!=='custom'||!s)return;
  target.replaceChildren();const w=Number(s.width),h=Number(s.height);if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w>1600||h>900)return;
  target.style.aspectRatio=w+' / '+h;
  for(const l of (Array.isArray(s.layers)?s.layers:[]).slice(0,120)){
   if(!l||!['rect','ellipse','ring','burst','tape'].includes(l.shape)||![l.x,l.y,l.w,l.h,l.stroke,l.rotation].every(Number.isFinite)||l.w<1||l.h<1)continue;
   const node=el('span','',{class:'art-layer '+l.shape,'aria-hidden':'true'}),pc=(n,total)=>100*n/total+'%';
   Object.assign(node.style,{left:pc(l.x,w),top:pc(l.y,h),width:pc(l.w,w),height:pc(l.h,h),backgroundColor:ink[l.fill]||'transparent',borderColor:ink.ink,borderWidth:Math.min(16,Math.max(0,l.stroke))+'px',transform:'rotate('+Math.max(-180,Math.min(180,l.rotation))+'deg)'});
   if(l.shape==='rect'||l.shape==='tape')node.style.borderRadius=Math.min(180,Math.max(0,Number(l.radius)||0))+'px';
   if(l.shape==='ring'){node.style.backgroundColor='transparent';node.style.borderColor=ink[l.fill]||ink.ink;}
   if(l.shadow==='ink-offset')node.classList.add('ink-offset');if(l.shadow==='two-tone')node.classList.add('two-tone');if(l.texture==='halftone')node.classList.add('halftone');
   target.append(node);
  }
  $('art-preview-size').textContent='Схематический вид без игровой анимации · '+w+' × '+h+' · '+(s.layers?.length||0)+' слоёв';
 }
 function renderFields(){
  seq=0;$('fields').replaceChildren();
  $('file-path').textContent=path||'';
  $('record-title').textContent=draft?labelOf(draft):'Выберите запись';
  const a=current(),locked=readonly();
  $('save').disabled=!draft||locked;$('cancel').disabled=!draft||locked;$('raw-record').disabled=!draft||locked||path.startsWith('audio/')||path==='special-cards/templates.json';$('raw-file').disabled=!path||a.type==='index'||path.startsWith('audio/')||path.startsWith('narrator/')||path.startsWith('special-cards/')||path==='manifest.json';
  $('duplicate').disabled=!draft||locked||a.type==='single'||a.type==='index'||path==='special-cards/templates.json';$('delete-record').disabled=recordKey===null||locked||a.type==='single'||path==='special-cards/templates.json';
  if(!draft){$('fields').append(el('p','Выберите запись из списка или создайте новую.',{class:'empty'}));return;}
  if(locked)$('fields').append(el('p','Утверждённый исходник. Просмотр доступен, изменение кода и удаление запрещены.',{class:'empty'}));
  if(path.startsWith('cards/')){
   const cat=files()[path].categoryId;
   $('fields').append(el('p','Категория: '+fileLabel(path)+'. Структурированные сведения, видимый текст и озвучка должны совпадать.',{class:'empty'}));
   if(!obj(draft.details))draft.details={};
   const allowed=detailDefs[cat]||[];
   const wrong=Object.keys(draft.details).filter(k=>!allowed.includes(k));
   if(wrong.length)$('fields').append(btn('Удалить неподходящие сведения: '+wrong.join(', '),()=>{wrong.forEach(k=>delete draft.details[k]);mark();renderFields();},'danger'));
   for(const key of allowed)if(!own(draft.details,key))draft.details[key]=numbers.has(key)?null:'';
  }
  if(section==='art'&&draft.source==='custom'){const preview=el('section','',{class:'field full art-preview'});preview.append(el('h3','Предпросмотр CSS-слоёв'),el('small','Схематический вид.',{id:'art-preview-size'}),el('div','',{id:'art-canvas',role:'img','aria-label':'Эскиз CSS-слоёв'}));$('fields').append(preview);}
  for(const key of Object.keys(draft))showField($('fields'),draft,key,path);artPreview();
  if(path.endsWith('/scenario.json')&&!locked){
   for(const [k,t] of [['scene','CSS-сцена'],['designNotes','Режиссёрские заметки'],['description','Описание источника']])if(!own(draft,k))$('fields').append(btn('+ '+t,()=>{draft[k]='';mark();renderFields();}));
   else $('fields').append(btn('Убрать: '+t,()=>{delete draft[k];mark();renderFields();},'danger'));
  }
  if(path.startsWith('cards/')&&!locked){
   if(!own(draft,'illustration'))$('fields').append(btn('+ CSS-иллюстрация',()=>{draft.illustration='';mark();renderFields();}));
   if(!own(draft,'description'))$('fields').append(btn('+ Описание',()=>{draft.description='';mark();renderFields();}));
   if(own(draft,'illustration'))$('fields').append(btn('Убрать иллюстрацию',()=>{delete draft.illustration;mark();renderFields();},'danger'));
   if(own(draft,'description'))$('fields').append(btn('Убрать описание',()=>{delete draft.description;mark();renderFields();},'danger'));
  }
  if(path.startsWith('rules/')&&!locked){if(!own(draft,'leadVariants'))$('fields').append(btn('+ Варианты вступления',()=>{draft.leadVariants=[];mark();renderFields();}));if(!own(draft,'titleVariants'))$('fields').append(btn('+ Варианты заголовка',()=>{draft.titleVariants=[];mark();renderFields();}));}
  if(path==='special-cards/templates.json'&&!locked){
   const mode=files()[path].mode,modeLabel=mode==='generated'?'Генеративная колода':'Совместимая старая колода';
   $('fields').append(btn('Колода: '+modeLabel,()=>{const sel=el('select','',{id:'special-template-mode'});
    sel.append(el('option','Генеративная: проверенные механики',{value:'generated'}),el('option','Старая: совместимость',{value:'draft'}));sel.value=mode;
    modal('Режим генератора',[el('p','Новый набор создаётся из конечных проверенных сочетаний. Старый режим использует совместимую колоду.'),el('label','Колода',{for:'special-template-mode'}),sel],()=>{if(dirty)throw Error('Сначала сохраните запись.');snapshot();files()[path].mode=sel.value;persisted();});}));
  }
  if(path.startsWith('special-cards/')&&path!=='special-cards/templates.json'&&!locked)$('fields').append(btn('Режим всего набора',()=>{const sel=el('select','',{id:'special-mode'}),opts=files()[path].kind==='goals'?['mixed','off']:['enabled','off'];for(const o of opts)sel.append(el('option',translations[o]||o,{value:o}));sel.value=files()[path].mode;modal('Режим набора спецкарт',[el('label','Режим',{for:'special-mode'}),sel],()=>{if(dirty)throw Error('Сначала сохраните запись.');snapshot();files()[path].mode=sel.value;persisted();});}));
  if(path.startsWith('narrator/')&&draft.conditions===undefined&&!locked)$('fields').append(btn('+ Условия реплики',()=>{draft.conditions={};mark();renderFields();}));
  if(path.startsWith('narrator/')&&obj(draft.conditions)&&!locked){$('fields').append(btn('Убрать все условия',()=>{delete draft.conditions;mark();renderFields();},'danger'));for(const k of ['anonymousVote','hasVote','storyMode'])if(!own(draft.conditions,k))$('fields').append(btn('Добавить условие: '+labels[k],()=>{draft.conditions[k]=true;mark();renderFields();}));}
 }
 function render(){renderSections();renderFiles();renderRecords();renderFields();status();}
 function writeEntry(value){
  const a=current(),v=files()[path];
  if(a.type==='single'){files()[path]=value;recordKey='one';}
  else if(a.type==='array'||a.type==='prop'){const arr=a.type==='array'?v:v[a.prop];if(recordKey===null){recordKey=arr.length;arr.push(value);}else arr[recordKey]=value;}
  else if(a.type==='map'){
   const map=a.prop?v[a.prop]:v, k=value.recordKey;
   if(!idOK(k)&&!path.startsWith('narrator/'))throw Error('Неверный ключ записи.');
   if(!k||own(map,k)&&recordKey!==k)throw Error('Ключ записи уже занят.');
   const x=clone(value);delete x.recordKey;if(recordKey!==null&&recordKey!==k)delete map[recordKey];map[k]=a.prop?x:x.phrases;recordKey=k;
  }else if(a.type==='index'){
   if(value.source!=='custom')throw Error('Утверждённый исходник нельзя изменить.');
   if(!idOK(value.id))throw Error('Неверный идентификатор компонента.');
   if(v.records.some((r,i)=>r.id===value.id&&i!==recordKey))throw Error('Идентификатор занят.');
   if(value.spec&&value.spec.id!==value.id)throw Error('ID описания компонента должен совпадать с ID записи.');
   const dest=section+'/'+value.id+'.json';
   if(recordKey===null){if(own(files(),dest))throw Error('Файл компонента уже существует.');recordKey=v.records.length;v.records.push({id:value.id,file:dest});}
   else{const old=v.records[recordKey].file;if(old!==dest){if(own(files(),dest))throw Error('Файл компонента уже существует.');delete files()[old];}v.records[recordKey]={id:value.id,file:dest};}
   files()[dest]=value;
  }
 }
 function removeEntry(){
  const a=current(),v=files()[path];
  if(a.type==='array'||a.type==='prop')(a.type==='array'?v:v[a.prop]).splice(recordKey,1);
  else if(a.type==='map')delete (a.prop?v[a.prop]:v)[recordKey];
  else if(a.type==='index'){const old=v.records[recordKey];delete files()[old.file];v.records.splice(recordKey,1);}
 }
 $('form').onsubmit=e=>{e.preventDefault();if(!draft||readonly())return;const a=current(),val=clone(draft);
  if(a.type==='index'&&!/^[a-z0-9][a-z0-9-]{0,62}$/.test(val.id||'')){report('ID авторской графики: строчная латиница, цифры и дефисы, до 63 символов.','error');return;}
  if(path.startsWith('special-cards/')&&path!=='special-cards/templates.json'){
   const baseline=(initial.files[path]?.records||[]).find(x=>x.effectId===val.effectId);
   if(!baseline||!obj(val.effect)||stable(val.effect)!==stable(baseline.effect)||(recordKey!==null&&selectedEntry()?.value.effectId!==val.effectId)){report('Нельзя изменить механику эффекта. Выберите существующий тип при создании записи.','error');return;}
  }
  if(a.type!=='single'&&a.type!=='map'&&val.id!==undefined&&(!idOK(val.id)||a.entries.some(r=>r.key!==recordKey&&r.value?.id===val.id))){report('Неверный или занятый идентификатор записи.','error');return;}
  const backup=clone(pack);snapshot();try{writeEntry(own(val,'value')&&Object.keys(val).length===1?val.value:val);}catch(err){pack=backup;previous=null;report(err.message,'error');return;}persisted();
 };
 $('cancel').onclick=()=>{if(!mayLeave())return;const r=selectedEntry();draft=r?clone(r.value):null;dirty=false;render();};
 function artRefPaths(id,ownPath){
  const paths=[];
  function scan(v,path,depth=0){if(depth>32||!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach((x,i)=>scan(x,path+'['+i+']',depth+1));return;}for(const [k,x] of Object.entries(v)){if(['illustration','scene','art'].includes(k)&&x===id)paths.push(path+'.'+k);else if(typeof x==='object')scan(x,path+'.'+k,depth+1);}}
  for(const [p,v] of Object.entries(files()))if(p!==ownPath)scan(v,p);return paths;
 }
 $('delete-record').onclick=()=>{if(!draft||readonly()||recordKey===null||!mayLeave())return;
  if(path==='art/index.json'){const entry=selectedEntry(),refs=artRefPaths(entry.value.id,entry.ref.file);if(refs.length){$('errors').replaceChildren(...refs.map(x=>el('li',x)));report('Компонент используется. Сначала измените ссылки на него.','error');return;}}
  if(!confirm('Удалить выбранную запись? Связи нужно проверить перед экспортом.'))return;snapshot();removeEntry();recordKey=null;draft=null;persisted();};
 $('duplicate').onclick=()=>{if(!draft||readonly()||!mayLeave())return;const v=clone(selectedEntry()?.value||draft);if(!obj(v)||!v.id){report('У записи нет отдельного ID.','error');return;}v.id=newId(v.id.slice(0,48)+'-copy',current().entries.map(e=>e.value));if(path.startsWith('special-cards/'))v.enabled=false;recordKey=null;draft=v;dirty=true;render();};
 $('add-record').onclick=newRecord;
 $('query').oninput=()=>{page=0;renderRecords();};$('audience-select').onchange=()=>{page=0;renderRecords();};$('prev').onclick=()=>{page=Math.max(0,page-1);renderRecords();};$('next').onclick=()=>{page++;renderRecords();};
 $('validate').onclick=check;
 $('undo').onclick=()=>{if(!previous||!mayLeave())return;pack=previous;previous=null;revision++;validationCache=null;changed=true;recordKey=null;draft=null;dirty=false;remember();render();report('Последнее сохранение отменено.');};
 function setPack(x){pack=x;revision++;validationCache=null;changed=false;previous=null;recordKey=null;draft=null;dirty=false;path='';scenario='';page=0;$('query').value='';remember();render();check();}
 $('restore').onclick=()=>{if(mayReplace())setPack(clone(initial));};
 $('import').onclick=()=>$('file').click();
 $('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f||!mayReplace())return;try{if(f.size>16*1024*1024)throw Error('Файл больше 16 МБ.');const x=JSON.parse(await f.text());if(!packOK(x))throw Error('Ожидается shlyuz-studio-pack v1 с безопасными JSON-путями.');setPack(x);}catch(err){report('Импорт не выполнен: '+err.message,'error');}};
 $('export').onclick=()=>{if(!check())return;const u=URL.createObjectURL(new Blob([JSON.stringify(pack,null,2)+'\n'],{type:'application/json'}));const a=el('a','',{href:u,download:'studio-pack.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);changed=false;status();report('JSON подготовлен к скачиванию.','ok');};
 function modal(title,nodes,onSave){$('modal-title').textContent=title;$('modal-body').replaceChildren(...nodes);$('modal-error').textContent='';$('modal-save').onclick=()=>{try{onSave();$('dialog').close();}catch(e){$('modal-error').textContent=e.message;}};$('dialog').showModal();}
 $('modal-close').onclick=()=>$('dialog').close();
 function jsonModal(title,value,save){const ta=el('textarea','',{class:'json',id:'json-source',rows:18});ta.value=JSON.stringify(value,null,2);modal(title,[el('label','JSON-данные',{for:'json-source'}),ta],()=>save(JSON.parse(ta.value)));}
 $('raw-record').onclick=()=>{if(!draft||readonly())return;jsonModal('JSON записи',draft,x=>{if(!obj(x))throw Error('Ожидается объект JSON.');if(current().type==='index'&&x.source!=='custom')throw Error('Недопустимый источник.');draft=x;mark();renderFields();});};
 $('raw-file').onclick=()=>{if(!path||current().type==='index'||!mayLeave())return;jsonModal('JSON файла · '+path,files()[path],x=>{if(!obj(x)&&!Array.isArray(x))throw Error('Ожидается массив или объект JSON.');snapshot();files()[path]=x;recordKey=null;draft=null;persisted();});};
 $('raw-pack').onclick=()=>{if(!mayLeave())return;jsonModal('JSON всего каталога',pack,x=>{if(!packOK(x))throw Error('Неверный формат или путь файла.');snapshot();pack=x;recordKey=null;draft=null;persisted();});};
 function createNameModal(title,fn){const id=el('input','',{id:'new-id'}),name=el('input','',{id:'new-title'});modal(title,[el('label','Идентификатор (латиница, цифры, дефис)',{for:'new-id'}),id,el('label','Название',{for:'new-title'}),name],()=>{if(!idOK(id.value)||!name.value.trim())throw Error('Укажите корректный ID и название.');fn(id.value,name.value.trim());});}
 $('add-file').onclick=()=>{if(!mayLeave())return;createNameModal('Новая катастрофа',(id,title)=>{
  const prefix='catastrophes/'+id+'/',p=prefix+'scenario.json';
  if(own(files(),p)||manifest().catastrophes.some(c=>c.id===id))throw Error('Такая катастрофа уже существует.');
  snapshot();const base={id,title,descriptions:{family:'',adult:''},mood:'climate',classic:{duration:'',riskGroup:0,secretRooms:{family:[],adult:[]}},shelters:[],events:prefix+'events.json',finales:prefix+'finales.json',topology:prefix+'topology.json'};
  files()[p]=base;files()[base.events]=[];files()[base.finales]=[];files()[base.topology]={version:1,shelters:{}};manifest().catastrophes.push({id,path:p});scenario=id;path=p;recordKey='one';draft=clone(base);persisted();
 });};
 $('add-shelter').onclick=()=>{if(!scenario||!mayLeave())return;createNameModal('Новое убежище',(id,title)=>{
  const prefix='catastrophes/'+scenario+'/',p=prefix+'shelters/'+id+'.json',meta=files()[prefix+'scenario.json'];
  if(!meta||own(files(),p)||meta.shelters.some(s=>s.id===id))throw Error('Такое убежище уже существует.');
  snapshot();const shelter={id,title,initialTags:[],rooms:[],secretRooms:[]};files()[p]=shelter;meta.shelters.push({id,path:p});files()[meta.topology].shelters[id]={entry:'',rooms:[],passages:[],dependencies:[]};path=p;recordKey='one';draft=clone(shelter);persisted();
 });};
 $('delete-file').onclick=()=>{if(!path||!mayLeave())return;const p=path,id=scenarioId(path),prefix='catastrophes/'+id+'/';if(!confirm('Удалить «'+fileLabel(p)+'»? '+(p.endsWith('/scenario.json')?'Все относящиеся к катастрофе файлы будут удалены.':'Связанные события потребуется проверить.')))return;
  snapshot();if(p.endsWith('/scenario.json')){manifest().catastrophes=manifest().catastrophes.filter(c=>c.id!==id);Object.keys(files()).filter(k=>k.startsWith(prefix)).forEach(k=>delete files()[k]);scenario='';}
  else if(p.includes('/shelters/')){const meta=files()[prefix+'scenario.json'],sid=files()[p].id;meta.shelters=meta.shelters.filter(x=>x.id!==sid);delete files()[meta.topology].shelters[sid];delete files()[p];}
  path='';recordKey=null;draft=null;persisted();
 };
 window.addEventListener('beforeunload',event=>{if(dirty||changed){event.preventDefault();event.returnValue='';}});
 // The packaged local desktop may open the already validated active pack.
 // No network endpoint exists; this is only an editor-local import.
 Object.defineProperty(window,"ShlyuzStudio",{value:Object.freeze({loadFromDesktop(value){
   if(!packOK(value)||!mayReplace())return false;
   setPack(clone(value));return true;
 }})});
 if(!packOK(pack)){report('Встроенный каталог повреждён.','error');return;}render();check();
})();
