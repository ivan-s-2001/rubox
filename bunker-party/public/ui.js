const $ = (q) => document.querySelector(q),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  num = (n) => String(n).padStart(2, "0"),
  assets = window.files || {},
  img = (k) => assets[k] || k,
  photo = (n,c="") => window.ShlyuzApproved.portrait(Number(n),c.includes("mini")?48:66).replace('class="approved-portrait"', 'class="approved-portrait pic '+esc(c)+'"'),
  icon = cardArt;
const main = $("main"),
  modal = $("dialog"),
  screenTV = location.pathname === "/tv",
  btn = (k, t, c = "", off = false) =>
    '<button data-key="' +
    k +
    '" class="' +
    c +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    t +
    "</button>",
  tag = (t) => "<small>" + t + "</small>",
  title = (t) => "<h2>" + t + "</h2>",
  join = (a) => a.join(""),
  logo = '<b class="brand">ШЛЮЗ</b>';
let audioMixer=null,narrationPlayback=null,tvAudioSuspended=false,tvPreviewRevision=0,tvPreviewSerial=0;
let tvAbilityDwellMs=()=>2450;
function startTVAudio(){
  if(!screenTV||audioMixer)return;
  const mix=audioMixer=Promise.all([import("/audio-mixer.js"),import("/audio-manifest.js")]).then(([m,a])=>{
    tvAbilityDwellMs=event=>m.abilityPresentationMs(event,a.AUDIO_MANIFEST);
    return m.createAudioMixer({manifest:a.AUDIO_MANIFEST});
  }).catch(()=>null);
  narrationPlayback=Promise.all([import("/local-tts-tv.js"),mix]).then(([m,instance])=>instance?m.createTVNarration({createAudio:()=>instance.createVoiceElement(),onPlayback:tvPlaybackChanged}):null).catch(()=>null);
}
startTVAudio();
if(screenTV){for(const event of ["pointerdown","keydown"])document.addEventListener(event,()=>{void audioMixer?.then(m=>m?.unlock());});}
let narrativeTimer=0,narrativeSerial=0,tvShotOpened=0,lastNarrationCue="",narrationCueAt=0;
let presentedNarration=null,lastNarrationKey="",lastNarrationPhase="",tvSpeakingCue=null;
function setTVSpeaking(cue){tvSpeakingCue=cue;const lane=main.querySelector(".approved-narrator-lane");if(lane)lane.classList.toggle("is-speaking",!!cue&&lane.dataset.narratorCue===cue.id);}
function tvPlaybackChanged(event){
  if(!v?.tv||v.phaseId!==event.phaseId||v.narrator?.cue?.id!==event.cueId||lastNarrationCue!==event.cueId)return;
  if(event.event==="started")setTVSpeaking({id:event.cueId,phaseId:event.phaseId,playbackId:event.playbackId});
  else if(tvSpeakingCue?.playbackId===event.playbackId)setTVSpeaking(null);
}
function tvAbilityCueVisible(cue){return cue?.cueKey!=="bunker.ability.used"||!!cue.publicEventId&&tvCurrentAbility()?.id===cue.publicEventId&&main.querySelector(".broadcast-ability[data-ability-id]")?.dataset.abilityId===cue.publicEventId;}
function tvExactCue(data){const cue=data.narrator?.cue;return data.narrator?.enabled===true&&cue?.phaseId===data.phaseId&&tvCueKeys(data).includes(cue.cueKey)&&tvAbilityCueVisible(cue)?cue:null;}
function tvCommentary(data,cue,base){const text=String(cue.commentText??"").trim();if(text)return text;const p=tvNarrationPresentation(data,cue,base);return p.compact?p.visible:((data.phase==="intro"||data.phase==="rules"||data.phase==="reveal"&&data.speakerStage==="announcing")?base:p.visible.length>148?base:p.visible);}

// Main narrative scenes already print the authoritative story/rules/metrics.
// Keep the extra spoken commentary visible, not the first 340 chars of the
// identical story cut off mid-sentence. Only take verified exact substrings of
// the real current media transcript; if a marker cannot be found, retain the
// original caption. This is a summary, not word-timed subtitles. The complete
// actual transcript remains on the status node for assistive technology.
function tvNarrationPresentation(data,cue,baseText){
  const full=String(cue.spokenText||cue.text||"").trim(),original=String(cue.text||full),
    ready=data.narration?.state==="ready"&&data.narration?.cueId===cue.id&&data.narration?.phaseId===cue.phaseId;
  let visible=original,compact=false;
  const clean=x=>String(x??"").normalize("NFC").replace(/\s+/gu," ").trim();
  // Match exactly the two unit spell-outs already used by the narrator.
  const spokenField=x=>clean(x).replace(/м²/gu,"квадратных метров").replace(/°C/gu,"градусов Цельсия");
  const sentence=x=>/[.!?…]$/u.test(x)?x:x+".";
  const exactTail=marker=>{const i=full.lastIndexOf(marker);return i<0?null:full.slice(i+marker.length).trim();};
  if(ready&&full.length>170){
    if(data.phase==="intro"&&data.introBeat==="catastrophe"){
      const title=sentence(clean(data.scenario?.title)),desc=sentence(spokenField(data.scenario?.description)),i=full.indexOf(title),tail=exactTail(desc);
      if(i>=0&&tail!==null&&desc.length>1&&full.indexOf(desc)>i){const lead=full.slice(0,i).trim(),extra=[lead,tail].filter(Boolean).join(" ");if(extra&&extra.length<original.length&&extra.length<=240){visible=extra;compact=true;}}
    }else if(data.phase==="intro"&&data.introBeat==="shelter"){
      const marker="Не все смогут попасть внутрь.",i=full.indexOf(marker),detail=clean(data.scenario?.shelterDescription);
      if(i>=0){const tail=detail?exactTail(sentence(detail)):full.slice(i+marker.length).trim();const extra=[marker,tail].filter(Boolean).join(" ");if(tail!==null&&extra.length<original.length&&extra.length<=240){visible=extra;compact=true;}}
    }else if(data.phase==="rules"){
      const items=data.rulesGuide?.items,last=Array.isArray(items)?clean(items.at(-1)?.text):"",tail=last?exactTail(sentence(last)):null;
      if(tail!==null&&tail.length<=180&&tail.length<original.length){visible=tail||baseText;compact=true;}
    }
  }
  return {id:cue.id,phaseId:cue.phaseId,visible,full,compact,baseText};
}
function tvNarrationMarkup(p){return p.compact?'<span class="broadcast-narration-remark" aria-hidden="true">'+esc(p.visible)+'</span><small class="broadcast-narration-hint" aria-hidden="true">'+esc(p.visible===p.baseText?'':p.baseText)+'</small>':esc(p.visible);}
function tvCueKeys(data) {
  if(data.paused&&!(data.voiceGate?.active===true&&data.voiceGate.phaseId===data.phaseId&&data.voiceGate.cueId===data.narrator?.cue?.id))return [];
  const ability=data.narrator?.cue?.cueKey==="bunker.ability.used"&&tvAbilityCueVisible(data.narrator.cue)?["bunker.ability.used"]:[];
  if(data.phase==="rules")return ["bunker.rules."+data.rulesGuide?.key];
  if(data.phase==="intro")return ["bunker.intro."+data.introBeat];
  if(data.phase==="story-prepare")return ["bunker.story.prepare",...ability];
  if(data.phase==="story-vote")return [data.story?.ballot?.kind==="secret"?"bunker.story.secret":"bunker.story.choice"];
  if(data.phase==="story-result")return [data.story?.result?.kind==="secret"?"bunker.story.discovery":"bunker.story.consequence",...ability];
  if(data.phase==="round")return ["bunker.round.open",...ability];
  if(data.phase==="reveal")return data.speakerStage==="choose"?["bunker.reveal.turn",...ability]:data.speakerStage==="announcing"?["bunker.reveal.card-open"]:[];
  if(data.phase==="discussion")return ["bunker.discussion.open","bunker.reveal.card",...(data.eligible>0&&data.submitted===data.eligible?["bunker.discussion.ready"]:[]),...ability];
  return ({vote:["bunker.vote.open"],runoff:["bunker.vote.tie"],elimination:["bunker.vote.elimination"],threat:["bunker.final.threat"],final:["bunker.final.result"]}[data.phase]||[]);
}
function markTVPublicFields(data) {
  const stage=main.querySelector(".broadcast-stage,.broadcast-lobby");
  if(stage){const keys=tvCueKeys(data);stage.dataset.cueKeys=keys.join(" ");stage.dataset.cueKey=keys[0]||"quiet";}
  const fields={".broadcast-rules .broadcast-title":"rules-title",".broadcast-rules .broadcast-rules-lead":"rules-lead",".broadcast-rule-item":"rules-point",".broadcast-scene b":"scenario-title",".broadcast-catastrophe p":"scenario-description",".broadcast-metrics":"shelter",".broadcast-headmetrics":"shelter-summary",".broadcast-brief p":"round-rules",".broadcast-roundno strong":"round",".broadcast-roundno > span":"rounds",".broadcast-discovery":"discovery",".broadcast-order .on > span":"speaker-queue-position",".broadcast-card.unsealed .broadcast-kicker,.broadcast-open small":"revealed-category",".broadcast-card.unsealed .broadcast-title,.broadcast-open b":"revealed-card",".broadcast-ability":"ability-kind",".broadcast-footer .broadcast-count":"progress-count",".broadcast-poll":"result-counts",".broadcast-expelled":"eliminated-player",".broadcast-threat p":"challenge",".broadcast-survivors .broadcast-grid":"survivors"};
  for(const [selector,field] of Object.entries(fields))for(const el of main.querySelectorAll(selector))el.dataset.publicField=field;
  const count=main.querySelector(".broadcast-footer .broadcast-count");
  if(count){count.dataset.capacity=String(data.capacity??0);count.dataset.total=String((data.players||data.roster||[]).length);count.dataset.submitted=String(data.submitted??0);count.dataset.eligible=String(data.eligible??0);}
  const survivor=main.querySelector(".broadcast-survivors .broadcast-grid");if(survivor)survivor.dataset.survivorCount=String(data.survivors?.length??0);
}
function syncNarration(data) {
  if(!data.tv||!narrationPlayback||tvAudioSuspended)return;
  const shownPower=main.querySelector(".broadcast-ability[data-ability-id]")?.dataset.abilityId||null;
  void audioMixer?.then(async m=>{
    if(!m)return;
    m.sync(data,shownPower);
    const revision=Number(data.audioPreviewRevision)||0;
    const valid=data.phase==="lobby"&&data.audioPreviewAvailable===true&&revision>0&&Number(data.audioPreviewUntil)>Date.now()+offset&&!tvExactCue(data);
    if(!valid){++tvPreviewSerial;m.stopVoicePreview?.();tvPreviewRevision=Math.max(tvPreviewRevision,revision);return;}
    if(revision===tvPreviewRevision)return;
    tvPreviewRevision=revision;
    const serial=++tvPreviewSerial;
    try{const result=await m.previewVoice?.();if(result===false&&serial===tvPreviewSerial&&v?.phase==="lobby")note("Проба голоса не запустилась. Проверь звук на телевизоре.");}
    catch{if(serial===tvPreviewSerial&&v?.phase==="lobby")note("Не удалось прослушать пробу голоса.");}
  });
  if(!document.body.classList.contains("approved-ui"))markTVPublicFields(data);
  const seq=++narrativeSerial;clearTimeout(narrativeTimer);
  const cue=tvExactCue(data);
  const instruction=main.querySelector(".broadcast-instruction");
  if(!cue||presentedNarration?.id!==cue.id){
    const hadPresentation=!!presentedNarration;presentedNarration=null;setTVSpeaking(null);
    if(hadPresentation&&document.body.classList.contains("approved-ui"))renderApprovedTV();
    if(instruction?.classList.contains("broadcast-narration")){
      instruction.textContent=instruction.dataset.baseText||"";
      instruction.classList.remove("broadcast-narration","broadcast-narration-compact");
      for(const attr of ["role","aria-label","title","data-narration-cue"])instruction.removeAttribute(attr);
    }
  }
  if((cue?.id||"")!==lastNarrationCue){
    const soft=!data.paused&&lastNarrationPhase!==data.phaseId&&["bunker.vote.open","bunker.vote.tie"].includes(lastNarrationKey);
    lastNarrationCue=cue?.id||"";lastNarrationKey=cue?.cueKey||"";lastNarrationPhase=cue?.phaseId||"";
    narrationCueAt=performance.now();setTVSpeaking(null);void narrationPlayback.then(p=>p?.sync(null,{soft}));
  }
  if(!cue)return;
  const apply=()=>{
    if(seq!==narrativeSerial||v?.phaseId!==cue.phaseId||v?.narrator?.cue?.id!==cue.id||!tvAbilityCueVisible(cue))return;
    const el=main.querySelector(".broadcast-instruction");
    if(el){
      const base=el.classList.contains("broadcast-narration")?el.dataset.baseText||"":el.textContent;
      const p=tvNarrationPresentation(data,cue,base),markup=tvNarrationMarkup(p),label=p.full+(p.compact?' '+base:'');
      if(el.dataset.narrationCue!==p.id||el.getAttribute("aria-label")!==label||presentedNarration?.visible!==p.visible||presentedNarration?.compact!==p.compact){
        el.dataset.baseText=base;el.dataset.narrationCue=p.id;el.innerHTML=markup;
        el.classList.add("broadcast-narration");el.classList.toggle("broadcast-narration-compact",p.compact);
        el.setAttribute("role","status");el.setAttribute("aria-label",label);el.setAttribute("title",p.full);
      }
      const comment=tvCommentary(data,cue,base);
      const changed=presentedNarration?.id!==p.id||presentedNarration?.comment!==comment;
      presentedNarration={...p,comment};
      if(changed&&document.body.classList.contains("approved-ui"))renderApprovedTV();
    }
    const media=data.narration?.phaseId===data.phaseId&&data.narration?.cueId===cue.id?data.narration:null;
    void narrationPlayback.then(p=>{if(seq===narrativeSerial)p?.sync(media);});
  };
  // These are presentation sync offsets only: the server never delays a player's action.
  const shotDelay=({rules:560,catastrophe:510,shelter:570,briefing:560,round:530,reveal:420,discussion:560,vote:450,runoff:450,elimination:810,threat:470,final:590})[data.introBeat||data.phase]||350;
  const cueDelay=cue.cueKey==="bunker.ability.used"?300:cue.cueKey==="bunker.reveal.card-open"?760:0;
  const delay=matchMedia("(prefers-reduced-motion: reduce)").matches?0:Math.max(0,tvShotOpened+shotDelay-performance.now(),narrationCueAt+cueDelay-performance.now());
  narrativeTimer=setTimeout(apply,delay);
}
window.addEventListener("pagehide",()=>{
  clearTimeout(tvAbilityTimer);tvAbilityTimer=0;clearTimeout(narrativeTimer);narrativeSerial++;
  if(!screenTV)return;
  tvAudioSuspended=true;
  const playback=narrationPlayback,mix=audioMixer; // capture old instances; never close the resumed mixer
  narrationPlayback=null;audioMixer=null;
  if(playback)void playback.then(p=>p?.close()).finally(()=>mix?.then(m=>m?.close()));
  else if(mix)void mix.then(m=>m?.close());
});
window.addEventListener("pageshow",event=>{
  if(!screenTV||!event.persisted||!tvAudioSuspended)return;
  tvAudioSuspended=false;lastNarrationCue="";tvAbilityActive=null;tvAbilityQueue=[];
  startTVAudio();void request().finally(()=>{if(v?.tv){render();syncNarration(v);}});
});
let v,
  me,
  boss,
  ph,
  ps,
  sc,
  chosen = "",
  av = 1,
  profileAvatar = 1,
  busy = false,
  polling = false,
  offset = 0,
  toastTimer,
  network = 0,
  networkAddress = "",
  draft = "",
  seq = 0;
