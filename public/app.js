import {mount as mountWordRemix} from "./games/word-remix/integration.js";
import {esc,scores} from "./games/common.js";
import * as spoil from "./games/spoil.js";
import * as year from "./games/year.js";
import * as wave from "./games/wave.js";
import {tieTV,tiePhone} from "./games/tiebreak.js";
import {Narration} from "./narration.js";
import {WordRemixSound} from "./games/word-remix/sound.js";
import {MenuSound} from "./games/menu-sound.js";
import {identity,gameHeader,gameScores} from "./games/chrome.js";
const modules={spoil,year,wave};const root=document.querySelector("#app"),phone=location.pathname==="/play";
let token=phone?localStorage.getItem("rubox-token")||"":"",state=null,network=null,networkIndex=0,lastKey="",lastTVPhase="",busy=false,connected=true;
const search=new URLSearchParams(location.search);let wordRemix=null;
const narration=phone?null:new Narration({onClip:(audio,part,manifest)=>window.wordRemixPlayVoice?.(audio,manifest.mouthCues?.[part.id||part.file]??[]),onStatus:()=>{const el=document.querySelector(".sound-toggle");if(el){el.textContent=soundText();el.setAttribute("aria-pressed",String(narration.enabled));el.disabled=narration.available===false}}});
const wordSound=phone?null:new WordRemixSound(),menuSound=phone?null:new MenuSound();
if(narration){const saved=localStorage.getItem("rubox-volume");if(saved!==null&&Number.isFinite(Number(saved)))narration.setVolume(Number(saved));narration.init();}
function soundText(){if(narration.available===false)return "Голос не установлен";const label=state&&identity(state)?.sound;if(!label)return narration.enabled?"Звук включён":"Включить звук";return label+(narration.enabled?": вкл.":": выкл.");}
function soundPanel(){return `<div class="sound-panel"><button class="secondary sound-toggle" data-action="sound" aria-pressed="${narration.enabled}" ${narration.available===false?"disabled":""}>${soundText()}</button><label>Громкость<input aria-label="Громкость ведущего" type="range" min="0" max="100" value="${Math.round(narration.volume*100)}" data-volume></label></div>`}

