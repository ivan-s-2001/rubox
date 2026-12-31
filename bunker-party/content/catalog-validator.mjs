import schema from './extension.schema.json' with {type:'json'};
const isObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const own=(o,k)=>Object.hasOwn(o,k);
const tokenText=/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const field=(p,k)=>/^\d+$/.test(String(k))?`${p}[${k}]`:`${p}.${k}`;
const groups=['tags','categories','rooms','hazards','shelters','catastrophes','cards','avatars','events','narrator','art'];
// Schema is the sole source of structural constraints; this small interpreter
// implements exactly the keywords used in extension.schema.json. No eval/code.
function shape(v,s,path,add){
 if(s.$ref){const key=s.$ref.slice('#/$defs/'.length);return shape(v,schema.$defs[key],path,add);}
 if(s.type==='object'&&!isObject(v)){add(path,'ожидается объект');return;}
 if(s.type==='array'&&!Array.isArray(v)){add(path,'ожидается массив');return;}
 if(s.type==='string'&&typeof v!=='string'){add(path,'ожидается строка');return;}
 if(s.type==='integer'&&!Number.isSafeInteger(v)){add(path,'ожидается целое число');return;}
 if(s.type==='number'&&(typeof v!=='number'||!Number.isFinite(v))){add(path,'ожидается число');return;}
 if(s.enum&&!s.enum.includes(v)){add(path,`допустимые значения: ${s.enum.join(', ')}`);return;}
 if(typeof v==='number'){
  if(v<s.minimum||v>s.maximum)add(path,`допустимый диапазон: ${s.minimum}…${s.maximum}`);
 }
 if(typeof v==='string'){
  if(s.minLength!==undefined&&([...v].length<s.minLength||!v.trim()))add(path,'пустая строка');
  if(s.maxLength!==undefined&&[...v].length>s.maxLength)add(path,`максимум ${s.maxLength} символов`);
  if(s.pattern&&!new RegExp(s.pattern,'u').test(v))add(path,'неверный формат: только разрешённые символы, без HTML');
  if(tokenText.test(v))add(path,'HTML и управляющие символы не допускаются');
 }
 if(Array.isArray(v)){
  if(v.length<s.minItems||v.length>s.maxItems){add(path,`количество элементов: ${s.minItems}…${s.maxItems}`);return;}
  if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)add(path,'повторяются элементы');
  v.forEach((e,i)=>shape(e,s.items,field(path,i),add));
 }
 if(isObject(v)){
  for(const key of s.required||[])if(!own(v,key))add(field(path,key),'обязательное поле');
  for(const [key,item] of Object.entries(v)){
   if(!own(s.properties||{},key)){if(s.additionalProperties===false)add(field(path,key),'неизвестное поле');continue;}
   shape(item,s.properties[key],field(path,key),add);
  }
 }
}
const modeOverlap=(a,b)=>a==='both'||b==='both'||a===b;
const categoryTitles=Object.freeze({profession:'Профессия',biology:'Биология',body:'Телосложение',health:'Здоровье',hobby:'Хобби',phobia:'Фобия',personality:'Характер',fact:'Факт о себе',inventory:'Багаж',skill:'Дополнительный навык'});
export const detailsByCategory=Object.freeze({profession:['occupation','experienceYears'],biology:['sex','age','reproductiveStatus'],body:['heightCm','weightKg','bodyType'],health:['condition','healthKind'],hobby:['hobby','experienceYears'],phobia:['fear'],personality:['trait'],fact:['circumstance'],inventory:['item'],skill:['skill']});
const bothModes=a=>a==='both'||a==='family';
const has=(a,b)=>a.some(x=>b.includes(x));
export function validateExtension(value){
 const errors=[];
 const add=(path,message)=>{if(errors.length<500&&!errors.some(e=>e.path===path&&e.message===message))errors.push({path,message});};
 shape(value,schema,'$',add);
 // Semantic traversal assumes structurally valid objects only.
 if(errors.length)return {valid:false,errors};
 const indices={}, locations={};
 for(const group of groups){
  indices[group]=new Map();locations[group]=new Map();
  value[group].forEach((item,i)=>{const path=`$.${group}[${i}]`;if(indices[group].has(item.id))add(path+'.id',`повторяется идентификатор «${item.id}»`);else{indices[group].set(item.id,item);locations[group].set(item.id,path);}});
 }
 const resolve=(group,id,path)=>{const entry=indices[group].get(id);if(!entry)add(path,`не найден идентификатор «${id}» в ${group}`);return entry;};
 const refs=(group,ids,path)=>ids.forEach((id,i)=>resolve(group,id,field(path,i)));
 const art=(id,path,kinds)=>{const a=resolve('art',id,path);if(a&&kinds&&!kinds.includes(a.kind))add(path,`ожидается вид CSS-иллюстрации: ${kinds.join(', ')}`);return a;};
 const voice=(id,path)=>resolve('narrator',id,path);
 const each=(group,fn)=>value[group].forEach((entry,i)=>fn(entry,`$.${group}[${i}]`));
 each('categories',(x,p)=>{if(x.title!==categoryTitles[x.id])add(p+'.title',`ожидается официальное название «${categoryTitles[x.id]}»`);if(x.cardsPerPlayer!==1)add(p+'.cardsPerPlayer','одна карта на игрока в каждой категории');if(x.revealPolicy!==(x.id==='profession'?'first':'choice'))add(p+'.revealPolicy','первой открывается только профессия');art(x.illustration,p+'.illustration',['symbol','prop']);voice(x.voiceCue,p+'.voiceCue');});
 for(const group of ['rooms','hazards'])each(group,(x,p)=>{refs('tags',x.tags,p+'.tags');art(x.illustration,p+'.illustration',['symbol','prop','scene']);});
 each('shelters',(x,p)=>{refs('tags',x.tags,p+'.tags');refs('rooms',x.roomIds,p+'.roomIds');refs('hazards',x.hazardIds,p+'.hazardIds');art(x.illustration,p+'.illustration',['scene']);voice(x.voiceCue,p+'.voiceCue');});
 each('catastrophes',(x,p)=>{
  for(const key of ['compatibleShelterTags','incompatibleShelterTags','relatedTags'])refs('tags',x[key],p+'.'+key);
  refs('rooms',x.roomIds,p+'.roomIds');refs('hazards',x.hazardIds,p+'.hazardIds');
  art(x.scene,p+'.scene',['scene']);voice(x.voiceCue,p+'.voiceCue');
  if(x.isolationMonths.min>x.isolationMonths.max)add(p+'.isolationMonths','минимальный срок превышает максимальный');
  if(has(x.compatibleShelterTags,x.incompatibleShelterTags))add(p+'.incompatibleShelterTags','совместимость и запрет содержат одинаковый тег');
  const compatible=value.shelters.filter(s=>has(x.compatibleShelterTags,s.tags)&&!has(x.incompatibleShelterTags,s.tags));
  if(!compatible.length)add(p+'.compatibleShelterTags','ни одно убежище набора не подходит к катастрофе');
  // Family/adult descriptions are mandatory; at least one family-accessible room
  // and hazard must be reachable for every authored catastrophe.
  for(const [group,ids] of [['rooms',x.roomIds],['hazards',x.hazardIds]])if(ids.length&&!ids.some(id=>bothModes(indices[group].get(id)?.audience)))add(p+(group==='rooms'?'.roomIds':'.hazardIds'),'нет варианта для семейного режима');
 });
 each('cards',(x,p)=>{
  resolve('categories',x.categoryId,p+'.categoryId');refs('tags',x.relatedTags,p+'.relatedTags');const drawing=art(x.illustration,p+'.illustration',['prop','symbol']);voice(x.introCue,p+'.introCue');
  if(x.categoryId==='biology'&&drawing&&x.details?.sex){const expected=x.details.sex==='male'?'biology-m':'biology-f';if(drawing.componentId!==expected)add(p+'.illustration','биология использует только знак М/Ж согласно полю sex');}
  const fields=detailsByCategory[x.categoryId]||[];
  for(const name of fields)if(!x.details||!own(x.details,name))add(p+'.details.'+name,'обязательное структурированное значение для категории');
  for(const name of Object.keys(x.details||{}))if(!fields.includes(name))add(p+'.details.'+name,'поле не относится к этой категории');
  if(x.categoryId==='profession'&&x.details?.experienceYears>80)add(p+'.details.experienceYears','стаж профессии не более 80 лет');
  if(x.details){const numbers=(...xs)=>xs.every(n=>n===undefined||new RegExp('(?:^|[^0-9])'+n+'(?:$|[^0-9])').test(x.text));
   if(x.categoryId==='profession'&&(!numbers(x.details.experienceYears)||!x.text.includes(x.details.occupation)))add(p+'.text','текст должен содержать профессию и точный стаж цифрами');
   if(x.categoryId==='hobby'&&(!numbers(x.details.experienceYears)||!x.text.includes(x.details.hobby)))add(p+'.text','текст должен содержать хобби и точный опыт цифрами');
   if(x.categoryId==='body'&&(!numbers(x.details.heightCm,x.details.weightKg)||!x.text.toLocaleLowerCase('ru').includes(String(x.details.bodyType).toLocaleLowerCase('ru'))))add(p+'.text','текст должен содержать точные рост, вес и тип');
   if(x.categoryId==='body'&&x.details.heightCm&&x.details.weightKg){const ratio=x.details.weightKg/(x.details.heightCm/100)**2, ranges={'компактное':[16,29],'стройное':[16,29],'среднее':[17,31],'крепкое':[20,40],'мускулистое':[20,40],'плотное':[22,50],'крупное':[22,50]};const [lo,hi]=ranges[String(x.details.bodyType).toLocaleLowerCase('ru')]??[14,65];if(ratio<lo||ratio>hi)add(p+'.details','рост, вес и заявленный тип телосложения не согласуются');}
   const simple={health:'condition',phobia:'fear',personality:'trait',fact:'circumstance',inventory:'item',skill:'skill'}[x.categoryId];if(simple&&x.details[simple]&&!x.text.toLocaleLowerCase('ru').includes(String(x.details[simple]).toLocaleLowerCase('ru')))add(p+'.text','текст должен содержать указанное значение категории');
   if(x.categoryId==='biology'){const gender=x.details.sex==='male'?'Мужчина':'Женщина';const status=x.details.reproductiveStatus==='unknown'?'неизвест':x.details.reproductiveStatus==='fertile'?'фертилен|фертильна':'бесплоден|бесплодна';if(!numbers(x.details.age)||!x.text.includes(gender)||!new RegExp(status,'iu').test(x.text))add(p+'.text','текст должен содержать точные пол, возраст и репродуктивный статус');}
  }
  if(/\d/u.test(x.spokenText))add(p+'.spokenText','числа для диктора записывайте словами');
 });
 const cardTextByCategory=new Map();each('cards',(x,p)=>{const k=x.categoryId+'|'+x.text.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru');const prev=cardTextByCategory.get(k)||[];if(prev.some(y=>modeOverlap(y.audience,x.audience)))add(p+'.text','повторяется текст карточки в этой категории и аудитории');prev.push(x);cardTextByCategory.set(k,prev);});
 const avatarComponents=new Set();each('avatars',(x,p)=>{
  if(avatarComponents.has(x.componentId))add(p+'.componentId','один CSS-компонент не должен обозначать разных персонажей');avatarComponents.add(x.componentId);
  const stateIds=new Set();for(const [i,s] of x.states.entries()){if(stateIds.has(s.id))add(`${p}.states[${i}].id`,'повтор состояния');stateIds.add(s.id);const drawing=art(s.art,`${p}.states[${i}].art`,['portrait']);if(drawing&&drawing.componentId!==x.componentId)add(`${p}.states[${i}].art`,'состояние должно использовать тот же CSS-компонент персонажа');if(s.id==='mini'&&s.animation!=='none')add(`${p}.states[${i}].animation`,'мини-портрет должен быть неподвижным');}
  for(const state of ['idle','mini','ready','eliminated'])if(!stateIds.has(state))add(p+'.states',`нет обязательного состояния «${state}»`);
 });
 each('events',(x,p)=>{
  refs('tags',x.requiresTags,p+'.requiresTags');refs('tags',x.excludesTags,p+'.excludesTags');art(x.scene,p+'.scene',['scene']);voice(x.voiceCue,p+'.voiceCue');
  if(x.roundMin>x.roundMax)add(p+'.roundMax','максимум меньше минимума');if(has(x.requiresTags,x.excludesTags))add(p+'.excludesTags','событие одновременно требует и запрещает один тег');
 });
 each('narrator',(x,p)=>{
  const slots=new Set(x.allowedSlots);
  for(const mode of ['family','adult'])for(const [i,phrase] of x.phrases[mode].entries()){
   const path=`${p}.phrases.${mode}[${i}]`;for(const m of phrase.matchAll(/\{([^{}]*)\}/gu))if(!slots.has(m[1]))add(path,`неразрешённая подстановка {${m[1]}}`);
   if(/[{}]/u.test(phrase.replace(/\{[^{}]*\}/gu,'')))add(path,'незакрытая или вложенная подстановка');
   if(/\d/u.test(phrase))add(path,'числа для диктора записывайте словами');
  }
 });
 each('art',(x,p)=>{
  const known=new Set();x.layers.forEach((l,i)=>{const path=`${p}.layers[${i}]`;if(known.has(l.id))add(path+'.id','повторяется слой');known.add(l.id);
   if(l.x+l.w<=0||l.y+l.h<=0||l.x>=x.width||l.y>=x.height)add(path,'слой целиком за пределами холста');
   if(l.animation==='none'&&(l.delayMs!==0||l.durationMs!==0))add(path+'.durationMs','у неподвижного слоя нет задержки и длительности');
   if(l.animation!=='none'&&l.durationMs<80)add(path+'.durationMs','длительность движения не менее 80 мс');
  });
 });
 return {valid:errors.length===0,errors};
}
export function summarizeExtension(value){const result=validateExtension(value);if(!result.valid)return result;return {...result,id:value.id,counts:Object.fromEntries(groups.map(k=>[k,value[k].length]))};}