function note(t) {
  const toast = $("#toast");
  if (modal.open) modal.append(toast);
  else document.body.append(toast);
  toast.textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 3200);
}
const person = (id) => v.roster.find((p) => p.id === id) || {},
  nameOf = (id) => esc(person(id).name),
  avatar = (id) => photo(person(id).avatar || 1),
  ready = (id) => ps.find((p) => p.id === id)?.ready;
// The approved CSS renderer (phone enhancement) keeps the chosen avatar identity.
// The existing portrait is only the accessible fallback, no extra bitmap bank.
function miniAvatar(id){const n=Number(person(id).avatar)||1;return photo(n,"mini-portrait");}
// Keep a logical opener, not a DOM node: presence polls can replace the
// main phone screen while the modal stays open. Touch browsers may not focus
// a tapped button, so capture the synchronous main click as well.
let modalReturn=null, modalTrigger=null;
function rememberModalOpener(){
  const active=document.activeElement;
  const key=modalTrigger?.key||(main.contains(active)?active?.dataset?.key:null);
  const current={key,phaseId:v?.phaseId,mine:v?.mine};
  if(key)modalReturn=current;
  else if(modalReturn?.phaseId!==current.phaseId||modalReturn?.mine!==current.mine)modalReturn=null;
}
modal.addEventListener("close", () => {
  if (modal.open) return;
  pendingAction=null;
  const opener=modalReturn;modalReturn=null;
  const toast = $("#toast");
  if (toast) document.body.append(toast);
  modal.replaceChildren();
  // Don't steal focus if a phase/identity changed, a new control is already
  // focused, or the original logical action is no longer available.
  if(opener?.key && !v?.tv && opener.phaseId===v?.phaseId && opener.mine===v?.mine && !main.contains(document.activeElement)) {
    [...main.querySelectorAll('button[data-key]')].find(el=>el.dataset.key===opener.key&&!el.disabled)?.focus({preventScroll:true});
  }
});
// A reveal is irreversible within this round. Keep confirmation in the page,
// never rely on mobile/browser-native dialogs which may be suppressed.
let pendingReveal=null, pendingVoiceAdvance=null, pendingAction=null;
// Every irreversible mobile action uses the same in-page confirmation. Keep
// identity and phase in memory only, and validate again both here and on the server.
function legalAction(a) {
  if(!a || !v?.mine || a.phaseId!==v.phaseId) return false;
  if(a.type==='support-plan')return ph==='final'&&me?.canSupportPlan&&a.targetId!==v.mine&&Object.hasOwn(v.advice,a.targetId);
  if(a.type==='close-plans')return boss&&ph==='final'&&v.plans&&!v.plans.closed;
  if(a.type==='lobby')return boss&&ph==='final';
  if(a.type==='story-vote') return phoneCanStoryVote(a.targetId);
  if(a.type==='story-contribute') return typeof phoneCanStoryContribute==='function'&&phoneCanStoryContribute(a.targetId,a.cardId);
  if(a.type==='vote') return !v.paused && me?.canVote && a.targetId!==v.mine && v.candidates?.includes(a.targetId);
  if(a.type==='return-seat')return !!boss && ph!=='lobby' && lostPlayers().some(p=>p.id===a.targetId);
  if(a.type==='kick'||a.type==='transfer') return !!boss && a.targetId!==v.mine && (a.type!=='kick'||ph==='lobby') && v.roster.some(p=>p.id===a.targetId&&(a.type!=='transfer'||(!p.bot&&p.online!==false)));
  if(a.type==='ability') {
    const card=phoneAbilities().find(c=>phoneAbilityId(c)===a.abilityId)||(!a.abilityId?phoneAbilities()[0]:null);
    return !!card?.canUse&&!card.used&&!card.pending&&card.timing!=='queued'&&card.options.some(o=>phoneOptionKey(o)===phoneOptionKey(a));
  }
  if(a.type==='advance')return !!boss && !v.paused && !currentVoiceGate() && ((ph==='discussion'&&v.submitted<v.quorum)||['vote','runoff','story-vote','threat','reveal'].includes(ph));
  return false;
}
function showActionConfirm(a, heading, body, accept, returnTo) {
  if(!legalAction(a)){note('Действие больше недоступно. Проверь текущий этап.');void request();return;}
  pendingAction={action:{...a},returnTo,handSnapshot:returnTo==='hand'?phoneHandSnapshot():null};
  show('<section class="reveal-confirm phone-action-confirm" aria-labelledby="action-confirm-title"><h2 id="action-confirm-title">'+esc(heading)+'</h2>'+body+'<div class="phone-action-choices">'+btn('action-confirm',esc(accept),'wide '+(a.type==='vote'||a.type==='kick'?'danger':'gold phone-primary'))+btn('action-cancel','Отмена','wide')+'</div></section>');
  modal.dataset.menu='action-confirm';
  if(a.type==='ability'){const heading=modal.querySelector('#action-confirm-title');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}modal.scrollTop=0;}
  else modal.querySelector('[data-key="action-cancel"]')?.focus();
}
function cancelAction() {
  const back=pendingAction?.returnTo,handSnapshot=pendingAction?.handSnapshot;pendingAction=null;
  if(back==='hand'){openPhoneHand(handSnapshot);return;}
  if(back==='manage'&&boss){show(manage());modal.dataset.menu='manage';return;}
  if(back==='return-menu'&&boss){openReturnMenu();return;}
  if(back==='host'&&boss){show(title('Ведущий')+controls());modal.dataset.menu='host';return;}
  modal.close();
}

function legalRevealCard(id){
  if(!v||ph!=="reveal"||v.speakerStage!=="choose"||v.activeId!==v.mine||!me?.canReveal)return null;
  return me.cards?.find(c=>c.id===id&&!c.revealed&&(v.round!==1||c.categoryId==="profession"))||null;
}
function showRevealConfirm(id){
  const card=legalRevealCard(id);
  if(!card){note("Сейчас нельзя раскрыть эту карту. Дождись своего хода.");void request();return;}
  pendingReveal={id,phaseId:v.phaseId};
  show('<section class="reveal-confirm" aria-labelledby="reveal-confirm-title"><h2 id="reveal-confirm-title">Раскрыть характеристику?</h2>'+phoneCard(card,false,true)+'<p>Эту карту увидят все участники.</p>'+btn('reveal-confirm:'+id,'Раскрыть всем','wide gold phone-primary')+btn('reveal-cancel','Отмена','wide')+'</section>');
  modal.dataset.menu="reveal-confirm";
  modal.querySelector('[data-key="reveal-cancel"]')?.focus();
}
function currentVoiceGate(){return v?.voiceGate?.phaseId===v?.phaseId&&v.voiceGate.active===true?v.voiceGate:null;}
function showVoiceAdvance(type){
  pendingVoiceAdvance={type,phaseId:v.phaseId,cueId:currentVoiceGate()?.cueId};
  show('<section class="reveal-confirm" aria-labelledby="voice-skip-title"><h2 id="voice-skip-title">Пропустить озвучку?</h2><p>Диктор не закончит текущую реплику. Продолжить этап?</p>'+btn('voice-skip-confirm','Пропустить и продолжить','wide gold phone-primary')+btn('voice-skip-cancel','Оставить озвучку','wide')+'</section>');
  modal.dataset.menu="voice-skip";
  modal.querySelector('[data-key="voice-skip-cancel"]')?.focus();
}
function show(t) {
  if(!modal.open)rememberModalOpener();
  document.body.append($("#toast"));
  modal.dataset.menu = "";
  modal.innerHTML = btn("close", "×", "close") + t;
  // Let assistive technology announce the actual question, not a generic menu.
  const heading=modal.querySelector('h2,h3');
  if(heading){if(!heading.id)heading.id='phone-dialog-heading';modal.setAttribute('aria-labelledby',heading.id);}
  else modal.removeAttribute('aria-labelledby');
  labelItems(modal);
  if (!modal.open) modal.showModal();
  if($("#connection").textContent)connectionStatus(true);
  modal.scrollTop = 0;
}
function info() {
  return (
    title(threatIcon(sc.id) + esc(sc.title)) +
    "<p>" +
    esc(sc.description) +
    "</p><h3>" +
    esc(v.story?.shelterTitle||sc.shelter) +
    "</h3>" +(!v.story&&sc.shelterDescription?'<p class="room-detail-note">'+esc(sc.shelterDescription)+'</p>':'') +
    (v.story?phoneStoryInfo():join(
      discoveryEntries().map(
        (d) => "<p>" + tag("Раунд " + d.round) + sheet(d.text) + "</p>" +(d.description?'<p class="room-detail-note">'+esc(d.description)+'</p>':''),
      ),
    ))
  );
}
function row(p, x = "") {
  return (
    '<div class="row">' +
    (v.tv?avatar(p.id):miniAvatar(p.id)) +
    "<b>" +
    nameOf(p.id) +
    "</b>" +
    x +
    "</div>"
  );
}
function narrationStatusText(n) {
  if(!n.voiceAvailable)return n.enabled?"Голос не выбран · комментарии на экране":"Голос не выбран · комментарии отключены";
  const mode={script:"Автоматический ведущий · офлайн",ollama:"Локальный ИИ",cloudflare:"ИИ · внешний сервис",groq:"ИИ · внешний сервис"}[n.mode]||"Автоматический ведущий · офлайн";
  const voice=!n.voiceAvailable?"Пока только титры":({off:"Локальный голос установлен",loading:"Подготовка голоса",synthesizing:"Готовится реплика",ready:"Голос готов",error:"Голос недоступен, останутся титры",caption:"Для этой фразы доступны титры"}[n.voiceState]||"Пока только титры");
  const backend=n.voiceSource==='hybrid'?(n.dynamicReady?' · Синтез на лету':' · Кеш до запуска синтеза'):n.voiceSource==='built-in'?' · Готовые записи':n.voiceSource==='local'?' · Локальный синтез':'';
  return mode+' · '+voice+backend+(n.source?" · Последняя реплика: "+(n.source==="script"?"сценарная":"ИИ"):"");
}
function narrationControl() {
  const n=v.narratorSettings;
  if(!boss||!n)return "";
  if(!n.voiceAvailable)return btn("narration",art(n.enabled?"w02":"w03")+(n.enabled?"Скрыть комментарии":"Показывать комментарии"),"wide")+'<p class="hint voice-status" role="status">'+esc(narrationStatusText(n))+'</p>';
  return btn("narration",art(n.enabled?"w02":"w03")+(n.enabled?"Выключить диктора":"Включить диктора"),"wide")+
    '<p class="hint voice-status" role="status">'+esc(narrationStatusText(n))+'</p>'+(ph==="lobby"?btn("narration-nicknames",art(n.nicknames?"w02":"w03")+(n.nicknames?"Озвучивать игровые имена: да":"Озвучивать игровые имена: нет"),"wide",n.nicknamesSupported===false)+"<p class=\"hint\">"+(n.nicknamesSupported===false?"В готовых записях нет игровых имён. Имена видны на экране.":"Произносятся короткие русские игровые имена; никакой передачи во внешние сервисы.")+"</p>":"");
}
const voiceFxDefaults={voiceTempo:100,voicePresence:40,voiceMetal:45,voiceSpace:66};
const audioLabels={master:"Общая громкость",music:"Музыка",ambience:"Окружение",sfx:"Эффекты",voice:"Громкость диктора",voiceTempo:"Темп речи",voicePresence:"Глубина",voiceMetal:"Металлический тембр",voiceSpace:"Пространство"};
const audioDescriptions={voiceTempo:"От исходного темпа до ускорения на 24%",voicePresence:"Понижает тембр голоса, не меняя темп",voiceMetal:"Роботизированный окрас громкоговорителя",voiceSpace:"Короткие отражения и объём"};
let audioPending={},audioSendTimer=0;
function audioValue(id){return audioPending[id]??v.audioSettings?.[id]??voiceFxDefaults[id]??100;}
function audioSlider(id){const label=audioLabels[id],value=audioValue(id),fx=Object.hasOwn(voiceFxDefaults,id);
 return '<label class="audio-level"><span>'+label+'<output>'+value+'%</output></span>'+(fx?'<small>'+audioDescriptions[id]+'</small>':'')+'<input type="range" min="0" max="100" step="'+(fx?'1':'5')+'" data-audio-level="'+id+'" aria-label="'+label+'" value="'+value+'"></label>';
}
function previewState(){
 const available=v?.audioPreviewAvailable===true,wait=Number(v?.audioPreviewUntil)>Date.now()+offset,muted=v?.audioSettings?.muted===true||v?.audioSettings?.voice===0||v?.audioSettings?.master===0;
 return {disabled:!available||wait||muted,label:wait?"Проба запрошена…":"Прослушать голос",hint:!available?"Проба пока недоступна: нет готовой записи.":muted?"Включите звук, чтобы услышать пример.":wait?"Запрос отправлен на телевизор. Ползунки можно менять.":"Короткий пример прозвучит на телевизоре. Можно менять обработку во время пробы."};
}
function refreshPreviewControl(){if(!boss||ph!=="lobby")return;const button=modal.querySelector('[data-key="audio-preview"]'),hint=modal.querySelector('.audio-preview-hint');if(!button)return;const p=previewState();button.disabled=p.disabled;if(button.textContent!==p.label)button.textContent=p.label;if(hint&&hint.textContent!==p.hint)hint.textContent=p.hint;}
function syncAudioControls(){
 if(!boss||!modal.open||!v.audioSettings)return;
 for(const el of modal.querySelectorAll('input[data-audio-level]')){const id=el.dataset.audioLevel;if(Object.hasOwn(audioPending,id))continue;const value=audioValue(id);if(el.value!==String(value))el.value=String(value);const out=el.closest('label')?.querySelector('output');if(out)out.value=value+'%';}
 const mute=modal.querySelector('[data-key="audio-mute"]');if(mute)mute.innerHTML=art(v.audioSettings.muted?"sys02":"sys01")+(v.audioSettings.muted?"Включить звук":"Выключить звук");
 refreshPreviewControl();
}
function flushAudioSettings(){
 clearTimeout(audioSendTimer);audioSendTimer=0;
 if(!boss||!v?.audioSettings){audioPending={};return;}
 if(!Object.keys(audioPending).length)return;
 if(busy){audioSendTimer=setTimeout(flushAudioSettings,150);return;}
 const value=audioPending;audioPending={};
 void request({type:"audio-settings",phaseId:v.phaseId,value});
}
function queueAudioSettings(value,immediate=false){Object.assign(audioPending,value);clearTimeout(audioSendTimer);audioSendTimer=setTimeout(flushAudioSettings,immediate?0:180);}