const headers=()=>({"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})});
function selectedURL(){return network?.urls[networkIndex]||""}
function brand(){return '<div class="brand"><img src="/assets/shursh.webp" alt="" width="42" height="42"><b>RuBox</b></div>'}
function actionButton(action,label,extra="",cls="primary"){return `<button class="${cls}" data-action="${action}" ${extra}>${esc(label)}</button>`}
const needsNext=s=>["instructions","reveal","tie-reveal","final"].includes(s.phase);
function gameScene(s){
 const id=s.game.id;
 const scene=s.phase==="final"?final(s):s.phase.startsWith("tie-")?tieTV(s):modules[id].tv(s);
 return `<div class="game-stage-layout v-${id} phase-${s.phase}"><img class="stage-image" src="/assets/${id}-stage.webp" alt=""><aside class="stage-poster" aria-hidden="true"><img src="/assets/${id}-cover.webp" alt=""><b>${esc(s.game.host)}</b></aside>${scene}</div>`;
}
function final(s){const p=s.players.find(x=>x.id===s.winner);return `<section class="scene final-stage"><div class="eyebrow" aria-label="Победитель">${identity(s).winner}</div><h1>${esc(p?.name||"")}</h1><p>${p?.score??0} очков</p><div class="podium">${s.ranking.map((id,i)=>{const a=s.players.find(p=>p.id===id);return `<div><b>${i+1}.</b> ${esc(a.name)} <strong>${a.score}</strong></div>`}).join("")}</div><p class="scene-note">${s.drawUsed?"Победитель выбран заранее зафиксированным жребием после трёх ничьих. Номер фиксации: "+esc(s.drawCommitment?.slice(0,12)):"Победитель определён результатами игры"+(s.tie?" и тай-брейка.":".")}</p></section>`}
function tvLobby(s){
 const url=selectedURL(),ip=url?new URL(url).hostname:"";
 return `<section class="lobby brand-lobby">
 <header class="menu-masthead"><div class="menu-wordmark" aria-label="RuBox">RuBox<span>.</span></div><p>Домашняя<br>игровая студия</p>${soundPanel()}</header>
 <div class="lobby-grid menu-deck">
  <div class="join-side mascot-side">
    <img class="mascot" src="/assets/shursh.webp" alt="Шурш, маскот RuBox">
    <div class="connect"><div class="qrcode ${url?'':'network-empty'}">${url?`<img src="/api/qr?ip=${esc(ip)}" alt="QR подключения телефона" width="160" height="160">`:`<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M4 12a18 18 0 0 1 24 0M9 17a11 11 0 0 1 14 0m-9 5a4 4 0 0 1 4 0M4 4l24 24"/><circle cx="16" cy="26" r="1"/></svg><span>Нет сети</span>`}</div><div class="connect-copy"><h2>${url?"Подключайся!":"Нет локальной сети"}</h2><p>${url?"Сканируй QR на телефоне.":"Подключи ПК и телефоны к одной сети Wi-Fi."}</p><code>${esc(s.code)}</code>${url?`<a href="${esc(url)}">${esc(url)}</a>`:''}${network?.urls.length>1?actionButton("network","Другой адрес","","secondary"):""}${actionButton("refreshNetwork","Обновить адрес","","secondary")}</div></div>
  </div>
  <div class="library poster-library"><a class="classic-entry" href="/classic.html"><span class="classic-entry-icon" aria-hidden="true">▦</span><span><b>Классические телеигры</b><small>5 игр · телефоны или ПК</small></span><strong aria-hidden="true">→</strong></a><h2>Выбери игру</h2><div class="poster-deck">${s.games.map(g=>`<article class="cover poster ${g.theme}"><div class="poster-face"><img src="${g.id==='word-remix'?'/assets/word-remix/cartoon/poster.svg':'/assets/'+g.id+'-cover.webp'}" alt="" class="poster-art"><div class="poster-fallback" aria-hidden="true">${esc(g.name)}</div></div><div class="poster-detail"><h3>${esc(g.name)}</h3><span>${g.min}–${g.max} игроков · ${g.minutes} мин</span></div></article>`).join("")}</div></div>
 </div>
 <div class="lobby-floor">${scores(s)}<p>${s.players.length?"Выберите игру на телефоне ведущего.":"Одна сеть Wi-Fi. Первый подключившийся выбирает игру на телефоне."}</p></div>
 </section>`;
}
function hostControls(s){if(!s.me?.host)return"";let content="";if(s.phase==="lobby")content=`<h2>Выбрать игру</h2><p class="muted">${s.players.length<4?`Нужно ещё ${4-s.players.length} ${4-s.players.length===1?'игрок':'игрока'}. Можно добавить ботов.`:`Готовы ${s.players.length} из ${s.maxPlayers} участников.`}</p>${s.players.length<s.maxPlayers?actionButton("bot","Добавить бота","","secondary host-add-bot"):""}<div class="host-game-choices">${s.games.map(g=>`<button class="host-game-choice" data-action="start" data-game="${g.id}" aria-label="${esc(g.name)}" ${s.players.length<g.min||s.players.length>g.max?'disabled title="Нужно от 4 до 10 игроков"':''}><img src="${g.id==='word-remix'?'/assets/word-remix/cartoon/poster.svg':'/assets/'+g.id+'-cover.webp'}" alt=""><span><b>${esc(g.name)}</b><small>${g.min}–${g.max} игроков · ${g.minutes} мин</small></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>`).join("")}</div>`;else if(needsNext(s))content=actionButton("advance",s.phase==="instructions"?"Начать раунд":["reveal","tie-reveal"].includes(s.phase)?"Далее":"В главное меню");else content="<p>Управление: ждём завершения задания.</p>";if(s.phase!=="lobby"&&s.phase!=="final")content+=actionButton("returnLobby","Выйти из игры","","secondary");return `<aside class="host-controls">${content}</aside>`}
function phoneLobby(s){return `<h1>Комната ${esc(s.code)}</h1><p class="muted">Выбери игру на телефоне ведущего.</p><div class="phone-players">${s.players.map(p=>`<div><b>${esc(p.name)}</b><span>${p.host?"Ведущий":p.bot?"Бот":"Игрок"}</span>${p.bot&&s.me.host?actionButton("removeBot","Убрать",`data-id="${p.id}"`,"secondary"):""}</div>`).join("")}</div>`}
function joinView(s){return `<section class="join-phone">${brand()}<h1>Заходи!</h1><p>Комната <b>${esc(s.code)}</b></p>${search.get("room")&&search.get("room")!==s.code?'<p class="notice">Код в ссылке устарел. Проверь новый код на телевизоре.</p>':""}<form data-act="join"><label>Имя<input name="name" maxlength="24" autocomplete="nickname" required placeholder="Как тебя зовут?"></label><button class="primary" type="submit">Войти в игру</button></form></section>`}
function render(force=false){
 if(!state)return;const s=state;menuSound?.transition(s);
 if(s.game?.id==="word-remix"&&s.wordRemix&&(!phone||s.me)){
  document.body.className=(phone?"phone":"tv")+" theme-word-remix";
  if(!wordRemix){const poster=!phone&&root.querySelector(".poster.word-remix .poster-face"),posterRect=poster?.getBoundingClientRect?.();wordRemix=mountWordRemix(root,phone,async(action,payload,phaseId)=>{
   const res=await fetch("/api/action",{method:"POST",headers:headers(),body:JSON.stringify({action:"submit",phaseId,value:{action,payload}})}),v=await res.json();if(!res.ok)throw Error(v.error||"Ошибка связи");if(!state||v.rev>=state.rev){state=v;render();}
  },action=>{call({action,phaseId:state.phaseId});});
   if(!phone&&posterRect&&!matchMedia("(prefers-reduced-motion: reduce)").matches){const el=document.createElement("img");el.className="wr-poster-transition";el.src="/assets/word-remix/cartoon/poster.svg";el.alt="";root.append(el);const b=posterRect,sy=Math.min(innerHeight*.84/b.height,2.4),cx=(innerWidth-b.width)/2,cy=(innerHeight-b.height)/2;const a=el.animate([{opacity:1,transform:`translate(${b.left}px,${b.top}px) scale(${b.width/720},${b.height/1080}) rotate(-1deg)`},{opacity:1,transform:`translate(${cx-b.width*(sy-1)/2}px,${cy-b.height*(sy-1)/2}px) scale(${b.width*sy/720},${b.height*sy/1080}) rotate(1deg)`,offset:.52},{opacity:0,transform:`translate(${cx-b.width*(sy-1)/2}px,${cy-b.height*(sy-1)/2}px) scale(${b.width*sy/720},${b.height*sy/1080})`,offset:1}],{duration:680,easing:"cubic-bezier(.2,.8,.2,1)"});const cleanup=()=>{clearTimeout(safety);el.remove()};const safety=setTimeout(cleanup,1000);a.finished.catch(()=>{}).finally(cleanup);}
   if(!phone)root.insertAdjacentHTML("beforeend",`<details class="wr-audio-controls"><summary title="Настройки звука" aria-label="Настройки звука"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></svg></summary>${soundPanel()}</details>`);
  }
  wordRemix.update(s.wordRemix);if(narration){narration.transition(s);wordSound.transition(s);};return;
 }
 if(wordRemix){wordRemix.destroy();wordRemix=null;lastKey="";}if(narration){narration.transition(s);wordSound.transition(s);};
 // Do not tear down phone forms on other players' submissions. Preserve text/focus.
 const key=phone?(!s.me?"join:"+s.code:s.phase==="lobby"?"lobby:"+s.rev:[s.phaseId,s.done,s.tie?.done].join(":")):[s.rev,networkIndex,!!network].join(":");
 if(!force&&key===lastKey)return;lastKey=key;
 document.body.className=(phone?"phone":"tv")+" theme-"+(s.game?.theme||"home");
 if(!phone){root.classList.toggle("phase-stable",lastTVPhase===s.phaseId);lastTVPhase=s.phaseId;root.innerHTML=s.phase==="lobby"?tvLobby(s):`<div class="tv-shell">${gameHeader(s,{sound:soundPanel()})}${gameScene(s)}${gameScores(s)}<div class="host-hint">${needsNext(s)?"Ведущий нажимает «Далее» на телефоне":""}</div></div>`;root.querySelectorAll(".stage-image").forEach(img=>{const loaded=()=>img.closest(".game-stage-layout")?.classList.add("art-ready");const failed=()=>img.closest(".game-stage-layout")?.classList.remove("art-ready");img.addEventListener("load",loaded,{once:true});img.addEventListener("error",failed,{once:true});if(img.complete&&img.naturalWidth)loaded();else if(img.complete)failed()});root.querySelectorAll(".poster-art").forEach(img=>{const failed=()=>img.closest(".poster-face")?.classList.add("asset-missing");img.addEventListener("error",failed,{once:true});if(img.complete&&!img.naturalWidth)failed()});return}
 if(!s.me){root.innerHTML=joinView(s)+'<p class="error" role="alert"></p>';return}
 root.innerHTML=`<div class="phone-shell">${s.phase==="lobby"?`<header>${brand()}<span>${esc(s.me.name)}</span></header>`:gameHeader(s,{phone:true})}<section class="phone-scene">${s.phase==="lobby"?phoneLobby(s):s.phase==="final"?final(s):s.phase.startsWith("tie-")?tiePhone(s):modules[s.game.id].phone(s)}</section><p role="alert" class="error"></p>${hostControls(s)}${s.phase==="lobby"?`<div class="phone-footer">RuBox · ${esc(s.code)}</div>`:""}</div>`;
}
function showError(message){const el=root.querySelector(".error");if(el)el.textContent=message;else console.warn(message)}
async function call(data){if(busy)return;busy=true;const btns=[...root.querySelectorAll("button:not(:disabled)")];btns.forEach(b=>b.disabled=true);try{const res=await fetch("/api/action",{method:"POST",headers:headers(),body:JSON.stringify(data)});const v=await res.json();if(!res.ok)throw Error(v.error||"Ошибка подключения");if(v.token){token=v.token;localStorage.setItem("rubox-token",token);state=v.state}else if(!state||v.rev>=state.rev)state=v;render(true)}catch(e){showError(e.message)}finally{busy=false;btns.forEach(b=>{if(b.isConnected)b.disabled=false})}}
root.addEventListener("submit",e=>{e.preventDefault();const f=e.target,d=new FormData(f);if(f.dataset.act==="join")call({action:"join",code:state.code,name:d.get("name")});else call({action:"submit",phaseId:state.phaseId,value:f.dataset.act==="words"?d.getAll("word"):d.get("value")})});
root.addEventListener("click",e=>{let b=e.target.closest("button");if(!b)return;if(b.dataset.vote)return call({action:"vote",key:b.dataset.vote,phaseId:state.phaseId});let a=b.dataset.action;if(!a)return;if(a==="sound"){narration.setEnabled(!narration.enabled);wordSound.setEnabled(narration.enabled);menuSound.setEnabled(narration.enabled);return;}if(a==="returnLobby"&&!confirm("Завершить текущую игру и вернуться в комнату? Игроки останутся подключёнными."))return;if(a==="network"){networkIndex=(networkIndex+1)%network.urls.length;render(true);return}if(a==="refreshNetwork"){loadNetwork();return}call({action:a,id:b.dataset.id,gameId:b.dataset.game,phaseId:state.phaseId})});
root.addEventListener("input",e=>{if(e.target.matches("[data-volume]")&&narration){narration.setVolume(Number(e.target.value)/100);localStorage.setItem("rubox-volume",String(narration.volume));}});
let polling=false;let clockOffset=0;
async function poll(){if(polling)return;polling=true;const observedToken=token;try{const r=await fetch("/api/state",{headers:headers(),cache:"no-store"});const fresh=await r.json();if(observedToken!==token)return;if(state&&fresh.rev<state.rev)return;if(state&&observedToken&&!fresh.me){token="";localStorage.removeItem("rubox-token")}clockOffset=fresh.serverNow-Date.now();state=fresh;connected=true;render();}catch(e){connected=false}finally{polling=false}}
async function loadNetwork(){try{const old=selectedURL(),r=await fetch("/api/network",{cache:"no-store"}),fresh=await r.json();if(!Array.isArray(fresh.urls))return;network=fresh;networkIndex=Math.max(0,network.urls.indexOf(old));if(state?.phase==="lobby")render(true)}catch{}}
setInterval(()=>{let el=document.querySelector("#countdown");if(el&&state?.deadline){let n=Math.max(0,Math.ceil((state.deadline-Date.now()-clockOffset)/1000));el.textContent=n+" сек."}if(narration){narration.timer(state,Date.now()+clockOffset);wordSound.setVolume(narration.volume);wordSound.setSpeaking(narration.playing);menuSound.setVolume(narration.volume);menuSound.setSpeaking(narration.playing);}document.body.classList.toggle("offline",!connected)},200);
await poll();if(!phone){loadNetwork();setInterval(()=>{if(state?.phase==="lobby")loadNetwork()},15000)}setInterval(poll,500);
if(phone&&window.isSecureContext&&"serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
