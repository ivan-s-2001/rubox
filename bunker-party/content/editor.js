/* Local catalog editor. No network, no runtime/game actions, no executable user content. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const schema=window.ShlyuzEditorData?.schema, validate=window.ShlyuzEditorData?.validateExtension, detailsByCategory=window.ShlyuzEditorData?.detailsByCategory||{};
 if(!schema||typeof validate!=='function') {
  $('status').textContent='Не найдены данные схемы. Соберите редактор командой node content/build-editor.mjs.';
  $('status').className='error';return;
 }
 const keys=['tags','categories','catastrophes','shelters','rooms','hazards','cards','events','avatars','narrator','art'];
 const labels={tags:'Теги',categories:'Категории',catastrophes:'Катастрофы',shelters:'Убежища',rooms:'Комнаты',hazards:'Угрозы',cards:'Карточки',events:'События',avatars:'Персонажи',narrator:'Реплики ведущего',art:'CSS-графика'};
 const names={id:'Идентификатор',title:'Название',text:'Текст карточки',description:'Описание',descriptions:'Описания по режимам',family:'Семейный режим',adult:'Взрослый режим 18+',cardsPerPlayer:'Карт на участника',revealPolicy:'Правило раскрытия',illustration:'Иллюстрация (CSS)',voiceCue:'Реплика ведущего',tags:'Теги записи',audience:'Режим игры',roomIds:'Подходящие комнаты',hazardIds:'Подходящие угрозы',isolationMonths:'Срок изоляции (месяцы)',min:'Минимум',max:'Максимум',compatibleShelterTags:'Совместимые теги убежищ',incompatibleShelterTags:'Несовместимые теги убежищ',relatedTags:'Связанные теги',scene:'Сцена (CSS)',mood:'Музыкальное настроение',finalQuestion:'Финальный вопрос',categoryId:'Категория карточки',spokenText:'Текст для озвучки',introCue:'Подводка ведущего',componentId:'Идентификатор CSS-компонента',states:'Состояния персонажа',art:'CSS-графика',animation:'Анимация',trigger:'Фаза запуска',roundMin:'Первый раунд',roundMax:'Последний раунд',requiresTags:'Нужные теги',excludesTags:'Исключённые теги',purpose:'Назначение реплики',prompt:'Инструкция ведущему',allowedSlots:'Допустимые подстановки',phrases:'Варианты фраз',kind:'Тип графики',width:'Ширина холста',height:'Высота холста',layers:'Графические слои',style:'Стиль',shape:'Форма',x:'Координата X',y:'Координата Y',w:'Ширина',h:'Высота',fill:'Цвет заливки',stroke:'Толщина обводки',radius:'Радиус скругления',rotation:'Поворот, градусы',shadow:'Тень',texture:'Фактура',delayMs:'Задержка, мс',durationMs:'Длительность, мс'};
 const enumLabels={family:'Семейный',adult:'18+',both:'Оба режима',first:'Открывать первым',choice:'По выбору игрока',climate:'Климат',conflict:'Конфликт',mystery:'Тайна',cosmic:'Космос',technology:'Технологии',anomaly:'Аномалия',final:'Финал',idle:'Ожидание',thinking:'Размышляет',ready:'Готов',speaking:'Говорит',voted:'Проголосовал',survived:'Выжил',eliminated:'Изгнан',happy:'Радость',worried:'Тревога',surprised:'Удивление',mini:'Мини-портрет',none:'Нет',headbob:'Качание головы',blink:'Моргание',pop:'Появление',land:'Приземление',punch:'Удар',up:'Вверх',zip:'Рывок',woosh:'Пролёт',flip:'Переворот',stamp:'Печать',fly:'Полёт',bubble:'Пузырь',lobby:'Лобби',rules:'Правила',catastrophe:'Катастрофа',shelter:'Убежище',briefing:'Брифинг',round:'Раунд',reveal:'Раскрытие',discussion:'Обсуждение',ability:'Спецкарта',vote:'Голосование',runoff:'Переголосование',elimination:'Изгнание',threat:'Угроза',playerName:'Имя игрока',category:'Категория',cardText:'Текст карты',capacity:'Вместимость',title:'Название',discovery:'Находка',result:'Результат',prop:'Предмет',portrait:'Портрет',scene:'Сцена',symbol:'Символ',ink:'Чернила',cream:'Кремовый',yellow:'Жёлтый',coral:'Коралловый',mint:'Мятный',violet:'Фиолетовый',orange:'Оранжевый',teal:'Бирюзовый',pink:'Розовый',lavender:'Лавандовый',paper:'Бумага',rect:'Прямоугольник',ellipse:'Эллипс',ring:'Кольцо',burst:'Вспышка',tape:'Лента','ink-offset':'Чёрная смещённая','two-tone':'Двухцветная',halftone:'Растровые точки CSS','approved-ink-css':'Утверждённый CSS-стиль'};
 Object.assign(names,{details:'Структурированные сведения',occupation:'Профессия / специальность',experienceYears:'Стаж, лет',sex:'Пол',age:'Возраст, лет',reproductiveStatus:'Репродуктивный статус',heightCm:'Рост, см',weightKg:'Вес, кг',bodyType:'Телосложение',condition:'Состояние здоровья',healthKind:'Вид состояния',fear:'Страх',trait:'Черта характера',circumstance:'Обстоятельство или факт',diagnosis:'Диагноз',severity:'Выраженность',hobby:'Хобби',phobia:'Фобия',personality:'Черта характера',fact:'Факт о себе',item:'Предмет багажа',skill:'Навык',years:'Стаж, лет',experience:'Опыт',level:'Уровень',ability:'Умение'});
 Object.assign(enumLabels,{male:'Мужской (М)',female:'Женский (Ж)',fertile:'Фертилен / фертильна',infertile:'Бесплоден / бесплодна',unknown:'Неизвестно',healthy:'Здоров',condition:'Заболевание / состояние',injury:'Травма',dependence:'Зависимость',profession:'Профессия',biology:'Биология',body:'Телосложение',health:'Здоровье',hobby:'Хобби',phobia:'Фобия',personality:'Характер',fact:'Факт о себе',inventory:'Багаж',skill:'Дополнительный навык',mild:'Лёгкая',moderate:'Умеренная',severe:'Тяжёлая'});
 const refGroup={illustration:'art',scene:'art',art:'art',voiceCue:'narrator',introCue:'narrator',categoryId:'categories',tags:'tags',relatedTags:'tags',compatibleShelterTags:'tags',incompatibleShelterTags:'tags',requiresTags:'tags',excludesTags:'tags',roomIds:'rooms',hazardIds:'hazards'};
 const clone=v=>JSON.parse(JSON.stringify(v));
 const resolve=s=>s?.$ref?schema.$defs[s.$ref.split('/').pop()]:s;
 const recordSchema=g=>resolve(schema.properties[g].items);
 const ID=/^[a-z0-9][a-z0-9-]{0,62}$/;
 const categoryPresets=[
 ['profession','Профессия','Специальность, должность и профессиональный стаж.'],
 ['biology','Биология','Пол, возраст и связанные биологические сведения.'],
 ['body','Телосложение','Физические особенности, рост, масса и выносливость.'],
 ['health','Здоровье','Заболевания, состояние здоровья и ограничения.'],
 ['hobby','Хобби','Увлечения и занятия в свободное время.'],
 ['phobia','Фобия','Страхи и ситуации, вызывающие тревогу.'],
 ['personality','Характер','Черта характера, привычки и поведение.'],
 ['fact','Факт о себе','Необычная подробность из жизни участника.'],
 ['inventory','Багаж','Предметы, которые участник принёс с собой.'],
 ['skill','Дополнительный навык','Умение вне основной профессии.']
 ];
 function el(tag,text='',attrs={}){const node=document.createElement(tag);if(text)node.textContent=text;for(const [k,v] of Object.entries(attrs)){if(k==='class')node.className=v;else node.setAttribute(k,String(v));}return node;}
 function btn(text,fn,cls=''){const node=el('button',text,{type:'button',class:cls});node.addEventListener('click',fn);return node;}
 function empty(){return {format:'shlyuz-extension',version:1,id:'my-content',title:'Мой каталог',...Object.fromEntries(keys.map(k=>[k,[]]))};}
 function defaults(spec,key){spec=resolve(spec);if(spec.enum)return spec.enum[0];if(spec.type==='array')return [];if(spec.type==='integer')return Math.max(0,spec.minimum??0);if(spec.type==='object')return Object.fromEntries((spec.required||Object.keys(spec.properties)).map(k=>[k,defaults(spec.properties[k],k)]));return '';}
 function nice(rec){return rec?.title||rec?.text||rec?.purpose||rec?.description||rec?.id||'Без названия';}
 let pack=empty(),group='catastrophes',selected=-1,draft=null,dirty=false,changed=false;
 const remember=()=>{try{localStorage.setItem('shlyuz-content-editor-v1',JSON.stringify(pack));}catch{}};
 try {const saved=localStorage.getItem('shlyuz-content-editor-v1');if(saved){const data=JSON.parse(saved);if(canOpen(data))pack=data;}}catch{}
 function canOpen(x){return !!x&&typeof x==='object'&&!Array.isArray(x)&&x.format==='shlyuz-extension'&&x.version===1&&keys.every(k=>Array.isArray(x[k])&&x[k].every(r=>r&&typeof r==='object'&&!Array.isArray(r)));}
 function report(message,type=''){const s=$('status');s.textContent=message;s.className=type;}
 function checkPack(){const r=validate(pack);$('errors').replaceChildren();r.errors.slice(0,200).forEach(e=>$('errors').append(el('li',e.path+': '+e.message)));report(r.valid?'Каталог соответствует схеме и связям.':'Найдено ошибок: '+r.errors.length+(r.errors.length>200?' (показано 200)':''),r.valid?'ok':'error');return r;}
 function updateStatus(){ $('save-status').textContent=dirty?'Есть несохранённые правки записи.':changed?'Каталог изменён. Не забудьте экспортировать.':'Каталог открыт. Сохраните JSON после редактирования.'; }
 function mark(){dirty=true;updateStatus();$('save').disabled=false;$('cancel').disabled=false;updateArtPreview();}
 const inks={ink:'#100f18',cream:'#ffefca',yellow:'#ffc134',coral:'#f64a28',mint:'#66edce',violet:'#545182',orange:'#fc8b42',teal:'#286a60',pink:'#ef98b5',lavender:'#b2a1e2',paper:'#e9e1ce',none:'transparent'};
 function updateArtPreview(){
  const target=$('art-canvas');if(!target||group!=='art'||!draft)return;
  const w=Number(draft.width),h=Number(draft.height);target.replaceChildren();
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w>1600||h>900)return;
  target.style.aspectRatio=w+' / '+h;
  const layers=Array.isArray(draft.layers)?draft.layers.slice(0,120):[];
  for(const l of layers){
   if(!l||!['rect','ellipse','ring','burst','tape'].includes(l.shape)||![l.x,l.y,l.w,l.h,l.rotation,l.stroke].every(Number.isFinite)||l.w<1||l.h<1)continue;
   const node=el('span','',{class:'art-layer '+l.shape,'aria-hidden':'true'});
   const pc=(v,limit)=>100*v/limit+'%';
   Object.assign(node.style,{left:pc(l.x,w),top:pc(l.y,h),width:pc(l.w,w),height:pc(l.h,h),backgroundColor:inks[l.fill]||'transparent',borderColor:inks.ink,borderWidth:Math.min(16,Math.max(0,l.stroke))+'px',transform:'rotate('+Math.max(-180,Math.min(180,l.rotation))+'deg)'});
   if(l.shape==='rect'||l.shape==='tape')node.style.borderRadius=Math.min(180,Math.max(0,Number(l.radius)||0))+'px';
   if(l.shape==='ring'){node.style.backgroundColor='transparent';node.style.borderColor=inks[l.fill]||inks.ink;}
   if(l.shadow==='ink-offset')node.classList.add('ink-offset');if(l.shadow==='two-tone')node.classList.add('two-tone');if(l.texture==='halftone')node.classList.add('halftone');
   target.append(node);
  }
  $('art-preview-size').textContent='Схематический вид без игровой анимации · '+w+' × '+h+' · '+layers.length+' слоёв';
 }
 function maybeLeave(){return !dirty||confirm('Отменить несохранённые изменения записи?');}
 function maybeReplace(){return maybeLeave()&&(!changed||confirm('Текущий каталог содержит изменения. Заменить его без экспорта?'));}
 function resetRecord(){draft=null;dirty=false;selected=-1;render();}
 function setGroup(g){if(group===g)return;if(!maybeLeave())return;group=g;$('query').value='';resetRecord();}
 function choose(i){if(i===selected&&!dirty)return;if(!maybeLeave())return;selected=i;draft=clone(pack[group][i]);dirty=false;render();}
 function selectNew(value){if(!maybeLeave())return;const rec=value||defaults(recordSchema(group));if(!rec.id){let n=1;do{rec.id='new-'+group+'-'+n++;}while(pack[group].some(x=>x.id===rec.id));}selected=-1;draft=rec;dirty=true;render();$('fields').querySelector('input')?.focus();}
 function persist(){changed=true;remember();render();checkPack();}
 function renderNav(){
  $('pack-title').textContent=pack.title||'Каталог расширений';
  $('pack-info').textContent='Идентификатор: '+(pack.id||'не указан')+' · Изменения не влияют на текущую игру.';
  $('groups').replaceChildren();
  keys.forEach(g=>{const b=btn(labels[g],()=>setGroup(g));b.setAttribute('aria-current',g===group?'true':'false');b.append(el('span',String(pack[g].length)));$('groups').append(b);});
 }
 function renderList(){
  const q=$('query').value.toLocaleLowerCase('ru').trim();const rows=pack[group].map((r,i)=>({r,i})).filter(({r})=>JSON.stringify(r).toLocaleLowerCase('ru').includes(q));
  $('group-title').textContent=labels[group];$('count').textContent=rows.length+' / '+pack[group].length+' записей';
  $('records').replaceChildren();
  rows.forEach(({r,i})=>{const title=nice(r),b=btn(title,()=>choose(i),'record');b.setAttribute('aria-current',String(i===selected));b.append(el('small',String(r.id||'без id')));$('records').append(b);});
  if(!rows.length)$('records').append(el('p',q?'Ничего не найдено.':'Записей пока нет.',{class:'empty'}));
 }
 function schemaErrors(value, spec, path, errors) {
  spec=resolve(spec);if(value===undefined){errors.push(path+': обязательное поле');return;}
  if(spec.type==='object'){
   if(!value||typeof value!=='object'||Array.isArray(value)){errors.push(path+': ожидается объект');return;}
   for(const k of Object.keys(value))if(!Object.hasOwn(spec.properties,k))errors.push(path+': неизвестное поле '+k);
   for(const k of spec.required||[])if(!Object.hasOwn(value,k))errors.push(path+'.'+k+': обязательное поле');
   for(const [k,v] of Object.entries(value))if(spec.properties[k])schemaErrors(v,spec.properties[k],path+'.'+k,errors);
  }else if(spec.type==='array'){
   if(!Array.isArray(value)){errors.push(path+': ожидается список');return;}
   if(value.length<(spec.minItems??0)||value.length>(spec.maxItems??Infinity))errors.push(path+': допустимо '+(spec.minItems??0)+'–'+(spec.maxItems??'∞')+' элементов');
   if(spec.uniqueItems&&new Set(value.map(x=>JSON.stringify(x))).size!==value.length)errors.push(path+': есть повторяющиеся значения');
   value.forEach((v,i)=>schemaErrors(v,spec.items,path+'['+(i+1)+']',errors));
  }else if(spec.type==='integer'){
   if(!Number.isInteger(value)||value<(spec.minimum??-Infinity)||value>(spec.maximum??Infinity))errors.push(path+': требуется целое число в диапазоне '+(spec.minimum??'−∞')+'…'+(spec.maximum??'∞'));
  }else if(spec.type==='string'){
   if(typeof value!=='string'||value.length<(spec.minLength??0)||value.length>(spec.maxLength??Infinity)||spec.pattern&&!new RegExp(spec.pattern,'u').test(value)||spec.enum&&!spec.enum.includes(value))errors.push(path+': некорректное значение');
  }
 }
 function updateField(target,key,value,required){if(!required&&(value===''||value===null))delete target[key];else target[key]=value;mark();}
 function field(parent,target,key,spec0,required,path){
  const spec=resolve(spec0),value=target[key],name=group==='cards'&&path.startsWith('field-details-')&&key==='experienceYears'?(draft.categoryId==='hobby'?'Стаж увлечения, лет':'Профессиональный стаж, лет'):(names[key]||key),isRef=refGroup[key];
  const fieldNode=el('div','',{class:'field'});let full=spec.type==='array'||spec.type==='object'||(spec.type==='string'&&(spec.maxLength??0)>140);
  if(full)fieldNode.classList.add('full');
  const label=el('label',name,{for:path});if(required)label.append(el('span',' *'));fieldNode.append(label);
  if((spec.type==='object'&&value!==undefined&&(!value||typeof value!=='object'||Array.isArray(value)))||(spec.type==='array'&&value!==undefined&&!Array.isArray(value))){
   fieldNode.append(el('small','Неверный тип данных. Исправьте через JSON записи.'),btn('Заменить пустым значением',()=>{target[key]=defaults(spec);mark();renderFields();}));
  }else if(spec.type==='object'){
   const inner=el('div','',{class:'nested'});
   const child=target[key]||(target[key]=defaults(spec));
   for(const [k,s] of Object.entries(spec.properties))field(inner,child,k,s,(spec.required||[]).includes(k),path+'-'+k);
   fieldNode.append(inner);label.removeAttribute('for');
  }else if(spec.type==='array'){
   const values=Array.isArray(value)?value:(target[key]=[]),item=resolve(spec.items);
   if(item.type==='object'){
    const collection=el('div','',{class:'collection'});
    values.forEach((obj,i)=>{
     if(!obj||typeof obj!=='object'||Array.isArray(obj))return;
     const pane=el('section','',{class:'collection-item'});
     const top=el('div','',{class:'collection-head'});top.append(el('strong',name+' '+(i+1)),btn('Удалить',()=>{values.splice(i,1);mark();renderFields();},'danger'));pane.append(top);
     const inner=el('div','',{class:'nested'});for(const [k,s] of Object.entries(item.properties))field(inner,obj,k,s,(item.required||[]).includes(k),path+'-'+i+'-'+k);
     pane.append(inner);collection.append(pane);
    });fieldNode.append(collection,btn('+ Добавить элемент',()=>{if(values.length>=(spec.maxItems??Infinity))return;values.push(defaults(item));mark();renderFields();}));
   }else if(isRef||item.enum){
    const select=el('select','',{id:path,multiple:'',size:String(Math.min(7,Math.max(3,(isRef?pack[isRef].length:item.enum.length)||3)))});
    const options=isRef?pack[isRef].map(x=>[x.id,nice(x)+' · '+x.id]):item.enum.map(x=>[x,enumLabels[x]||x]);
    for(const x of values)if(!options.some(a=>a[0]===x))options.push([x,x+' (нет в каталоге)']);
    for(const [k,t] of options){const o=el('option',t,{value:k});o.selected=values.includes(k);select.append(o);}
    select.addEventListener('change',()=>updateField(target,key,[...select.selectedOptions].map(x=>x.value),required));
    fieldNode.append(select,el('small','Можно выделить несколько значений. '+(isRef?'Список берётся из раздела «'+labels[isRef]+'».':'')));
   }else{
    const ta=el('textarea','',{id:path,rows:Math.min(10,Math.max(3,values.length))});ta.value=values.join('\n');
    ta.addEventListener('input',()=>updateField(target,key,ta.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),required));fieldNode.append(ta,el('small','Одна запись на строку.'));
   }
  }else{
   let input;
   if(spec.enum||isRef){
    input=el('select','',{id:path});const options=isRef?pack[isRef].filter(x=>{
     if(spec.enum&&!spec.enum.includes(x.id))return false;
     if(group==='cards'&&target===draft&&key==='illustration'&&draft.categoryId==='biology'){
      const sex=draft.details?.sex;return sex?x.componentId===(sex==='male'?'biology-m':'biology-f'):['biology-m','biology-f'].includes(x.componentId);
     }
     return true;
    }).map(x=>[x.id,nice(x)+' · '+x.id]):spec.enum.map(x=>[x,enumLabels[x]||x]);
    if(!options.some(a=>a[0]===value)&&value)options.unshift([value,value+' (нет в каталоге)']);
    input.append(el('option','Выберите значение',{value:''}));for(const [k,t] of options)input.append(el('option',t,{value:k}));input.value=value??'';
   }else if((spec.maxLength??0)>140){input=el('textarea','',{id:path,rows:4});input.value=value??'';}
   else{input=el('input','',{id:path,type:spec.type==='integer'?'number':'text',autocomplete:'off'});input.value=value??'';if(spec.minimum!==undefined)input.min=spec.minimum;if(spec.maximum!==undefined)input.max=spec.maximum;}
   if(spec.maxLength&&input.tagName!=='SELECT')input.maxLength=spec.maxLength;
   input.required=required;input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{
    if(group==='cards'&&target===draft&&key==='categoryId'){
     const old=draft.categoryId, next=input.value;
     if(old===next)return;
     const allowed=detailFields(next), extras=Object.keys(isDetailsObject(draft.details)?draft.details:{}).filter(k=>!allowed.includes(k));
     if(extras.length&&!confirm('При смене категории будут удалены сведения, не относящиеся к новой категории: '+extras.map(k=>names[k]||k).join(', ')+'. Продолжить?')){input.value=old??'';return;}
     if(isDetailsObject(draft.details)){for(const k of extras)delete draft.details[k];if(!Object.keys(draft.details).length)delete draft.details;}
     updateField(target,key,next,required);renderFields();$('field-categoryId')?.focus();return;
    }
    updateField(target,key,spec.type==='integer'?(input.value===''?null:Number(input.value)):input.value,required);
    if(group==='cards'&&path==='field-details-sex'){renderFields();$('field-details-sex')?.focus();}
   });
   fieldNode.append(input);
   if(group==='cards'&&target===draft&&key==='text'){
    const examples={profession:'Например: Техник насосных станций, стаж 8 лет.',biology:'Например: Женщина, 37 лет, фертильна; Мужчина, 40 лет, бесплоден. Неизвестный статус: «неизвестен».',body:'Например: 172 см, 69 кг, среднее телосложение.',hobby:'Например: Радиосвязь, опыт 5 лет.'};
    const hint=examples[draft.categoryId];if(hint){const hintId=path+'-hint';fieldNode.append(el('small',hint,{id:hintId}));input.setAttribute('aria-describedby',hintId);}
   }
   if(group==='cards'&&target===draft&&key==='illustration'&&draft.categoryId==='biology'){const hint=path+'-hint';fieldNode.append(el('small','Используется только CSS-знак М или Ж, соответствующий полю «Пол».',{id:hint}));input.setAttribute('aria-describedby',hint);}
   if(spec.pattern===schema.$defs.id.pattern)fieldNode.append(el('small','Латиница в нижнем регистре, цифры и дефисы; до 63 символов.'));
   else if(spec.maxLength&&spec.maxLength>140)fieldNode.append(el('small','До '+spec.maxLength+' символов.'));
  }
  parent.append(fieldNode);
 }
 const isDetailsObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 function detailFields(category){const list=detailsByCategory[category];return Array.isArray(list)?list:[];}
 function renderDetails(parent,spec0){
  const fields=detailFields(draft.categoryId),spec=resolve(spec0),value=draft.details;
  if(!fields.length&&(value===undefined||(isDetailsObject(value)&&!Object.keys(value).length)))return;
  const pane=el('section','',{class:'details-pane field full','aria-labelledby':'details-heading'});
  pane.append(el('h3',names.details,{id:'details-heading'}),el('p',fields.length?'Заполните сведения выбранной категории. Эти поля хранятся отдельно от текста карточки.':'Для этой категории отдельные структурированные сведения не предусмотрены.',{class:'details-help'}));
  if(value!==undefined&&!isDetailsObject(value)){
   pane.append(el('p','Неверный тип данных. Исправьте JSON или очистите сведения.',{class:'details-error'}),btn('Очистить сведения',()=>{delete draft.details;mark();renderFields();},'danger'));parent.append(pane);return;
  }
  const extras=Object.keys(value||{}).filter(k=>!fields.includes(k));
  if(extras.length){
   pane.append(el('p','Лишние сведения: '+extras.map(k=>names[k]||k).join(', ')+'. Они не будут скрыты при сохранении; их необходимо удалить.',{class:'details-error'}),btn('Удалить лишние сведения',()=>{for(const k of extras)delete draft.details[k];if(!Object.keys(draft.details).length)delete draft.details;mark();renderFields();},'danger'));
  }
  if(fields.length){
   // Do not seed values: a required field is truly empty until a human fills it.
   // An object is created only on the first input, via an explicit field setter.
   const local=value||{},inner=el('div','',{class:'nested'});
   for(const k of fields){
    if(!spec.properties[k]){pane.append(el('p','Ошибка схемы: неизвестное поле '+k,{class:'details-error'}));continue;}
    const fieldTarget=value||new Proxy(local,{set(obj,key,val){obj[key]=val;draft.details=obj;return true;},deleteProperty(obj,key){delete obj[key];if(Object.keys(obj).length)draft.details=obj;return true;}});
    const property=k==='experienceYears'&&draft.categoryId==='profession'?{...resolve(spec.properties[k]),maximum:80}:spec.properties[k];
    field(inner,fieldTarget,k,property,true,'field-details-'+k);
   }
   pane.append(inner,el('small','Текст карточки и текст озвучки редактируются отдельно. Укажите в них те же существенные сведения, что и в структурированных полях.'));
  }
  parent.append(pane);
 }
 function renderFields(){
  $('fields').replaceChildren();$('record-title').textContent=draft?nice(draft):'Выберите запись';
  $('duplicate').disabled=selected<0;$('delete').disabled=selected<0;$('save').disabled=!draft;$('cancel').disabled=!draft;$('raw').disabled=!draft;
  if(!draft){$('fields').append(el('p','Выберите запись слева или создайте новую.',{class:'empty'}));return;}
  if(group==='categories'){
   const pane=el('div','',{class:'field full'}),choice=el('select','',{id:'category-preset'});
   choice.append(el('option','Выберите категорию',{value:''}));for(const [id,title] of categoryPresets)choice.append(el('option',title,{value:id}));
   choice.value=categoryPresets.some(x=>x[0]===draft.id)?draft.id:'';
   choice.onchange=()=>{const p=categoryPresets.find(x=>x[0]===choice.value);if(!p)return;[draft.id,draft.title,draft.description]=p;draft.cardsPerPlayer=1;draft.revealPolicy=p[0]==='profession'?'first':'choice';mark();renderFields();};
   pane.append(el('label','Категория из набора',{for:'category-preset'}),choice,el('small','Заполняет стандартные поля. Выберите CSS-иллюстрацию и реплику ведущего отдельно.'));$('fields').append(pane);
  }
  if(group==='art'){
   const preview=el('section','',{class:'art-preview field full'});
   preview.append(el('h3','Предпросмотр CSS-слоёв'),el('small','Схематический вид в редакторе, без игрового анимированного рендера.',{id:'art-preview-size'}),el('div','',{id:'art-canvas',role:'img','aria-label':'Эскиз CSS-слоёв'}));
   $('fields').append(preview);
  }
  const spec=recordSchema(group);for(const [k,s] of Object.entries(spec.properties)){if(group==='cards'&&k==='details'){renderDetails($('fields'),s);continue;}field($('fields'),draft,k,s,(spec.required||[]).includes(k),'field-'+k);}
  updateArtPreview();
  // Unknown fields imported in a draft can be removed through the JSON editor.
  const unknown=Object.keys(draft).filter(k=>!Object.hasOwn(spec.properties,k));
  if(unknown.length)$('fields').append(el('p','Неизвестные поля: '+unknown.join(', ')+'. Исправьте через «Редактировать JSON».',{class:'empty'}));
 }
 function render(){renderNav();renderList();renderFields();updateStatus();}
 function draftIssues(){const issues=[];schemaErrors(draft,recordSchema(group),labels[group],issues);if(group==='cards'){
  const wanted=detailFields(draft.categoryId),value=draft.details;
  if(wanted.length&&(!isDetailsObject(value)||wanted.some(k=>!Object.hasOwn(value,k))))for(const k of wanted)if(!isDetailsObject(value)||!Object.hasOwn(value,k))issues.push((names[k]||k)+': обязательное поле этой категории.');
  if(isDetailsObject(value))for(const k of Object.keys(value))if(!wanted.includes(k))issues.push((names[k]||k)+': поле не относится к выбранной категории.');
 }if(!ID.test(draft.id||''))issues.push('Идентификатор: используйте только латинские буквы в нижнем регистре, цифры и дефисы.');if(pack[group].some((r,i)=>i!==selected&&r.id===draft.id))issues.push('Идентификатор уже занят в этом разделе.');return [...new Set(issues)];}
 $('form').addEventListener('submit',e=>{e.preventDefault();if(!draft)return;const errors=draftIssues();if(errors.length){$('errors').replaceChildren(...errors.map(x=>el('li',x)));report('Проверьте поля записи.', 'error');return;}if(selected<0){if(pack[group].length>=schema.properties[group].maxItems){report('Достигнут предел записей раздела.','error');return;}selected=pack[group].length;pack[group].push(clone(draft));}else pack[group][selected]=clone(draft);dirty=false;persist();});
 $('cancel').addEventListener('click',()=>{if(!maybeLeave())return;draft=selected<0?null:clone(pack[group][selected]);dirty=false;render();});
 $('add').addEventListener('click',()=>selectNew());
 $('duplicate').addEventListener('click',()=>{if(selected<0)return;const rec=clone(pack[group][selected]);let n=1,base=String(rec.id||'record').slice(0,50);do{rec.id=base+'-copy-'+n++;}while(pack[group].some(x=>x.id===rec.id));selectNew(rec);});
 $('delete').addEventListener('click',()=>{if(selected<0||!maybeLeave()||!confirm('Удалить запись «'+nice(pack[group][selected])+'»? Ссылки на неё будут отмечены при проверке.'))return;pack[group].splice(selected,1);selected=-1;draft=null;dirty=false;persist();});
 $('query').addEventListener('input',renderList);
 $('check').addEventListener('click',()=>{if(dirty){report('Сначала сохраните запись или отмените правки.','error');return;}checkPack();});
 $('example').onclick=()=>{if(!maybeReplace())return;pack=clone(window.ShlyuzEditorData.example);changed=false;remember();resetRecord();checkPack();};
 $('new-pack').addEventListener('click',()=>{if(!maybeReplace())return;pack=empty();changed=false;remember();resetRecord();checkPack();});
 $('import').addEventListener('click',()=>$('file').click());
 $('file').addEventListener('change',async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;if(!maybeReplace())return;try{if(f.size>20*1024*1024)throw Error('Размер файла превышает 20 МБ.');const x=JSON.parse(await f.text());if(!canOpen(x))throw Error('Ожидается объект формата shlyuz-extension v1 со всеми разделами каталога.');pack=x;changed=false;remember();resetRecord();checkPack();}catch(e){report('Импорт не выполнен: '+e.message,'error');}});
 $('export').addEventListener('click',()=>{if(dirty){report('Сначала сохраните текущую запись или отмените правки.','error');return;}if(!checkPack().valid){report('Экспорт недоступен: исправьте ошибки каталога.','error');return;}const url=URL.createObjectURL(new Blob([JSON.stringify(pack,null,2)+'\n'],{type:'application/json'}));const a=el('a','',{href:url,download:pack.id+'.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);changed=false;updateStatus();report('JSON подготовлен к скачиванию.','ok');});
 function modal(title,content,onSave){$('modal-title').textContent=title;$('modal-body').replaceChildren(...content);$('modal-error').textContent='';$('modal-save').onclick=()=>{try{onSave();$('dialog').close();}catch(e){$('modal-error').textContent=e.message;}};$('dialog').showModal();}
 $('modal-close').onclick=()=>$('dialog').close();
 $('metadata').onclick=()=>{const id=el('input','',{id:'meta-id'});id.value=pack.id;const title=el('input','',{id:'meta-title'});title.value=pack.title;modal('Настройки каталога',[el('label','Идентификатор каталога',{for:'meta-id'}),id,el('label','Название',{for:'meta-title'}),title],()=>{if(!ID.test(id.value))throw Error('Неверный идентификатор.');if(!title.value.trim()||title.value.length>120||/[<>]/.test(title.value))throw Error('Укажите название до 120 символов без HTML.');pack.id=id.value;pack.title=title.value.trim();changed=true;remember();renderNav();updateStatus();});};
 $('raw-pack').onclick=()=>{if(dirty){report('Сначала сохраните запись или отмените правки.','error');return;}const ta=el('textarea','',{class:'json',id:'raw-pack-json',rows:20});ta.value=JSON.stringify(pack,null,2);modal('JSON всего каталога',[el('label','Редактирование структуры каталога',{for:'raw-pack-json'}),ta],()=>{const val=JSON.parse(ta.value);if(!canOpen(val))throw Error('Ожидается shlyuz-extension v1 со всеми разделами.');pack=val;changed=true;remember();resetRecord();checkPack();});};
 $('raw').onclick=()=>{if(!draft)return;const ta=el('textarea','',{class:'json',id:'raw-json',rows:15});ta.value=JSON.stringify(draft,null,2);modal('JSON текущей записи',[el('label','Редактирование структуры записи',{for:'raw-json'}),ta],()=>{const val=JSON.parse(ta.value);if(!val||typeof val!=='object'||Array.isArray(val))throw Error('Ожидается объект JSON.');draft=val;mark();renderFields();});};
 window.addEventListener('beforeunload',event=>{if(dirty||changed){event.preventDefault();event.returnValue='';}});
 render();checkPack();
})();