function audioControl(){
  const a=v.audioSettings;if(!boss||!a)return "";
  const fxAvailable=v.audioChannels?.voice===true,p=previewState();
  return '<section class="audio-controls"><h3>Звук телевизора</h3>'+btn("audio-mute",art(a.muted?"sys02":"sys01")+(a.muted?"Включить звук":"Выключить звук"),"wide")+
    Object.keys(audioLabels).filter(id=>!Object.hasOwn(voiceFxDefaults,id)&&(id==="master"||v.audioChannels?.[id])).map(audioSlider).join("")+
    (fxAvailable?'<section class="voice-fx"><h3>Обработка голоса</h3><p class="hint">Настройте темп и обработку Дежурного без изменения исходной записи.</p>'+
      Object.keys(voiceFxDefaults).map(audioSlider).join("")+
      '<div class="voice-fx-presets">'+btn("audio-fx:dry","Чистый голос","wide")+btn("audio-fx:default","По умолчанию","wide")+'</div>'+
      (ph==="lobby"?btn("audio-preview",p.label,"wide",p.disabled)+'<p class="hint audio-preview-hint" role="status">'+p.hint+'</p>':'<p class="hint">Изменения действуют сразу. Проба голоса доступна в лобби.</p>')+'</section>':'')+
    '<p class="hint">Звук звучит только на общем экране. '+(fxAvailable?'Музыка и эффекты затихают во время речи диктора. ':'')+'Если браузер не запустил звук автоматически, один раз нажмите на общий экран.</p></section>';
}
function settings() {
  return (
    title(art("w05") + "Настройки") +
    btn("set:audience", "Режим: "+(v.config.audience==="adult"?"18+":"Семейный")+"　"+art(v.config.audience==="adult"?"w02":"w03"),"wide")+
    '<p class="hint">'+(v.config.audience==="adult"?"Взрослые темы и ситуативная ненормативная лексика.":"Без ненормативной лексики и откровенных тем в колоде; вымышленные катастрофы остаются.")+'</p>'+
    btn("set:anonymousVote","Голосование: "+(v.config.anonymousVote===false?"Открытое":"Тайное")+"　"+art(v.config.anonymousVote===false?"w03":"w02"),"wide")+
    '<p class="hint phone-vote-mode-hint">'+(v.config.anonymousVote===false?"На общем экране сразу видно, кто за кого проголосовал.":"На общем экране видно, кто уже проголосовал, но не за кого.")+'</p>'+join(
      Object.entries({
        storyMode: "Сюжетные события и карта убежища",
        rulesGuide: "Показывать правила перед партией",
        campVotes: "Голос изгнанных",
        secret: "Секретные комнаты",
        ...(v.config.storyMode===false?{risk: "Угрозы",damage: "Повреждения"}:{}),
        pace: "Быстрый режим",
        specialMode: "Спецкарты: " + ({off:"выключены",abilities:"две на игрока",mixed:"две + личные цели"}[v.config.specialMode]||"две"),
      }).map(([k, t]) =>
        btn(
          "set:" + k,
          t +
            "　" +
            art(
              (k==="specialMode"?v.config.specialMode!=="off":[true, "fast"].includes(v.config[k])) ? "w02" : "w03",
            ),
          "wide",
        ),
      ),
    ) +
    "<p>Изменения сбросят готовность.</p>" +
    narrationControl() + audioControl() + manage()
  );
}
function manage() {
  return (
    '<section class="phone-manage"><h3>'+(ph==="lobby"?"Участники":"Передать ведение")+'</h3>' +
    join(
      v.roster
        .filter((p) => p.id !== v.mine)
        .map((p) =>
          row(
            p,
            (p.bot===true?"":p.online===false?'<span class="manage-offline">Нет связи</span>':btn("transfer:" + p.id, "Передать")) +
              (ph === "lobby"
                ? btn(
                    "kick:" + p.id,
                    art("sys16", "glyph", "Удалить"),
                    "danger",
                  )
                : ""),
          ),
        ),
    )+'</section>'
  );
}
function openReturnMenu(){
  show(phoneReturnMenu());
  modal.dataset.menu="return-menu";
}
function returnControl(){
  const count=lostPlayers().length;
  return btn("return-menu",art("sys03")+"Вернуть игрока"+(count?" · без связи "+count:""),"wide"+(count?" gold":""));
}
function botControl(){
  if(!boss||!v.botSettings||ph!=="lobby")return "";
  const count=ps.filter(p=>p.bot===true).length,last=[...ps].reverse().find(p=>p.bot===true),free=16-ps.length;
  return '<section class="bot-controls"><h3>Тестовая компания</h3><p class="hint">Боты — '+count+' из 15. Играют самостоятельно, без телефонов.</p>'+
    btn("bot-add:1","Добавить бота","wide",free<1)+
    btn("bot-add:"+Math.max(1,4-ps.length),"Заполнить до четырёх","wide",ps.length>=4)+
    btn("bot-add:"+Math.max(1,free),"Заполнить до 16","wide",free===0)+
    (last?btn("bot-remove:"+last.id,"Убрать последнего бота","wide")+btn("bot-clear","Убрать всех ботов","wide"):"")+
    btn("bot-fast",v.botSettings.fast?"✓ Ускоренный тест":"Обычная пауза ботов","wide")+'</section>';
}
function cards(cs, play = false) {
  return join(
    cs.map((c) => {
      let ok =
        play &&
        me.canReveal &&
        !c.revealed &&
        (v.round !== 1 || c.categoryId === "profession");
      let text =
        icon(c) +
        "<div>" +
        tag(
          esc(c.title) + (c.revealed ? "　✓" : "") + (ok ? "　ОТКРЫТЬ →" : ""),
        ) +
        "<b>" +
        esc(c.text) +
        "</b>" +(cardDescription(c)?'<p class="card-detail-note">'+esc(cardDescription(c))+'</p>':'')+"</div>";
      return ok
        ? btn("reveal:" + c.id, text, "row open")
        : '<div class="row">' + text + "</div>";
    }),
  );
}
const labels = {
  rules: "Правила игры",
  catastrophe: "Катастрофа",
  shelter: "Убежище",
  briefing: "Задача группы",
  round: "Новый раунд",
  reveal: "Раскрытие",
  discussion: "Обсуждение",
  "story-prepare": "Решение группы",
  "story-vote": "Решение группы",
  "story-result": "Последствия",
  vote: "Голосование",
  defense: "Последнее слово",
  runoff: "Переголосование",
  elimination: "Решение группы",
  threat: "Последнее испытание",
  final: "Итоги партии",
};
/* TV broadcast: the common screen shows public information only. */
function tvMetrics() {
  const match=String(sc?.shelter || "").match(/([\d.,]+)\s*м²/), time=String(sc?.shelter || "").match(/Изоляция\s*[—–-]\s*(.*?)\. Еда на всех/i), food=String(sc?.shelter || "").match(/Еда на всех\s*[—–-]\s*(.+)$/i);
  return [
    [trait(8), v.capacity + " из " + ps.length, "Места"],
    [trait(13), match ? match[1] + " м²" : "", "Площадь"],
    [trait(12), time ? time[1].replace(/\.$/,"") : "", "Изоляция"],
    [trait(11), food ? food[1].replace(/\.$/,"") : "", "Запасы еды"]
  ].filter(x=>x[1]);
}
function voteConstraintText(){
  const c=v.voteConstraints||{}, items=[];
  if(c.shieldId)items.push("Защита: "+nameOf(c.shieldId));
  if(c.deflectId)items.push("−1 при подсчёте: "+nameOf(c.deflectId));
  if(c.boostId)items.push("Двойной вес: "+nameOf(c.boostId));
  if(c.boostBlocked)items.push("Усиление запрещено");
  if(c.bannedIds?.length)items.push("Без голоса: "+c.bannedIds.map(nameOf).join(", "));
  return items.join(" · ");
}
function tvBallots(r) {
  let total=Object.values(r?.counts||{}).reduce((a,b)=>a+b,0), parts=[];
  if(r?.weightBonus?.applied)parts.push("двойной вес");
  if(r?.deflection)parts.push(r.deflection.applied?"−1 при подсчёте":"снятие не применилось");
  if(r?.boostBlocked)parts.push("без усиления");
  if(r?.shield?.playerId)parts.push("защита участника");
  if(r?.bannedIds?.length)parts.push("без голоса: "+r.bannedIds.length);
  const received=r?.ballots||0, rules=new Intl.PluralRules('ru');
  const papers={one:'бюллетень',few:'бюллетеня',many:'бюллетеней'};
  const votes={one:'учтённый голос',few:'учтённых голоса',many:'учтённых голосов'};
  return received+' '+papers[rules.select(received)]+(parts.length?' · '+total+' '+votes[rules.select(total)]+' · '+parts.join(', '):'');
}
/* The public effect never reads private cards. Only a card already published by
   revealOwn/revealOther can become the right-hand illustration. */
/* Visual queue is derived from the monotonic public event journal. It does
   not await or delay the engine. A phase change pauses the remaining cues;
   the live dossiers always reflect the authoritative newest public state. */
