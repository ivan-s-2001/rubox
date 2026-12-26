import {tv,phone,bind} from "./show.mjs";
const root=document.querySelector("#root"),toast=document.querySelector("#toast"),isTV=location.pathname!=="/play";
const tokenKey="word-remix-player",hostTokenKey="word-remix-host";
if(isTV&&location.hash){sessionStorage.setItem(hostTokenKey,location.hash.slice(1));history.replaceState(null,"",location.pathname);}
let session=sessionStorage.getItem(isTV?hostTokenKey:tokenKey)||"",view=null,signature="",lastClock=Date.now(),local={warmTexts:{},drafts:{}},errorTimer;
let shell;
if(isTV){root.innerHTML=`<div class="game-word-remix tv-shell"><div class="scene-back"></div><div class="scene-lights"></div><div class="fireflies"><i></i><i></i><i></i><i></i><i></i><i></i></div><div id="bayun-rig" data-frame="0"><img class="bayun-full" src="/bayun.webp" alt=""><div class="bayun-bust" aria-hidden="true"></div></div><div id="scene-content"></div></div>`;shell=root.querySelector(".tv-shell");}else{root.innerHTML='<div class="game-word-remix phone-shell"><div id="scene-content"></div></div>';shell=root.querySelector(".phone-shell");}
const stage=shell.querySelector("#scene-content"),rig=shell.querySelector("#bayun-rig");
function message(text){toast.textContent=text;toast.classList.add("shown");clearTimeout(errorTimer);errorTimer=setTimeout(()=>toast.classList.remove("shown"),4000);}
let speaking=false,voiceEpoch=0;
export function playVoice(audio,cues=[]){
 if(!rig)return;const epoch=++voiceEpoch; speaking=true;rig.classList.add("speaking");
 function frame(){if(epoch!==voiceEpoch)return;if(audio.ended||audio.paused){speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";return;}
 const t=audio.currentTime,hit=cues.find(c=>t>=c.start&&t<c.end);rig.dataset.frame=String(hit&&Number.isInteger(hit.frame)&&hit.frame>=0&&hit.frame<=4?hit.frame:0);requestAnimationFrame(frame);}
 audio.addEventListener("ended",()=>{if(epoch===voiceEpoch){speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";}},{once:true});audio.play().then(frame).catch(()=>{speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";});
}
window.wordRemixPlayVoice=playVoice;
setInterval(()=>{if(rig&&!speaking){rig.dataset.frame="5";setTimeout(()=>{if(!speaking)rig.dataset.frame="0"},140);}},4500);
function paint(force=false){if(!view)return;
 const sig=isTV?JSON.stringify([view.phase,view.phaseId,view.phase==="lobby"?view.players:null,view.host]):JSON.stringify([view.phase,view.phaseId,view.me?.id,view.me?.warmups?.map(w=>w.done),view.me?.tasks?.map(t=>t.done),view.me?.done,view.phase==="lobby"?view.players:null,view.host]);
 if(force||signature!==sig){signature=sig;shell.dataset.phase=view.phase;
  const scroll=!isTV&&stage.querySelector(".word-bank")?.scrollTop||0;
  let active=stage.querySelector(":focus"),selection=null;if(active?.matches("textarea"))selection={i:active.dataset.warm,a:active.selectionStart,b:active.selectionEnd};
  stage.innerHTML=isTV?tv(view):phone(view,local);bind(stage,view,send,local,()=>paint(true));
  if(scroll&&stage.querySelector(".word-bank"))stage.querySelector(".word-bank").scrollTop=scroll;
  if(selection){const t=stage.querySelector(`textarea[data-warm="${selection.i}"]`);if(t){t.focus();t.setSelectionRange(selection.a,selection.b);}}
 }
 if(isTV){const meter=stage.querySelector(".meter-text b");if(meter)meter.textContent=view.submitted??0;}
 updateClock();
}
function updateClock(){if(!view||view.deadline==null)return;const n=Math.max(0,Math.ceil((view.deadline-(view.serverNow??lastClock)-(Date.now()-lastClock))/1000));for(const e of stage.querySelectorAll("[data-clock]"))e.textContent=n;}
function accept(v){
 if(view&&v.serverNow<view.serverNow)return;
 const newPhase=view?.phaseId!==v.phaseId||view?.phase!==v.phase;
 if(newPhase){local={warmTexts:{},drafts:{}};if(rig){voiceEpoch++;speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";}}
 view=v;lastClock=Date.now();
 if(v.phase==="compose"&&v.me){for(const t of v.me.tasks){const d=local.drafts[t.slot];if(!d||t.draft&&t.draft.seq>d.seq)local.drafts[t.slot]={items:[...(t.draft?.items??[])],seq:t.draft?.seq??-1};}
 const current=v.me.tasks[local.taskIndex??0];if(current?.done&&v.me.tasks.some(t=>!t.done)){local.taskIndex=v.me.tasks.findIndex(t=>!t.done);delete local.chosen;}}
 paint();
}
async function request(path,data){const options={headers:{"X-Session":session}};if(data!==undefined)Object.assign(options,{method:"POST",headers:{...options.headers,"Content-Type":"application/json"},body:JSON.stringify(data)});const r=await fetch(path,options),v=await r.json();if(!r.ok)throw Error(v.error||"Ошибка связи");return v;}
async function send(action,payload={},silent=false){
 const phaseId=view?.phaseId;
 try{
  if(action==="join"){const r=await request("/api/join",payload);session=r.token;sessionStorage.setItem(tokenKey,session);return accept(await request("/api/state"));}
  if(["bot","remove","start-lobby"].includes(action))return accept(await request("/api/lobby",{...payload,action:action==="start-lobby"?"start":action}));
  const updated=await request("/api/act",{action,payload:{...payload,phaseId}});if(view?.phaseId===phaseId||updated.phaseId!==phaseId)accept(updated);
 }catch(e){if(!silent)message(e.message);}
}
let pending=false;
async function poll(){if(pending)return;pending=true;try{accept(await request("/api/state"));}catch(e){if(!view)stage.innerHTML="<p class='loading'>Нет связи с игровым сервером. Повторяем…</p>";}finally{pending=false;}}
poll();setInterval(poll,400);setInterval(updateClock,120);
