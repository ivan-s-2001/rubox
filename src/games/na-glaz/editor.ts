
import type {Pack,Item} from './rules';
import './editor.css';
type EditorAPI={load:()=>Promise<Pack>;save:(pack:unknown)=>Promise<Pack>;close:()=>void};
const PAGE=25;
const fieldLabels:{key:keyof Item;label:string;type:'text'|'number'|'textarea';max?:number;placeholder?:string}[]=[
 {key:'question',label:'Вопрос',type:'textarea',max:240},
 {key:'answer',label:'Правильное число',type:'number'},
 {key:'unit',label:'Единица измерения',type:'text',max:30,placeholder:'метров, шт., минут…'},
 {key:'explanation',label:'Объяснение после ответа',type:'textarea',max:280},
 {key:'source',label:'Источник (HTTPS, необязательно)',type:'text',max:500,placeholder:'https://…'},
 {key:'category',label:'Категория',type:'text',max:50},
 {key:'id',label:'Уникальный ID',type:'text',max:64}
];
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',text=''):HTMLElementTagNameMap[K]{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
function btn(text:string,fn:()=>void,cls=''){const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;}
function clone(pack:Pack):Pack{return JSON.parse(JSON.stringify(pack)) as Pack;}
function partialPack(v:unknown):v is Pack{
 if(!v||typeof v!=='object')return false;const p=v as Partial<Pack>;return p.schema==='na-glaz-pack'&&p.version===1&&p.game==='na-glaz'&&typeof p.title==='string'&&Array.isArray(p.items)&&p.items.length>=4&&p.items.length<=5000&&p.items.every(q=>q&&typeof q==='object'&&typeof q.id==='string'&&typeof q.question==='string'&&typeof q.answer==='number'&&typeof q.unit==='string'&&typeof q.explanation==='string'&&typeof q.source==='string'&&typeof q.category==='string');
}
export function mountEditor(container:HTMLElement,api:EditorAPI){
 let disposed=false,busy=false,dirty=false,pack:Pack|null=null,query='',page=0,selected=-1,editingNew=false,formDirty=false;
 const root=el('main','ng-editor');const header=el('header','ng-editor-header');
 const titles=el('div');titles.append(el('div','ng-editor-kicker','НА ГЛАЗ!'),el('h1','','Редактор вопросов'));
 const close=btn('В сборник',()=>{if(busy)return;if((dirty||formDirty)&&!confirm('Закрыть редактор? Несохранённые изменения пропадут.'))return;api.close();},'ng-editor-secondary');
 header.append(titles,close);root.append(header);
 const status=el('p','ng-editor-status','Загрузка набора…');status.setAttribute('role','status');status.setAttribute('aria-live','polite');root.append(status);
 const body=el('section','ng-editor-body');body.hidden=true;root.append(body);
 const toolbar=el('div','ng-editor-toolbar'),titleWrap=el('label','ng-editor-field');titleWrap.append(el('span','','Название набора'));const title=el('input');title.maxLength=100;titleWrap.append(title);
 title.addEventListener('input',()=>{if(pack){pack.title=title.value;changed();}});
 const tools=el('div','ng-editor-actions');const file=el('input');file.type='file';file.accept='.json,application/json';file.hidden=true;file.setAttribute('aria-label','Импорт JSON');
 const imp=btn('Импорт JSON',()=>file.click(),'ng-editor-secondary'),exp=btn('Экспорт JSON',exportPack,'ng-editor-secondary'),save=btn('Сохранить набор',()=>void savePack(),'ng-editor-primary');
 tools.append(file,imp,exp,save);toolbar.append(titleWrap,tools);body.append(toolbar);
 const grid=el('div','ng-editor-grid'),left=el('section','ng-editor-list'),right=el('section','ng-editor-detail');
 let first=el('div','ng-editor-list-head');const search=el('input');search.type='search';search.placeholder='Поиск по тексту, категории, ID';search.setAttribute('aria-label','Поиск вопросов');search.addEventListener('input',()=>{query=search.value.trim().toLocaleLowerCase('ru');page=0;renderList();});
 const add=btn('Добавить',()=>{if(!canLeaveForm())return;newItem();},'ng-editor-primary');first.append(search,add);left.append(first);
 const listCount=el('p','ng-editor-count');listCount.setAttribute('aria-live','polite');left.append(listCount);
 const items=el('ul','ng-editor-items');left.append(items);
 const pages=el('div','ng-editor-pages'),prev=btn('Назад',()=>{page=Math.max(0,page-1);renderList();},'ng-editor-secondary'),pageLabel=el('span'),next=btn('Далее',()=>{page++;renderList();},'ng-editor-secondary');pages.append(prev,pageLabel,next);left.append(pages);
 const detailTitle=el('h2','','Выберите вопрос'),detailHint=el('p','ng-editor-muted','Нажмите на вопрос слева или добавьте новый.');
 right.append(detailTitle,detailHint);const form=el('form','ng-editor-form');form.hidden=true;form.noValidate=true;right.append(form);
 const fields=new Map<keyof Item,HTMLInputElement|HTMLTextAreaElement>();
 for(const f of fieldLabels){const label=el('label','ng-editor-field');label.append(el('span','',f.label));const input=f.type==='textarea'?el('textarea'):el('input');
  if(input instanceof HTMLInputElement){input.type=f.type==='number'?'number':'text';if(f.type==='number'){input.min='-1000000000';input.max='1000000000';input.step='1';input.inputMode='decimal';}}
  if(f.max)input.maxLength=f.max;if(f.placeholder)input.placeholder=f.placeholder;
  input.name=f.key;input.addEventListener('input',()=>{formDirty=true;refreshActions();});fields.set(f.key,input);label.append(input);form.append(label);
 }
 const formError=el('p','ng-editor-form-error');formError.setAttribute('role','alert');form.append(formError);
 const formActions=el('div','ng-editor-actions');const apply=btn('Применить к черновику',applyItem,'ng-editor-primary'),del=btn('Удалить вопрос',deleteItem,'ng-editor-danger'),cancel=btn('Отменить правку',()=>{if(editingNew){selected=-1;editingNew=false;formDirty=false;renderDetail();}else{formDirty=false;renderDetail();}},'ng-editor-secondary');
 formActions.append(apply,del,cancel);form.append(formActions);form.addEventListener('submit',e=>{e.preventDefault();applyItem();});
 grid.append(left,right);body.append(grid);container.replaceChildren(root);
 function say(text:string,error=false){if(disposed)return;status.textContent=text;status.classList.toggle('is-error',error);}
 function refreshActions(){save.disabled=busy||!pack||(!dirty&&!formDirty);imp.disabled=busy;exp.disabled=busy||!pack;close.disabled=busy;add.disabled=busy;apply.disabled=busy;del.disabled=busy||editingNew;cancel.disabled=busy;}
 function changed(){dirty=true;say('Есть несохранённые изменения.');refreshActions();}
 function canLeaveForm(){return !formDirty||confirm('Отменить текущую неприменённую правку?');}
 function filtered(){return (pack?.items||[]).map((item,i)=>({item,i})).filter(({item})=>!query||[item.question,item.category,item.id,String(item.answer)].some(x=>x.toLocaleLowerCase('ru').includes(query)));}
 function renderList(){const all=filtered(),count=Math.max(1,Math.ceil(all.length/PAGE));page=Math.min(page,count-1);items.replaceChildren();listCount.textContent=all.length===pack?.items.length?pack.items.length+' вопросов':all.length+' из '+(pack?.items.length||0)+' вопросов';
  for(const {item,i} of all.slice(page*PAGE,(page+1)*PAGE)){const li=el('li'),b=btn('',()=>{if(!canLeaveForm())return;selected=i;editingNew=false;formDirty=false;renderDetail();renderList();},'ng-editor-row');b.setAttribute('aria-pressed',String(i===selected&&!editingNew));b.append(el('span','ng-editor-row-question',item.question),el('span','ng-editor-row-meta',item.category+' · '+item.answer+' '+item.unit));li.append(b);items.append(li);}
  if(!all.length)items.append(el('li','ng-editor-muted','Ничего не найдено.'));
  prev.disabled=page===0;next.disabled=page>=count-1;pageLabel.textContent=(page+1)+' / '+count;
 }
 function fill(item:Item){for(const [k,input] of fields)input.value=String(item[k]);}
 function renderDetail(){const item=pack?.items[selected];form.hidden=!editingNew&&!item;detailHint.hidden=!form.hidden;detailTitle.textContent=editingNew?'Новый вопрос':item?'Правка вопроса':'Выберите вопрос';
  if(item&&!editingNew)fill(item);formError.textContent='';refreshActions();}
 function newItem(){if(!pack)return;editingNew=true;selected=-1;formDirty=false;renderDetail();let id='q-'+Date.now().toString(36);let suffix=1;while(pack.items.some(q=>q.id===id))id='q-'+Date.now().toString(36)+'-'+suffix++;fill({id,question:'',answer:0,unit:'',explanation:'',source:'',category:''});fields.get('question')?.focus();renderList();}
 function readForm():Item{const val=(k:keyof Item)=>fields.get(k)!.value.trim();
  const question=val('question'),num=val('answer'),unit=val('unit'),explanation=val('explanation'),source=val('source'),category=val('category'),id=val('id');
  if(!question||!unit||!explanation||!category||!id)throw Error('Заполните все обязательные поля.');
  if(!/^-?\d+$/u.test(num)||!Number.isSafeInteger(Number(num))||Math.abs(Number(num))>1e9)throw Error('Введите целое число от −1 000 000 000 до +1 000 000 000.');
  if(!/^[a-zA-Z0-9_-]+$/u.test(id))throw Error('ID: латинские буквы, цифры, дефис или подчёркивание.');
  if(pack?.items.some((q,i)=>i!==selected&&q.id===id))throw Error('Такой ID уже существует.');
  if(source){try{const u=new URL(source);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{throw Error('Источник должен быть корректной HTTPS-ссылкой.');}}
  return {id,question,answer:Number(num),unit,explanation,source,category};
 }
 function applyItem(){if(!pack||busy||form.hidden)return false;try{const item=readForm();if(editingNew){if(pack.items.length>=5000)throw Error('В наборе не больше 5000 вопросов.');pack.items.push(item);selected=pack.items.length-1;}else if(selected>=0)pack.items[selected]=item;
   editingNew=false;formDirty=false;formError.textContent='';changed();renderList();renderDetail();return true;
  }catch(e){formError.textContent=e instanceof Error?e.message:'Не удалось применить правку';return false;}}
 function deleteItem(){if(!pack||editingNew||selected<0||busy)return;if(!confirm('Удалить этот вопрос из черновика?'))return;pack.items.splice(selected,1);selected=-1;formDirty=false;changed();renderList();renderDetail();}
 function exportPack(){if(!pack||busy)return;if(formDirty&&!applyItem())return;const blob=new Blob([JSON.stringify(pack,null,2)+'\n'],{type:'application/json;charset=utf-8'});const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='na-glaz-pack.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function savePack(){if(!pack||busy)return;if(formDirty&&!applyItem())return;if(pack.items.length<4){say('В наборе должно быть минимум 4 вопроса.',true);return;}busy=true;refreshActions();say('Проверяем и сохраняем…');
  try{const saved=await api.save(clone(pack));if(disposed)return;pack=clone(saved);dirty=false;formDirty=false;title.value=pack.title;renderList();renderDetail();say('Сохранено: '+pack.items.length+' вопросов.');}
  catch(e){say('Не сохранено: '+(e instanceof Error?e.message:String(e)),true);}finally{busy=false;refreshActions();}}
 file.addEventListener('change',async()=>{const f=file.files?.[0];file.value='';if(!f||busy)return;if((dirty||formDirty)&&!confirm('Заменить текущий черновик импортом?'))return;
  try{if(f.size>8*1024*1024)throw Error('Файл больше 8 МБ.');const parsed:unknown=JSON.parse(await f.text());if(!partialPack(parsed))throw Error('Нужен JSON-набор «На глаз!» версии 1 с 4–5000 вопросами и всеми полями.');
   pack=clone(parsed);if(disposed)return;title.value=pack.title;selected=-1;editingNew=false;formDirty=false;query='';search.value='';page=0;dirty=true;renderList();renderDetail();say('Импорт: '+pack.items.length+' вопросов. Нажмите «Сохранить набор» для полной проверки.');refreshActions();
  }catch(e){say('Импорт отклонён: '+(e instanceof Error?e.message:String(e)),true);}});
 void api.load().then(p=>{if(disposed)return;pack=clone(p);title.value=pack.title;body.hidden=false;renderList();renderDetail();say('Набор загружен: '+pack.items.length+' вопросов.');refreshActions();}).catch(e=>{say('Не удалось загрузить: '+(e instanceof Error?e.message:String(e)),true);});
 refreshActions();return ()=>{disposed=true;root.remove();};
}