let tvAbilityGame="",tvAbilityPhase="",tvAbilityPhaseSince=0,tvAbilitySeen=new Set(),tvAbilityQueue=[],tvAbilityActive=null,tvAbilityTimer=0;
function tvAbilitySceneAllowed(){
  if(v.narrator?.enabled===true){
    if(ph==="story-result"){
      const c=v.narrator?.cue,exact=c?.cueKey==="bunker.ability.used"&&c.phaseId===v.phaseId&&tvAbilityQueue.some(e=>e.id===c.publicEventId);
      return !!tvAbilityActive||(exact&&performance.now()-tvAbilityPhaseSince>=1200)||(!v.voiceGate?.active&&performance.now()-tvAbilityPhaseSince>=2300);
    }
    return ph==="round"||ph==="discussion";
  }
  return (ph==="intro"&&v.introBeat==="briefing")||["round","reveal","discussion","vote","runoff","defense","elimination","threat","final"].includes(ph);
}
function syncTVAbilityQueue(){
  const game=v.gameId||"";
  if(game!==tvAbilityGame){
    clearTimeout(tvAbilityTimer);tvAbilityTimer=0;tvAbilityGame=game;tvAbilityPhase=v.phaseId;tvAbilityPhaseSince=performance.now();
    tvAbilitySeen=new Set((v.abilityEvents||[]).map(e=>e.id));tvAbilityQueue=[];tvAbilityActive=null;
  }
  if(tvAbilityPhase!==v.phaseId){
    tvAbilityPhase=v.phaseId;tvAbilityPhaseSince=performance.now();clearTimeout(tvAbilityTimer);tvAbilityTimer=0;tvAbilityActive=null;
  }
  for(const event of v.abilityEvents||[])if(!tvAbilitySeen.has(event.id)){
    tvAbilitySeen.add(event.id);tvAbilityQueue.push(event);
  }
  if(v.narrator?.enabled===true)tvAbilityQueue=tvAbilityQueue.filter(e=>e.round===v.round);
  if(!tvAbilitySceneAllowed()){
    clearTimeout(tvAbilityTimer);tvAbilityTimer=0;tvAbilityActive=null;
    if(ph==="story-result"&&tvAbilityQueue.length&&v.narrator?.enabled===true&&!v.paused){
      const phase=v.phaseId,wait=Math.max(200,2300-(performance.now()-tvAbilityPhaseSince));
      tvAbilityTimer=setTimeout(()=>{tvAbilityTimer=0;if(v?.tv&&v.phaseId===phase){render();syncNarration(v);}},wait);
    }
    return;
  }
  if(v.paused)return;
  if(!tvAbilityActive&&tvAbilityQueue.length){
    // Prefer the exact cue if it targets a queued public event; never voice an
    // event under someone else's overlay.
    const cue=v.narrator?.cue,ix=cue?.cueKey==="bunker.ability.used"?tvAbilityQueue.findIndex(e=>e.id===cue.publicEventId):-1;
    if(v.narrator?.enabled===true&&v.voiceGate?.active===true&&v.voiceGate.phaseId===v.phaseId&&v.voiceGate.cueId===cue?.id&&ix<0)return;
    tvAbilityActive=tvAbilityQueue.splice(ix>=0?ix:0,1)[0];
    const active=tvAbilityActive,phase=v.phaseId,limit=performance.now()+145000;
    const expire=()=>{
      if(!v?.tv||v.phaseId!==phase||tvAbilityActive?.id!==active.id)return;
      const c=v.narrator?.cue,g=v.voiceGate;
      if(performance.now()<limit&&g?.active===true&&g.phaseId===phase&&g.cueId===c?.id&&c?.phaseId===phase&&c.cueKey==="bunker.ability.used"&&c.publicEventId===active.id){tvAbilityTimer=setTimeout(expire,250);return;}
      tvAbilityTimer=0;tvAbilityActive=null;
      render();syncNarration(v);
    };
    tvAbilityTimer=setTimeout(expire,tvAbilityDwellMs(active));
  }
}
function tvCurrentAbility(){return tvAbilityActive;}
const abilityVisualOps=Object.freeze({"revealOwn":"reveal","revealOther":"reveal","revealOwnRandom":"reveal","revealOtherRandom":"reveal","revealOwnPair":"reveal","revealOtherPair":"reveal","revealOwnAll":"reveal","mutualReveal":"reveal","mutualRandomReveal":"reveal","revealCategoryOthers":"reveal","revealCategoryAll":"reveal","revealChosenPlus":"reveal","rerollOwn":"reroll","rerollOther":"reroll","rerollOwnRandom":"reroll","rerollOtherRandom":"reroll","rerollOwnPair":"reroll","rerollOtherPair":"reroll","rerollMutual":"reroll","rerollOwnAll":"reroll","rerollCategoryAll":"reroll","swapHidden":"swap","swapRandom":"swap","swapPair":"swap","swapAll":"swap","rotateThree":"swap","rotateAll":"swap","peekOther":"peek","peekOtherRandom":"peek","peekOtherPair":"peek","peekOtherAll":"peek","peekChosenPlus":"peek","peekCategory":"peek","peekEveryoneRandom":"peek","peekReserve":"reserve","peekReservePair":"reserve","doubleVote":"voteBoost","boostOther":"voteBoost","protectSelf":"voteShield","protectOther":"voteShield","deflectSelf":"voteDeflect","deflectOther":"voteDeflect","cancelBoost":"voteCancelBoost","banBoost":"voteBanBoost","discoverNext":"discover","discoverAll":"discover","discoverLast":"discover"});
function abilityOp(event){return event?.effectKind||abilityVisualOps[event?.kind]||"";}
function abilityCardArt(kind){
  return ({reveal:"prop06",reroll:"prop04",swap:"sys12",peek:"sys09",reserve:"prop01",voteBoost:"badge05",voteShield:"badge06",voteDeflect:"stamp03",voteCancelBoost:"sys16",voteBanBoost:"prop07",discover:"prop10"})[abilityVisualOps[kind]]||"badge07";
}
function publicAbilityCards(event){
  if(!event||abilityOp(event)!=="reveal")return [];
  if(Array.isArray(event.revealed))return event.revealed.filter(x=>x.card?.revealed);
  const c=v.roundCards.findLast(x=>x.playerId===event.targetId&&x.card.categoryId===event.categoryId&&x.card.revealed)?.card||v.players?.find(p=>p.id===event.targetId)?.revealed?.find(c=>c.categoryId===event.categoryId&&c.revealed);
  return c?[{playerId:event.targetId,card:c}]:[];
}
function phonePowerArt(a,cls='special atlas-illustration'){
 const op=a?.effectKind||abilityVisualOps[a?.kind];
 return window.ShlyuzApproved.specialIcon?.(op,a?.storyEffect||a?.params,62,cls)||art(abilityCardArt(a?.kind),cls);
}
function abilityEffectArt(event,large=false) {
 const fresh=window.ShlyuzApproved.specialIcon?.(event?.effectKind,event?.storyEffect,118,'special atlas-illustration');
 if(fresh)return '<div class="ability-effect-figures phone-new-special-effect">'+fresh+'</div>';
  const op=abilityOp(event), opened=publicAbilityCards(event), c=opened[0]?.card, closed=art("prop05","ability-effect-icon"), folder=art("prop04","ability-effect-icon"), ballot=art("prop01","ability-effect-icon");
  let left=closed,right=closed,arrow="w08",before="Закрыта",after="Закрыта";
  switch(op){
    case "reveal":right=c?icon(c):art("prop06","ability-effect-icon");after=opened.length>1?"Открыто "+opened.length:"Открыта";break;
    case "reroll":left=folder;right=folder;before="Было";after="Заменено";break;
    case "peek":right=art("sys09","ability-effect-icon");after="Лично";break;
    case "reserve":left=art("prop01","ability-effect-icon");right=art("sys09","ability-effect-icon");before="Резерв";after="Лично";break;
    case "swap":arrow="sys12";before="Досье 1";after="Досье 2";break;
    case "voteBoost":left=ballot;right=ballot;before="×1";after="×2";break;
    case "voteShield":left=ballot;right=art("badge06","ability-effect-icon");before="Выбор";after="Защита";break;
    case "voteDeflect":left=ballot;right=art("stamp03","ability-effect-icon");before="Подсчёт";after="−1";break;
    case "voteCancelBoost":left=ballot;right=ballot;before="×2";after="×1";break;
    case "voteBanBoost":left=ballot;right=art("prop07","ability-effect-icon");before="Усиление";after="Запрет";break;
    case "discover":right=art("prop10","ability-effect-icon");before="Скрыто";after=event.discovered?.length>1?"Отчётов "+event.discovered.length:"Открыто";break;
  }
  return '<div class="ability-effect-figures">'+(large?'':art(abilityCardArt(event.kind),"ability-card-illustration atlas-illustration"))+'<div class="ability-before">'+left+'<span>'+before+'</span></div>'+(large?'<span class="ability-effect-arrow ability-takeover-arrow" aria-hidden="true">→</span>':art(arrow,"ability-effect-arrow"))+'<div class="ability-after">'+right+'<span>'+after+'</span></div></div>';
}
function abilityPublicCaption(event) {
  const op=abilityOp(event), opened=publicAbilityCards(event);
  if(event.storyEffect?.text)return esc(event.storyEffect.text);
  if(['heal','removePhobia','stealInventory'].includes(op)){const r=event.revealed?.find(x=>x.card?.revealed);if(r)return nameOf(r.playerId)+' · '+esc(r.card.text);}
  if(['grantSpecial','cancelSpecial','voteBan'].includes(op))return (event.targetId?nameOf(event.targetId)+' · ':'')+esc(event.text);
  if(opened.length===1){const {playerId,card}=opened[0];return (playerId!==event.playerId?nameOf(playerId)+" · ":"")+esc(card.title)+": "+esc(card.text);}
  if(opened.length>1)return "Открыто "+opened.length+" характеристик · "+[...new Set(opened.map(x=>esc(x.card.title)))].join(", ");
  if(op==="discover"&&event.discovered?.length)
    return event.discovered.length===1?"Раунд "+event.discovered[0].round+" · "+esc(event.discovered[0].text.split(" — ")[0]):"Открыты отчёты раундов "+event.discovered.map(x=>x.round).join(", ");
  if(["voteShield","voteBoost","voteDeflect"].includes(op))return (event.targetId?nameOf(event.targetId)+" · ":"")+esc(event.text);
  return ({
    reroll:"Закрытая карта заменена, значение скрыто.",
    peek:"Значение видит только тот, кто сыграл карту.",
    reserve:"Резерв просмотрен лично; раздача не изменена.",
    swap:"Закрытые карты обменялись, значения остались скрыты.",
    voteBoost:"Двойной вес в следующем обычном голосовании.",
    voteCancelBoost:"Двойной вес отменён до следующего бюллетеня.",
    voteBanBoost:"Усиление голосов в этом бюллетене запрещено."
  })[op]||esc(event.text);
}
function discoveryEntries(){return Array.isArray(v.discoveryEntries)?v.discoveryEntries:(v.discoveries||[]).map((text,i)=>({round:i+1,text}));}
function currentDiscoveryEntry(){return discoveryEntries().find(x=>x.round===v.round);}
function currentDiscovery(){return currentDiscoveryEntry()?.text||"";}
/* Latest reaction from each participant, grouped by actual emoji, never by
   inferred opinion or secret vote. Ten to twelve kinds plus an overflow count
   keeps a sixteen-person burst inside the current speaker's shot. */
