import {esc,scores} from "./games/common.js";
import * as spoil from "./games/spoil.js";
import * as year from "./games/year.js";
import * as wave from "./games/wave.js";
const modules={spoil,year,wave};const root=document.querySelector("#app"),phone=location.pathname==="/play";
let token=phone?localStorage.getItem("rubox-token")||"":"",state=null,network=null,networkIndex=0,lastKey="",busy=false,connected=true;
const search=new URLSearchParams(location.search);
const headers=()=>({"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})});
function selectedURL(){return network?.urls[networkIndex]||""}
function brand(){return '<div class="brand"><img src="/assets/shursh.webp" alt="" width="42" height="42"><b>RuBox</b></div>'}
function actionButton(action,label,extra="",cls="primary"){return `<button class="${cls}" data-action="${action}" ${extra}>${esc(label)}</button>`}
const needsNext=s=>["instructions","reveal","final"].includes(s.phase);
function final(s){const p=s.players.find(x=>x.id===s.winner);return `<section class="scene final-stage"><div class="eyebrow">Победитель вечера</div><h1>${esc(p?.name||"")}</h1><p>${p?.score??0} очков</p><div class="podium">${s.ranking.map((id,i)=>{const a=s.players.find(p=>p.id===id);return `<div><b>${i+1}.</b> ${esc(a.name)} <strong>${a.score}</strong></div>`}).join("")}</div><p class="scene-note">При равном счёте побеждает игрок, который подключился раньше.</p></section>`}
function tvLobby(s){
 const url=selectedURL(),ip=url?new URL(url).hostname:"127.0.0.1";
 return `<section class="lobby brand-lobby">
 <header class="menu-masthead"><div class="menu-wordmark" aria-label="RuBox">RuBox<span>.</span></div><p>Домашняя<br>игровая студия</p></header>
 <div class="lobby-grid menu-deck">
  <div class="join-side mascot-side">
    <img class="mascot" src="/assets/shursh.webp" alt="Шурш, маскот RuBox">
    <div class="connect"><div class="qrcode">${url?`<img src="/api/qr?ip=${esc(ip)}" alt="QR подключения телефона" width="160" height="160">`:"Подготовка адреса"}</div><div class="connect-copy"><h2>Подключайся!</h2><p>Сканируй QR на телефоне.</p><code>${esc(s.code)}</code><a href="${esc(url)}">${esc(url||"Определяем адрес…")}</a>${network?.urls.length>1?actionButton("network","Другой адрес","","secondary"):""}</div></div>
  </div>
  <div class="library poster-library"><h2>Выбери игру</h2><div class="poster-deck">${s.games.map(g=>`<article class="cover poster ${g.theme}"><div class="poster-face"><img src="/assets/${g.id}-cover.webp" alt="" class="poster-art"><div class="poster-fallback" aria-hidden="true">${esc(g.name)}</div></div><div class="poster-detail"><h3>${esc(g.name)}</h3><span>${g.min}–${g.max} игрока · ${g.minutes} мин</span></div></article>`).join("")}</div><p class="menu-caption">Первый подключившийся выбирает игру на своём телефоне.</p></div>
 </div>
 <div class="lobby-floor">${scores(s)}<p>${s.players.length?"Игроки в сборе? Начинаем с телефона ведущего.":"Компьютер и телефоны должны быть в одной сети Wi-Fi."}</p></div>
 </section>`;
}
function hostControls(s){if(!s.me?.host)return"";let content="";if(s.phase==="lobby")content=`<h2>Управление комнатой</h2>${s.players.length<8?actionButton("bot","Добавить бота","","secondary"):""}<p class="muted">Выбери игру:</p>${s.games.map(g=>actionButton("start",g.name,`data-game="${g.id}" ${s.players.length<g.min?'disabled title="Мало игроков"':""}`)).join("")}`;else if(needsNext(s))content=actionButton("advance",s.phase==="instructions"?"Начать раунд":s.phase==="reveal"?"Далее":"В главное меню");else content="<p>Управление: ждём завершения задания.</p>";return `<aside class="host-controls">${content}</aside>`}
function phoneLobby(s){return `<h1>Комната ${esc(s.code)}</h1><p class="muted">Выбери игру на телефоне ведущего.</p><div class="phone-players">${s.players.map(p=>`<div><b>${esc(p.name)}</b><span>${p.host?"Ведущий":p.bot?"Бот":"Игрок"}</span>${p.bot&&s.me.host?actionButton("removeBot","Убрать",`data-id="${p.id}"`,"secondary"):""}</div>`).join("")}</div>`}
function joinView(s){return `<section class="join-phone">${brand()}<h1>Заходи!</h1><p>Комната <b>${esc(s.code)}</b></p>${search.get("room")&&search.get("room")!==s.code?'<p class="notice">Код в ссылке устарел. Проверь новый код на телевизоре.</p>':""}<form data-act="join"><label>Имя<input name="name" maxlength="24" autocomplete="nickname" required placeholder="Как тебя зовут?"></label><button class="primary" type="submit">Войти в игру</button></form></section>`}
function render(force=false){
 if(!state)return;const s=state;
 // Do not tear down phone forms on other players' submissions. Preserve text/focus.
 const key=phone?(!s.me?"join:"+s.code:s.phase==="lobby"?"lobby:"+s.rev:[s.phaseId,s.done].join(":")):[s.rev,networkIndex,!!network].join(":");
 if(!force&&key===lastKey)return;lastKey=key;
 document.body.className=(phone?"phone":"tv")+" theme-"+(s.game?.theme||"home");
 if(!phone){root.innerHTML=s.phase==="lobby"?tvLobby(s):`<div class="tv-shell"><header>${brand()}<div>${esc(s.game.name)} · Раунд ${Math.min(s.roundIndex,s.rounds)}/${s.rounds}</div></header>${s.phase==="final"?final(s):modules[s.game.id].tv(s)}${scores(s)}<div class="host-hint">${needsNext(s)?"Ведущий нажимает «Далее» на телефоне":""}</div></div>`;root.querySelectorAll(".poster-art").forEach(img=>{const failed=()=>img.closest(".poster-face")?.classList.add("asset-missing");img.addEventListener("error",failed,{once:true});if(img.complete&&!img.naturalWidth)failed()});return}
 if(!s.me){root.innerHTML=joinView(s)+'<p class="error" role="alert"></p>';return}
 root.innerHTML=`<div class="phone-shell"><header>${brand()}<span>${esc(s.me.name)}</span></header><section class="phone-scene">${s.phase==="lobby"?phoneLobby(s):s.phase==="final"?final(s):modules[s.game.id].phone(s)}</section><p role="alert" class="error"></p>${hostControls(s)}<div class="phone-footer">RuBox · ${esc(s.code)}</div></div>`;
}
function showError(message){const el=root.querySelector(".error");if(el)el.textContent=message;else console.warn(message)}
async function call(data){if(busy)return;busy=true;const btns=[...root.querySelectorAll("button:not(:disabled)")];btns.forEach(b=>b.disabled=true);try{const res=await fetch("/api/action",{method:"POST",headers:headers(),body:JSON.stringify(data)});const v=await res.json();if(!res.ok)throw Error(v.error||"Ошибка подключения");if(v.token){token=v.token;localStorage.setItem("rubox-token",token);state=v.state}else state=v;render(true)}catch(e){showError(e.message)}finally{busy=false;btns.forEach(b=>{if(b.isConnected)b.disabled=false})}}
root.addEventListener("submit",e=>{e.preventDefault();const f=e.target,d=new FormData(f);if(f.dataset.act==="join")call({action:"join",code:state.code,name:d.get("name")});else call({action:"submit",phaseId:state.phaseId,value:f.dataset.act==="words"?d.getAll("word"):d.get("value")})});
root.addEventListener("click",e=>{let b=e.target.closest("button");if(!b)return;if(b.dataset.vote)return call({action:"vote",key:b.dataset.vote,phaseId:state.phaseId});let a=b.dataset.action;if(!a)return;if(a==="network"){networkIndex=(networkIndex+1)%network.urls.length;render();return}call({action:a,id:b.dataset.id,gameId:b.dataset.game,phaseId:state.phaseId})});
let polling=false;let clockOffset=0;
async function poll(){if(polling)return;polling=true;try{const r=await fetch("/api/state",{headers:headers(),cache:"no-store"});const fresh=await r.json();if(state&&fresh.rev<state.rev)return;if(state&&token&&!fresh.me){token="";localStorage.removeItem("rubox-token")}clockOffset=fresh.serverNow-Date.now();state=fresh;connected=true;render();}catch(e){connected=false}finally{polling=false}}
async function loadNetwork(){try{const r=await fetch("/api/network");network=await r.json();render()}catch{}}
setInterval(()=>{let el=document.querySelector("#countdown");if(el&&state?.deadline){let n=Math.max(0,Math.ceil((state.deadline-Date.now()-clockOffset)/1000));el.textContent=n+" сек."}document.body.classList.toggle("offline",!connected)},200);
await poll();if(!phone)loadNetwork();setInterval(poll,500);
if(phone&&window.isSecureContext&&"serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
