import {formats,defaults} from "./data.js";
import {KINDS,normalize} from "./engine.js";
import {validateCatalog,loadCatalog,saveCatalog,clearCatalog,catalogFromPack,sampleCatalog,template,aiPrompt,CATALOG_LIMIT} from "./catalog.js";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const query=new URLSearchParams(location.search).get("kind"),kind=KINDS.includes(query)?query:"board";
document.body.dataset.kind=kind;
const DESCRIPTION={board:"Выберите темы и стоимость. В банке могут быть несколько вопросов одной темы и одной стоимости.",word:"Загадки и скрытые русские слова.",popular:"Вопросы с 3–6 ответами и условными игровыми весами. Не выдавайте веса за настоящие результаты опроса.",closest:"Вопросы с однозначным числовым ответом и единицей измерения.",quiz:"Вопросы с четырьмя вариантами ответа, один из них правильный."};
const title=formats[kind].name,PAGE=24;
let bank=null,selected=-1,page=0,dirty=false,formDirty=false,isNew=false,answerCount=3,saving=false;
$("game-tabs").innerHTML=KINDS.map(k=>'<a href="/classic-content.html?kind='+k+'" '+(k===kind?'aria-current="page"':'')+'>'+esc(formats[k].name)+'</a>').join("");
$("game-name").textContent=title;$("game-description").textContent=DESCRIPTION[kind];document.title=title+" · Редактор RuBox";
function status(t=""){ $("status").textContent=t }
function error(t=""){ $("bank-error").textContent=t }
function touch(){dirty=true;$("save-status").textContent="Есть несохранённые изменения"}
function resetFormError(){$("item-error").textContent=""}
function fallbackPack(){try{const old=JSON.parse(localStorage.getItem("rubox-classic-packs-v2")||"null"),entry=old?.libraries?.[kind]?.find(x=>x.id===old?.active?.[kind]);if(entry&&entry.id!=="base")return entry.pack;const v1=JSON.parse(localStorage.getItem("rubox-classic-packs-v1")||"{}");if(v1[kind])return v1[kind]}catch{}return defaults[kind]}
function num(name,label,value,min,max){return '<label>'+esc(label)+'<input type="number" step="1" min="'+min+'" max="'+max+'" required name="'+name+'" value="'+esc(value)+'"></label>'}
function line(name,label,value,max,placeholder=""){return '<label>'+esc(label)+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'" placeholder="'+esc(placeholder)+'" required></label>'}
function area(name,label,value,max){return '<label>'+esc(label)+'<textarea name="'+name+'" maxlength="'+max+'" rows="3" required>'+esc(value)+'</textarea></label>'}
function optional(name,label,value,max){return '<label>'+esc(label)+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'"></label>'}
function blank(){return kind==="board"?{category:"",points:100,question:"",answer:"",type:"normal",aliases:[]}:kind==="word"?{question:"",answer:""}:kind==="popular"?{question:"",answers:Array.from({length:3},()=>({text:"",points:10,aliases:""}))}:kind==="closest"?{question:"",answer:"",unit:""}:{question:"",options:["","","",""],correct:0}}
function settingsUI(){
 $("bank-title").value=bank.title;
 $("sample-settings").innerHTML=kind==="board"?
 num("categoryCount","Категорий",bank.settings.categoryCount,2,6)+num("rows","Вопросов на тему",bank.settings.rows,1,6):
 num("count","Раундов",bank.settings.count,1,40);
 $("sample-settings").querySelectorAll("input").forEach(i=>i.addEventListener("input",()=>{touch();if(i.validity.valid)bank.settings[i.name]=Number(i.value);showSample()}));
}
function showSample(){
 $("bank-count").textContent=bank.items.length.toLocaleString("ru-RU");
 try{const p=sampleCatalog(kind,bank,{seed:"preview"});$("sample-note").textContent=kind==="board"?"Случайное табло: "+p.categories.length+" тем × "+p.categories[0].questions.length+" вопросов.":"Случайная партия: "+p.items.length+" заданий без повторов."}
 catch(e){$("sample-note").textContent=e.message}
}
function filtered(){const q=$("search").value.trim().toLowerCase();return bank.items.map((v,i)=>({v,i})).filter(({v})=>!q||JSON.stringify(v).toLowerCase().includes(q))}
function drawList(){const all=filtered(),pages=Math.max(1,Math.ceil(all.length/PAGE));page=Math.max(0,Math.min(pages-1,page));
 $("list-count").textContent=all.length.toLocaleString("ru-RU")+" из "+bank.items.length.toLocaleString("ru-RU");
 $("items").innerHTML=all.slice(page*PAGE,(page+1)*PAGE).map(({v,i})=>'<li><button type="button" class="'+(i===selected&&!isNew?"selected":"")+'" data-index="'+i+'" title="'+esc(v.question)+'" aria-current="'+(i===selected&&!isNew?'true':'false')+'"><span>'+(i+1)+'</span><strong>'+esc((kind==="board"?v.category+" · "+v.points+" | ":"")+v.question)+'</strong></button></li>').join("")||'<li class="muted">Ничего не найдено</li>';
 $("page").textContent=(page+1)+" / "+pages;$("prev").disabled=page===0;$("next").disabled=page+1>=pages;
}
function readForm(){const f=new FormData($("item-form")),s=k=>String(f.get(k)??""),question=s("question");
 if(kind==="board")return {question,category:s("category"),points:Number(s("points")),answer:s("answer"),type:s("type")||"normal",aliases:s("aliases").split(",").map(a=>a.trim()).filter(Boolean),...(s("type")==="cat"&&s("catCategory").trim()?{catCategory:s("catCategory")}:{})};
 if(kind==="word")return {question,answer:s("answer")};
 if(kind==="popular")return {question,answers:Array.from({length:answerCount},(_,i)=>({text:s("answer"+i),points:Number(s("points"+i)),aliases:s("aliases"+i)}))};
 if(kind==="closest"){const raw=s("answer").trim().replace(",",".");return {question,answer:/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw)?Number(raw):"",unit:s("unit")}}
 return {question,options:Array.from({length:4},(_,i)=>s("option"+i)),correct:Number(s("correct"))};
}
function drawForm(item=null){formDirty=false;resetFormError();
 $("item-form").hidden=!item;$("delete").hidden=!item||isNew;
 $("item-heading").textContent=!item?"Выберите задание":isNew?"Новое задание":"Изменить задание";
 $("item-number").textContent=item&&!isNew?"ЗАДАНИЕ "+(selected+1):"ЗАДАНИЕ";
 if(!item){$("item-fields").innerHTML="";return}
 let h=area("question",kind==="word"?"Загадка":"Вопрос",item.question,240);
 if(kind==="board")h+='<div class="fields-inline">'+line("category","Тема",item.category,32)+num("points","Стоимость",item.points,1,10000)+'</div>'+area("answer","Правильный ответ",item.answer,280)+ '<div class="fields-inline"><label>Тип вопроса<select name="type">'+["normal","cat","auction"].map((t,i)=>'<option value="'+t+'" '+((item.type||"normal")===t?"selected":"")+'>'+["Обычный","Кот в мешке","Аукцион"][i]+'</option>').join("")+'</select></label>'+optional("catCategory","Скрытая тема (для кота)",item.catCategory||"",32)+'</div>'+optional("aliases","Другие правильные варианты через запятую",(item.aliases||[]).join(", "),500);
 if(kind==="word")h+=line("answer","Загаданное слово",item.answer,24,"ВАРЕЖКИ")+'<p class="hint">Русские буквы, дефис или пробел. До 24 символов.</p>';
 if(kind==="popular"){answerCount=item.answers.length;h+=num("answerCount","Число вариантов",answerCount,3,6)+'<p class="hint">Синонимы через запятую. Очки — условные веса, а не проценты реального опроса.</p>'+item.answers.map((a,i)=>'<div class="answer-row">'+line("answer"+i,"Ответ "+(i+1),a.text,42)+num("points"+i,"Очки",a.points,1,1000)+optional("aliases"+i,"Синонимы",a.aliases,160)+'</div>').join("")}
 if(kind==="closest")h+='<div class="fields-inline"><label>Правильное число<input type="text" inputmode="decimal" name="answer" required value="'+esc(item.answer)+'"></label>'+optional("unit","Единица измерения",item.unit,18)+'</div><p class="hint">Число от −1 трлн до 1 трлн. Можно указать десятичное значение.</p>';
 if(kind==="quiz")h+='<p class="hint">Отметьте кружком единственный правильный вариант.</p>'+item.options.map((o,i)=>'<div class="options-row"><label><input type="radio" name="correct" value="'+i+'" '+(i===item.correct?"checked":"")+' required aria-label="Правильный вариант '+(i+1)+'">'+(i+1)+'</label>'+line("option"+i,"Вариант "+(i+1),o,80)+'</div>').join("");
 $("item-fields").innerHTML=h;
}
function selectItem(i){if(formDirty&&!confirm("Изменения текущего задания не применены. Перейти без сохранения?"))return;isNew=false;selected=i;drawForm(bank.items[i]??null);drawList()}
function addItem(){if(bank.items.length>=CATALOG_LIMIT){error("Лимит банка: "+CATALOG_LIMIT+" заданий.");return}if(formDirty&&!confirm("Изменения текущего задания не применены. Создать другое?"))return;selected=-1;isNew=true;drawForm(blank());formDirty=true;$("item-fields").querySelector("textarea")?.focus();drawList()}
function applyForm(){
 if($("item-form").hidden)return true;
 if(!$("item-form").reportValidity())return false;
 try{const v=readForm(),items=bank.items.slice();if(isNew)items.push(v);else items[selected]=v;
  const c=validateCatalog(kind,{...bank,items});bank=c;selected=isNew?bank.items.length-1:selected;isNew=false;touch();formDirty=false;drawForm(bank.items[selected]);$("search").value="";page=Math.floor(selected/PAGE);drawList();showSample();error("");status("Задание применено. Сохраните банк, чтобы использовать его в игре.");return true;
 }catch(e){$("item-error").textContent=e.message;return false}
}
function dump(filename,obj){const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function current(){if(formDirty&&!applyForm())return null;try{for(const n of $("sample-settings").querySelectorAll("input"))if(!n.reportValidity())return null;bank.title=$("bank-title").value;return validateCatalog(kind,bank)}catch(e){error(e.message);return null}}
function init(c){bank=c;dirty=false;formDirty=false;isNew=false;selected=bank.items.length?0:-1;page=0;$("search").value="";settingsUI();drawList();drawForm(bank.items[selected]??null);showSample();$("save-status").textContent="Банк не изменён";error("")}
$("search").addEventListener("input",()=>{page=0;drawList()});
$("prev").onclick=()=>{page--;drawList()};$("next").onclick=()=>{page++;drawList()};
$("items").addEventListener("click",e=>{const b=e.target.closest("[data-index]");if(b)selectItem(Number(b.dataset.index))});
$("new").onclick=addItem;
$("bank-title").addEventListener("input",()=>{bank.title=$("bank-title").value;touch()});
$("item-form").addEventListener("input",e=>{
 formDirty=true;
 if(e.target.name==="answerCount"&&e.target.validity.valid){const n=Number(e.target.value),v=readForm();v.answers=v.answers.slice(0,n);while(v.answers.length<n)v.answers.push({text:"",points:10,aliases:""});drawForm(v);formDirty=true}
});
$("item-form").addEventListener("submit",e=>{e.preventDefault();applyForm()});
$("delete").onclick=()=>{if(!confirm("Удалить выбранное задание из банка?"))return;bank.items.splice(selected,1);touch();formDirty=false;selected=Math.min(selected,bank.items.length-1);drawForm(bank.items[selected]??null);drawList();showSample()};
$("import-button").onclick=()=>$("import-file").click();
$("import-file").onchange=async()=>{const f=$("import-file").files[0];$("import-file").value="";if(!f)return;
 try{if(f.size>25*1024*1024)throw Error("Файл слишком большой (максимум 25 МБ).");let j;try{j=JSON.parse(await f.text())}catch{throw Error("Не удалось прочитать JSON. Проверьте формат файла.")}
  const c=validateCatalog(kind,j);if((dirty||formDirty)&&!confirm("Заменить текущий черновик импортом?"))return;init(c);touch();status("Импортировано "+c.items.length.toLocaleString("ru-RU")+" заданий. Проверьте количество раундов и сохраните банк.");
 }catch(e){error(e.message)}
};
$("export").onclick=()=>{const c=current();if(c){dump("rubox-"+kind+"-bank.json",c);status("JSON подготовлен к скачиванию.")}};
$("template").onclick=()=>dump("rubox-"+kind+"-template.json",template(kind));
$("ai").onclick=()=>{$("prompt-text").value=aiPrompt(kind);$("prompt-status").textContent="";$("prompt-dialog").showModal()};
$("copy-prompt").onclick=async()=>{try{await navigator.clipboard.writeText($("prompt-text").value);$("prompt-status").textContent="Скопировано"}catch{$("prompt-text").focus();$("prompt-text").select();$("prompt-status").textContent="Выделено. Нажмите Ctrl+C или «Копировать»."}};
$("save").onclick=async()=>{if(saving)return;const c=current();if(!c)return;
 try{sampleCatalog(kind,c,{seed:"validation"});saving=true;$("save").disabled=true;
  const saved=await saveCatalog(kind,c);init(saved);$("save-status").textContent="Банк активен";status("Сохранено "+saved.items.length.toLocaleString("ru-RU")+" заданий. В следующей партии они будут выбраны случайно.");
 }catch(e){error(e.message)}finally{saving=false;$("save").disabled=false}
};
$("deactivate").onclick=async()=>{if(!confirm("Отключить этот банк и вернуться к прежнему набору? Сохраните экспорт, если хотите использовать его позже."))return;
 try{await clearCatalog(kind);init(catalogFromPack(kind,fallbackPack()));status("В игре снова используется прежний набор.")}catch(e){error(e.message)}};
window.addEventListener("beforeunload",e=>{if(dirty||formDirty){e.preventDefault();e.returnValue=""}});
async function boot(){try{const c=await loadCatalog(kind);init(c??catalogFromPack(kind,fallbackPack()));if(c)$("save-status").textContent="Банк активен"}catch(e){init(catalogFromPack(kind,defaults[kind]));error("Не удалось загрузить сохранённый банк: "+e.message)}}
boot();