// Keep only the pulse owned by this renderer. Enumerating animations after
// each badge write forces a style flush and can cancel unrelated effects.
const reactionPulses=new WeakMap();
function renderReactions(box,now) {
  const latest=new Map();
  for(const r of v.reactions||[]) if(now-r.at<3800 && (!latest.has(r.playerId)||latest.get(r.playerId).at<=r.at))latest.set(r.playerId,r);
  const groups=new Map();
  for(const r of latest.values()){
    const g=groups.get(r.emoji)||{emoji:r.emoji,count:0,at:0};
    g.count++;g.at=Math.max(g.at,r.at);groups.set(r.emoji,g);
  }
  const sorted=[...groups.values()].sort((a,b)=>b.at-a.at||a.emoji.localeCompare(b.emoji));
  const limit=v.tv?(innerWidth>=1500?12:10):4,shown=sorted.slice(0,limit), hidden=sorted.slice(limit).reduce((sum,g)=>sum+g.count,0);
  if(hidden)shown.push({emoji:"__more",count:hidden,at:0});
  const old=new Map([...box.children].map(el=>[el.dataset.reaction,el])), wanted=new Set(shown.map(g=>g.emoji));
  for(const [emoji,el] of old)if(!wanted.has(emoji)){
    reactionPulses.get(el)?.cancel();
    el.remove();
  }
  for(let i=0;i<shown.length;i++){
    const g=shown[i];let el=old.get(g.emoji), fresh=!el;
    if(fresh){
      el=document.createElement("span");el.className="broadcast-reaction-group";el.dataset.reaction=g.emoji;
      if(g.emoji!=="__more")el.innerHTML=reaction(g.emoji)+'<b class="broadcast-reaction-count"></b>';
      else el.classList.add("broadcast-reaction-more");
    }
    const changed=fresh||Number(el.dataset.at)!==g.at||Number(el.dataset.count)!==g.count;
    const label=g.emoji==="__more"?"Другие реакции: "+g.count:g.emoji+" · "+g.count;
    if(changed){
      el.dataset.at=String(g.at);el.dataset.count=String(g.count);el.setAttribute("aria-label",label);el.title=label;
      if(g.emoji==="__more")el.textContent="+"+g.count;
      else el.querySelector(".broadcast-reaction-count").textContent=g.count>1?"×"+g.count:"";
    }
    if(fresh)box.append(el);
    if(el.style.order!==String(i))el.style.order=String(i);
    if(changed&&g.emoji!=="__more"&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      reactionPulses.get(el)?.cancel();
      // Each existing reaction artwork enters with its own small, bounded
      // arc. More energy, no random collisions and no resize/reflow.
      const lane=Array.from(g.emoji).reduce((n,ch)=>n+ch.codePointAt(0),0)%5-2;
      const turn=lane*5,dx=lane*8;
      const frames=fresh?[
        {opacity:0,transform:"translate("+dx+"px,12px) rotate("+turn+"deg) scale(.48)"},
        {opacity:1,transform:"translate("+(-dx/3)+"px,-6px) rotate("+(-turn/3)+"deg) scale(1.12)",offset:.65},
        {opacity:1,transform:"none"}
      ]:[
        {transform:"scale(.94)"},
        {transform:"rotate("+turn/3+"deg) scale(1.16)",offset:.48},
        {transform:"none"}
      ];
      reactionPulses.set(el,el.animate(frames,{duration:420,easing:"cubic-bezier(.16,.76,.25,1)"}));
    }
  }
}
function controls(inline = false) {
  if(ph==="rules")return inline?"":returnControl()+narrationControl()+audioControl()+btn("manage","Передать ведение","wide");
  const next = {
    catastrophe: "Показать бункер",
    shelter: "Перейти к раздаче",
    briefing: "Начать первый раунд",
    round: "Начать выступления",
    defense: "Начать переголосование",
    elimination:
      ps.filter((p) => p.alive).length === v.capacity
        ? "Последнее испытание"
        : v.ballot < v.schedule[v.round - 1]
          ? "Вернуться к обсуждению"
          : "Следующий раунд",
    discussion: v.hasVote ? "Перейти к голосованию" : "Следующий раунд",
    "story-prepare": "Начать голосование",
    "story-vote": "Завершить голосование",
    "story-result": "Продолжить партию",
    vote: "Завершить голосование",
    runoff: "Завершить голосование",
    threat: "Показать итог",
    reveal:
      v.speakerStage === "choose"
        ? "Открыть за игрока"
        : v.speakerStage === "announcing"
          ? "Начать выступление игрока"
          : "Завершить чужую речь",
  };
  const primary = ["intro", "round", "elimination", "defense","story-prepare","story-result"].includes(ph);
  const skip = ph === "reveal" && v.activeId === v.mine;
  const gate = currentVoiceGate();
  const advance =
    skip || ph === "final"
      ? ""
      : btn(
          "advance",
          handles() + (gate?"Пропустить озвучку":next[v.introBeat || ph]),
          "wide " + (gate ? "phone-secondary" : primary ? "gold phone-primary" : ""),
          v.paused || Boolean(gate&&!gate.canSkip),
        );
  const pause =
    (["vote", "runoff","story-vote"].includes(ph) && (v.deadline || v.paused))
      ? btn(
          v.paused ? "resume" : "pause",
          art(v.paused ? "bulb_green" : "bulb_amber") +
            (v.paused ? "Продолжить" : "Пауза"),
          "wide",
        )
      : "";
  if (inline) return primary ? (gate?phoneVoiceNotice():"")+advance : v.paused ? pause : "";
  return (
    pause +
    (ph === "final"
      ? btn("lobby", art("sys13") + "В лобби", "gold wide")
      : advance) +
    returnControl() + narrationControl() + audioControl() + btn("manage", "Передать ведение", "wide")
  );
}
function labelItems(root) {
  const portraits = [
    "Оранжевый с очками", "Мятный с ушками", "Жёлтый в каске", "Розовый с ушками",
    "Фиолетовый в цилиндре", "Зелёный циклоп", "Оранжевый в маске", "Кремовое облако",
    "Голубой с висячими ушами", "Медная лиса", "Мятный робот", "Фиолетовая медуза",
    "Зелёный купол", "Янтарный с листочком", "Розовый с крылышками", "Синий с гребнем",
  ];
  const rxNames = [
    "Аплодисменты",
    "Против",
    "Вопрос",
    "Восклицание",
    "Шок",
    "Смех",
    "Огонь",
    "Череп",
    "Сердце",
    "Идея",
    "Сомнение",
    "Комментарий",
  ];
  for (const el of root.querySelectorAll("button[data-key]")) {
    const [key, id] = el.dataset.key.split(":");
    if (key === "set") {
      // A three-state card mode and a named audience choice are cycling
      // buttons, not on/off switches. Their visible label names the value.
      if (id === "audience" || id === "specialMode") {
        el.removeAttribute("role");
        el.removeAttribute("aria-checked");
      } else {
        el.setAttribute("role", "switch");
        el.setAttribute("aria-checked", String([true, "fast"].includes(v.config[id])));
      }
    }
    if (key === "av"||key==="profile-av") {
      el.setAttribute("aria-label", portraits[id - 1]);
      el.setAttribute("aria-pressed", String(+id === (key==="av"?av:profileAvatar)));
    }
    if (key === "react")
      el.setAttribute("aria-label", rxNames[rx.indexOf(id)] || id);
    if (key === "close") el.setAttribute("aria-label", "Закрыть");
    if (key === "ready")
      el.setAttribute("aria-pressed", String(!!ready(v.mine)));
    if (["vote", "kick", "transfer", "impression"].includes(key) && id)
      el.setAttribute(
        "aria-label",
        {
          vote: "Голос против",
          kick: "Удалить",
          transfer: "Передать ведение",
          impression: "Доверяю",
        }[key] +
          " • " +
          person(id).name,
      );
  }
  root.querySelectorAll("img:not([alt])").forEach((i) => (i.alt = ""));
}
// Preserve the current broadcast shot while only public status changes. Replacing
// the complete main element on every readiness/reaction would cancel animations.
function patchTV(parent, incoming) {
  if(parent instanceof Element&&parent.matches(".ballot-received-heads")){
    // Preserve identities in a receiving pile; only a newly cast ballot
    // creates a new animated head. Server order does not restart old heads.
    const next=new Map([...incoming.children].map(node=>[node.dataset.voter,node]));
    const existing=new Map([...parent.children].map(node=>[node.dataset.voter,node]));
    for(const [id,node] of existing)if(!next.has(id))node.remove();
    for(const [id,node] of next){
      if(!existing.has(id)){
        const added=node.cloneNode(true);
        // Only a live arrival flies. The next poll and reconnect must leave
        // earlier arrivals alone, even when the new row is re-centred.
        parent.append(added);
        if(added.classList.contains('approved-slip')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const land=event=>{
            if(event.target!==added||event.animationName!=='sl-vote-flight')return;
            added.removeEventListener('animationend',land);
            added.removeEventListener('animationcancel',land);
            added.classList.remove('in-flight');
          };
          added.addEventListener('animationend',land);
          added.addEventListener('animationcancel',land);
          added.classList.add('in-flight');
        }
      }
      else{
        const old=existing.get(id);
        if(old.classList.contains('in-flight')){
          node.classList.add('in-flight');
          // Other ballots can arrive mid-flight. Re-centre the destination
          // smoothly but keep this flight's launch vector fixed.
          for(const key of ['--from-x','--from-y'])node.style.setProperty(key,old.style.getPropertyValue(key));
        }
        for(const attr of [...old.attributes])if(!node.hasAttribute(attr.name))old.removeAttribute(attr.name);
        for(const attr of [...node.attributes])if(old.getAttribute(attr.name)!==attr.value)old.setAttribute(attr.name,attr.value);
        patchTV(old,node);
      }
    }
    return;
  }
  const fresh = [...incoming.childNodes];
  for (let i=0;i<fresh.length;i++) {
    const next=fresh[i], old=parent.childNodes[i];
    if (!old) { parent.append(next.cloneNode(true)); continue; }
    if (old.nodeType!==next.nodeType || old.nodeName!==next.nodeName) {
      old.replaceWith(next.cloneNode(true)); continue;
    }
    if (old.nodeType===Node.TEXT_NODE) {
      if(old.nodeValue!==next.nodeValue) old.nodeValue=next.nodeValue;
      continue;
    }
    if(old.nodeType!==Node.ELEMENT_NODE) continue;
    if((old.id==="timer" || old.id==="emoji") && next.id===old.id) continue;
    if(next.hasAttribute('data-retained-room')&&old.dataset.approvedRoom===next.dataset.retainedRoom)continue;
    // Let a new winning question enter. More support for the same text
    // updates its counter in place, even while the ticket is still moving.
    if(next.dataset.question!==old.dataset.question){
      old.replaceWith(next.cloneNode(true));continue;
    }
    // Native equality skips the many unchanged CSS layers of a portrait or
    // room while changed counters and newly cast public slips still update.
    if(old.childElementCount && old.isEqualNode(next))continue;
    if(next.dataset.art==='ok'&&old.dataset.art==='wait'){
      const ready=next.cloneNode(true);
      old.replaceWith(ready);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)ready.animate([
        {scale:.75,rotate:'-16deg'},{scale:1.25,rotate:'7deg',offset:.45},{scale:1,rotate:'0deg'}
      ],{duration:350,easing:'ease-out'});
      continue;
    }
    for (const attr of [...old.attributes]) if (!next.hasAttribute(attr.name)) old.removeAttribute(attr.name);
    for (const attr of [...next.attributes]) if(old.getAttribute(attr.name)!==attr.value) old.setAttribute(attr.name,attr.value);
    patchTV(old,next);
  }
  while(parent.childNodes.length>fresh.length) parent.lastChild.remove();
}
/* The approved illustrated TV view follows server events, never the demo's timeline.
   The original phone controls, sessions, voice gates and server remain authoritative. */
let approvedShotKey="",approvedShotMarkup="",approvedFinalKey="",approvedFinalBeat="",approvedFinalPage=0,
    approvedFinalTimer=0,approvedTransitionTimer=0,approvedPlanClosed=false;
