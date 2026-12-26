import {tv,phone,bind} from "./show.js";
export function mount(root,isPhone,dispatch,exit){
 root.innerHTML=`<div class="wr-host"><div class="game-word-remix ${isPhone?"phone-shell":"tv-shell"}">${isPhone?"":`<div class="scene-back"></div><div class="scene-lights"></div><div class="fireflies"><i></i><i></i><i></i><i></i><i></i><i></i></div><div id="bayun-rig" data-frame="0"><img class="bayun-full" src="/assets/word-remix/bayun.webp" alt=""><div class="bayun-bust" aria-hidden="true"></div></div>`}<div id="scene-content"></div></div><div id="wr-error" role="alert"></div><div id="wr-host-controls"></div></div>`;
 const shell=root.querySelector(".game-word-remix"),stage=root.querySelector("#scene-content"),rig=root.querySelector("#bayun-rig"),error=root.querySelector("#wr-error"),controls=root.querySelector("#wr-host-controls");
 let view=null,signature="",local={warmTexts:{},drafts:{}},lastClock=Date.now(),speaking=false,voiceEpoch=0,errorTimer;
 stage.addEventListener("click",e=>e.stopPropagation());
 controls.addEventListener("click",e=>{const b=e.target.closest("button");if(b){e.stopPropagation();exit(b.dataset.exit);}});
 function clock(){if(!view||view.deadline==null)return;const now=(view.serverNow??lastClock)+Date.now()-lastClock;for(const el of stage.querySelectorAll("[data-clock]"))el.textContent=Math.max(0,Math.ceil((view.deadline-now)/1000));const next=stage.querySelector("[data-action=next]");if(next)next.disabled=now<view.startedAt+3000;}
 function msg(text){error.textContent=text;clearTimeout(errorTimer);errorTimer=setTimeout(()=>error.textContent="",4000);}
 async function send(action,payload={},silent=false){try{await dispatch(action,payload,view.phaseId);}catch(e){if(!silent)msg(e.message);}}
 function paint(force=false){if(!view)return;const sig=isPhone?JSON.stringify([view.phase,view.phaseId,view.me?.id,view.me?.avatar,view.me?.avatarOptions,view.me?.warmups?.map(w=>w.done),view.me?.tasks?.map(t=>t.done),view.me?.done]):JSON.stringify([view.phase,view.phaseId,view.phase==="briefing"?view.players.map(p=>p.avatar):null]);
 if(force||signature!==sig){signature=sig;shell.dataset.phase=view.phase;
 const scroll=stage.querySelector(".word-bank")?.scrollTop||0,carousel=stage.querySelector(".avatar-carousel")?.scrollLeft||0;const focused=stage.querySelector(":focus"),selection=focused?.matches("textarea")?{i:focused.dataset.warm,a:focused.selectionStart,b:focused.selectionEnd}:null;
 if(isPhone){stage.innerHTML=phone(view,local);bind(stage,view,send,local,()=>paint(true));}
 else{
  const holder=document.createElement("div");holder.innerHTML=tv(view);const fresh=holder.firstElementChild,prior=stage.querySelector(".world-phase:not(.departing)");
  if(prior?.dataset.phase==="vote"&&view.phase==="duelReveal"){
   // Preserve physical paper and the question during the actual reveal. Only reveal marks and actors change.
   const oldCards=prior.querySelectorAll(".duel-words .story-scroll"),newCards=fresh.querySelectorAll(".duel-words .story-scroll");
   if(oldCards.length===newCards.length)for(let i=0;i<oldCards.length;i++){oldCards[i].className=newCards[i].className;for(const child of newCards[i].querySelectorAll(".victory-seal,.stamp-score"))oldCards[i].append(child.cloneNode(true));}
   else prior.querySelector(".duel-words")?.replaceWith(fresh.querySelector(".duel-words"));
   for(const actor of prior.querySelectorAll(".duel-actor")){actor.classList.add("mask-depart");setTimeout(()=>actor.remove(),550);}
   for(const actor of fresh.querySelectorAll(".duel-actor"))prior.querySelector(".duel-world").append(actor.cloneNode(true));
   prior.querySelector(".duel-caption")?.replaceWith(fresh.querySelector(".duel-caption"));prior.querySelector(".world-timer")?.replaceWith(fresh.querySelector(".world-timer"));prior.dataset.phase=view.phase;
  }else if(prior?.dataset.phase==="briefing"&&view.phase==="briefing"){
   const oldCast=prior.querySelector(".witch-cast"),newCast=fresh.querySelector(".witch-cast");
   if(oldCast&&newCast){for(const figure of newCast.children){const prev=[...oldCast.children].find(x=>x.dataset.player===figure.dataset.player);if(!prev)oldCast.append(figure.cloneNode(true));else if(prev.querySelector("img").getAttribute("src")!==figure.querySelector("img").getAttribute("src"))prev.replaceWith(figure.cloneNode(true));}}
  }else{if(prior){prior.classList.add("departing");setTimeout(()=>prior.remove(),450);}stage.append(fresh);}
 }
 if(scroll&&stage.querySelector(".word-bank"))stage.querySelector(".word-bank").scrollTop=scroll;if(carousel&&stage.querySelector(".avatar-carousel"))stage.querySelector(".avatar-carousel").scrollLeft=carousel;if(selection){const t=stage.querySelector(`textarea[data-warm="${selection.i}"]`);if(t){t.focus();t.setSelectionRange(selection.a,selection.b);}}
 if(isPhone&&view.me?.host)controls.innerHTML=`<button class="wr-exit" data-exit="${view.phase==="complete"?"advance":"returnLobby"}">${view.phase==="complete"?"В меню":"Выход"}</button>`;else controls.innerHTML="";
 }
 if(!isPhone){const meter=stage.querySelector(".meter-text b");if(meter)meter.textContent=view.submitted??0;for(const figure of stage.querySelectorAll("[data-player]")){const ready=!!view.players.find(p=>p.id===figure.dataset.player)?.ready;if(ready&&!figure.classList.contains("charged")){figure.classList.add("charge-arrival");setTimeout(()=>figure.classList.remove("charge-arrival"),850);}figure.classList.toggle("charged",ready);}}clock();}
 function update(v){const next=view?.phaseId!==v.phaseId;view=v;lastClock=Date.now();if(next){local={warmTexts:{},drafts:{}};if(rig){voiceEpoch++;speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";}}
 if(v.phase==="compose"&&v.me){for(const t of v.me.tasks){const d=local.drafts[t.slot];if(!d||t.draft&&t.draft.seq>d.seq)local.drafts[t.slot]={items:[...(t.draft?.items??[])],seq:t.draft?.seq??-1};}const t=v.me.tasks[local.taskIndex??0];if(t?.done&&v.me.tasks.some(t=>!t.done)){local.taskIndex=v.me.tasks.findIndex(t=>!t.done);delete local.chosen;}}
 paint();}
 // Integration hook for verified, time-coded voice clips. Idle never imitates speaking.
 function playVoice(audio,cues=[]){if(!rig)return;const epoch=++voiceEpoch;speaking=true;rig.classList.add("speaking");const frame=()=>{if(epoch!==voiceEpoch)return;if(audio.ended||audio.paused){speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";return;}const t=audio.currentTime,c=cues.find(x=>t>=x.start&&t<x.end);rig.dataset.frame=String(c?.frame??0);requestAnimationFrame(frame);};if(audio.paused)audio.addEventListener("playing",frame,{once:true});else frame();audio.addEventListener("ended",()=>{if(epoch===voiceEpoch){speaking=false;rig.classList.remove("speaking");rig.dataset.frame="0";}},{once:true});}
 window.wordRemixPlayVoice=playVoice;
 const timer=setInterval(clock,100),blink=setInterval(()=>{if(rig&&!speaking){rig.dataset.frame="5";setTimeout(()=>{if(!speaking)rig.dataset.frame="0"},140);}},4500);
 return {update,destroy(){clearInterval(timer);clearInterval(blink);clearTimeout(errorTimer);voiceEpoch++;delete window.wordRemixPlayVoice;}};
}
