"use strict";
const M=globalThis.MafiaV2,B=globalThis.MafiaBots;
const $=q=>document.querySelector(q),esc=x=>String(x??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const names=["Игрок 1","Игрок 2","Игрок 3","Игрок 4","Игрок 5","Игрок 6","Игрок 7","Игрок 8","Игрок 9","Игрок 10"];
const phaseNames={briefing:"Личное дело",night:"Ночь: выбрать маршрут",dawn:"Рассвет: факты",claim:"Зафиксировать показания",audit:"Выбрать алиби для проверки","audit-result":"Проверка",discussion:"Обсуждение",vote:"Голосование",verdict:"Вердикт",complete:"Развязка"};
let state=null, selected="p0",simNow=1000;
const size=$("#size");for(let n=4;n<=10;n++){const o=document.createElement("option");o.value=n;o.textContent=n;if(n===5)o.selected=true;size.append(o)}
function roster(n){return names.slice(0,n).map((name,i)=>({id:"p"+i,name,bot:true}))}
const title=(v,id)=>v.players.find(p=>p.id===id)?.name??"Нет адреса";
const place=(v,id)=>id===null?"Остался дома":esc(title(v,id));
const loc=(v,key,mode=v.mode)=>key===null?"Ни одного посещённого адреса":mode==="district"?v.districts[Number(key)]:title(v,key);
function reportLine(v,r){
 const addr=r.target===undefined?"":esc(title(v,r.target));
 if(r.kind==="count")return "Других визитов в "+esc(loc(v,r.scope))+": "+r.other+".";
 if(r.kind==="photo")return r.obscured?"Фигура осталась неразличимой.":"Заметили "+esc(title(v,r.id))+" в "+esc(loc(v,r.scope))+".";
 if(r.kind==="phone")return "Ваш точный адрес посетили "+r.ownCount+" раз.";
 if(r.kind==="mutual")return addr+(r.submitted?(r.reciprocal?" посещал ваш адрес.":" не посещал ваш адрес."):" не отправил маршрут.");
 if(r.kind==="exact-route")return addr+": "+(r.submitted?place(v,r.route):"маршрут не получен")+".";
 if(r.kind==="private-audit")return "Алиби "+addr+": "+(r.matches?"совпадает с журналом.":"противоречит журналу.");
 if(r.kind==="reporter")return r.obscured?"Личность лжеца неразличима.":"Посетитель "+esc(title(v,r.id))+" заявил другой маршрут.";
 if(r.kind==="map")return "Районы: "+r.districtCounts.map(x=>v.districts[x.district]+" "+x.count).join("; ")+".";
 if(r.kind==="protection")return "Защитили "+addr+".";
 return "Наблюдение записано.";
}
function publicFacts(v){
 if(!v.public)return "";
 const p=v.public,c=v.conflict;let h='<div class="facts"><h3>Подлинный отчёт</h3><p>'+
 (p.kind==="marker"?"На вступительной ночи подброшена улика.":p.kind==="missing"?esc(title(v,p.removed))+" не вышел на связь.":"Исчезновений нет.")+"</p><p><b>"+esc(loc(v,p.scope,p.mode))+"</b>: "+p.count+" посещений.</p>";
 if(p.incident!==null)h+="<p>Точный адрес события: "+esc(title(v,p.incident))+"; зарегистрированных визитов: "+p.incidentCount+".</p>";
 if(c){h+="<p><b>Сверка:</b> фактически "+c.actual+", заявили "+c.claimed+". Не подали показания: "+c.missing+". "+(c.kind==="over"?"Число заявлений больше факта, минимум одно неверно.":c.kind==="under"?"Заявлений меньше: кто-то умолчал, не ответил или солгал.":"Число совпало, но индивидуальные заявления всё ещё могут быть неверны.")+"</p>";
 if(c.incident&&v.mode==="district")h+="<p>Точный адрес события: было "+c.incident.actual+", заявили "+c.incident.claimed+".</p>"}
 return h+"</div>";
}
function statements(v){return v.claims.length?'<h3>Показания</h3><div class="claims">'+v.claims.map(x=>'<div class="claim"><b>'+esc(title(v,x.id))+'</b><p>'+ (x.submitted?place(v,x.target):x.declined?"Отказался от показаний":"Не ответил")+'</p></div>').join("")+'</div>':""}
function audit(v){const a=v.audit;if(!a)return "";return '<div class="record"><h3>Проверено: '+esc(title(v,a.id))+'</h3><p>Заявил: '+place(v,a.claim)+'</p><p>Журнал: '+(a.recorded?place(v,a.actual):"Маршрут не записан")+'</p><b>'+(a.matches===null?"Показание отсутствует":a.matches?"Совпадает":"Не совпадает")+'</b><p class="muted">Несовпадение не доказывает фракцию.</p></div>'}
function final(v){
 if(!v.winner)return "";
 return '<div class="facts"><h3>Победил '+(v.winner.team==="city"?"город":"синдикат")+'</h3><p>'+esc(v.winner.reason)+'</p></div><h3>Роли</h3><div class="claims">'+v.winner.roles.map(x=>'<div class="record"><b>'+esc(title(v,x.id))+'</b><p>'+esc(M.ROLES[x.role].name)+' · '+(x.team==="city"?"Город":"Синдикат")+'</p></div>').join("")+'</div><h3>Реконструкция</h3>'+v.reconstruction.map(c=>'<details><summary>Ночь '+c.day+'</summary><p>Цель: '+place(v,c.plannedTarget)+'; '+(c.saved?"защита сработала":"защита не остановила событие")+'. '+(c.removed?"Исчез: "+esc(title(v,c.removed)):"Без исчезновений")+'</p>'+c.visits.map(x=>'<p>'+esc(title(v,x.id))+' → '+(x.recorded?place(v,x.target)+(x.source==="default"?" (авто-маршрут)":""):"Маршрут не получен")+'</p>').join("")+'<p><b>Показания:</b></p>'+c.claims.map(x=>'<p>'+esc(title(v,x.id))+' → '+(x.submitted?place(v,x.target):"Не заявлено")+'</p>').join("")+(c.audit?'<p>Проверили '+esc(title(v,c.audit.id))+' — '+(c.audit.matches===null?"не заявил":c.audit.matches?"правда":"расхождение")+'</p>':"")+'</details>').join("");
}
function television(v){
 return '<div class="row"><b>День '+v.day+' · '+esc(phaseNames[v.phase])+'</b><span class="timer">'+(v.deadline===null?"":Math.ceil(Math.max(0,v.deadline-simNow)/1000)+" сек.")+'</span></div><p>'+esc(v.instruction)+'</p><p class="tag">Спокойные обычные ночи подряд: '+v.peaceful+'/2</p><div class="players">'+v.players.map(p=>'<div class="'+(p.alive?"":"out")+'">'+esc(p.name)+'<div class="tag">'+esc(v.districts[p.district])+'</div></div>').join("")+'</div>'+publicFacts(v)+statements(v)+audit(v)+(v.verdict?'<div class="record"><b>'+(v.verdict.removed?esc(title(v,v.verdict.removed))+" вне дела":"Никого не отстранили")+'</b>'+v.verdict.counts.map(x=>'<p>'+esc(title(v,x.id))+': '+x.count+'</p>').join("")+'</div>':"")+final(v);
}
function phone(v){
 const me=v.me,action=me.action;if(!me)return "";
 let h='';
 if(v.phase!=="night")h='<div class="private"><b>'+esc(me.roleName)+' · '+(me.team==="city"?"Город":"Синдикат")+'</b><p>'+esc(me.description)+'</p>'+(me.charges===null?"":"<p>Использований: "+me.charges+"</p>")+(me.allies.length?"<p>Союзники: "+me.allies.map(x=>esc(title(v,x))).join(", ")+"</p>":"")+'</div>';
 if(v.phase!=="night"){
  if(me.lastRoute)h+='<div class="record"><b>Ваш реальный маршрут</b><p>'+(me.lastRoute.recorded?place(v,me.lastRoute.target)+(me.lastRoute.source==="default"?" (авто-маршрут)":""):"Не отправлен")+'</p></div>';
  if(me.reports.length)h+='<div class="facts"><h3>Личные наблюдения</h3>'+[...me.reports].reverse().map(r=>'<p>Ночь '+r.day+': '+reportLine(v,r)+'</p>').join("")+'</div>';
 }
 if(!action)return h+'<p>Сейчас действий нет.</p>';
 if(action.done)return h+'<div class="night"><b>Ответ записан.</b><p>Ждём завершения этапа.</p></div>';
 if(action.action==="ready")return h+'<button data-ready>Готов</button>';
 let labels=[];
 for(const id of action.targets)labels.push('<label class="choice"><input type="radio" name="target" value="'+esc(id)+'" required><span>'+esc(title(v,id))+'<br><small>'+esc(v.districts[v.players.find(p=>p.id===id).district])+'</small></span></label>');
 if(action.allowPass)labels.push('<label class="choice"><input type="radio" name="target" value="__null__" required><span>'+(action.action==="claim"?"Остался дома":"Воздержаться")+'</span></label>');
 if(action.allowDecline)labels.push('<label class="choice"><input type="radio" name="target" value="__decline__" required><span>Отказаться от показаний</span></label>');
 if(action.action==="visit")h+='<p class="muted">Если не успеете, авто-маршрут: '+esc(title(v,action.defaultTarget))+'. Это правило симуляции, не отправленный вами выбор.</p>';
 return h+'<form id="action"><fieldset><legend>'+esc(v.instruction)+'</legend><div class="targets">'+labels.join("")+'</div></fieldset><button type="submit">Зафиксировать</button></form>';
}
function render(){
 const v=M.view(state);$("#tv").innerHTML=television(v);
 const list=$("#player");if(list.options.length!==state.players.length){list.replaceChildren();for(const p of v.players){const o=document.createElement("option");o.value=p.id;o.textContent=p.name;list.append(o)}selected=v.players[0].id;list.value=selected;}
 list.value=selected;
 $("#phone").innerHTML=phone(M.view(state,selected));
 try{localStorage.setItem("rubox-lab-v2",JSON.stringify({state,selected,simNow}))}catch{}
}
function commit(id,action,payload){const at=Math.max(simNow,state.startedAt+1);simNow=at;state=M.act(state,id,action,payload,at);}
function restart(){simNow=1000;selected="p0";state=M.init(roster(Number(size.value)),Number($("#seed").value),simNow,{mode:$("#mode").value});$("#player").replaceChildren();render()}
$("#restart").onclick=restart;$("#player").onchange=e=>{selected=e.target.value;render()};
$("#expire").onclick=()=>{if(state.deadline!==null){simNow=state.deadline;state=M.tick(state,simNow);render()}};
function bots(others){const phase=state.phaseId;for(const p of state.players){if(others&&p.id===selected)continue;const a=B.choose(M.view(state,p.id),$("#policy").value);if(a)commit(p.id,a.action,a.payload);if(state.phaseId!==phase)break}render()}
$("#bots").onclick=()=>bots(true);$("#allbots").onclick=()=>bots(false);
$("#phone").addEventListener("click",e=>{if(e.target.matches("[data-ready]")){try{commit(selected,"ready",{phaseId:state.phaseId});render()}catch(x){$("#error").textContent=x.message}}});
$("#phone").addEventListener("submit",e=>{if(e.target.id!=="action")return;e.preventDefault();const choice=e.target.querySelector("input[name=target]:checked");if(!choice)return;try{const a=M.view(state,selected).me.action;commit(selected,a.action,{phaseId:state.phaseId,target:choice.value.startsWith("__")?null:choice.value,decline:choice.value==="__decline__"});$("#error").textContent="";render()}catch(x){$("#error").textContent=x.message}});
try{const saved=JSON.parse(localStorage.getItem("rubox-lab-v2"));if(saved?.state?.schema===2){state=saved.state;simNow=saved.simNow;selected=saved.selected;size.value=state.players.length;$("#mode").value=state.mode;render()}else restart()}catch{restart()}