function approvedFit(stage=main.querySelector(".approved-stage")){
  if(!stage)return;
  const scale=String(Math.min(innerWidth/1600,innerHeight/900));
  if(stage.style.getPropertyValue("--approved-tv-scale")!==scale)stage.style.setProperty("--approved-tv-scale",scale);
}
// Only skip parsing a leading, identical backdrop in the same wrapper. Nested
// rooms (e.g. the split final), changed art and new sets take the full path.
function approvedTemplate(old,content){
  const scene=old.querySelector(":scope > .approved-narrator-scene")||old;
  const color=scene.firstElementChild?.dataset.approvedRoom;
  const drawing=color&&window.ShlyuzApproved.roomMarkup?.(color);
  const prefix='<div class="approved-shot">'+(old===scene?'':'<div class="approved-narrator-scene">');
  if(drawing&&content.startsWith(prefix)&&content.startsWith(drawing,prefix.length)){
    content=prefix+'<div data-retained-room="'+esc(color)+'"></div>'+content.slice(prefix.length+drawing.length);
  }
  const temp=document.createElement("template");
  temp.innerHTML=content;
  return temp;
}
function approvedSwapShot(stage,content,descent=false){
  const old=stage.querySelector(":scope > .approved-shot");
  if(!old){stage.innerHTML=content;return false;}
  const temp=approvedTemplate(old,content);
  const next=temp.content.firstElementChild;
  const oldScene=old.querySelector(":scope > .approved-narrator-scene")||old;
  const nextScene=next.querySelector(":scope > .approved-narrator-scene")||next;
  const room=oldScene.firstElementChild,fresh=nextScene.firstElementChild;
  if((oldScene===old)!==(nextScene===next)||!room?.dataset.approvedRoom||
    (room.dataset.approvedRoom!==fresh?.dataset.retainedRoom&&!room.isEqualNode(fresh))){
    if(descent){
      // Move the existing city up with the arriving shelter. Only the live
      // scene owns a caption, audio cue or accessible name during the cut.
      for(const node of [...stage.childNodes])if(node!==old)node.remove();
      old.style.removeProperty("animation");
      old.className="approved-departure";
      old.setAttribute("aria-hidden","true");
      old.inert=true;
      stage.prepend(temp.content);
      approvedTransitionTimer=setTimeout(()=>old.remove(),700);
      return false;
    }
    stage.replaceChildren(temp.content);return false;
  }
  // The order persists across speakers, the actor only within one turn.
  // Story artwork must be identical. A retained turn is reconciled with
  // the latest public face, mood, question, permissions and queue position.
  function layerKey(node){
    if(node.nodeType!==Node.ELEMENT_NODE)return '';
    if(node.dataset.turn)return 'turn:'+node.dataset.turn;
    if(node.dataset.queue)return 'queue:'+node.dataset.queue;
    if(node.hasAttribute('data-story-field'))return 'field';
    return node.hasAttribute('data-story-option')?'option:'+node.dataset.storyOption:'';
  }
  const keyed=scene=>new Map([...scene.children].map(node=>[layerKey(node),node]).filter(([key])=>key));
  const previous=keyed(oldScene),stable=keyed(nextScene);
  for(const [key,node] of stable){
    const prior=previous.get(key);
    if(!prior||(!node.dataset.turn&&!node.dataset.queue&&!prior.isEqualNode(node)))stable.delete(key);
  }
  const before=[...previous.keys()].filter(key=>stable.has(key));
  if(before.join('\0')!==[...stable.keys()].join('\0'))stable.clear();
  const retained=new Set([...stable.keys()].map(key=>previous.get(key)));
  for(const node of [...oldScene.childNodes])if(node!==room&&!retained.has(node))node.remove();
  let anchor=room.nextSibling;
  let liveFlip=false;
  for(const node of [...nextScene.childNodes])if(node!==fresh){
    const key=layerKey(node);
    if(stable.has(key)){
      const prior=previous.get(key);
      if(node.dataset.turn){
        liveFlip=node.dataset.step!=="choose" && (prior.dataset.step==="choose"||old.hasAttribute("data-live-flip")) &&
          !!node.querySelector(".approved-card-front")&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
        prior.dataset.step=node.dataset.step;
      }
      if(node.dataset.turn||node.dataset.queue)patchTV(prior,node);
      anchor=prior.nextSibling;
      continue;
    }
    oldScene.insertBefore(node,anchor);
  }
  old.toggleAttribute("data-live-flip",liveFlip);
  if(oldScene!==old){
    // Keep an unchanged radio cue attached while foreground props change.
    // Replacing its bubble would replay the entrance during the same sentence.
    const lane=oldScene.nextElementSibling,newLane=nextScene.nextElementSibling;
    if(lane?.matches(".approved-narrator-lane")&&newLane?.matches(".approved-narrator-lane")&&
      lane.dataset.narratorCue===newLane.dataset.narratorCue){
      for(const attr of [...lane.attributes])if(!newLane.hasAttribute(attr.name))lane.removeAttribute(attr.name);
      for(const attr of [...newLane.attributes])if(lane.getAttribute(attr.name)!==attr.value)lane.setAttribute(attr.name,attr.value);
      patchTV(lane,newLane);
    }else{
      for(const node of [...old.childNodes])if(node!==oldScene)node.remove();
      for(const node of [...next.childNodes])if(node!==nextScene)old.append(node);
    }
  }
  for(const node of [...stage.childNodes])if(node!==old)node.remove();
  for(const node of [...temp.content.childNodes])if(node!==next)stage.append(node);
  // A continuous set must not zoom or fade to black again. Its new props
  // already enter on their own authored timelines. Cancel the previous
  // whole-shot entrance without a synchronous layout flush.
  old.style.removeProperty("animation");
  return true;
}
function approvedTransitionKind(enteringFinal){
  if(tvCurrentAbility())return "bang";
  if(v.phase==="intro")return ({catastrophe:"light",shelter:"down",briefing:"push"})[v.introBeat]||"cut";
  if(v.phase==="round")return "shutter";
  if(v.phase==="reveal")return v.speakerStage==="choose"?"push":v.speakerStage==="announcing"?"bang":"pass";
  if(v.phase==="discussion")return "pull";
  if(["vote","runoff","threat"].includes(v.phase))return "alarm";
  if(v.phase==="elimination")return "slam";
  if(v.phase==="story-vote")return "signal";
  if(v.phase==="final")return enteringFinal?"seal":"page";
  return "cut";
}
function scheduleApprovedFinal(){
  if(approvedFinalTimer||v.phase!=="final")return;
  const game=v.gameId, goals=v.goalResults||[], hasPlan=!!v.plans?.closed, awards=(v.highlights||[]).some(x=>x.firstPicks>0||x.applause>0||x.votesAgainst>0||x.forecasts>0);
  if(!goals.length&&!hasPlan&&!awards)return;
  const nextBeat=()=>{
    approvedFinalTimer=0;
    if(v.phase!=="final"||v.gameId!==game)return;
    if(document.hidden||(v.voiceGate?.active&&v.voiceGate.phaseId===v.phaseId)){approvedFinalTimer=setTimeout(nextBeat,400);return;}
    if(!approvedFinalBeat) {
      approvedFinalBeat=goals.length?"goals":awards?"honours":"plan";approvedFinalPage=0;
    }else if(approvedFinalBeat==="goals"&&approvedFinalPage+1<Math.ceil(goals.length/8)){
      approvedFinalPage++;
    }else if(approvedFinalBeat==="goals"&&awards){
      approvedFinalBeat="honours";
    }else if(["goals","honours"].includes(approvedFinalBeat)&&v.plans?.closed){
      approvedFinalBeat="plan";
    }else{approvedFinalBeat="";approvedFinalPage=0;}
    render(true);syncNarration(v);
  };
  approvedFinalTimer=setTimeout(nextBeat,approvedFinalBeat?7800:8500);
}
// During a speech, reactions are drawn by clock() and only the air ticket
// follows the vote. Check the rest of the snapshot, including the public card
// and all roster/art changes, before skipping construction of the stage.
function patchTVSpeech(previous,api){
  if(!previous||v.speakerStage!=="speaking"||v.phase!=="reveal"||tvCurrentAbility())return false;
  const fixed=({revision,stamp,serverNow,clock,reactions,floor,...rest})=>JSON.stringify(rest);
  if(fixed(previous)!==fixed(v))return false;
  if(JSON.stringify(previous.floor)===JSON.stringify(v.floor))return true;
  const notice=main.querySelector(".approved-turn-notice");
  if(!notice)return false;
  const temp=document.createElement("template");
  temp.innerHTML=api.turnNotice(v);
  patchTV(notice,temp.content);
  // The full markup no longer describes the live ticket. Reconcile it on
  // the next non-local render even if the previous question wins again.
  approvedShotMarkup="";
  return true;
}
function renderApprovedTV(previous){
  const api=window.ShlyuzApproved;
  if(!api)return false;
  const fk=v.phase==="final"?(v.gameId||v.phaseId):"";
  const enteringFinal=!!fk&&approvedFinalKey!==fk;
  // When the group finishes voting, show the selected plan immediately,
  // even during a multi-page roll of goals. Never replay the seal on a loop.
  const showPlan=!!fk&&!enteringFinal&&!approvedPlanClosed&&v.plans?.closed;
  if(approvedFinalKey!==fk||showPlan){
    clearTimeout(approvedFinalTimer);approvedFinalTimer=0;
    approvedFinalKey=fk;approvedFinalBeat=showPlan?"plan":"";approvedFinalPage=0;
  }
  approvedPlanClosed=!!fk&&!!v.plans?.closed;
  const usable=(v.urls||[]).map((url,i)=>({url,i})).filter(x=>!/^http:\/\/127\./.test(x.url));
  // Do not rotate invitation URLs while someone is scanning one.
  const selected=usable.find(x=>x.url===networkAddress)||usable[0];
  network=selected?.i??0;
  networkAddress=selected?.url??"";
  const urls=[v.urls?.[network],...(v.urls||[]).filter((_,i)=>i!==network)].filter(Boolean);
  const connect=urls[0]||"";
  const qr=connect&&!/^http:\/\/127\./.test(connect)?'<img alt="QR-код подключения" style="width:100%;height:100%;object-fit:contain" src="/qr'+network+'?v='+encodeURIComponent(connect)+'">':'<span style="font:21px approved-bold;color:#17121b;text-align:center;padding:12px">Подключите компьютер к Wi-Fi</span>';
  const cue=tvExactCue(v),active=!!cue,shown=active&&presentedNarration?.id===cue.id&&presentedNarration.phaseId===cue.phaseId;
  const ctx={players:ps,urls:connect&&!/^http:\/\/127\./.test(connect)?urls:[],qr,currentDiscovery:sc?currentDiscovery():"",discoveryDescription:sc?currentDiscoveryEntry()?.description:"",
    metrics:sc?tvMetrics().map(x=>({label:x[2],value:x[1]})):[],rules:v.rulesGuide,narration:{text:active?cue.text:"",active},narratorEnabled:v.narrator?.enabled===true,narrator:shown?{id:cue.id,phaseId:cue.phaseId,text:presentedNarration.comment,speaking:tvSpeakingCue?.id===cue.id&&tvSpeakingCue.phaseId===cue.phaseId}:null,
    voteConstraintText:voteConstraintText(),ability:tvCurrentAbility(),finalBeat:approvedFinalBeat,finalPage:approvedFinalPage};
  const key=[v.gameId||"lobby",v.phaseId,v.phase,v.introBeat,v.rulesGuide?.page,v.activeId,v.speakerStage,ctx.ability?.id,approvedFinalBeat,approvedFinalPage].join("|");
  const changed=approvedShotKey!==key;
  let stage=main.querySelector(".approved-stage");
  if(!changed&&stage?.firstElementChild&&patchTVSpeech(previous,api)){clock();return true;}
  const html=api.render(v,ctx);
  if(html==null)return false;
  if(!document.body.classList.contains("approved-ui"))document.body.classList.add("approved-ui");
  if(!stage){main.innerHTML='<section id="approved-stage" class="approved-stage" data-approved-stage role="img"></section>';stage=main.firstElementChild;}
  const stageLabel=labels[v.introBeat||ph]||"Шлюз";
  if(stage.getAttribute("aria-label")!==stageLabel)stage.setAttribute("aria-label",stageLabel);
  if(stage.dataset.phase!==v.phase)stage.dataset.phase=v.phase;
  approvedFit(stage);
  window.ShlyuzMotion?.observe(stage,v.phase);
  const content='<div class="approved-shot">'+html+'</div><span class="broadcast-instruction approved-stage-caption" data-base-text=""></span>';
  if(changed||!stage.firstElementChild){
    clearTimeout(approvedTransitionTimer);
    const prev=approvedShotKey;
    const animate=!!prev&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
    const kind=animate?approvedTransitionKind(enteringFinal):"";
    const descent=kind==="down"&&!!stage.querySelector(".approved-shot :is(.approved-catastrophe-intro,.approved-catastrophe-backdrop)");
    const continuousSet=approvedSwapShot(stage,content,descent);
    tvShotOpened=performance.now();
    approvedShotKey=key;approvedShotMarkup=html;
    if(animate){
      const f=api.transition(kind,continuousSet);
      const shot=stage.querySelector(".approved-shot");
      if(f.entrance&&!continuousSet&&(kind!=="down"||descent))shot.style.animation=f.entrance+" both";
      if(f.overlay){const fx=document.createElement("div");fx.className="approved-transition";fx.dataset.kind=kind;fx.innerHTML=f.overlay;stage.append(fx);approvedTransitionTimer=setTimeout(()=>fx.remove(),900);}
    }
  }else if(approvedShotMarkup!==html){
    const shot=stage.querySelector(".approved-shot"),temp=approvedTemplate(shot,content);
    approvedShotMarkup=html;
    // Keep active motion, individually updating public text and status. Transition layer is outside this patch.
    patchTV(shot,temp.content.firstElementChild);
    // Only sync the live caption via syncNarration; do not restart audio on every poll.
  }
  scheduleApprovedFinal();
  const announce=$("#announce");if(announce.textContent!==stageLabel)announce.textContent=stageLabel;
  clock();
  return true;
}
function render(keep = false, previous = null) {
  // The TV bridge already installs these registries once for every view.
  if(!v.tv)window.ShlyuzApproved?.setContentArt?.(v.contentArt,v.scenarioCatalog,v.contentAvatars,v.players||v.roster);
  if(v.tv&&network>=v.urls.length)network=0;
  ph = v.phase;
  ps = v.players || v.roster;
  me = v.me;
  boss = v.mine && v.mine === v.leader;
  sc = v.scenario;
  if(v.tv)syncTVAbilityQueue();
  const layoutClass=(v.tv?"tv":"phone")+" "+ph+(v.tv&&document.body.classList.contains("approved-ui")?" approved-ui":"");
  if(document.body.className!==layoutClass)document.body.className=layoutClass;
  if(v.tv){if(renderApprovedTV(previous))return;document.body.classList.remove("approved-ui");main.innerHTML="<h1>Шлюз</h1><p>Ожидание обновления игрового состояния.</p>";return;}
  if(keep&&patchPhoneLive(previous))return;
  // The CSS scene owns its backdrop; no raster preload or background image.
  $("#scene").style.backgroundImage = "";
  $("#scene").dataset.id="approved-css";
  document.body.dataset.beat = v.introBeat || "";
  const header =
    "<header>" +
    logo +
    tag(ph === "lobby" ? "Зона сбора" : !me ? "Пропуск" : labels[v.introBeat || ph]) +
    (v.mine
      ? '<b class="phone-identity">'+miniAvatar(v.mine)+'<span>'+nameOf(v.mine)+'</span>'+(boss?art("sys11"):"")+'</b>'
      : "") +
    "</header>";
  if (ph !== "lobby" && !me) {
    const key=[v.roomInstanceId,v.pairing?.code,v.pairing?.expires].join('|');
    if(main.querySelector('.phone-waiting')?.dataset.waitKey!==key){
      main.innerHTML = header+phoneWaiting();
      main.querySelector('.phone-waiting').dataset.waitKey=key;
      window.approvedPhoneEnhance?.(main,v);
    }
    return;
  }
  if(keep && ph==="lobby" && patchLobbyReady(previous))return;
  let body = "";
  if (ph === "lobby") body = phoneLobby();
  else if(ph==="rules")body=phoneRules();
  else {
    let stat =
      tag(
        ["discussion", "threat", "vote", "runoff","story-vote"].includes(ph)
          ? phoneTally().status
          : (ph==="final"?"Внутри　":"В отборе　") + ps.filter((p) => p.alive).length + " / " + ps.length,
      ) + '<b id="timer"></b>';
    body =
        (["discussion","vote","runoff","defense","threat","final","story-prepare","story-vote","story-result"].includes(ph)||(ph==="intro"&&v.introBeat==="shelter"&&v.story)?"":phoneBrief()) + phoneStatus(stat) +
        (boss && !["intro","round","elimination","defense","story-prepare","story-result"].includes(ph) ? controls(true) : "") +
        (v.paused
          ? '<p class="receipt">Пауза • ' +
            nameOf(v.leader) +
            " продолжит игру</p>"
          : "") +
        (me.alive || ["threat","final"].includes(ph)
          ? ""
          : tag(
              art("sys14") + "Лагерь на поверхности" + art("stamp09", "seal"),
            )) +
        phoneStage() +
        (boss && ["intro","round","elimination","defense","story-prepare","story-result"].includes(ph) ? controls(true) : "") +
        (!["discussion","threat","final"].includes(ph)?phoneAbilityNotice(v.lastAbility):"")+
        (!boss && ["intro", "round", "defense", "elimination","story-prepare","story-result"].includes(ph)
          ? '<p class="hint">Продолжает ведущий • ' + nameOf(v.leader) + "</p>"
          : "") +
        (me.cards.length
          ? "<nav>" +
            btn("hand", art(phoneAbilities().some(a=>(a.canUse||a.pending)&&!a.used)?"badge07":"prop04") + "Мои карты" + (phoneAbilities().some(a=>(a.canUse||a.pending)&&!a.used)?" · "+phoneAbilities().filter(a=>(a.canUse||a.pending)&&!a.used).length:"")) +
            btn("list", art("sys06") + "Игроки") +
            btn("info", trait(8) + "Бункер") +
            btn("journal", trait(15) + "Журнал") +
            "</nav>"
          : "") +
        (boss && ph === "final"
          ? btn("lobby", art("sys13") + "В лобби", "gold wide")
          : "");
  }
  const active = document.activeElement,
    key = keep && active?.dataset?.key;
  if (
    keep &&
    main.contains(active) &&
    active.matches("input,textarea") &&
    (ph !== "lobby" || ps.length < 16)
  ) {
    const tmp = document.createElement("template");
    tmp.innerHTML = header + body;
    for (const sel of [".pick", ".status", "header", "[data-key=join]"]) {
      const fresh = tmp.content.querySelector(sel),
        old = main.querySelector(sel);
      if (fresh && old) old.replaceWith(fresh);
    }
  } else main.innerHTML = header + body;
  labelItems(main);
  phoneSceneMotion(previous); animatePhoneAbility(); window.approvedPhoneEnhance?.(main,v);
  if (key && !modal.open)
    Array.from(main.querySelectorAll("button"))
      .find((el) => el.dataset.key === key)
      ?.focus({ preventScroll: true });
  if (v.paused)
    main
      .querySelectorAll(
        '[data-key=ready],[data-key=advice],[data-key^="react:"]',
      )
      .forEach((el) => (el.disabled = true));
  if (!keep)
    $("#announce").textContent =
      (labels[v.introBeat || ph] || "Лобби") +
      (me?.canReveal ? " • Твой ход" : "");

  clock();
}
function clock() {
  if (!v) return;
  const now = Date.now() + offset;
  if(!v.tv)refreshPreviewControl();
  const timer=$("#timer");
  if(timer){
    const ballot=v.deadline&&["vote","runoff","story-vote"].includes(ph);
    const seconds=ballot?Math.max(0,Math.ceil((v.deadline-now)/1000)):0;
    const label=v.paused
      ? (v.tv&&document.body.classList.contains("approved-ui")?"Пауза":art("sys07")+"Пауза")
      : v.deadline && ph==="discussion" && v.eligible>0 && v.submitted===v.eligible
        ? "Все готовы · переход…"
        : ballot ? String(seconds)+(v.tv?"":" сек") : "";
    if(timer.dataset.clock!==label){timer.innerHTML=label;timer.dataset.clock=label;}
    timer.classList.toggle("broadcast-urgent",!v.paused&&seconds>0&&seconds<=5);
    if(v.tv&&!tvAudioSuspended&&!v.paused&&ballot&&seconds<=5){
      const current=v;
      void audioMixer?.then(m=>{if(v===current)m?.countdown(current,seconds);});
    }
  }
  const box=$("#emoji");
  if(box){
    renderReactions(box,now);
    if(!v.tv)syncPhoneReactions(now);
  }
}
let unconfirmedAction=false;
function connectionStatus(lost) {
  const bar=$("#connection");
  const message=lost?"Связь с ПК потеряна. Восстанавливаем…":"";
  if(bar.textContent!==message)bar.textContent=message;
  let notice=modal.querySelector(".phone-no-network");
  if(lost&&modal.open&&!notice){
    notice=document.createElement("div");
    notice.className="phone-no-network";
    notice.setAttribute("role","status");
    notice.textContent=message;
    modal.prepend(notice);
  }else if(!lost){
    notice?.remove();
    if(unconfirmedAction)note("Связь восстановлена. Проверь, принято ли последнее действие.");
    unconfirmedAction=false;
  }
}
async function request(action) {
  if (busy || (!action && polling)) return;
  const menuSnapshot={menu:modal.dataset.menu,scroll:modal.scrollTop,focus:document.activeElement?.dataset?.audioLevel};
  if (!action) polling = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  let n = ++seq;
  // While the join request is in flight, show its state on touch screens too.
  const joinButton=action?.type==='join'?main.querySelector('[data-key="join"]'):null;
  const joinLabel=joinButton?.innerHTML;
  try {
    if (action) {
      busy = true;
      main.setAttribute("aria-busy", "true");
      if(joinButton){joinButton.disabled=true;joinButton.textContent='Подключаемся…';joinButton.setAttribute('aria-busy','true');}
    }
    let data;
    {
      let res = await fetch("/api" + (!action && v ? "?" + v.stamp : ""), {
        signal: controller.signal,
        method: action ? "POST" : "GET",
        headers: { "X-Screen": screenTV ? "tv" : "mobile" },
        body: action ? JSON.stringify(action) : undefined,
      });
      if (n !== seq) return;
      if(res.status===403) {
        $("#connection").textContent="Адрес подключения отклонён. Откройте актуальный QR-код на ТВ.";
        return;
      }
      if (res.status === 204) {connectionStatus(false);return;}
      data = await res.json();
      if(n!==seq)return;
      connectionStatus(false);
      if (data.error) {
        if(action?.type==="return-seat"&&boss&&lostPlayers().some(p=>p.id===action.targetId)){
          show(phonePairInput(action.targetId));
          modal.dataset.menu="pair";modal.dataset.player=action.targetId;
        }
        note(data.error);
        return;
      }
    }
    if (n !== seq || !data) return;
    if (v?.mine && v.leader !== data.leader && v.mine === data.mine)
      note(
        data.leader === data.mine
          ? "Теперь ты ведущий"
          : "Новый ведущий • " +
              data.roster.find((p) => p.id === data.leader)?.name,
      );
    const restarted = !!v?.roomInstanceId && !!data.roomInstanceId &&
      v.roomInstanceId !== data.roomInstanceId;
    if (restarted) note("Сервер перезапущен. Начните новую партию.");
    else if (v?.mine && !data.mine) note(data.phase==="lobby"?"Ты вышел из комнаты. Можно войти снова.":"Этот телефон отключён от места игрока.");
    if (
      v?.phase === "discussion" &&
      data.phase === "discussion" &&
      ready(v.mine) &&
      !data.players.find((p) => p.id === v.mine)?.ready &&
      data.abilityEvents.length !== v.abilityEvents.length
    )
      note("Сыграна спецкарта. Подтверди готовность заново.");
    const abilityChanged=v?.abilityEvents?.length!==data.abilityEvents?.length;
    const wasWaiting=!v?.mine&&!!v?.pairing&&data.mine;
    const codeExpired=v?.pairing&&!data.pairing&&!data.mine&&!action&&v.gameId===data.gameId;
    const sameParty=v?.gameId&&v.gameId===data.gameId&&v.mine===data.mine&&v.leader===data.leader;
    const keepPairing=sameParty&&!action&&modal.open&&["return-menu","pair"].includes(modal.dataset.menu);
    const rosterChanged=modal.open&&(v?.joinQrIndex!==data.joinQrIndex||JSON.stringify(v?.roster)!==JSON.stringify(data.roster));
    const samePhonePhase=!data.tv&&v?.gameId===data.gameId&&v?.phaseId===data.phaseId&&v?.mine===data.mine&&v?.leader===data.leader;
    // Another participant's special card must not dismiss a legal choice.
    // Revalidate the confirmation after installing authoritative state; refresh
    // an open hand's private data while keeping valid selected targets.
    const retainedHand=!action&&abilityChanged&&samePhonePhase?phoneHandSnapshot():null;
    const retainAbilityConfirmation=!action&&abilityChanged&&samePhonePhase&&modal.open&&["action-confirm","reveal-confirm","voice-skip"].includes(modal.dataset.menu);
    const keepAudioModal=modal.open&&["audio-settings","audio-preview"].includes(action?.type)&&v?.phaseId===data.phaseId&&v?.mine===data.mine&&v?.leader===data.leader;
    if (!keepPairing && (
      v?.phaseId !== data.phaseId ||
      v?.mine !== data.mine ||
      v?.leader !== data.leader ||
      (action&&!keepAudioModal) ||
      (abilityChanged&&!retainedHand&&!retainAbilityConfirmation)
    )) {
      modal.close();
      if (
        action?.type === "join" ||
        (v?.phaseId !== data.phaseId &&
          !(v?.phase === "lobby" && data.phase === "lobby" && !data.mine))
      )
        draft = "";
      if (
        (v?.phaseId !== data.phaseId &&
          !(v?.phase === "lobby" && !data.mine && data.phase === "lobby")) ||
        v?.mine !== data.mine ||
        action?.type === "vote" ||
        ["advice","support-plan","close-plans"].includes(action?.type)
      ) {
        window.scrollTo(0,0);main.scrollTop=0;
      }
    }
    const keep =
      (!action||["react","ask","take-question","forecast"].includes(action.type)) &&
      v?.mine === data.mine &&
      ((v?.phaseId === data.phaseId && v?.leader === data.leader) ||
        (v?.phase === "lobby" && !data.mine && data.phase === "lobby"));
    if (
      v?.phase === "lobby" &&
      data.phase === "lobby" &&
      v.mine &&
      data.mine &&
      v.phaseId !== data.phaseId
    )
      note("Настройки изменились. Подтверди готовность заново.");
    offset = data.clock - Date.now();
    const narrationMenu=menuSnapshot.menu;
    if(v?.phaseId!==data.phaseId||v?.mine!==data.mine||action?.type==='advice')planDraft=null;
    if(!data.tv) rememberPrivateAbility(v,data);
    const previous=v;
    v = data;
    if(v.phase==="lobby"&&chosen&&!v.scenarioOptions?.includes(chosen))chosen="";
    render(keep,previous);
    if(modal.open&&modal.dataset.menu==='radio'&&(v.floor?.locked||me?.radio?.chosen!==null)){
      modal.close();
      if(v.floor?.locked)note('Выступающий уже взял вопрос');
    }
    if(modal.open&&modal.dataset.menu==='forecast'&&
       JSON.stringify(previous?.me?.camp)!==JSON.stringify(me?.camp)){
      if(me?.camp?.targets?.length){show(phoneForecastMenu());modal.dataset.menu='forecast';}
      else modal.close();
    }
    if(previous?.me?.camp?.pick&&me?.camp?.targets&&!me.camp.pick&&previous.phaseId===v.phaseId)
      note('Игрок получил защиту. Выбери новый прогноз.');
    if(wasWaiting)note("Ты снова в игре");
    if(codeExpired)note("Код больше не действует. Запроси новый.");
    if(action?.type==="return-seat")note("Место возвращено · "+person(action.targetId).name);
    if(modal.open&&boss&&rosterChanged){
      const menu=modal.dataset.menu;
      if(menu==="return-menu"||menu==="pair"&&!lostPlayers().some(p=>p.id===modal.dataset.player)){
        openReturnMenu();
        if(menu==="pair")note("Игрок уже на связи");
      }else if(menu==="settings"||menu==="manage"){
        const list=modal.querySelector(".phone-manage");
        if(list){list.outerHTML=manage();labelItems(modal);}
      }else if(menu==="host"){
        const button=modal.querySelector('[data-key="return-menu"]');
        if(button)button.outerHTML=returnControl();
      }
    }
    if(retainedHand&&modal.open)openPhoneHand(retainedHand);
    if(modal.open&&modal.dataset.menu==="reveal-confirm"&&(!pendingReveal||pendingReveal.phaseId!==v.phaseId||!legalRevealCard(pendingReveal.id))){pendingReveal=null;modal.close();note("Карта больше недоступна на этом ходу.");}
    if(modal.open&&modal.dataset.menu==='action-confirm'&&!legalAction(pendingAction?.action)){pendingAction=null;modal.close();note('Действие больше недоступно. Проверь текущий этап.');}
    if(modal.open&&modal.dataset.menu==="voice-skip"){
      const gate=currentVoiceGate(),p=pendingVoiceAdvance;
      if(!p||!boss||p.phaseId!==v.phaseId||(gate&&(!gate.canSkip||gate.cueId!==p.cueId))){
        pendingVoiceAdvance=null;modal.close();
      }else if(!gate){
        // Keep the user's valid transition intent after this same cue finishes.
        const title=modal.querySelector('#voice-skip-title'),copy=title?.nextElementSibling,confirm=modal.querySelector('[data-key="voice-skip-confirm"]');
        if(title)title.textContent='Озвучка завершилась';
        if(copy)copy.textContent='Продолжить этап?';
        if(confirm)confirm.textContent='Продолжить';
      }
    }
    syncNarration(data);
    if(modal.open&&boss)refreshPreviewControl();
    const voiceStatus=modal.open&&modal.querySelector(".voice-status");
    if(voiceStatus&&boss&&v.narratorSettings)voiceStatus.textContent=narrationStatusText(v.narratorSettings);
    if(keepAudioModal&&boss){syncAudioControls();}
    else if((action?.type==="narration"||action?.type==="audio-settings")&&boss){
      if(narrationMenu==="settings"&&ph==="lobby"){show(settings());modal.dataset.menu="settings";}
      else if(ph!=="lobby"){show(title("Ведущий")+controls());modal.dataset.menu="host";}
      modal.scrollTop=menuSnapshot.scroll;
      if(menuSnapshot.focus)modal.querySelector('[data-audio-level="'+menuSnapshot.focus+'"]')?.focus({preventScroll:true});
      note(action.type==="audio-settings"?"Настройки звука сохранены":v.narratorSettings?.voiceAvailable?(v.narratorSettings.enabled?"Диктор включён":"Диктор отключён"):(v.narratorSettings?.enabled?"Комментарии включены":"Комментарии скрыты"));
    }
    if (action?.type === "settings" && boss && ph === "lobby") {
      show(settings());
      modal.dataset.menu = "settings";
      modal
        .querySelector('[data-key="set:' + Object.keys(action.value)[0] + '"]')
        ?.focus();
    }
    if (
      modal.open &&
      modal.dataset.menu === "host" &&
      boss &&
      ph !== "lobby" &&
      !!(["vote", "runoff", "story-vote"].includes(ph) && (v.deadline || v.paused)) !==
        !!modal.querySelector("[data-key=pause],[data-key=resume]")
    ) {
      show(title("Ведущий") + controls());
      modal.dataset.menu = "host";
    }
    if (action?.type === "impression") note("Выбор сохранён");
    if(action?.type==="profile")note("Пропуск обновлён");
    if (action?.type === "cancelAbility") note("Очередь отменена. Спецкарта возвращена в руку.");
    if(action?.type==="ability"){
      const used=phoneAbilities().find(a=>phoneAbilityId(a)===action.abilityId)||(!action.abilityId?phoneAbilities()[0]:null);
      const inspected=used?.inspectedCards?.length?used.inspectedCards:(used?.inspected?[used.inspected]:[]);
      if(used?.pending||used?.timing==="queued")note("Спецкарта в очереди · "+used.title);
      else if(used?.used&&!inspected.length)note("Спецкарта применена · "+used.title);
      if(used?.used&&inspected.length){
        const event=v.abilityEvents?.findLast(e=>e.playerId===v.mine&&e.kind===used.kind);
        const receipt={gameId:v.gameId,round:v.round,id:event?.id||used.kind,kind:used.kind,title:used.title,changed:[],inspected};
        show(title("Только для тебя")+phonePrivateAbility(receipt)+btn("hand",art("prop05")+"Мои карты","wide"));
        const heading=modal.querySelector(".phone-ability-private h3");
        if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
      }
    }
  } catch (e) {
    if (n === seq) {
      connectionStatus(true);
      if(action)unconfirmedAction=true;
    }
    console.warn(e);
  } finally {
    clearTimeout(timeout);
    if (action) {
      busy = false;
      main.removeAttribute("aria-busy");
      if(joinButton?.isConnected){joinButton.innerHTML=joinLabel;joinButton.disabled=false;joinButton.removeAttribute('aria-busy');}
    } else polling = false;
  }
}
document.onkeydown = (e) => {
  if (e.key === "Enter" && !e.isComposing && e.target.matches("input:not([type=range])")){
    if(e.target.id==="pair-digits"){e.preventDefault();modal.querySelector('[data-key^="pair-check:"]')?.click();return;}
    if(e.target.id==="profile-name"){e.preventDefault();modal.querySelector("[data-key=profile-save]")?.click();return;}
    main.querySelector("[data-key=join]")?.click();
  }
};
document.oninput = (e) => {
  if(e.target.matches('input[data-audio-level]')){const el=e.target,out=el.closest('label')?.querySelector('output'),key=el.dataset.audioLevel,n=Number(el.value);if(out)out.value=el.value+'%';if(boss&&v.audioSettings&&Object.hasOwn(audioLabels,key)&&Number.isInteger(n)&&n>=0&&n<=100)queueAudioSettings({[key]:n});return;}
  if (e.target.matches("input,textarea")) e.target.setCustomValidity("");
  if(e.target.id==="pair-digits"){e.target.value=e.target.value.replace(/\D/g,"");return;}
  if(e.target.id==="profile-name")return;
  if (e.target.matches("input,textarea")) draft = e.target.value;
  if (e.target.matches("textarea") && $("#plan-size")) $("#plan-size").textContent=draft.length+" / 240";
  if (e.target.id === "scenario") chosen = e.target.value;
};
document.addEventListener("change",e=>{const el=e.target;if(el.matches?.('input[data-audio-level]')&&boss&&v.audioSettings){const key=el.dataset.audioLevel,n=Number(el.value);if(Object.hasOwn(audioLabels,key)&&Number.isInteger(n)&&n>=0&&n<=100)queueAudioSettings({[key]:n},true);}});
document.onclick = (e) => {
  let b = e.target.closest("button[data-key]");
  if (!b || busy) return;
  if(!modal.open&&main.contains(b)){
    const trigger={key:b.dataset.key};modalTrigger=trigger;
    queueMicrotask(()=>{if(modalTrigger===trigger)modalTrigger=null;});
  }
  let [type, ...xs] = b.dataset.key.split(":"),
    x = xs.join(":"),
    a = { type, phaseId: v.phaseId };
  switch (type) {
    case "host":
      show(title("Ведущий") + controls());
      modal.dataset.menu = "host";
      return;
    case "help":
      return show(handbook());
    case "journal":
      show(journal());
      modal.dataset.menu = "journal";
      return;
    case "stories":
      return chooseStory();
    case "choose":
      chosen = x;
      modal.close();
      return render();
    case "close":
      return modal.close();
    case "av":
      av = +x;
      return render();
    case "join":
      if (!draft.trim()) {
        const field = $("input");
        field.setCustomValidity("Введи имя");
        field.reportValidity();
        return;
      }
      a.value = draft.trim();
      a.avatar = av;
      break;
    case "profile-edit":
      if(ph!=="lobby"||!v.mine)return;
      profileAvatar=Number(person(v.mine).avatar)||1;
      show(approvedProfileEditor());modal.dataset.menu="profile";return;
    case "profile-av": {
      if(ph!=="lobby"||!v.mine)return;
      const n=Number(x);if(!avatarSlots().includes(n)||ps.some(p=>p.id!==v.mine&&p.avatar===n)){note("Этот аватар уже занят.");return;}
      profileAvatar=n;
      const value=modal.querySelector("#profile-name")?.value||"";
      show(approvedProfileEditor(value));modal.dataset.menu="profile";return;
    }
    case "profile-save": {
      if(ph!=="lobby"||!v.mine)return;
      const field=modal.querySelector("#profile-name");const name=field?.value.trim()||"";
      if(!name||name.length>32){field?.setCustomValidity("Введите имя от 1 до 32 символов");field?.reportValidity();return;}
      if(ps.some(p=>p.id!==v.mine&&p.avatar===profileAvatar)){note("Этот аватар уже занят. Выберите другой.");return;}
      a.type="profile";a.value={name,avatar:profileAvatar};break;
    }
    case "settings":
      show(settings());
      modal.dataset.menu = "settings";
      return;
    case "manage":
      show(manage());modal.dataset.menu="manage";return;
    case "return-menu":
      if(boss&&ph!=="lobby")openReturnMenu();
      return;
    case "pair":
      if(!boss||!lostPlayers().some(p=>p.id===x))return;
      show(phonePairInput(x));
      modal.dataset.menu="pair";modal.dataset.player=x;
      modal.querySelector("#pair-digits").focus();
      return;
    case "pair-check": {
      const field=modal.querySelector("#pair-digits");
      if(!field||!/^\d{6}$/.test(field.value)){
        field?.setCustomValidity("Введи шесть цифр с нового телефона");field?.reportValidity();return;
      }
      Object.assign(a,{type:"return-seat",targetId:x,code:field.value,confirm:true});
      return showActionConfirm(a,"Вернуть место?",phoneRosterRow({id:x})+
        '<p>Сверь код <b>'+a.code+'</b> на телефоне игрока. Его карты и управление перейдут на этот телефон. Старый доступ закроется.</p>',
        "Вернуть место","return-menu");
    }
    case "info":
      return show(info());
    case "hand":
      return openPhoneHand();
    case "crew":
      $("#crew")?.focus({preventScroll:true});
      $("#crew")?.scrollIntoView({block:"start"});return;
    case "resources":
      if(me?.canAdvise)show(phoneResources());
      return;
    case "resource-pick": {
      const owner=ps[Number(xs[0])],card=owner?.revealed?.[Number(xs[1])];
      if(!me?.canAdvise||!card)return;
      planDraft={playerId:owner.id,cardId:card.id};
      modal.close();render();$("textarea")?.focus();return;
    }
    case "detach":
      planDraft=null;render();$("textarea")?.focus();return;
    case "support-plan":
      a.targetId=x;
      return showActionConfirm(a,"Поддержать этот план?",'<p>'+nameOf(x)+'</p><p>'+esc(v.advice[x])+'</p><p>Изменить голос нельзя.</p>',"Поддержать план");
    case "close-plans":
      a.confirm=true;
      return showActionConfirm(a,"Закончить выбор?",'<p>Получено голосов — '+v.plans.submitted+' из '+ps.length+'. Остальные уже не смогут проголосовать.</p>',"Подвести итог");
    case "lobby":
      return showActionConfirm(a,"Вернуть всех в лобби?","<p>Итоги и советы этой партии исчезнут со всех экранов.</p>","В лобби");
    case "list":
      return show(title(art("badge06") + "Игроки") + join(ps.map(dossier)));
    case "audio-fx":
      if(!boss||!v.audioSettings||!v.audioChannels?.voice)return;
      if(x!=="dry"&&x!=="default")return;
      Object.assign(audioPending,x==="dry"?Object.fromEntries(Object.keys(voiceFxDefaults).map(id=>[id,0])):voiceFxDefaults);
      for(const el of modal.querySelectorAll('input[data-audio-level]'))if(Object.hasOwn(voiceFxDefaults,el.dataset.audioLevel)){el.value=audioPending[el.dataset.audioLevel];const out=el.closest("label")?.querySelector("output");if(out)out.value=el.value+"%";}
      queueAudioSettings({},true);return;
    case "audio-preview":
      if(!boss||ph!=="lobby"||previewState().disabled)return;
      b.disabled=true;b.textContent="Проба запрошена…";break;
    case "audio-mute":
      if(!boss||!v.audioSettings)return;
      a.type="audio-settings";a.value={muted:!v.audioSettings.muted};
      break;
    case "narration-nicknames":
      if(!boss||ph!=="lobby"||!v.narratorSettings)return;
      a.value=!v.narratorSettings.nicknames;break;
    case "narration":
      if(!boss||!v.narratorSettings)return;
      a.value=!v.narratorSettings.enabled;
      break;
    case "set":
      a.type = "settings";
      a.value = {
        [x]:
          x === "audience"
            ? v.config.audience === "adult" ? "family" : "adult"
            : x === "pace"
            ? v.config.pace === "fast"
              ? "standard"
              : "fast"
            : x === "specialMode"
              ? ({mixed:"abilities",abilities:"off",off:"mixed"}[v.config.specialMode]||"mixed")
              : !v.config[x],
      };
      break;
    case "rule-next":
    case "rule-skip":
      if(!boss||ph!=="rules")return;
      if(currentVoiceGate()){if(!currentVoiceGate().canSkip)return;return showVoiceAdvance(type);}
      break;
    case "bot-add":
      if(!boss||ph!=="lobby")return;
      a.count=+x;break;
    case "bot-remove":
      if(!boss||ph!=="lobby")return;
      a.targetId=x;break;
    case "bot-clear":
      if(!boss||ph!=="lobby")return;
      break;
    case "bot-fast":
      if(!boss||ph!=="lobby"||!v.botSettings)return;
      a.value=!v.botSettings.fast;break;
    case "ready":
      a.value = !ready(v.mine);
      break;
    case "start":
      a.scenarioId = chosen || undefined;
      break;
    case "reveal":
      return showRevealConfirm(x);
    case "reveal-cancel":
      pendingReveal=null;modal.close();return;
    case "reveal-confirm": {
      const p=pendingReveal;pendingReveal=null;
      if(!p||p.id!==x||p.phaseId!==v.phaseId||!legalRevealCard(x)){
        modal.close();note("Ход изменился. Выбери доступную карту заново.");void request();return;
      }
      a.type="reveal";a.cardId=x;a.phaseId=p.phaseId;modal.close();break;
    }
    case "begin-speech":
      if(!me?.canBeginSpeech)return;
      a.skipNarration=true;
      break;
    case "voice-skip-cancel":
      pendingVoiceAdvance=null;modal.close();return;
    case "voice-skip-confirm": {
      const p=pendingVoiceAdvance;pendingVoiceAdvance=null;
      const gate=currentVoiceGate();
      if(!p||!boss||p.phaseId!==v.phaseId||(gate&&(!gate.canSkip||gate.cueId!==p.cueId))){modal.close();note("Этап или реплика изменились. Подтверди переход заново.");void request();return;}
      a.type=p.type;a.phaseId=p.phaseId;a.skipCueId=p.cueId;a.skipNarration=!!gate;a.confirm=true;modal.close();break;
    }
    case "radio-menu":
      if(!me?.radio||me.radio.chosen!==null||v.floor?.locked)return;
      show(phoneQuestionMenu());modal.dataset.menu='radio';return;
    case "ask":
      if(!me?.radio||me.radio.chosen!==null||v.floor?.locked||!me.radio.choices[Number(x)])return;
      a.value=Number(x);break;
    case "take-question":
      if(!me?.canDone||v.floor?.locked||v.floor?.id!==Number(x))return;
      a.value=Number(x);break;
    case "forecast-menu":
      if(!me?.camp?.targets?.length)return;
      show(phoneForecastMenu());modal.dataset.menu='forecast';return;
    case "forecast":
      if(!me?.camp?.targets?.includes(x))return;
      a.targetId=x;break;
    case "react":
      if(phoneReactionPending(Date.now()+offset))return;
      a.value = x;
      break;
    case "impression":
      if (!x)
        return show(
          title("Кому доверяешь?") +
            join(
              ps
                .filter((p) => p.id !== v.mine)
                .map((p) => row(p, btn("impression:" + p.id, "Выбрать"))),
            ),
        );
      a.targetId = x;

      break;
    case "story-vote": {
      a.targetId=x;return showActionConfirm(a,"Подтвердить выбор?",phoneStoryConfirmBody(x),"Голосовать");
    }
    case "story-contribute": {
      let cardId;try{cardId=decodeURIComponent(xs.slice(1).join(":"));}catch{return;}
      a.targetId=xs[0];a.cardId=cardId;
      if(typeof phoneCanStoryContribute!=="function"||!phoneCanStoryContribute(a.targetId,cardId))return;
      return showActionConfirm(a,"Предложить вклад?",phoneStoryContributionConfirmBody(a.targetId,cardId),"Предложить");
    }
    case "kick":
    case "transfer":
    case "vote": {
      a.targetId=x;
      const openVote=v.config?.anonymousVote===false;
      const verbs={vote:['Изгнать участника?',openVote?'Открыто проголосовать':'Подтвердить голос'],kick:['Удалить из лобби?','Удалить'],transfer:['Передать ведение?','Передать ведение']};
      const hint={vote:openVote?'Твой выбор окончательный. После подтверждения твоё имя и выбор будут видны на общем экране.':'Твой выбор окончательный. Другие игроки не увидят, за кого ты проголосовал.',kick:'Место игрока освободится.',transfer:'Управление партией перейдёт этому участнику.'};
      return showActionConfirm(a,verbs[type][0],phoneRosterRow({id:x})+'<p>'+hint[type]+'</p>',verbs[type][1],type==='vote'?null:'manage');
    }
    case 'action-cancel': return cancelAction();
    case 'action-confirm': {
      const p=pendingAction;pendingAction=null;
      if(!legalAction(p?.action)){modal.close();note('Действие больше недоступно. Проверь текущий этап.');void request();return;}
      modal.close();return request(p.action);
    }
    case "ability": {
      const selected=phoneAbilities().find(a=>phoneAbilityId(a)===x)||(!x?phoneAbilities()[0]:null);
      const select=selected?document.getElementById(selected.id?"power-"+phoneAbilityId(selected):"power"):null;
      const option=selected?.options?.find(o=>phoneOptionKey(o)===select?.value);
      if(!selected?.canUse||selected.pending||selected.used||!option||!select?.selectedOptions?.length){
        note("Эта цель больше недоступна. Выбери другую.");
        return openPhoneHand();
      }
      Object.assign(a,{targetId:option.targetId,categoryId:option.categoryId,cardId:option.cardId,confirm:true});
      if(selected.id)a.abilityId=selected.id;
      return showActionConfirm(a,selected.timing==='later'?'Запланировать спецкарту?':'Сыграть спецкарту?',phoneAbilityConfirmBody(selected,option),selected.timing==='later'?'Запланировать':'Применить','hand');
    }
    case "cancel-ability": {
      const selected=phoneAbilities().find(a=>phoneAbilityId(a)===x);
      if(!selected?.pending&&selected?.timing!=="queued")return;
      a.type="cancelAbility";a.abilityId=phoneAbilityId(selected);break;
    }
    case "advice":
      if (!draft.trim()) {
        const field = $("textarea");
        field.setCustomValidity("Напиши совет группе");
        field.reportValidity();
        return;
      }
      a.value = draft.trim();
      if(planDraft){a.targetId=planDraft.playerId;a.cardId=planDraft.cardId;}
      break;
    case "advance":
      if(currentVoiceGate()){if(!boss||!currentVoiceGate().canSkip)return;return showVoiceAdvance(type);}
      if (
        (ph === "discussion" && v.submitted < v.quorum) ||
        ["vote", "runoff", "story-vote", "threat"].includes(ph) ||
        ph === "reveal"
      ) {
        a.confirm=true;
        const reason=ph==='reveal'?v.speakerStage==='choose'?'Автоматически раскрыть карту за игрока?':v.speakerStage==='announcing'?'Начать речь игрока, не дожидаясь диктора?':'Завершить выступление игрока '+person(v.activeId).name+'?':'Завершить этап досрочно?';
        return showActionConfirm(a,reason,'<p>Партия продолжится без ожидания остальных действий текущего этапа.</p>','Продолжить этап','host');
      }
      break;
  }
  request(a);
};
setInterval(clock, 250);
setInterval(() => request(), 550);
window.addEventListener("online",()=>request());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)request();});
// Cancel a spoken card promptly on start-speech, without speeding all other polls.
setInterval(() => { if(screenTV && v?.speakerStage==="announcing")request(); }, 150);
request();

function adjustTV() {
  if (!v?.tv) return;
  if(document.body.classList.contains("approved-ui")){approvedFit();return;}
  main.style.zoom = "";
  main.style.minHeight = "calc(100vh - 1px)";
  if (main.offsetHeight > innerHeight) {
    let scale = Math.min(1, (innerHeight - 4) / main.offsetHeight);
    main.style.zoom = scale;
    main.style.minHeight = (innerHeight - 2) / scale + "px";
  }
}
let frame = 0;
function queueFit() {
  if (v?.tv && !frame)
    frame = requestAnimationFrame(() => {
      frame = 0;
      adjustTV();
    });
}
window.addEventListener("resize",queueFit);
document.fonts.ready.then(adjustTV);
main.addEventListener(
  "load",
  (e) => {
    if (e.target.tagName === "IMG" && !e.target.closest("#emoji,#timer"))
      queueFit();
  },
  true,
);
