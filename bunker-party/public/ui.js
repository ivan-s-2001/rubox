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
let audioMixer=null,narrationPlayback=null,tvAudioSuspended=false;
let tvAbilityDwellMs=()=>2450;
function startTVAudio(){
  if(!screenTV||audioMixer)return;
  const mix=audioMixer=Promise.all([import("/audio-mixer.js"),import("/audio-manifest.js")]).then(([m,a])=>{
    tvAbilityDwellMs=event=>m.abilityPresentationMs(event,a.AUDIO_MANIFEST);
    return m.createAudioMixer({manifest:a.AUDIO_MANIFEST});
  }).catch(()=>null);
  narrationPlayback=Promise.all([import("/local-tts-tv.js"),mix]).then(([m,instance])=>instance?m.createTVNarration({createAudio:()=>instance.createVoiceElement(),onPlayback:tvCinematicPlayback}):null).catch(()=>null);
}
startTVAudio();
if(screenTV){for(const event of ["pointerdown","keydown"])document.addEventListener(event,()=>{void audioMixer?.then(m=>m?.unlock());});}
let narrativeTimer=0,narrativeSerial=0,tvShotOpened=0,lastNarrationCue="",narrationCueAt=0;
let presentedNarration=null,lastNarrationKey="",lastNarrationPhase="";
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
function tvNarrationFooter(base){
  const p=presentedNarration,c=v?.narrator?.cue;
  if(!p||!c||p.id!==c.id||p.phaseId!==v.phaseId||!tvCueKeys(v).includes(c.cueKey))return '<span class="broadcast-instruction">'+esc(base)+'</span>';
  return '<span class="broadcast-instruction broadcast-narration'+(p.compact?' broadcast-narration-compact':'')+'" role="status" data-base-text="'+esc(base)+'" data-narration-cue="'+esc(p.id)+'" aria-label="'+esc(p.full+(p.compact?' '+base:''))+'" title="'+esc(p.full)+'">'+tvNarrationMarkup({...p,baseText:base})+'</span>';
}
function tvCueKeys(data) {
  if(data.paused)return [];
  if(data.phase==="rules")return ["bunker.rules."+data.rulesGuide?.key];
  if(data.phase==="intro")return ["bunker.intro."+data.introBeat];
  if(data.phase==="story-prepare")return ["bunker.story.prepare"];
  if(data.phase==="story-vote")return [data.story?.ballot?.kind==="secret"?"bunker.story.secret":"bunker.story.choice"];
  if(data.phase==="story-result")return [data.story?.result?.kind==="secret"?"bunker.story.discovery":"bunker.story.consequence"];
  if(data.phase==="round")return ["bunker.round.open"];
  if(data.phase==="reveal")return data.speakerStage==="choose"?["bunker.reveal.turn"]:data.speakerStage==="announcing"?["bunker.reveal.card-open"]:[];
  if(data.phase==="discussion")return ["bunker.discussion.open","bunker.reveal.card",...(data.eligible>0&&data.submitted===data.eligible?["bunker.discussion.ready"]:[]),...(data.lastAbility?.round===data.round&&(!tvAbilityActive||tvAbilityActive.id===data.lastAbility.id)?["bunker.ability.used"]:[])];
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
  void audioMixer?.then(m=>m?.sync(data,shownPower));
  markTVPublicFields(data);
  const seq=++narrativeSerial;clearTimeout(narrativeTimer);
  const c=data.narrator?.cue;
  if(tvCinematic&&!tvCinematic.ending&&!tvCinematic.cueId&&data.narrator?.enabled===true&&c?.phaseId===tvCinematic.phaseId&&tvCueKeys(data).includes(c.cueKey)){
    const slate=tvCinematic;slate.cueId=c.id;
    const hold=slate.node.dataset.cinematicKind==="catastrophe"?3200:slate.node.dataset.cinematicKind==="card-open"?1900:2000;
    clearTimeout(tvCinematicTimer);tvCinematicTimer=setTimeout(endTVCinematic,Math.max(0,slate.opened+hold-performance.now()));
  }
  const visibleAbilityCue=x=>x?.cueKey!=="bunker.ability.used"||(!!x.publicEventId&&main.querySelector(".broadcast-ability[data-ability-id]")?.dataset.abilityId===x.publicEventId);
  const cue=data.narrator?.enabled===true&&c?.phaseId===data.phaseId&&tvCueKeys(data).includes(c.cueKey)&&visibleAbilityCue(c)?c:null;
  const instruction=main.querySelector(".broadcast-instruction");
  if(!cue||presentedNarration?.id!==cue.id){
    presentedNarration=null;
    if(instruction?.classList.contains("broadcast-narration")){
      instruction.textContent=instruction.dataset.baseText||"";
      instruction.classList.remove("broadcast-narration","broadcast-narration-compact");
      for(const attr of ["role","aria-label","title","data-narration-cue"])instruction.removeAttribute(attr);
    }
  }
  if((cue?.id||"")!==lastNarrationCue){
    const soft=!data.paused&&lastNarrationPhase!==data.phaseId&&["bunker.vote.open","bunker.vote.tie"].includes(lastNarrationKey);
    lastNarrationCue=cue?.id||"";lastNarrationKey=cue?.cueKey||"";lastNarrationPhase=cue?.phaseId||"";
    narrationCueAt=performance.now();void narrationPlayback.then(p=>p?.sync(null,{soft}));
  }
  if(!cue)return;
  const apply=()=>{
    if(seq!==narrativeSerial||v?.phaseId!==cue.phaseId||v?.narrator?.cue?.id!==cue.id||!visibleAbilityCue(cue))return;
    const el=main.querySelector(".broadcast-instruction");
    if(el){
      const base=el.classList.contains("broadcast-narration")?el.dataset.baseText||"":el.textContent;
      const p=tvNarrationPresentation(data,cue,base),markup=tvNarrationMarkup(p),label=p.full+(p.compact?' '+base:'');
      if(el.dataset.narrationCue!==p.id||el.getAttribute("aria-label")!==label||presentedNarration?.visible!==p.visible||presentedNarration?.compact!==p.compact){
        el.dataset.baseText=base;el.dataset.narrationCue=p.id;el.innerHTML=markup;
        el.classList.add("broadcast-narration");el.classList.toggle("broadcast-narration-compact",p.compact);
        el.setAttribute("role","status");el.setAttribute("aria-label",label);el.setAttribute("title",p.full);
      }
      presentedNarration=p;
    }
    const media=data.narration?.phaseId===data.phaseId&&data.narration?.cueId===cue.id?data.narration:null;
    void narrationPlayback.then(p=>{if(seq===narrativeSerial)p?.sync(media);});
  };
  // These are presentation sync offsets only: the server never delays a player's action.
  const shotDelay=({rules:560,catastrophe:510,shelter:570,briefing:560,round:530,reveal:420,discussion:560,vote:450,runoff:450,elimination:810,threat:470,final:590})[data.introBeat||data.phase]||350;
  const cueDelay=cue.cueKey==="bunker.ability.used"?300:0;
  const delay=matchMedia("(prefers-reduced-motion: reduce)").matches?0:Math.max(0,tvShotOpened+shotDelay-performance.now(),narrationCueAt+cueDelay-performance.now());
  narrativeTimer=setTimeout(apply,delay);
}
window.addEventListener("pagehide",()=>{
  clearTimeout(tvAbilityTimer);tvAbilityTimer=0;clearTimeout(narrativeTimer);narrativeSerial++;
  if(!screenTV)return;
  tvAudioSuspended=true;
  clearTVCinematic();clearTVActorFlight();tvRoundReveals.forEach(a=>a.cancel());tvRoundReveals=[];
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
function lineup(list, sub = () => "", cls = "") {
  return (
    '<div class="line ' +
    cls +
    '" style="--cols:' +
    Math.min(8, list.length > 8 ? Math.ceil(list.length / 2) : list.length) +
    '">' +
    join(
      list.map(
        (p, i) =>
          '<div class="passport" style="--r:' +
          [-4, 2, -2, 4, -3, 3, 1, -1][i % 8] +
          'deg">' +
          '<div class="portrait">' +
          avatar(p.id) +
          (p.id === v.leader ? art("badge02", "crest") : "") +
          "</div>" +
          "<strong>" +
          nameOf(p.id) +
          "</strong>" +
          tag(sub(p)) +
          "</div>",
      ),
    ) +
    "</div>"
  );
}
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
  if(a.type==='kick'||a.type==='transfer') return !!boss && a.targetId!==v.mine && (a.type!=='kick'||ph==='lobby') && v.roster.some(p=>p.id===a.targetId&&(a.type!=='transfer'||!p.bot));
  if(a.type==='ability') {
    const card=phoneAbilities().find(c=>phoneAbilityId(c)===a.abilityId)||(!a.abilityId?phoneAbilities()[0]:null);
    return !!card?.canUse&&!card.used&&!card.pending&&card.timing!=='queued'&&card.options.some(o=>o.targetId===a.targetId&&o.categoryId===a.categoryId);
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
  if(back==='manage'&&boss){show(manage());return;}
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
const audioLabels={master:"Общая громкость",music:"Музыка",ambience:"Окружение",sfx:"Эффекты",voice:"Диктор",voiceSpace:"Атмосфера диктора"};
function audioControl(){
  const a=v.audioSettings;if(!boss||!a)return "";
  return '<section class="audio-controls"><h3>Звук телевизора</h3>'+btn("audio-mute",art(a.muted?"sys02":"sys01")+(a.muted?"Включить звук":"Выключить звук"),"wide")+
    Object.entries(audioLabels).filter(([id])=>id==="master"||v.audioChannels?.[id]).map(([id,label])=>'<label class="audio-level"><span>'+label+'<output>'+a[id]+'%</output></span><input type="range" min="0" max="100" step="5" data-audio-level="'+id+'" aria-label="'+label+'" value="'+a[id]+'"></label>').join("")+
    '<p class="hint">Звук звучит только на общем экране. '+(v.audioChannels?.voice?'Музыка и эффекты затихают во время речи диктора. ':'')+'Если браузер не запустил звук автоматически, один раз нажмите на общий экран.</p></section>';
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
    "<h3>Передать ведение</h3>" +
    join(
      v.roster
        .filter((p) => p.id !== v.mine)
        .map((p) =>
          row(
            p,
            (p.bot===true?"":btn("transfer:" + p.id, "Передать")) +
              (ph === "lobby"
                ? btn(
                    "kick:" + p.id,
                    art("sys16", "glyph", "Удалить"),
                    "danger",
                  )
                : ""),
          ),
        ),
    )
  );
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
function lobbyUI() {
  if (v.tv)
    return (
      '<section class="home"><div><div class="stripe">ПРОТОКОЛ ВЫЖИВАНИЯ</div><h1>ШЛЮЗ</h1>' +
      tag(
        art("sys04") +
          "Лобби　 /　<span class=counter>" +
          num(ps.length) +
          "</span>" +
          " ИЗ 16　 •　 от 4 игроков",
      ) +
      "</div>" +
      ('<aside><img src="/qr' +
        network + "?v=" + encodeURIComponent(v.urls[network]||"") +
        '"><b>Войти в игру</b>' +
        esc(v.urls[network]?.replace("http://", "")) +
        "</aside>") +
      "</section>" +
      (ps.length
        ? lineup(
            ps,
            (p) =>
              (v.leader === p.id ? "★ " : "") +
              (p.ready ? "✓ Готов" : "Ожидание"),
            ps.length > 8 ? "many" : "",
          )
        : "<h3>Сканируйте QR-код камерой телефона в той же сети Wi-Fi</h3>") +
      "<footer>" +
      tag(
        art(
          ps.length >= 4 && ps.every((p) => p.ready)
            ? "lamp_green_caged"
            : "bulb_tungsten_off",
        ) +
          "Готовы　" +
          ps.filter((p) => p.ready).length +
          " / " +
          ps.length,
      ) +
      '<div class="hazard"></div>' +
      tag("ШЛЮЗ　 /　 01") +
      "</footer>"
    );
  if (!v.mine) {
    if (ps.length >= 16)
      return (
        title("Все места заняты") +
        "<p>В комнате уже 16 игроков. Если ты потерял связь, открой прежнюю вкладку на том же устройстве.</p>"
      );
    if (ps.some((p) => p.avatar === av)) {
      if (draft) note("Портрет заняли. Проверь новый выбор.");
      av = Array.from({ length: 16 }, (_, i) => i + 1).find(
        (n) => !ps.some((p) => p.avatar === n),
      );
    }
    return (
      "<h1>ШЛЮЗ</h1>" +
      tag(art("sys05") + "Выбери портрет") +
      '<div class="pick">' +
      join(
        Array.from({ length: 16 }, (_, i) =>
          btn(
            "av:" + (i + 1),
            photo(i + 1),
            av === i + 1 ? "sel" : "",
            ps.some((p) => p.avatar === i + 1),
          ),
        ),
      ) +
      '</div><input aria-label="Твоё имя" enterkeyhint="go" autocomplete="nickname" maxlength="20" placeholder="Твоё имя" value="' +
      esc(draft) +
      '">' +
      btn("join", "Войти в бункер", "gold wide", !av)
    );
  }
  return (
    tag(art("sys06") + "Лобби   /   " + ps.length + " из 16") +
    title("Шлюз") +
    '<p class="hint">' +
    (ps.length < 4
      ? "Для старта нужно минимум 4 игрока."
      : !ready(v.mine)
        ? "Нажми «Я готов», когда можно начинать."
        : ps.some((p) => !p.ready)
          ? "Ждём игроков • " + ps.filter((p) => !p.ready).length
          : boss
            ? "Все готовы. Можно начинать."
            : "Игру запускает " + nameOf(v.leader)) +
    "</p>" +
    btn(
      "ready",
      art(ready(v.mine) ? "w07" : "w06") +
        (ready(v.mine) ? "Отменить готовность" : "Я готов"),
      "wide " + (!ready(v.mine) ? "gold" : ""),
    ) +
    (boss
      ? btn(
          "stories",
          chosen
            ? incident(chosen) + esc(scenarioTitle(chosen))
            : art("sys12") + "Случайная катастрофа",
          "wide",
        ) +
        btn("settings", art("sys08") + "Настройки партии", "wide") +
        btn(
          "start",
          "Начать игру →",
          "wide gold",
          ps.length < 4 || ps.some((p) => !p.ready),
        )
      : "") +
    tag("Готовы　" + ps.filter((p) => p.ready).length + " / " + ps.length) +
    join(
      ps.map((p) =>
        row(
          p,
          tag(
            (v.leader === p.id ? art("sys11") : "") +
              art(p.ready ? "bulb_green" : "bulb_off") +
              (p.ready ? "готов" : "…"),
          ),
        ),
      ),
    ) +
    btn("help", art("sys05") + "Как играть", "wide")
  );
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
function hand() {
  const a = me.ability || me.goal;
  return (
    cards(me.cards, true) +
    (a
      ? "<article>" +
        art(me.goal ? "prop09" : "badge07", "special") +
        art("stamp04", "classified") +
        tag(me.goal ? "Личная цель" : a.used ? "Использовано" : "Спецкарта") +
        "<h3>" +
        esc(a.title) +
        "</h3>" +
        esc(a.description) +
        (a.canUse
          ? '<select id="power" aria-label="Цель спецкарты">' +
            join(
              a.options.map(
                (o, i) =>
                  '<option value="' +
                  i +
                  '">' +
                  (o.targetId
                    ? nameOf(o.targetId) +
                      " · " +
                      esc(
                        v.categories.find((c) => c.id === o.categoryId)?.title,
                      )
                    : "Удвоить голос") +
                  "</option>",
              ),
            ) +
            "</select>" +
            btn("ability", trait(7) + "Применить", "gold wide")
          : "") +
        (a.inspected ? cards([a.inspected.card]) : "") +
        "</article>"
      : "")
  );
}
function summary() {
  return (
    '<div class="grid ' +
    (ps.length > 8 ? "dense" : "") +
    '">' +
    join(
      ps
        .filter((p) => p.alive)
        .map((p) => {
          let cs = v.roundCards
            .filter((c) => c.playerId === p.id)
            .map((c) => c.card);
          return (
            '<div class="summary">' +
            avatar(p.id) +
            "<div>" +
            tag(nameOf(p.id) + (p.ready ? "　✓" : "")) +
            join(cs.map((c) => "<div>" + icon(c) + esc(c.text) + "</div>")) +
            "</div></div>"
          );
        }),
    ) +
    "</div>"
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
let tvBeat = "", tvAbility = "";
const tvLabel = (t) => '<div class="broadcast-kicker">' + t + '</div>',
  tvTitle = (t) => '<h2 class="broadcast-title">' + t + '</h2>',
  tvCount = (n, d) => '<span class="broadcast-count">' + n + '<em> / ' + d + '</em></span>',
  tvAlive = () => ps.filter(p => p.alive),
  tvGroup = (list, sub = () => "", extra = "") => '<div class="broadcast-grid ' + (list.length > 10 ? "grid16" : list.length > 6 ? "grid10" : "grid5") + ' ' + extra + '">' +
    join(list.map(p => '<article class="broadcast-player" data-player="'+esc(p.id)+'" data-status="'+(p.online===false?"offline":(["lobby","discussion"].includes(ph)&&p.ready?"ready":"idle"))+'"><div class="broadcast-face">' + avatar(p.id) + (ph==="lobby"?tvLobbyStatus(p):"") + '</div><div class="broadcast-player-info"><strong>' +nameOf(p.id) + '</strong>' + sub(p) + '</div></article>')) + '</div>';
/* The ballot roster contains all participants; candidacy and submission are
   independent public facts. A target enters this renderer only in explicitly open ballots. */
function tvBallotGroup(ids){
  const candidates=new Set(ids),dense=ps.length>6,open=v.config?.anonymousVote===false;
  const received=new Map();
  if(open)for(const voter of ps){
    const target=voter.ballotTargetId;
    if(voter.ballotState!=="submitted"||typeof target!=="string"||!candidates.has(target))continue;
    if(!received.has(target))received.set(target,[]);
    received.get(target).push(voter);
  }
  return '<div class="broadcast-grid '+(ps.length>10?"grid16":dense?"grid10":"grid5")+' candidates ballot-roster'+(open?' public-ballot':'')+'">'+
    join(ps.map(p=>{
      const eligible=(p.alive||v.campVotes)&&ids.some(id=>id!==p.id);
      // Older public fixtures have no per-voter field. Only actual eligible
      // participants may be shown pending; never infer a submitted ballot.
      const state=["submitted","pending","ineligible"].includes(p.ballotState)?p.ballotState:(eligible?"pending":"ineligible");
      const candidate=candidates.has(p.id),status=state==="submitted"?"Голос принят":state==="ineligible"?"Не голосует":p.online===false?"Нет связи":"Ожидает";
      const role=candidate?"Кандидат":p.alive?"Вне выбора":"На поверхности";
      const statusIcon=state==="submitted"?"sys15":state==="ineligible"||p.online===false?"sys16":"sys07";
      const voters=received.get(p.id)||[];
      const targetCluster=open?'<div class="ballot-received" data-received="'+voters.length+'" aria-label="Голосов против: '+voters.length+'"><span class="ballot-received-count">'+(voters.length||'')+'</span><div class="ballot-received-heads">'+join(voters.map(voter=>'<span class="ballot-voter-head" data-voter="'+esc(voter.id)+'" title="'+nameOf(voter.id)+'" aria-label="'+nameOf(voter.id)+'">'+miniAvatar(voter.id)+'</span>'))+'</div></div>':"";
      return '<article class="broadcast-player" data-player="'+esc(p.id)+'" data-candidate="'+(candidate?"yes":"no")+'" data-ballot-state="'+state+'" data-status="'+state+'">'+
        '<div class="broadcast-face ballot-face">'+(typeof miniAvatar==="function"?miniAvatar(p.id):avatar(p.id))+'<span class="ballot-status-mark" data-icon="'+statusIcon+'" title="'+esc(status)+'" aria-label="'+esc(status)+'">'+art(statusIcon,"ballot-status-glyph")+'</span></div>'+
        '<div class="broadcast-player-info"><strong title="'+esc(role)+'">'+nameOf(p.id)+'</strong>'+targetCluster+'</div></article>';
    }))+'</div>';
}
function tvMetrics() {
  const match=String(sc?.shelter || "").match(/([\d.,]+)\s*м²/), time=String(sc?.shelter || "").match(/Изоляция\s*[—–-]\s*(.*?)\. Еда на всех/i), food=String(sc?.shelter || "").match(/Еда на всех\s*[—–-]\s*(.+)$/i);
  return [
    [trait(8), v.capacity + " из " + ps.length, "Места"],
    [trait(13), match ? match[1] + " м²" : "", "Площадь"],
    [trait(12), time ? time[1].replace(/\.$/,"") : "", "Изоляция"],
    [trait(11), food ? food[1].replace(/\.$/,"") : "", "Запасы еды"]
  ].filter(x=>x[1]);
}
function tvHeader() {
  const detail = sc?.shelter && v.introBeat !== "shelter" ? tvMetrics().map(x => '<div class="broadcast-headmetric"><b>'+esc(x[1])+'</b><span>'+x[2]+'</span></div>').join("") : "";
  return '<header class="broadcast-head">'+logo+'<div class="broadcast-phase">'+esc(ph==="lobby"?"Зона сбора":labels[v.introBeat||ph])+(v.round && ph!=="intro"?'<span>РАУНД '+v.round+' / '+v.rounds+'</span>':'')+'</div>'+
    (sc ? '<div class="broadcast-scene">'+incident(sc.id)+'<b>'+esc(sc.title)+'</b></div>' : '')+
    (detail ? '<div class="broadcast-headmetrics">'+detail+'</div>' : '')+'</header>';
}
function tvFooter() {
  const status = ph==="rules" ? '<span>Правила</span>'+tvCount(v.rulesGuide.page,v.rulesGuide.total) : ph==="lobby" ? '<span>Готовы</span>'+tvCount(ps.filter(p=>p.ready).length, ps.length) :
    ["discussion","vote","runoff","threat"].includes(ph) ? '<span>'+({discussion:"Готовы",vote:"Голоса",runoff:"Голоса",threat:"Советы"}[ph])+'</span>'+tvCount(v.submitted,v.eligible) :
    '<span>'+({elimination:"Остались",final:"В убежище"}[ph]||"В отборе")+'</span>'+tvCount(tvAlive().length,ps.length);
  const pct=ph==="lobby" ? (ps.length?100*ps.filter(p=>p.ready).length/ps.length:0) : ["discussion","vote","runoff","threat"].includes(ph) ? (v.eligible?100*v.submitted/v.eligible:0) : "";
  const msg={rules:"Далее или пропуск — на телефоне ведущего",lobby:"Подключитесь и подтвердите готовность",intro:v.introBeat==="shelter"?"Посмотрите, что есть внутри":v.introBeat==="briefing"?"Ведущий начнёт первый раунд":"",round:"",reveal:v.speakerStage==="announcing"?"Карточка открыта • участник может начать речь с телефона":"Ход передаётся по очереди",discussion:v.hasVote?"Обсудите и подтвердите готовность на телефоне":"Обсудите карты и продолжайте",vote:v.config?.anonymousVote===false?"Открытое голосование на телефонах":"Тайное голосование на телефонах",runoff:v.config?.anonymousVote===false?"Повторное открытое голосование на телефонах":"Повторное тайное голосование на телефонах",defense:"У кандидатов последнее слово",elimination:"Решение принято",threat:"Бункер и лагерь на поверхности выбирают общий план",final:v.plans?.total?"Советы группы — на телефонах":"Партия завершена"}[ph];
  return '<footer class="broadcast-footer"><div>'+status+'</div>'+(pct!==""?'<div class="broadcast-meter"><i style="width:'+pct+'%"></i></div>':"")+(tvAbilityActive&&tvAbilityCompactPhase()?tvAbilityStrip(tvAbilityActive,true):"")+tvNarrationFooter(msg)+(["vote","runoff"].includes(ph)?'':'<b id="timer"></b>')+'</footer>';
}
/* Roster pictograms are public state, not decorations or colour guesses.
   Atlas source: check, clock and cross. Text equivalents stay accessible. */
function tvLobbyGlyph(key,id,label,cls="lobby-status-chip"){
  return '<span class="'+cls+'" data-lobby-state="'+key+'" role="img" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+art(id,'lobby-status-art','')+'</span>';
}
function tvLobbyStatus(p){
  const key=p.online===false?"offline":p.ready?"ready":"waiting";
  const [id,label]=({ready:["sys15","Готов"],waiting:["sys07","Ожидает"],offline:["sys16","Нет связи"]})[key];
  return tvLobbyGlyph(key,id,label)+(p.id===v.leader?tvLobbyGlyph("leader","sys11","Ведущий","lobby-role-chip"):p.bot===true?tvLobbyGlyph("bot","sys08","Бот","lobby-role-chip"):"");
}
function tvLobbyLegend(){
  const entries=[["ready","sys15","Готов"],["waiting","sys07","Ожидает"],["offline","sys16","Нет связи"]];
  if(ps.some(p=>p.id===v.leader))entries.push(["leader","sys11","Ведущий"]);
  if(ps.some(p=>p.bot===true))entries.push(["bot","sys08","Бот"]);
  return '<div class="lobby-status-legend" aria-label="Обозначения">'+entries.map(([key,id,label])=>'<span data-lobby-legend="'+key+'">'+art(id,'lobby-status-art','')+'<b>'+esc(label)+'</b></span>').join('')+'</div>';
}
function tvLobby() {
  return '<section class="broadcast-lobby"><div class="broadcast-join">'+tvLabel(v.config.audience==="adult"?"ИГРА 18+":"СЕМЕЙНАЯ ИГРА")+'<h1>ШЛЮЗ</h1><p>Останутся не все.</p><div class="opening-lobby-art"><img alt="" src="'+esc(sceneArt())+'"></div><aside><img alt="QR-код подключения" src="/qr'+network+'?v='+encodeURIComponent(v.urls[network]||"")+'"><div><b>Сканируйте QR-код</b><span>'+esc(v.urls[network]?.replace("http://",""))+'</span><small>Одна сеть Wi-Fi для всех</small></div></aside></div><div class="broadcast-lobby-roster">'+'<div class="lobby-roster-heading">'+tvLabel('ПРИБЫЛИ '+ps.length+' ИЗ 16')+(ps.length?tvLobbyLegend():"")+'</div>'+(ps.length?tvGroup(ps):'<p>Для старта нужно минимум четыре игрока.</p>')+'</div></section>'+tvFooter();
}
function voteConstraintText(){
  const c=v.voteConstraints||{}, items=[];
  if(c.shieldId)items.push("Защита: "+nameOf(c.shieldId));
  if(c.deflectId)items.push("−1 при подсчёте: "+nameOf(c.deflectId));
  if(c.boostId)items.push("Двойной вес: "+nameOf(c.boostId));
  if(c.boostBlocked)items.push("Усиление запрещено");
  return items.join(" · ");
}
function tvBallots(r) {
  let total=Object.values(r?.counts||{}).reduce((a,b)=>a+b,0), parts=[];
  if(r?.weightBonus?.applied)parts.push("двойной вес");
  if(r?.deflection)parts.push(r.deflection.applied?"−1 при подсчёте":"снятие не применилось");
  if(r?.boostBlocked)parts.push("без усиления");
  if(r?.shield?.playerId)parts.push("защита участника");
  return (r?.ballots||0)+" бюллетеней"+(parts.length?" · "+total+" учтённых голосов · "+parts.join(", "):"");
}
function tvGoal(g) {
  let condition={together:"Оба в убежище",outlast:"Владелец в убежище, цель снаружи",sponsor:"Цель в убежище"}[g.kind]||"";
  return '<div class="broadcast-goal"><div><b>'+nameOf(g.playerId)+' · '+esc(g.title)+'</b><span>'+esc(condition)+' · '+nameOf(g.targetId)+'</span></div><strong class="'+(g.achieved?"yes":"no")+'">'+(g.achieved?"Выполнено":"Не выполнено")+'</strong></div>';
}
function tvRules() {
  const g=v.rulesGuide;
  return '<div class="broadcast-rules"><div class="broadcast-rules-hero">'+tvLabel('ПРАВИЛА · '+g.page+' ИЗ '+g.total)+'<div class="opening-rule-visual"><img class="opening-rule-scene" alt="" src="'+esc(artPath(['bg_lobby_entrance','bg_secret_vault','bg_corkboard','bg_finale_safe_room'][g.page-1]||'bg_bunker_wall'))+'">'+art(g.illustration,'broadcast-rules-symbol')+'</div>'+tvTitle(esc(g.title))+'<p class="broadcast-rules-lead">'+esc(g.lead)+'</p></div><div class="broadcast-rule-list">'+g.items.map(x=>'<article class="broadcast-rule-item">'+art(x.icon)+'<div><h3>'+esc(x.title)+'</h3><p>'+esc(x.text)+'</p></div></article>').join('')+'</div></div>';
}
/* The public effect never reads private cards. Only a card already published by
   revealOwn/revealOther can become the right-hand illustration. */
/* Visual queue is derived from the monotonic public event journal. It does
   not await or delay the engine. A phase change pauses the remaining cues;
   the live dossiers always reflect the authoritative newest public state. */
let tvAbilityGame="",tvAbilitySeen=new Set(),tvAbilityQueue=[],tvAbilityActive=null,tvAbilityTimer=0,tvAbilityUntil=0;
function syncTVAbilityQueue(){
  const game=v.gameId||"";
  if(game!==tvAbilityGame){
    clearTimeout(tvAbilityTimer);tvAbilityTimer=0;tvAbilityGame=game;
    tvAbilitySeen=new Set((v.abilityEvents||[]).map(e=>e.id));tvAbilityQueue=[];tvAbilityActive=null;
  }
  for(const event of v.abilityEvents||[])if(!tvAbilitySeen.has(event.id)){
    tvAbilitySeen.add(event.id);tvAbilityQueue.push(event);
  }
  if(!(ph==="intro"&&v.introBeat==="briefing")&&!["round","reveal","discussion","vote","runoff","defense","elimination","threat","final"].includes(ph)){
    clearTimeout(tvAbilityTimer);tvAbilityTimer=0;
    // An already presented event must never be shown again after navigation.
    tvAbilityActive=null;
    return;
  }
  // Pause may finish the one already presented card; queued cards are
  // not consumed while audio is suspended. Resume continues in journal order.
  if(v.paused)return;
  if(!tvAbilityActive&&tvAbilityQueue.length){
    tvAbilityActive=tvAbilityQueue.shift();
    const dwell=tvAbilityDwellMs(tvAbilityActive);
    tvAbilityUntil=performance.now()+dwell;
    tvAbilityTimer=setTimeout(()=>{
      tvAbilityTimer=0;tvAbilityActive=null;
      if(v?.tv&&((ph==="intro"&&v.introBeat==="briefing")||["round","reveal","discussion","vote","runoff","defense","elimination","threat","final"].includes(ph))){render();syncNarration(v);}
    },dwell);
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
function abilityEffectArt(event,large=false) {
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
function tvAbilityStrip(event,compact=false) {
  return '<div class="broadcast-ability'+(compact?" broadcast-ability-footer":"")+'" data-ability-kind="'+esc(event.kind)+'" data-ability-id="'+esc(event.id)+'">'+abilityEffectArt(event)+'<div class="ability-effect-copy">'+tvLabel("СПЕЦКАРТА · "+nameOf(event.playerId)+(tvAbilityQueue.length?" · ещё "+tvAbilityQueue.length:""))+'<b>'+esc(event.title)+'</b>'+(compact?'':'<span>'+abilityPublicCaption(event)+'</span>')+'</div></div>';
}
// A stage-only visual interruption. The authoritative header, clock and
// progress rail remain outside it. Voting keeps the unobstructed compact rail
// because participants must be able to compare every candidate until zero.
function abilityTakeoverCaption(event){
  const cards=publicAbilityCards(event);
  if(cards.length<2)return abilityPublicCaption(event);
  const examples=cards.slice(0,2);
  if(examples.reduce((n,x)=>n+String(x.card.text||"").length,0)>100)examples.splice(1);
  return '<strong>Открыто карт: '+cards.length+'</strong>'+
    examples.map(({playerId,card})=>'<span class="ability-takeover-example"><b>'+nameOf(playerId)+'</b> · '+esc(card.title)+': '+esc(card.text)+'</span>').join("")+
    (cards.length>examples.length?'<span class="ability-takeover-more">Ещё '+(cards.length-examples.length)+' — все открытые карты в досье игроков.</span>':'');
}
// Live speech and ballot choice are primary action. Keep them unobstructed.
function tvAbilityCompactPhase(){return ["reveal","defense","vote","runoff"].includes(ph);}
function tvAbilityTakeover(){
  const event=tvAbilityActive;if(!event||tvAbilityCompactPhase())return "";
  // The actual current illustrated location continues through the interruption.
  // Same portrait -> mounted object -> explanation grammar as every reveal.
  return '<div class="broadcast-ability broadcast-ability-takeover" data-ability-kind="'+esc(event.kind)+'" data-ability-id="'+esc(event.id)+'" style="--ability-scene:url(&quot;'+esc(sceneArt())+'&quot;)">'+
    '<div class="ability-takeover-plate">'+
      '<div class="ability-takeover-actor">'+
        '<div class="ability-takeover-mast">'+tvLabel("СПЕЦКАРТА")+'</div>'+
        '<div class="ability-author-portrait">'+avatar(event.playerId)+'</div>'+
        '<div class="ability-takeover-author"><b>'+nameOf(event.playerId)+'</b><span>Применил карту</span></div>'+
        (tvAbilityQueue.length?'<span class="ability-takeover-queue">В очереди: '+tvAbilityQueue.length+'</span>':'')+
      '</div>'+
      '<div class="ability-takeover-art">'+art(abilityCardArt(event.kind),"ability-card-illustration atlas-illustration")+'</div>'+
      '<div class="ability-takeover-info">'+
        '<h2>'+esc(event.title)+'</h2>'+
        abilityEffectArt(event,true)+
        '<div class="ability-takeover-caption">'+abilityTakeoverCaption(event)+'</div>'+
      '</div>'+
    '</div></div>';
}
function animatePublicAbility(event) {
  const strip=main.querySelector(".broadcast-ability");
  if(!strip||!event||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  strip.getAnimations({subtree:true}).forEach(x=>x.cancel());
  const takeover=strip.classList.contains("broadcast-ability-takeover"),
    op=abilityOp(event),remaining=Math.max(0,tvAbilityUntil-performance.now()),
    first=strip.querySelector(".ability-before"),second=strip.querySelector(".ability-after"),
    left=first?.querySelector("img"),right=second?.querySelector("img"),
    leftText=first?.querySelector("span"),rightText=second?.querySelector("span"),
    arrow=strip.querySelector(".ability-effect-arrow"),
    card=strip.querySelector(".ability-card-illustration"),
    lead=takeover?290:50,ease="cubic-bezier(.18,.72,.28,1)";
  strip.dataset.abilityMotion=op;
  const motion=(el,frames,duration,delay=0,extra={})=>{
    if(!el||remaining<delay+90)return null;
    return el.animate(frames,{duration:Math.min(duration,remaining-delay-35),delay,
      easing:ease,fill:"backwards",...extra});
  };
  if(takeover){
    if(remaining>200)strip.animate([{opacity:1},{opacity:0}],{duration:140,delay:remaining-140,fill:"forwards",easing:"ease-in"});
    motion(strip.querySelector(".ability-takeover-plate"),[
      {opacity:.55,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0)"}
    ],230);
    // The real mounted ability illustration lands first, and only then
    // demonstrates the operation. Neither the engine phase nor clock waits.
    motion(card,[
      {opacity:0,transform:"translate(-22px,-48px) rotate(-8deg) scale(1.14)"},
      {opacity:1,transform:"translate(1px,5px) rotate(1deg) scale(.98)",offset:.74},
      {opacity:1,transform:"translate(0,0) rotate(0) scale(1)"}
    ],370);
    motion(strip.querySelector(".ability-takeover-actor"),[
      {opacity:.25,transform:"translateX(-26px)"},{opacity:1,transform:"translateX(0)"}
    ],270,40);
    motion(strip.querySelector(".ability-takeover-info h2"),[
      {opacity:0,transform:"translateX(24px)"},{opacity:1,transform:"translateX(0)"}
    ],260,195);
    motion(strip.querySelector(".ability-takeover-caption"),[
      {opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}
    ],250,lead+230);
  }else{
    motion(strip,[{opacity:.68},{opacity:1}],160);
    motion(card,[{transform:"translateY(-7px) rotate(-4deg)",opacity:.4},{transform:"translateY(0) rotate(0)",opacity:1}],220);
  }
  const dx=left&&right?right.getBoundingClientRect().left-left.getBoundingClientRect().left:0,
    lift=takeover?Math.min(33,(left?.getBoundingClientRect().height||30)*.4):7;
  const flash=(el,delay=lead+430)=>motion(el,[
    {opacity:.65,transform:"scale(.92)"},{opacity:1,transform:"scale(1.13)",offset:.55},
    {opacity:1,transform:"scale(1)"}
  ],230,delay);
  const drawArrow=(delay=lead+70)=>motion(arrow,[
    {opacity:.2,transform:"translateX(-4px)"},{opacity:1,transform:"translateX(0)"}
  ],210,delay);
  // Public card state only: the existing before/after illustrations contain
  // no closed value. None of these motions fetch or inspect a player's hand.
  switch(op){
    case "reveal": {
      motion(left,[{opacity:1,transform:"rotate(0)"},
        {opacity:.45,transform:"translateY(-4px) rotate(-12deg)",offset:.38},
        {opacity:0,transform:"translateY(-8px) rotate(-9deg)",offset:.62},
        {opacity:1,transform:"translateY(0) rotate(0)"}],650,lead);
      // A genuine unlocked prop briefly replaces the locked one before the
      // published card turns over. Decorative only, not a new game event.
      if(takeover&&first&&left&&remaining>lead+700){
        const openIcon=document.createElement("img");
        openIcon.className="ability-unlock-ghost";
        openIcon.src=artPath("prop06");openIcon.alt="";openIcon.setAttribute("aria-hidden","true");
        first.append(openIcon);
        const unlock=motion(openIcon,[
          {opacity:0,transform:"translate(-50%,0) scale(.9)"},
          {opacity:1,transform:"translate(-50%,0) scale(1.05)",offset:.32},
          {opacity:1,transform:"translate(-50%,0) scale(1)",offset:.7},
          {opacity:0,transform:"translate(-50%,-6px) scale(.94)"}
        ],430,lead+170);
        unlock?.finished.then(()=>openIcon.remove(),()=>openIcon.remove());
      }
      motion(right,[{opacity:0,transform:"perspective(550px) rotateY(-88deg) scale(.92)"},
        {opacity:.7,transform:"perspective(550px) rotateY(-24deg) scale(1)",offset:.58},
        {opacity:1,transform:"perspective(550px) rotateY(0) scale(1)"}],510,lead+260);
      drawArrow(lead+160);flash(rightText,lead+580);
      const ids=new Set(publicAbilityCards(event).map(x=>x.card.id));
      for(const el of main.querySelectorAll(".broadcast-open[data-card]"))
        if(ids.has(el.dataset.card))motion(el,[{boxShadow:"inset 0 0 0 2px #e8ba6f"},{boxShadow:"none"}],780,lead+320);
      break;
    }
    case "swap":
      // Two real closed cards cross on opposite arcs, with their labels
      // stationary. They are intentionally identical sealed icons: no hidden
      // details appear, and returning the elements to their anchors is seamless.
      motion(left,[{transform:"translate(0,0) rotate(0)"},
        {transform:"translate("+dx*.48+"px,"+(-lift)+"px) rotate(-13deg)",offset:.45},
        {transform:"translate("+dx+"px,0) rotate(0)"}],takeover?720:440,lead);
      motion(right,[{transform:"translate(0,0) rotate(0)"},
        {transform:"translate("+(-dx*.48)+"px,"+lift+"px) rotate(13deg)",offset:.45},
        {transform:"translate("+(-dx)+"px,0) rotate(0)"}],takeover?720:440,lead);
      motion(arrow,[{transform:"rotate(0)"},{transform:"rotate(180deg)",offset:.5},
        {transform:"rotate(360deg)"}],takeover?650:400,lead+40);
      break;
    case "reroll":
      motion(left,[{opacity:1,transform:"translate(0,0) rotate(0)"},
        {opacity:0,transform:"translate(-18px,-"+lift+"px) rotate(-13deg)",offset:.46},
        {opacity:0,transform:"translate(0,0) rotate(0)",offset:.48},
        {opacity:1,transform:"translate(0,0) rotate(0)"}],650,lead);
      motion(right,[{opacity:0,transform:"translate(22px,"+lift+"px) rotate(8deg)"},
        {opacity:1,transform:"translate(-2px,2px) rotate(-1deg)",offset:.76},
        {opacity:1,transform:"translate(0,0) rotate(0)"}],500,lead+180);
      drawArrow();flash(rightText,lead+460);
      break;
    case "peek":
      motion(left,[{opacity:1,transform:"scale(1)"},{opacity:.4,transform:"scale(.94)",offset:.5},
        {opacity:1,transform:"scale(1)"}],570,lead);
      motion(right,[{opacity:.12,clipPath:"inset(48% 0 48% 0)"},
        {opacity:1,clipPath:"inset(0 0 0 0)",offset:.6},{opacity:1,clipPath:"inset(0 0 0 0)"}],480,lead+130);
      drawArrow();flash(rightText,lead+520);
      break;
    case "reserve":
      motion(left,[{transform:"translateY(0)"},{transform:"translateY(-"+lift*.45+"px) rotate(-8deg)",offset:.45},
        {transform:"translateY(0)"}],510,lead);
      motion(right,[{opacity:0,transform:"translateX("+(-dx*.35)+"px) scale(.78)"},
        {opacity:1,transform:"translateX(0) scale(1)"}],490,lead+210);
      flash(rightText,lead+490);
      break;
    case "voteShield":
      drawArrow();motion(right,[{opacity:0,transform:"translateY(-"+(takeover?26:9)+"px) rotate(-12deg) scale(1.28)"},
        {opacity:1,transform:"translateY(2px) rotate(2deg) scale(.96)",offset:.67},
        {opacity:1,transform:"translateY(0) rotate(0) scale(1)"}],430,lead+100);
      motion(second,[{filter:"drop-shadow(0 0 0 #e8ba6f)"},{filter:"drop-shadow(0 0 13px #e8ba6f)",offset:.38},
        {filter:"drop-shadow(0 0 0 #e8ba6f)"}],520,lead+330);
      flash(rightText,lead+420);
      break;
    case "voteBoost":
      motion(right,[{opacity:.2,transform:"translateX("+(-dx*.65)+"px) scale(.72)"},
        {opacity:1,transform:"translateX(0) scale(1.14)",offset:.7},
        {opacity:1,transform:"translateX(0) scale(1)"}],510,lead+100);
      flash(rightText,lead+440);drawArrow();
      break;
    case "voteDeflect":
      motion(left,[{transform:"translateX(0)"},{transform:"translateX(-9px) rotate(-8deg)",offset:.45},
        {transform:"translateX(0)"}],440,lead+90);
      motion(right,[{opacity:0,transform:"translate("+lift+"px,-"+lift+"px) rotate(-14deg) scale(1.28)"},
        {opacity:1,transform:"translate(0,0) rotate(0) scale(.96)",offset:.7},
        {opacity:1,transform:"translate(0,0) rotate(0) scale(1)"}],430,lead+230);
      flash(rightText,lead+480);
      break;
    case "voteCancelBoost":
      motion(left,[{transform:"scale(1)"},{transform:"scale(1.13)",offset:.32},
        {transform:"scale(.87)",opacity:.4,offset:.7},{transform:"scale(1)",opacity:1}],530,lead);
      motion(right,[{transform:"scale(.65)",opacity:0},{transform:"scale(1)",opacity:1}],430,lead+170);
      drawArrow();flash(rightText,lead+480);
      break;
    case "voteBanBoost":
      motion(right,[{opacity:0,transform:"scaleX(.2) rotate(12deg)"},
        {opacity:1,transform:"scaleX(1.1) rotate(-2deg)",offset:.68},
        {opacity:1,transform:"scaleX(1) rotate(0)"}],520,lead+80);
      drawArrow();flash(rightText,lead+450);
      break;
    case "discover":
      motion(left,[{transform:"rotate(0)"},{transform:"translateY(-"+lift*.4+"px) rotate(-15deg)",opacity:.38,offset:.54},
        {transform:"rotate(0)",opacity:1}],540,lead);
      motion(right,[{opacity:0,clipPath:"inset(0 100% 0 0)",transform:"rotate(-5deg)"},
        {opacity:1,clipPath:"inset(0 0 0 0)",transform:"rotate(0)"}],540,lead+180);
      flash(rightText,lead+560);drawArrow();
      break;
    default: flash(right,lead);break;
  }
}
function tvDossierCards(p){
  // Public view already contains the authoritative open cards across all rounds.
  // Round snippets are a priority hint only: after a swap or reroll they may
  // no longer describe the owner's currently visible state.
  const alive=tvAlive(), n=alive.length,
    all=(p.revealed||[]).filter(c=>c.revealed),
    total=alive.reduce((sum,x)=>sum+(x.revealed||[]).filter(c=>c.revealed).length,0);
  const max=n>10?1:n>6?(total>n*2?1:2):n>3?2:3;
  const currentIds=new Set(v.roundCards.filter(x=>x.playerId===p.id).map(x=>x.card.id));
  const eventIds=new Set(publicAbilityCards(tvCurrentAbility()).filter(x=>x.playerId===p.id).map(x=>x.card.id));
  const score=c=>Number(eventIds.has(c.id))*4+Number(currentIds.has(c.id))*2+Number(c.categoryId==="profession");
  const picked=[...all].sort((a,b)=>score(b)-score(a)).slice(0,max);
  // Anchor the dossier with the profession when visible, then current public data.
  picked.sort((a,b)=>Number(b.categoryId==="profession")-Number(a.categoryId==="profession"));
  return {cards:picked.map(card=>({card,current:currentIds.has(card.id)})),more:all.length-picked.length};
}
/* Editorial reveal: the same current participant and card on one continuous stage. */
function tvRevealDetail(c){return cardDescription(c);}
function tvRevealScale(c){const n=Array.from(String(c?.text||"")).length,detail=Array.from(tvRevealDetail(c)).length;return n>90||n+detail>220?"dense":n>49||n+detail>145?"long":n>24?"medium":"short";}
function tvRebrandActor(id,cinematic=false){
  const order=v.order||[],turn=order.indexOf(id)+1,n=Array.from(ps.find(p=>p.id===id)?.name||"").length;
  const state=v.speakerStage==="announcing"?"Карта открыта":v.speakerStage==="speaking"?"Объясняет, чем пригодится":"Выбирает карту";
  return '<div class="broadcast-speaker rebrand-actor actor-identity" data-actor-id="'+esc(id)+'" data-speaker-stage="'+esc(v.speakerStage||"")+'" data-name-size="'+(n>25?"dense":n>18?"long":"normal")+'">'+
    '<div class="actor-turn"><b>ХОД</b> <strong>'+num(turn)+'</strong><span> / '+num(order.length)+'</span></div>'+
    '<div class="actor-portrait">'+avatar(id)+'</div><h2 class="actor-name">'+nameOf(id)+'</h2>'+
    '<span class="actor-status">'+state+'</span></div>';
}
function tvRebrandCard(c){
  const exhausted=v.speakerStage==="speaking",detail=tvRevealDetail(c),title=c?c.text:exhausted?"Все карты открыты":v.round===1?"Профессия":"Выбор карты";
  return '<div class="broadcast-card rebrand-feature '+(c?"unsealed":"sealed")+'"'+(c?' data-card-category="'+esc(c.categoryId)+'" data-copy-scale="'+tvRevealScale(c)+'"':'')+'>'+
    '<div class="broadcast-art dossier-art">'+(c?icon(c):art("prop05","broadcast-lock"))+'</div>'+
    '<div class="dossier-copy"><div class="broadcast-kicker dossier-category">'+esc(c?c.title:"ЛИЧНОЕ ДОСЬЕ")+'</div>'+
    '<h2 class="broadcast-title dossier-value">'+esc(title)+'</h2>'+
    (detail?'<p class="card-detail-note">'+esc(detail)+'</p>':!c?'<p class="rebrand-closed-note">'+(exhausted?"Участник объясняет, чем пригодится.":"Откройте карту на телефоне")+'</p>':'')+
    '<div class="rebrand-card-status"><span>РАУНД '+num(v.round)+'</span><b>'+(c?"РАСКРЫТО":"ЗАКРЫТО")+'</b></div></div></div>';
}
function tvRebrandFrame(c,id,cinematic=false){
  return '<div class="rebrand-frame'+(cinematic?' rebrand-frame-focus cinematic-panel':'')+'" data-frame-actor="'+esc(id)+'">'+tvRebrandActor(id,cinematic)+tvRebrandCard(c)+'</div>';
}
function tvRebrandQueue(order,a){
  const cols=order.length<=6?Math.max(1,order.length):Math.ceil(order.length/2),current=order.indexOf(a);
  return '<div class="broadcast-order rebrand-queue'+(order.length>6?' dense-queue':'')+'" style="--queue-cols:'+cols+'"><div class="broadcast-kicker">ОЧЕРЕДЬ / '+(current+1)+' ИЗ '+order.length+'</div>'+
    join(order.map((id,i)=>{const status=id===a?"on":i<current?"done":"";return '<div class="'+status+'" data-order-player="'+esc(id)+'" data-order-status="'+(status||"waiting")+'" aria-label="'+nameOf(id)+' · '+(status==="on"?"Сейчас ход":status==="done"?"Ход завершён":"Ожидает")+'"><span class="queue-ordinal"><b>'+num(i+1)+'</b>'+art(status==="on"?"sys03":status==="done"?"sys15":"sys07","queue-state-icon","")+'</span>'+miniAvatar(id)+'<b>'+nameOf(id)+'</b></div>';}))+'</div>';
}
function tvStage() {
  const r=v.result, a=v.activeId;
  switch(ph) {
    case "intro":
      if(v.introBeat==="catastrophe") return '<div class="broadcast-catastrophe'+(String(sc.description??"").length>500?" long-copy":"")+'"><div class="scene-catastrophe-logo-target">'+scenarioWordmark(sc.id,'scene-catastrophe-logo broadcast-wordmark',sc.title)+'</div><div class="opening-report"><p>'+esc(sc.description)+'</p></div></div>';
      if(v.introBeat==="shelter") return '<div class="broadcast-shelter"><div class="opening-report">'+tvLabel('ВАШЕ УБЕЖИЩЕ')+tvTitle('Бункер № '+scenarioDisplayId(sc.id))+(sc.shelterDescription?'<p class="room-detail-note">'+esc(sc.shelterDescription)+'</p>':'<p>Ограниченный ресурс. Не все смогут попасть внутрь.</p>')+'</div><div class="opening-image-box"><img class="opening-scene-art" alt="" src="'+esc(sceneArt())+'"></div><div class="broadcast-metrics">'+join(tvMetrics().map(x=>'<article>'+x[0]+'<div><span>'+x[2]+'</span><strong>'+esc(x[1])+'</strong></div></article>'))+'</div></div>';
      return '<div class="broadcast-brief"><div class="brief-mission"><div class="brief-capacity">'+tvLabel('МЕСТА В УБЕЖИЩЕ')+'<div class="brief-numbers"><strong>'+v.capacity+'</strong><span>из '+ps.length+'</span></div></div><div class="brief-task">'+tvLabel('ВАША ЦЕЛЬ')+tvTitle('Убедите остальных')+'<p>Сначала откройте профессию. Затем — по одной закрытой карте за раунд.</p></div></div>'+tvGroup(ps,()=>'<span class="yes" aria-label="Досье получено" title="Досье получено">✓</span>')+'</div>';
    case "round":{
      const d=currentDiscovery(), secret=d.startsWith("Секрет");
      return '<div class="broadcast-round"><div class="broadcast-roundno">'+art("badge05","broadcast-insignia")+tvLabel('РАУНД')+'<strong>'+num(v.round)+'</strong><span>ИЗ '+v.rounds+'</span>'+'<div class="opening-round-visual"><img alt="" src="'+esc(secret?sceneArt():artPath('bg_finale_safe_room'))+'"></div></div><div class="broadcast-discovery">'+tvLabel(secret?"СЕКРЕТНАЯ КОМНАТА":"ЧТО НАШЛИ")+sheet(d)+(currentDiscoveryEntry()?.description?'<p class="room-detail-note">'+esc(currentDiscoveryEntry().description)+'</p>':'')+'<p class="round-next-action">'+(v.round===1?'Дальше — откройте профессию на телефоне':'Дальше — откройте одну закрытую карту')+'</p><div class="round-directive'+(v.hasVote?' has-vote':'')+'">'+tvLabel('В ЭТОМ РАУНДЕ')+'<strong>'+(v.hasVote?'На поверхность: '+v.schedule[v.round-1]:'Никого не изгоняют')+'</strong></div></div></div>';
    }
    case "reveal":{
      const c=v.speakerStage!=="choose"&&v.lastRevealed?.card, order=v.order||[];
      return '<div class="broadcast-reveal rebrand-reveal">'+tvRebrandFrame(c,a)+'<div id="emoji" class="scene-reactions" role="status" aria-label="Реакции игроков"></div>'+tvRebrandQueue(order,a)+'</div>';
    }
    case "discussion":{
      return '<div class="broadcast-discussion"><div class="broadcast-heading"><div>'+tvLabel('СВОДКА РАУНДА '+v.round)+tvTitle('Обсуждение')+(tvAlive().length>6?'<div class="broadcast-status-legend"><span>— обсуждает</span><span class="yes">✓ готов</span>'+(tvAlive().some(p=>p.online===false)?'<span class="offline">! нет связи</span>':'')+'<span>+число · остальные карты на телефоне</span></div>':'')+'</div></div>'+tvGroup(tvAlive(),p=>{let cs=tvDossierCards(p),dense=tvAlive().length>6,status=p.online===false?"Нет связи":p.ready?"Готов":"Обсуждает";return '<span class="broadcast-ready '+(p.online===false?"offline":p.ready?"yes":"")+(dense?" is-compact":"")+'" title="'+status+'" aria-label="'+status+'">'+(dense?(p.online===false?"!":p.ready?"✓":"—"):(p.online===false?"Нет связи":p.ready?"✓ Готов":"Обсуждает"))+'</span>'+join(cs.cards.map(x=>'<div class="broadcast-open'+(x.current?' is-current':'')+'" data-card="'+esc(x.card.id)+'">'+icon(x.card)+'<div><small>'+esc(x.card.title)+'</small><b>'+esc(x.card.text)+'</b></div></div>'))+(cs.more?'<small class="broadcast-more'+(dense?' is-compact':'')+'" title="Ещё '+cs.more+' · на телефоне" aria-label="Ещё '+cs.more+' карты на телефоне">'+(dense?'+'+cs.more:'Ещё '+cs.more+' · на телефоне')+'</small>':"");},"dossiers")+(v.campVotes&&v.hasVote&&ps.some(p=>!p.alive)?'<div class="broadcast-campwatch"><b>Лагерь на поверхности</b>'+ps.filter(p=>!p.alive).map(p=>'<span class="'+(p.ready?"yes":"")+'">'+nameOf(p.id)+" · "+(p.online===false?"нет связи":p.ready?"✓ готов":"ожидание")+'</span>').join("")+'</div>':"")+'</div>';
    }
    case "vote":case "runoff":{
      const ids=v.candidates;
      return '<div class="broadcast-vote ballot-scene"><div class="broadcast-heading ballot-title-scene">'+tvLabel((ph==="runoff"?"ПОВТОРНОЕ ":"")+(v.config?.anonymousVote===false?"ОТКРЫТОЕ ГОЛОСОВАНИЕ":"ТАЙНОЕ ГОЛОСОВАНИЕ"))+tvTitle('Выберите, кто покинет убежище')+'</div>'+tvBallotGroup(ids)+'<div class="broadcast-ballot-head ballot-end-line"><div class="broadcast-tally"><span>Кандидатов</span>'+tvCount(ids.length,ps.length)+(voteConstraintText()?'<small class="broadcast-vote-constraints">'+voteConstraintText()+'</small>':"")+'</div><b id="timer" class="broadcast-ballot-timer" aria-label="Время голосования"></b><p class="ballot-help">Карты игроков — на телефоне</p></div></div>';
    }
    case "defense":{
      const ids=r.tiedIds;
      return '<div class="broadcast-vote"><div class="broadcast-heading"><div>'+tvLabel("ГОЛОСА РАЗДЕЛИЛИСЬ")+tvTitle("Последнее слово")+'</div><span>'+tvBallots(r)+'</span></div>'+tvGroup(ps.filter(p=>ids.includes(p.id)),p=>'<span>'+r.counts[p.id]+' гол.</span>',"candidates")+'</div>';
    }
    case "elimination":{
      const pairs=Object.entries(r.counts).sort((a,b)=>b[1]-a[1]), max=Math.max(1,...pairs.map(p=>p[1]));
      return '<div class="broadcast-verdict"><div class="broadcast-expelled">'+tvLabel(r.method==="draw"?"РЕШИЛ ЖРЕБИЙ":"РЕШЕНИЕ ГРУППЫ")+'<div class="broadcast-hero-face">'+avatar(r.eliminatedId)+'</div>'+tvTitle(nameOf(r.eliminatedId))+'<span>Уходит на поверхность</span>'+art("stamp01","broadcast-verdictstamp")+'</div><div class="broadcast-poll">'+tvLabel(tvBallots(r))+tvTitle('Итоги голосования')+join(pairs.map(([id,n])=>'<div class="broadcast-bar '+(id===r.eliminatedId?"dangerbar":"")+'">'+avatar(id)+'<strong>'+nameOf(id)+'</strong><div><i style="width:'+100*n/max+'%"></i></div><b>'+n+'</b></div>'))+'</div></div>';
    }
    case "threat": {
      const question=sc.finalChallenge||sc.threat;
      const lead=/^ny0[1-8]$/.test(sc.id)&&/^([^.]{1,28})\. (.+)$/u.exec(question);
      return '<div class="broadcast-threat">'+
        '<div class="alarm-label">'+art("alarm_siren_red_caged","broadcast-siren")+tvLabel('Последний совет · '+esc(sc.title))+'</div>'+
        tvTitle(lead?esc(lead[1]):'План спасения')+
        '<p>'+esc(lead?lead[2]:question)+'</p>'+
        '<div class="broadcast-uplink">'+hatchSeal()+'<div><b>На телефоне напишите план</b><span>Можно приложить открытую карту любого игрока</span>'+
        '<div class="uplink-progress"><strong>'+tvCount(v.submitted,v.eligible)+'</strong><span>планы приняты</span></div><div class="uplink-lights" aria-hidden="true">'+Array.from({length:v.eligible},(_,i)=>'<i class="'+(i<v.submitted?'received':'')+'"></i>').join('')+'</div></div></div></div>';
    }
    case "final": return '<div class="broadcast-final"><div class="broadcast-survivors">'+tvLabel('ШЛЮЗ ЗАКРЫТ')+tvTitle(hatchSeal()+'В убежище <span class="final-seat-count">'+tvAlive().length+'</span>')+tvGroup(tvAlive(),()=>'<span class="yes" aria-label="В убежище">✓ Внутри</span>')+'<section class="broadcast-camp" aria-label="На поверхности"><div class="broadcast-camp-title">На поверхности · '+ps.filter(p=>!p.alive).length+'</div><ul>'+ps.filter(p=>!p.alive).map(p=>'<li>'+avatar(p.id)+'<span>'+nameOf(p.id)+'</span></li>').join('')+'</ul></section>'+honours()+'</div><div class="broadcast-goals">'+tvLabel('ЛИЧНЫЕ ЦЕЛИ')+(v.goalResults.length?join(v.goalResults.map(tvGoal)):'<p>В этом режиме личных целей нет.</p>')+tvPlanResult()+'</div></div>';
  }
}
function tvPlanResult(){
  const p=v.plans;
  if(!p||p.total<2)return '';
  const best=p.leaders[0];
  const result=!p.closed?'Выберите чужой план на телефоне':!best?'Выбор завершён без голосов':
    p.leaders.length===1?'План группы · '+nameOf(best):'Ничья · '+p.leaders.slice(0,2).map(nameOf).join(' / ')+(p.leaders.length>2?' и ещё '+(p.leaders.length-2):'');
  return '<section class="broadcast-plan'+(p.closed?' resolved':'')+'"><b>'+result+'</b><strong>'+
    (best?'★ '+p.counts[best]:tvCount(p.submitted,ps.length))+'</strong></section>';
}

// One 4×4 atlas, 192px cells. Frame 0 is the armed state, 15 the latched still.
// It is already decoded on the challenge screen. Reconnect goes straight to 15.
function hatchSeal(){
  return '<span class="hatch-seal" aria-hidden="true"></span>';
}
function lockHatch(previous=tvPreviousFrame){
  const seal=main.querySelector(".hatch-seal");
  if(!seal||previous?.phase!=="threat"||previous.gameId!==v.gameId)return;
  const frames=Array.from({length:16},(_,i)=>({
    backgroundPosition:(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%',
    easing:"steps(1,end)"
  }));
  seal.animate(frames,{duration:750,fill:"backwards"});
}

function tvShotKey() {
  if(ph==="discussion")return [v.gameId,ph,v.round,v.ballot].join(":");
  // Announcing and speaking are different authoritative phase IDs, but the
  // same visual shot: keep the open card DOM and do not replay its flip.
  if(ph==="reveal")return [v.gameId,ph,v.round,v.activeId,v.speakerStage==="choose"?"choose":"open",v.lastRevealed?.card?.id||""].join(":");
  return [v.gameId,ph,v.introBeat,v.phaseId,v.activeId,v.speakerStage].join(":");
}
/* Each public beat has its own restrained choreography; called once per shot.
   The TV does not invent state or advance the game for animation. */
let tvBackdropKey = "", tvBackdropAnimation = null, tvPreviousFrame = null;
function tvSameSpeaker() {
  const old=tvPreviousFrame;
  return ph==="reveal"&&old?.phase==="reveal"&&old.gameId===v.gameId&&old.round===v.round&&old.activeId===v.activeId;
}
function tvRevealOpening() {
  return tvSameSpeaker()&&tvPreviousFrame.speakerStage==="choose"&&v.speakerStage!=="choose";
}
// Only fixed, publicly known next-scene backgrounds. Warming is asynchronous,
// does not delay a server update or voice cue.
let tvWarmedBackdrops=new Map();
function warmTVBackdrops() {
  const next=({lobby:["bg_secret_vault","bg_bunker_wall"],catastrophe:["bg_secret_vault","bg_bunker_wall"],shelter:["bg_bunker_wall"],briefing:["bg_corkboard"],reveal:["bg_corkboard","bg_catastrophe_wasteland"],discussion:["bg_catastrophe_wasteland","bg_finale_safe_room"],vote:["bg_catastrophe_wasteland"],threat:["bg_finale_safe_room"]})[v.introBeat||ph]||[];
  for(const key of next){const path=artPath(key);if(tvWarmedBackdrops.has(path))continue;const image=new Image();image.decoding="async";image.src=path;tvWarmedBackdrops.set(path,image);if(typeof image.decode==="function")void image.decode().catch(()=>{if(tvWarmedBackdrops.get(path)===image)tvWarmedBackdrops.delete(path);});}
}
// Preserve the already rendered background while a cold LAN image decodes.
// This is only a visual cut: authoritative content and narration never wait.
let tvPendingBackdrop = null, tvBackdropFade = null, tvDesiredBackdrop = "", tvBackdropRetry = 0, tvBackdropRetryTimer = 0;
function clearTVBackdropFade() {
  if(!tvBackdropFade)return;
  const old=tvBackdropFade;tvBackdropFade=null;old.animation.cancel();old.node.remove();
}
function setTVBackdrop(path) {
  const scene=$("#scene");
  if(path!==tvDesiredBackdrop){tvDesiredBackdrop=path;tvBackdropRetry=0;clearTimeout(tvBackdropRetryTimer);tvBackdropRetryTimer=0;tvPendingBackdrop=null;}
  if(scene.dataset.id===path){tvPendingBackdrop=null;return;}
  if(tvPendingBackdrop?.path===path||tvBackdropRetryTimer||tvBackdropRetry>=3)return;
  const request={path};tvPendingBackdrop=request;clearTVBackdropFade();
  const commit=()=>{
    if(tvPendingBackdrop!==request)return; // a newer phase won the race
    const motion=!matchMedia("(prefers-reduced-motion: reduce)").matches;
    const previous=scene.style.backgroundImage;
    // Fade only the outgoing, already decoded art. Keep the existing grade
    // over it, and never fade the authoritative stage or caption with it.
    if(motion&&previous&&path!==tvBackdropKey){
      const outgoing=document.createElement("div");outgoing.className="tv-backdrop-outgoing";outgoing.setAttribute("aria-hidden","true");
      const grade=getComputedStyle(scene,"::after").backgroundImage;
      Object.assign(outgoing.style,{position:"absolute",inset:"0",zIndex:"1",pointerEvents:"none",backgroundPosition:"center",backgroundSize:"cover",backgroundRepeat:"no-repeat",backgroundImage:grade&&grade!=="none"?grade+", "+previous:previous});
      scene.append(outgoing);const animation=outgoing.animate([{opacity:1},{opacity:0}],{duration:180,easing:"ease-out"});
      const fade={node:outgoing,animation};tvBackdropFade=fade;
      void animation.finished.then(()=>{if(tvBackdropFade===fade){tvBackdropFade=null;outgoing.remove();}},()=>{});
    }
    scene.style.backgroundImage='url("'+path+'")';scene.dataset.id=path;tvPendingBackdrop=null;
    if(path!==tvBackdropKey){
      tvBackdropAnimation?.cancel();tvBackdropAnimation=null;
      if(motion)tvBackdropAnimation=scene.animate([{transform:"scale(1.025)"},{transform:"scale(1)"}],{duration:500,easing:"ease-out"});
      tvBackdropKey=path;
    }
  };
  if(!scene.dataset.id){commit();return;} // first paint has no outgoing scene
  const image=tvWarmedBackdrops.get(path)||new Image();
  if(!image.src){image.decoding="async";image.src=path;}
  const failed=()=>{
    if(tvPendingBackdrop!==request)return;
    tvPendingBackdrop=null;
    if(tvWarmedBackdrops.get(path)===image)tvWarmedBackdrops.delete(path);
    // Keep the last actual decoded background on a failed transfer. A short,
    // bounded retry is presentation-only; changing phase cancels it.
    if(++tvBackdropRetry<3)tvBackdropRetryTimer=setTimeout(()=>{tvBackdropRetryTimer=0;if(v?.tv&&tvDesiredBackdrop===path&&sceneArt()===path)setTVBackdrop(path);},tvBackdropRetry*500);
  };
  if(typeof image.decode!=="function"){if(image.complete&&image.naturalWidth)commit();else{image.addEventListener("load",commit,{once:true});image.addEventListener("error",failed,{once:true});}return;}
  void image.decode().then(commit,failed);
}
function tvCinematography(previous=tvPreviousFrame) {
  const part=(sel,frames,duration=360,delay=0)=>main.querySelector(sel)?.animate(frames,{duration,delay,easing:"cubic-bezier(.15,.55,.3,1)",fill:"backwards"});
  const enters=(sel,frames,base=320,step=55)=>main.querySelectorAll(sel).forEach((el,i)=>el.animate(frames,{duration:base,delay:Math.min(230,i*step),easing:"cubic-bezier(.15,.55,.3,1)",fill:"backwards"}));
  const lift=[{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0)"}];
  const side=[{opacity:0,transform:"translateX(15px)"},{opacity:1,transform:"translateX(0)"}];
  switch(v.introBeat||ph) {
    case "rules":
      part(".broadcast-rules-symbol",[{opacity:0,transform:"scale(.86) rotate(-5deg)"},{opacity:1,transform:"scale(1) rotate(0)"}],420);
      enters(".broadcast-rule-item",[{opacity:0,transform:"translateY(-9px) rotate(-1.6deg)"},{opacity:1,transform:"translateY(0) rotate(0)"}],340,75);
      break;
    case "lobby":
      part(".broadcast-join h1",[{opacity:.15,transform:"translateY(15px) scale(.97)"},{opacity:1,transform:"translateY(0) scale(1)"}],430);
      break;
    case "catastrophe":
      // A direct location cut. The scene and kicker remain legible; only the
      // focal sign and copy settle, rather than fading the whole screen twice.
      part(".broadcast-wordmark",[{opacity:.48,transform:"translateX(-14px) scale(.97)"},{opacity:1,transform:"translateX(0) scale(1)"}],330);
      part(".broadcast-catastrophe p",[{opacity:.65,transform:"translateY(6px)"},{opacity:1,transform:"translateY(0)"}],260,65);
      part(".broadcast-seal",[{opacity:.6,transform:"translateX(7px)"},{opacity:1,transform:"translateX(0)"}],190,150);
      break;
    case "shelter":
      part(".broadcast-shelter > div:first-child",[{opacity:.7,transform:"translateX(-9px)"},{opacity:1,transform:"translateX(0)"}],260);
      enters(".broadcast-metrics article",[{opacity:0,transform:"translateY(10px) scale(.93)"},{opacity:1,transform:"translateY(0) scale(1.025)",offset:.78},{opacity:1,transform:"translateY(0) scale(1)"}],360,95);
      break;
    case "briefing":
      part(".broadcast-brief .broadcast-title",lift,320,30);
      enters(".broadcast-brief .broadcast-player",lift,270,30);
      break;
    case "round":
      part(".broadcast-roundno strong",[{opacity:0,transform:"scale(.9)"},{opacity:1,transform:"scale(1.025)",offset:.75},{opacity:1,transform:"scale(1)"}],430);
      part(".broadcast-discovery",side,340,65);
      enters(".broadcast-discovery .unit",lift,280,60);
      break;
    case "reveal":
      if(v.speakerStage==="choose"){
        // A new participant is a real handoff. Keep the queue legible, settle
        // only the new portrait/name and gently mark the authoritative row.
        part(".broadcast-hero-face",[{opacity:.55,transform:"translateX(-12px) scale(.98)"},{opacity:1,transform:"translateX(0) scale(1)"}],300);
        part(".broadcast-speaker .broadcast-title",[{opacity:.75,transform:"translateX(-6px)"},{opacity:1,transform:"translateX(0)"}],220);
        part(".broadcast-order > div.on",[{boxShadow:"inset 0 0 0 1px #e9bd73"},{boxShadow:"inset 0 0 0 1px #e9bd7300"}],440);
      }
      // The dossier itself owns the flip; no second scale on the inner art.
      break;
    case "discussion":
      // Keep public dossiers readable from first paint; their plates settle
      // individually, with motion only on entry rather than each poll.
      part(".broadcast-heading",[{opacity:.72},{opacity:1}],220);
      const pinned=[...main.querySelectorAll(".broadcast-discussion .broadcast-player")];
      pinned.forEach((card,i)=>card.animate([{opacity:.25,transform:"translateY(13px) rotate("+(i%2===0?-3:3)+"deg) scale(.98)"},{opacity:1,transform:"translateY(0) rotate(0) scale(1)"}],{duration:420,delay:Math.min(240,i*45),fill:"backwards",easing:"cubic-bezier(.16,.8,.27,1)"}));
      break;
    case "vote":case "runoff":
      // Ballot identities and the clock are readable immediately. Only the
      // paper-like entrance of candidate plates carries the scene transition.
      part(".broadcast-tally",[{opacity:.7,transform:"scale(.97)"},{opacity:1,transform:"scale(1)"}],250);
      enters(".broadcast-vote .broadcast-player",[{opacity:.7,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],280,28);
      break;
    case "defense":
      enters(".broadcast-player",[{opacity:0,transform:"translateY(12px) scale(.96)"},{opacity:1,transform:"translateY(0) scale(1)"}],390,80);
      break;
    case "elimination":
      part(".broadcast-poll .broadcast-title",[{opacity:.75},{opacity:1}],200);
      part(".broadcast-bar.dangerbar",[{backgroundColor:"#d16a3830"},{backgroundColor:"transparent"}],360,475);
      break;
    case "threat":
      part(".broadcast-threat .broadcast-title",lift,310,65);
      part(".broadcast-threat > p",side,290,145);
      part(".broadcast-uplink",lift,310,225);
      part(".broadcast-siren",[{opacity:.2,transform:"scale(.88)"},{opacity:1,transform:"scale(1.08)",offset:.65},{opacity:1,transform:"scale(1)"}],430);
      break;
    case "final":
      lockHatch(previous);
      part(".broadcast-survivors .broadcast-title",[{opacity:.65,transform:"translateY(6px)"},{opacity:1,transform:"translateY(0)"}],280);
      enters(".broadcast-survivors .broadcast-player",[{opacity:.55,transform:"translateY(7px)"},{opacity:1,transform:"translateY(0)"}],300,38);
      part(".broadcast-camp",[{opacity:.65},{opacity:1}],220,155);
      part(".broadcast-plan",lift,250,505);
      enters(".broadcast-goal",[{opacity:.65,transform:"translateX(7px)"},{opacity:1,transform:"translateX(0)"}],230,38);
      part(".broadcast-survivors > small",[{opacity:.65},{opacity:1}],180,190);
      break;
  }
}

/* Only public, server-confirmed roster/reaction events are staged here. */
let tvPlayerState = new Map();
function tvRosterEvents(shot) {
  const states=new Map(ps.map(p=>[p.id,{ready:!!p.ready,online:p.online!==false}]));
  if(shot===tvBeat && ["lobby","discussion"].includes(ph) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for(const tile of main.querySelectorAll(".broadcast-player[data-player]")){
      const id=tile.dataset.player, prev=tvPlayerState.get(id), next=states.get(id);
      if(!next)continue;
      if(!prev && ph==="lobby")tile.animate([{opacity:0,transform:"translateY(12px) scale(.96)"},{opacity:1,transform:"translateY(0) scale(1.015)",offset:.72},{opacity:1,transform:"translateY(0) scale(1)"}],{duration:420,easing:"cubic-bezier(.15,.55,.3,1)"});
      else if(prev && (prev.ready!==next.ready || prev.online!==next.online)) {
        const status=tile.querySelector(ph==="lobby"?".lobby-status-chip":".broadcast-player-info > span"), face=tile.querySelector(".broadcast-face");
        status?.animate([{opacity:.25,transform:"scale(.92)"},{opacity:1,transform:"scale(1.075)",offset:.62},{opacity:1,transform:"scale(1)"}],{duration:340});
        if(next.ready || prev.online!==next.online)face?.animate([{transform:"scale(.96)"},{transform:"scale(1.08)",offset:.62},{transform:"scale(1)"}],{duration:380});
      }
    }
  }
  tvPlayerState=states;
}
/* Compare only what is demonstrably public and has actually been rendered.
   A same-shot poll, pure reaction or card reorder cannot replay these cues.
   All animations are cosmetic; no network, clock or narrator waits on them. */
let tvVisibleFacts=new Map(),tvPublicProgress=null;
const tvAccentRuns=new WeakMap();
function tvAccent(node,kind,frames,options){
  if(!node)return;
  let active=tvAccentRuns.get(node);
  if(!active){active=new Map();tvAccentRuns.set(node,active);}
  active.get(kind)?.cancel();
  const animation=node.animate(frames,options);
  active.set(kind,animation);
  void animation.finished.then(()=>{if(active.get(kind)===animation)active.delete(kind);},()=>{});
}
function tvPublicAccents(shot,newShot,motion){
  // Retain already-seen public values throughout this shot. A transient
  // ability presentation may displace a row and later show it again.
  const next=newShot?new Map():new Map(tvVisibleFacts);
  if(ph==="discussion"){
    for(const tile of main.querySelectorAll(".broadcast-player[data-player]")){
      for(const row of tile.querySelectorAll(".broadcast-open[data-card]")){
        const id=JSON.stringify([tile.dataset.player,row.dataset.card]);
        const value=row.querySelector("b")?.textContent||"";
        next.set(id,value);
        if(motion&&!newShot&&(!tvVisibleFacts.has(id)||tvVisibleFacts.get(id)!==value)){
          // The field remains fully legible; a brief warm document-edge
          // illumination points to the exact changed fact. Nothing else moves.
          tvAccent(row,"fact",[{backgroundColor:"#f0c77b38",boxShadow:"inset 3px 0 #f0c77b"},{backgroundColor:"#f0c77b10",boxShadow:"inset 3px 0 #f0c77b88",offset:.42},{backgroundColor:"transparent",boxShadow:"inset 3px 0 #f0c77b00"}],{duration:760,easing:"ease-out"});
        }
      }
    }
  }
  tvVisibleFacts=next;
  // Secret voting never marks a player. Only the aggregate accepted-ballot
  // counter may respond, exactly as already exposed in the public footer.
  const progress=Number(v.submitted);
  if(motion&&!newShot&&["vote","runoff"].includes(ph)&&tvPublicProgress?.shot===shot&&Number.isFinite(progress)&&progress>tvPublicProgress.value){
    const meter=main.querySelector(".broadcast-meter i");
    const count=main.querySelector(".broadcast-footer > div:first-child");
    tvAccent(meter,"ballots",[{filter:"brightness(1.65)"},{filter:"brightness(1)"}],{duration:330,easing:"ease-out"});
    tvAccent(count,"ballots",[{color:"#ffe0a2"},{color:getComputedStyle(count||document.body).color}],{duration:300,easing:"ease-out"});
  }
  tvPublicProgress={shot,value:progress};
}
/* Latest reaction from each participant, grouped by actual emoji, never by
   inferred opinion or secret vote. Ten to twelve kinds plus an overflow count
   keeps a sixteen-person burst inside the current speaker's shot. */
function tvReactions(box,now) {
  const latest=new Map();
  for(const r of v.reactions||[]) if(now-r.at<3800 && (!latest.has(r.playerId)||latest.get(r.playerId).at<=r.at))latest.set(r.playerId,r);
  const groups=new Map();
  for(const r of latest.values()){
    const g=groups.get(r.emoji)||{emoji:r.emoji,count:0,at:0};
    g.count++;g.at=Math.max(g.at,r.at);groups.set(r.emoji,g);
  }
  const sorted=[...groups.values()].sort((a,b)=>b.at-a.at||a.emoji.localeCompare(b.emoji));
  const limit=innerWidth>=1500?12:10,shown=sorted.slice(0,limit), hidden=sorted.slice(limit).reduce((sum,g)=>sum+g.count,0);
  if(hidden)shown.push({emoji:"__more",count:hidden,at:0});
  const old=new Map([...box.children].map(el=>[el.dataset.reaction,el])), wanted=new Set(shown.map(g=>g.emoji));
  for(const el of [...box.children])if(!wanted.has(el.dataset.reaction))el.remove();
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
    if(box.children[i]!==el)box.insertBefore(el,box.children[i]||null);
    if(changed&&g.emoji!=="__more"&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      el.getAnimations().forEach(a=>a.cancel());
      // Each existing reaction artwork enters with its own small, bounded
      // arc. More energy, no random collisions and no resize/reflow.
      const lane=Array.from(g.emoji).reduce((n,ch)=>n+ch.codePointAt(0),0)%5-2;
      const turn=lane*5,dx=lane*8;
      el.animate(fresh?[{opacity:0,transform:"translate("+dx+"px,12px) rotate("+turn+"deg) scale(.48)"},{opacity:1,transform:"translate("+(-dx/3)+"px,-6px) rotate("+(-turn/3)+"deg) scale(1.12)",offset:.65},{opacity:1,transform:"translate(0,0) rotate(0) scale(1)"}]:[{transform:"scale(.94)"},{transform:"rotate("+turn/3+"deg) scale(1.16)",offset:.48},{transform:"rotate(0) scale(1)"}],{duration:420,easing:"cubic-bezier(.16,.76,.25,1)"});
    }
  }
}
/* A film-style title slate is a cosmetic layer, never a game phase.
   It is mounted outside main so same-shot patching never restarts it.
   No slate is mounted on reconnect, ballots, defense or a speaker's turn.
   A special-card event takes precedence; pause/phase changes clear instantly. */
let tvCinematic=null,tvCinematicTimer=0;
let tvRoundReveals=[];
function settleTVRound(){
  tvRoundReveals.forEach(a=>a.cancel());tvRoundReveals=[];
  const enter=(el,from,delay,duration=320)=>{const a=el?.animate([{opacity:0,transform:from},{opacity:1,transform:"translate(0,0)"}],{duration,delay,fill:"backwards",easing:"cubic-bezier(.16,1,.3,1)"});if(a)tvRoundReveals.push(a);};
  enter(main.querySelector(".broadcast-roundno .broadcast-kicker"),"translateY(12px)",180);
  enter(main.querySelector(".broadcast-roundno > span"),"translateY(12px)",230);
  enter(main.querySelector(".broadcast-discovery"),"translateX(32px)",85,350);
  const rows=[...main.querySelectorAll(".broadcast-discovery .unit")],step=Math.min(65,250/Math.max(1,rows.length-1));
  rows.forEach((el,i)=>enter(el,"translateX(24px)",180+i*step,280));
  enter(main.querySelector(".room-detail-note"),"translateY(12px)",Math.min(460,220+rows.length*step),270);
  enter(main.querySelector(".round-directive"),"translateX(-12px)",Math.min(530,250+rows.length*step),330);
}
function clearTVCinematic(settle=false){
  clearTimeout(tvCinematicTimer);tvCinematicTimer=0;
  if(!tvCinematic)return;
  const c=tvCinematic;tvCinematic=null;
  if(c.catastropheReel?.onMotion)c.catastropheReel.motion.removeEventListener("change",c.catastropheReel.onMotion);
  c.node.remove();c.morphLayer?.remove();delete document.body.dataset.cinematicMorph;delete document.body.dataset.rebrandFocus;
  if(settle&&!c.morphLayer&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
    // Real information enters AFTER the slate, not invisibly behind it. Each
    // phase has its own choreography and no second logo flight.
    if(ph==="round"){settleTVRound();return;}
    if(c.node.classList.contains("scene-catastrophe-reel"))return;
    tvCinematography(c.previousFrame);
    if(ph==="elimination")animateTVVerdict();
  }
}
/* Shared-element transition, not two copies fading through each other.
   Actual title nodes leave the slate, follow their measured destination and
   stay opaque. The authoritative destination is hidden only while in flight. */
/* Whole-stage FLIP; uniform transform, no duplicated visual actor. */
function rebrandValidRect(r){return r&&r.width>0&&r.height>0&&Number.isFinite(r.left)&&Number.isFinite(r.top);}
function beginRebrandFocus(c){
  const target=main.querySelector(".rebrand-reveal > .rebrand-frame"),frame=c.node.querySelector(".rebrand-frame-focus"),r=target?.getBoundingClientRect();
  if(!target||!frame||target.dataset.frameActor!==frame.dataset.frameActor||!rebrandValidRect(r))return false;
  c.node.classList.add("rebrand-focus");
  Object.assign(frame.style,{position:"absolute",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",transformOrigin:"0 0",margin:"0"});
  const scale=Math.max(1,Math.min(1.18,innerWidth*.96/r.width,innerHeight*.87/r.height));
  const dx=(innerWidth-r.width*scale)/2-r.left,dy=(innerHeight-r.height*scale)/2-r.top;
  c.rebrandFocus={frame,base:{left:r.left,top:r.top,width:r.width,height:r.height}};document.body.dataset.rebrandFocus="active";
  frame.animate([{transform:"translate(0px,0px) scale(1)"},{transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")"}],{duration:420,easing:"cubic-bezier(.22,.82,.22,1)",fill:"forwards"});
  // The actual framed atlas image first takes centre stage, then moves
  // uniformly to its destination. Copy is wiped on, never horizontally
  // scaled. The participant remains a fixed, recognizable anchor.
  const feature=frame.querySelector(".rebrand-feature"),image=feature?.querySelector(".dossier-art img"),copy=feature?.querySelector(".dossier-copy");
  const ir=image?.getBoundingClientRect(),fr=feature?.getBoundingClientRect();
  if(image&&copy&&rebrandValidRect(ir)&&rebrandValidRect(fr)){
    const ix=fr.left+fr.width*.53-(ir.left+ir.width/2);
    const iy=fr.top+fr.height*.48-(ir.top+ir.height/2);
    const large=Math.max(1,Math.min(1.7,fr.height*.96/ir.height,fr.width*.62/ir.width));
    const hero="translate("+ix+"px,"+iy+"px) scale("+large+")";
    image.animate([{transform:hero,opacity:0,offset:0},{transform:hero,opacity:1,offset:.12},{transform:hero,opacity:1,offset:.37,easing:"cubic-bezier(.22,.75,.22,1)"},{transform:"translate(0px,0px) scale(1)",opacity:1,offset:.80},{transform:"translate(0px,0px) scale(1)",opacity:1,offset:1}],{duration:1440,easing:"linear",fill:"both"});
    copy.animate([{clipPath:"inset(-8px 100% -8px -8px)",opacity:0},{clipPath:"inset(-8px -8px -8px -8px)",opacity:1}],{duration:620,delay:780,easing:"cubic-bezier(.22,.82,.22,1)",fill:"both"});
  }
  return true;
}
function returnRebrandFocus(c){
  const {frame,base}=c.rebrandFocus,target=main.querySelector(".rebrand-reveal > .rebrand-frame"),r=target?.getBoundingClientRect();
  if(!target||target.dataset.frameActor!==frame.dataset.frameActor||!rebrandValidRect(r))return false;
  const current=getComputedStyle(frame).transform,scale=Math.min(r.width/base.width,r.height/base.height),dx=r.left+(r.width-base.width*scale)/2-base.left,dy=r.top+(r.height-base.height*scale)/2-base.top;
  frame.getAnimations().forEach(a=>a.cancel());c.node.classList.add("rebrand-focus-out","broadcast-morph-layer");frame.dataset.morphPart="stage";
  for(const [part,selector] of [["card",".dossier-art img"],["actor-portrait",".actor-portrait"],["actor-name",".actor-name"],["category",".dossier-category"],["value",".dossier-value"]]){const e=frame.querySelector(selector);if(e)e.dataset.morphPart=part;}
  frame.animate([{transform:current},{transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")"}],{duration:480,easing:"cubic-bezier(.22,.82,.22,1)",fill:"forwards"});
  tvCinematicTimer=setTimeout(()=>{if(tvCinematic===c)clearTVCinematic(false);},480);return true;
}
function beginTVMorph(c){
  const kind=c.node.dataset.cinematicKind;
  if(kind==="card-open"&&c.rebrandFocus)return returnRebrandFocus(c);
  const pairs=kind==="round"?[
    ["number",c.node.querySelector(".cinematic-round-number"),main.querySelector(".broadcast-roundno strong")],
    ["badge",c.node.querySelector(".cinematic-mark img"),main.querySelector(".broadcast-roundno .broadcast-insignia")]
  ]:kind==="card-open"?[
    ["card",c.node.querySelector(".cinematic-mark img"),main.querySelector(".broadcast-card.unsealed .broadcast-art img")]
  ]:[];
  if(!pairs.length||pairs.some(([part,source,target])=>!source||!target||(part==="number"?source.textContent!==target.textContent:source.src!==target.src)))return false;
  const measured=pairs.map(([part,source,target])=>({part,source,target,from:source.getBoundingClientRect(),to:target.getBoundingClientRect(),style:getComputedStyle(source)}));
  if(measured.some(x=>![x.from,x.to].every(r=>r.width>0&&r.height>0&&Number.isFinite(r.left)&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1)))return false;
  const layer=document.createElement("div");layer.className="broadcast-morph-layer";layer.setAttribute("aria-hidden","true");document.body.appendChild(layer);c.morphLayer=layer;
  document.body.dataset.cinematicMorph=kind;
  const duration=kind==="round"?620:480;
  for(const {part,source,from,to,style} of measured){
    // CSSStyleDeclaration is live: freeze all inherited typography before
    // reparenting. Placeholder is invisible but keeps the slate composition.
    const visual={fontFamily:style.fontFamily,fontSize:style.fontSize,fontWeight:style.fontWeight,fontStyle:style.fontStyle,lineHeight:style.lineHeight,color:style.color,letterSpacing:style.letterSpacing,textTransform:style.textTransform,textShadow:style.textShadow,filter:style.filter,objectFit:style.objectFit,objectPosition:style.objectPosition};
    const placeholder=source.cloneNode(true);placeholder.dataset.morphPlaceholder="";placeholder.setAttribute("aria-hidden","true");placeholder.style.setProperty("visibility","hidden","important");placeholder.style.setProperty("opacity","0","important");
    source.replaceWith(placeholder);layer.appendChild(source);
    source.getAnimations().forEach(x=>x.cancel());
    source.dataset.morphPart=part;
    Object.assign(source.style,visual,{position:"fixed",display:"block",margin:"0",padding:"0",boxSizing:"border-box",width:from.width+"px",height:from.height+"px",maxWidth:"none",maxHeight:"none",left:from.left+"px",top:from.top+"px",opacity:"1",transformOrigin:"0 0",animation:"none",pointerEvents:"none"});
    // Uniform scaling protects glyphs and illustrated badge shapes. CSS
    // keeps round numbers shrink-to-fit; centre residual subpixel rounding.
    const scale=Math.min(to.width/from.width,to.height/from.height);
    const dx=to.left+(to.width-from.width*scale)/2-from.left,dy=to.top+(to.height-from.height*scale)/2-from.top;
    source.animate([{transform:"translate(0px,0px) scale(1)"},{transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")"}],{duration,easing:"cubic-bezier(.22,.82,.22,1)",fill:"forwards"});
  }
  if(kind==="round")settleTVRound();
  c.node.classList.add("cinematic-out","cinematic-morphing");
  tvCinematicTimer=setTimeout(()=>{if(tvCinematic===c)clearTVCinematic(false);},duration);
  return true;
}
function endTVCinematic(){
  const c=tvCinematic;if(!c||c.ending)return;c.ending=true;
  clearTimeout(tvCinematicTimer);
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&beginTVMorph(c))return;
  c.node.classList.add("cinematic-out");
  tvCinematicTimer=setTimeout(()=>{if(tvCinematic===c)clearTVCinematic(true);},320);
}
/* Presentation-only choreography. No game state, phase, or narrator gate is
   held. A different shot, pause or reduced-motion cancels the scene instantly. */
async function runTVCatastropheReel(c){
  const r=c.catastropheReel;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  r.motion=motion;r.onMotion=()=>{if(motion.matches&&tvCinematic===c)clearTVCinematic(false);};
  motion.addEventListener("change",r.onMotion);
  const active=()=>tvCinematic===c&&!v.paused&&tvShotKey()===c.shot&&!motion.matches;
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const decoded=img=>typeof img.decode==="function"?img.decode().then(()=>img.naturalWidth>0,()=>false):new Promise(resolve=>{
    if(img.complete){resolve(img.naturalWidth>0);return;}
    img.addEventListener("load",()=>resolve(true),{once:true});
    img.addEventListener("error",()=>resolve(false),{once:true});
  });
  // A slow decode extends the black title, not a half-painted flight. Bounded
  // deadline protects broken local art; ordinary loaded paths never use it.
  const ok=await Promise.race([
    Promise.all([r.picture,...r.logo.querySelectorAll("img")].map(decoded)).then(a=>a.every(Boolean)),
    wait(1200).then(()=>false)
  ]);
  if(!active())return;
  if(!ok){clearTVCinematic(false);return;}
  c.node.dataset.reelStage="logo";
  await wait(720);
  if(!active())return;
  c.node.dataset.reelStage="flight";
  const ease="cubic-bezier(.36,.03,.24,1)";
  const picture=r.picture.animate([{opacity:0},{opacity:1}],{duration:1150,easing:ease,fill:"forwards"});
  const logo=r.logo.animate([{transform:r.initial},{transform:"translate(0px,0px) scale(1)"}],{duration:1150,easing:ease,fill:"forwards"});
  await Promise.all([picture.finished,logo.finished].map(p=>p.catch(()=>null)));
  if(!active())return;
  // This is a true hold on a decoded, fully opaque picture and finished,
  // stationary corner logo. No report, grade, generic captions or footer.
  c.node.dataset.reelStage="hold";
  await wait(1700);
  if(!active())return;
  c.node.dataset.reelStage="handoff";
  document.body.dataset.catastropheCopy=c.shot;
  r.handoff=true;c.ending=true;
  clearTVCinematic(false);
  // One additional picture-only beat on the actual working stage. The
  // description and dark reading gradient then enter together on their own.
  await wait(420);
  if(tvShotKey()===c.shot&&document.body.dataset.catastropheCopy===c.shot)
    delete document.body.dataset.catastropheCopy;
}
function tvCinematicPlayback(ev){
  const c=tvCinematic;
  if(!c||c.ending||ev.event!=="started"||ev.phaseId!==c.phaseId||ev.cueId!==c.cueId)return;
  // Actual audio onset: retain title at least 700 ms after it begins, never
  // wait indefinitely for audio or delay the next authoritative phase.
  // The catastrophe reel owns an image-decoded visual timeline. Actual
  // narrator playback may start independently, but never shorten that hold.
  if(c.catastropheReel)return;
  const card=c.node.dataset.cinematicKind==="card-open";
  const due=Math.min(c.opened+(card?2100:2300),Math.max(c.opened+(card?1900:1250),performance.now()+(card?500:700)));
  clearTimeout(tvCinematicTimer);tvCinematicTimer=setTimeout(endTVCinematic,Math.max(0,due-performance.now()));
}
function tvCinematicSpec(){
  const beat=ph==="intro"?v.introBeat:ph;
  if(beat==="reveal"&&v.speakerStage==="announcing"&&tvRevealOpening()){
    const card=v.lastRevealed?.card;
    if(card?.revealed===true&&typeof card.text==="string")return {kind:"card-open",kicker:card.title,heading:card.text,detail:ps.find(p=>p.id===v.activeId)?.name||"",card};
  }
  const specs={
    catastrophe:["ЭКСТРЕННОЕ СООБЩЕНИЕ","Катастрофа","Сведения о происшествии","badge09"],
    shelter:["ВАШЕ УБЕЖИЩЕ","Что внутри?","","prop04"],
    briefing:["ВАША ЦЕЛЬ","Места ограничены",v.capacity+" из "+ps.length+" попадут внутрь","badge05"],
    discussion:["ОТКРЫТЫЕ ДОСЬЕ","Обсуждение","Слово за вами","prop04"],
    elimination:["ГОЛОСА ПОДСЧИТАНЫ","Решение принято","Итоги голосования","stamp01"],
    threat:["ПРОТОКОЛ СПАСЕНИЯ","Последний совет","Решается судьба убежища","badge09"],
    final:["ОТБОР ЗАВЕРШЁН","Шлюз закрыт","Выжившие и результаты","badge06"]
  };
  if(beat==="round")return {kind:beat,kicker:"ПРОТОКОЛ ВЫЖИВАНИЯ",heading:"Раунд "+v.round,detail:"ИЗ "+v.rounds,artKey:"badge05"};
  if(beat==="rules"&&v.rulesGuide?.page===1)return {kind:beat,kicker:"ПЕРЕД НАЧАЛОМ",heading:"Правила",detail:"Как выжить и попасть внутрь",artKey:v.rulesGuide.illustration};
  const spec=specs[beat];return spec?{kind:beat,kicker:spec[0],heading:spec[1],detail:spec[2],artKey:spec[3]}:null;
}
function syncTVCinematic(shot,newShot){
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(newShot||v.paused||tvAbilityActive||reduced){tvRoundReveals.forEach(a=>a.cancel());tvRoundReveals=[];delete document.body.dataset.catastropheCopy;}
  if(tvCinematic&&(tvCinematic.shot!==shot||v.paused||tvAbilityActive||reduced||(tvCinematic.node.dataset.cinematicKind==="card-open"&&v.speakerStage!=="announcing")))clearTVCinematic();
  if(!newShot||!tvPreviousFrame||(tvPreviousFrame.gameId!==v.gameId&&tvPreviousFrame.phase!=="lobby")||v.paused||tvAbilityActive||reduced)return;
  const c=tvCinematicSpec();if(!c)return;
  const node=document.createElement("div");
  node.className="broadcast-cinematic";node.dataset.cinematicKind=c.kind;node.setAttribute("aria-hidden","true");
  node.style.setProperty("--cinematic-image",'url("'+new URL(sceneArt(),location.origin+"/").href+'")');
  const mark=c.card?icon(c.card):c.kind==="catastrophe"?incident(sc.id):c.kind==="final"?hatchSeal():art(c.artKey);
  const heading=c.kind==="round"?'<span class="cinematic-round-label">РАУНД</span> <strong class="cinematic-round-number">'+num(v.round)+'</strong>':esc(c.heading);
  node.innerHTML=c.card?tvRebrandFrame(c.card,v.activeId,true):'<div class="cinematic-panel"><div class="cinematic-kicker">'+esc(c.kicker)+'</div><div class="cinematic-mark">'+mark+'</div><div class="cinematic-heading">'+heading+'</div><div class="cinematic-detail">'+esc(c.detail)+'</div></div>';
  let catastropheReel=null;
  if(c.kind==="catastrophe"){
    const target=main.querySelector(".scene-catastrophe-logo-target");
    const rect=target?.getBoundingClientRect();
    if(target&&rect?.width>0&&rect.height>0){
      node.classList.add("scene-catastrophe-reel");
      node.dataset.reelStage="preparing";
      node.replaceChildren();
      const picture=document.createElement("img");picture.className="scene-catastrophe-reel-art";picture.alt="";picture.src=scenarioPicture(sc.id);node.append(picture);
      // Exact target content, uniformly scaled. No substitute wordmark and
      // no text/description slates while the original logo is on stage.
      const logo=target.cloneNode(true);logo.classList.add("scene-catastrophe-flight");
      const scale=Math.min(innerWidth*.8/rect.width,innerHeight*.72/rect.height);
      const dx=innerWidth/2-(rect.left+rect.width/2),dy=innerHeight/2-(rect.top+rect.height/2);
      const initial="translate("+dx+"px,"+dy+"px) scale("+scale+")";
      Object.assign(logo.style,{left:rect.left+"px",top:rect.top+"px",right:"auto",width:rect.width+"px",height:rect.height+"px",maxHeight:"none",transformOrigin:"center",pointerEvents:"none",transform:initial});
      node.append(logo);catastropheReel={picture,logo,initial,handoff:false};
    }
  }
  document.body.appendChild(node);
  const cue=v.narrator?.cue,expected=v.narrator?.enabled===true&&cue?.phaseId===v.phaseId&&tvCueKeys(v).includes(cue.cueKey);
  tvCinematic={node,shot,phaseId:v.phaseId,cueId:expected?cue.id:null,opened:performance.now(),ending:false,previousFrame:tvPreviousFrame,catastropheReel};
  if(catastropheReel){void runTVCatastropheReel(tvCinematic);return;}
  if(c.card&&!beginRebrandFocus(tvCinematic)){clearTVCinematic();return;}
  tvCinematicTimer=setTimeout(endTVCinematic,c.kind==="card-open"?1900:expected?2000:1250);
}
function animateTVVerdict(){
        // Real published count first, verdict second, stamp last. A bounded
        // stagger keeps even sixteen rows within one second. Zero never
        // fabricates a filled bar. All numeric labels remain legible.
        const bars=[...main.querySelectorAll(".broadcast-bar")];
        const gap=Math.min(84,340/Math.max(1,bars.length-1));
        bars.forEach((row,i)=>{
          const delay=Math.round(i*gap);
          row.querySelector("i")?.animate([{transform:"scaleX(0)"},{transform:"scaleX(1)"}],{duration:360,delay,easing:"cubic-bezier(.15,.7,.25,1)",fill:"backwards"});
          row.querySelector(":scope > b")?.animate([{opacity:.7},{opacity:1}],{duration:200,delay:delay+100,fill:"backwards"});
        });
        main.querySelector(".broadcast-expelled .broadcast-hero-face")?.animate([{opacity:.38,transform:"translateY(6px)"},{opacity:1,transform:"translateY(0)"}],{duration:240,delay:400,fill:"backwards"});
        main.querySelectorAll(".broadcast-expelled .broadcast-title,.broadcast-expelled > span").forEach(el=>el.animate([{opacity:.65},{opacity:1}],{duration:200,delay:485,fill:"backwards"}));
        main.querySelector(".broadcast-verdictstamp")?.animate([{transform:"rotate(-13deg) scale(1.12)",opacity:0},{transform:"rotate(-13deg) scale(1)",opacity:1}],{duration:235,delay:650,fill:"backwards"});
}
/* Portrait flight is a presentation-only handoff. Real preceding DOM
   portraits, not re-created avatars, move from / to the exact measured slots.
   The queue's current-player portrait is an empty reserved slot. */
let tvActorFlight=null;
function clearTVActorFlight(){
  if(!tvActorFlight)return;
  const f=tvActorFlight;tvActorFlight=null;
  clearTimeout(f.timer);clearTimeout(f.arriveTimer);for(const t of f.swapTimers||[])clearTimeout(t);
  f.layer.remove();delete document.body.dataset.actorHandoff;delete document.body.dataset.actorHandoffOut;delete document.body.dataset.actorHandoffIn;
  for(const a of f.animations)a.cancel();
}
function tvQueuePortrait(id,root=main){
  return [...root.querySelectorAll(".rebrand-queue>[data-order-player]")].find(el=>el.dataset.orderPlayer===id)?.querySelector(".mini-portrait");
}
function tvFlightRect(el){const r=el?.getBoundingClientRect();return rebrandValidRect(r)?{left:r.left,top:r.top,width:r.width,height:r.height}:null;}
function prepareTVActorFlight(){
  const old=tvPreviousFrame,reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(tvActorFlight&&(ph!=="reveal"||v.speakerStage!=="choose"||v.activeId!==tvActorFlight.inId||v.paused||tvAbilityActive||reduce))clearTVActorFlight();
  if(!old||reduce||v.paused||tvAbilityActive||ph!=="reveal"||v.speakerStage!=="choose"||old.gameId!==v.gameId||old.activeId===v.activeId)return null;
  if(old.phase!=="reveal")return old.phase==="round"?{inId:v.activeId,first:true}:null;
  clearTVActorFlight();if(tvCinematic)clearTVCinematic();
  const stage=main.querySelector(".rebrand-reveal>.rebrand-frame"),out=stage?.querySelector(".actor-portrait img"),incoming=tvQueuePortrait(v.activeId);
  const outRect=tvFlightRect(out),inRect=tvFlightRect(incoming),stageRect=tvFlightRect(stage);
  if(!outRect||!inRect||!stageRect||stage.dataset.frameActor!==old.activeId)return null;
  const layer=document.createElement("div");layer.className="scene-actor-flight";layer.setAttribute("aria-hidden","true");document.body.append(layer);
  // Preserve the old public card for a very short visual departure; actual
  // old active portrait is removed before the old scene is reparented.
  out.remove();incoming.remove();stage.classList.add("scene-departing-frame");
  Object.assign(stage.style,{position:"fixed",left:stageRect.left+"px",top:stageRect.top+"px",width:stageRect.width+"px",height:stageRect.height+"px",margin:"0"});
  layer.append(stage);
  return {layer,out,incoming,outRect,inRect,outId:old.activeId,inId:v.activeId,stage};
}
function beginTVActorFlight(f){
  if(!f)return;
  let target=main.querySelector(".rebrand-reveal>.rebrand-frame .actor-portrait img"),to=tvFlightRect(target);
  if(f.first){
    const incoming=tvQueuePortrait(f.inId),r=tvFlightRect(incoming);
    if(!incoming||!r||!to)return;
    const layer=document.createElement("div");layer.className="scene-actor-flight";layer.setAttribute("aria-hidden","true");document.body.append(layer);
    // Initial queue avatar is hidden but has real layout; preserve its
    // slot with a hidden clone while the original is flown to focus.
    incoming.replaceWith(incoming.cloneNode(true));
    Object.assign(f,{layer,incoming,inRect:r});
  }
  const outTarget=f.outId?tvQueuePortrait(f.outId):null,outTo=tvFlightRect(outTarget);
  if(!to||!target||!f.incoming||f.outId&&!outTo){f.layer?.remove();return;}
  tvActorFlight=f;f.animations=[];f.swapTimers=[];document.body.dataset.actorHandoff="active";
  const css=document.createElement("style");
  if(f.outId)css.textContent=".tv[data-actor-handoff]:not([data-actor-handoff-out]) .rebrand-queue>[data-order-player=" +CSS.escape(f.outId)+"] .mini-portrait{visibility:hidden!important}";
  f.layer.append(css);
  const fly=(el,from,dest,id,delay,duration)=>{
    el.classList.add("scene-flying-portrait");el.dataset.flightPlayer=id;
    Object.assign(el.style,{position:"fixed",left:from.left+"px",top:from.top+"px",width:from.width+"px",height:from.height+"px",maxWidth:"none",maxHeight:"none",margin:"0",padding:"0",objectFit:"contain",transformOrigin:"0 0",visibility:"visible"});
    f.layer.append(el);
    const scale=Math.min(dest.width/from.width,dest.height/from.height),dx=dest.left+(dest.width-from.width*scale)/2-from.left,dy=dest.top+(dest.height-from.height*scale)/2-from.top;
    f.animations.push(el.animate([{transform:"translate(0px,0px) scale(1)"},{transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")"}],{delay,duration,easing:"cubic-bezier(.24,.76,.22,1)",fill:"both"}));
  };
  if(f.out)fly(f.out,f.outRect,outTo,f.outId,100,430);
  fly(f.incoming,f.inRect,to,f.inId,f.out?440:0,f.out?470:580);
  // Only after the same moving DOM node arrives at the exact destination
  // may the artwork graduate from portrait to head (or head to portrait).
  // Both representations share one position during the 140 ms crossfade.
  const swapAt=(source,arrival,marker,other)=>{
    f.swapTimers.push(setTimeout(()=>{
      if(tvActorFlight!==f)return;
      if(!other?.complete||!other.naturalWidth)return; // keep the real source until cleanup
      document.body.dataset[marker]="settled";
      f.animations.push(source.animate([{opacity:1},{opacity:0}],{duration:140,easing:"ease-out",fill:"forwards"}));
      f.animations.push(other.animate([{opacity:0},{opacity:1}],{duration:140,easing:"ease-out",fill:"forwards"}));
    },arrival));
  };
  if(f.out)swapAt(f.out,530,"actorHandoffOut",outTarget);
  swapAt(f.incoming,f.out?910:580,"actorHandoffIn",target);
  if(f.stage)f.animations.push(f.stage.animate([{opacity:1},{opacity:0}],{duration:270,easing:"ease-out",fill:"forwards"}));
  const settle=f.out?910:580;
  f.arriveTimer=setTimeout(()=>{
    if(tvActorFlight!==f)return;
    document.body.dataset.actorHandoff="arriving";
    const nodes=main.querySelectorAll(".rebrand-reveal>.rebrand-frame :is(.actor-turn,.actor-name,.actor-status,.rebrand-feature)");
    nodes.forEach(el=>f.animations.push(el.animate([{opacity:0,transform:"translateY(7px)"},{opacity:1,transform:"translateY(0)"}],{duration:270,easing:"ease-out",fill:"both"})));
  },settle-230);
  f.timer=setTimeout(clearTVActorFlight,settle+155);
}
function animateTV() {
  const k=tvShotKey(),a=tvCurrentAbility()?.id||"",newShot=k!==tvBeat,opening=tvRevealOpening();
  const speakingNow=tvSameSpeaker()&&tvPreviousFrame.speakerStage==="announcing"&&v.speakerStage==="speaking";
  if(newShot)tvShotOpened=performance.now();
  syncTVCinematic(k,newShot);
  // Prewarm assets in either motion mode, without touching authoritative game timing.
  warmTVBackdrops();
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
    if(newShot) {
      if(!tvCinematic)tvCinematography();
      const beat=v.introBeat||ph;
      if(!tvCinematic&&!["catastrophe","shelter","reveal","discussion","vote","runoff","elimination","final"].includes(beat))main.querySelector(".broadcast-stage,.broadcast-lobby")?.animate([{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0)"}],{duration:420,easing:"cubic-bezier(.15,.55,.3,1)"});
      if(ph==="reveal"){
        const card=main.querySelector(".broadcast-card");
        // Fast reveal after a handoff may reuse the card node while its folder
        // entrance is still active. Cancel that motion, not the speaker/queue.
        if(opening)card?.getAnimations().forEach(x=>x.cancel());
        // Editorial reveal is already animated as one measured frame. The old
        // independent 3D flip extends the hidden card outside the TV viewport.
        if(!card?.classList.contains("rebrand-feature"))card?.animate(v.speakerStage!=="choose"?
          [{transform:"perspective(900px) rotateY(-46deg) scale(.96)",opacity:.58},{transform:"perspective(900px) rotateY(0) scale(1.012)",opacity:1,offset:.77},{transform:"perspective(900px) rotateY(0) scale(1)",opacity:1}]:
          [{transform:"translateY(14px) rotate(-1.3deg)",opacity:.65},{transform:"translateY(0) rotate(0)",opacity:1}],{duration:v.speakerStage!=="choose"?460:360,easing:"cubic-bezier(.15,.7,.25,1)"});
        if(v.speakerStage!=="choose")main.querySelector(".broadcast-cardseal")?.animate([{transform:"rotate(-8deg) scale(1.18)",opacity:0},{transform:"rotate(-8deg) scale(1)",opacity:.7}],{duration:180,delay:260,easing:"ease-out",fill:"backwards"});
      }
      if(ph==="elimination"&&!tvCinematic)animateTVVerdict();
      // Player entrance choreography is owned by tvCinematography.
    }
    if(!newShot&&ph==="threat"&&v.submitted>tvPreviousFrame?.submitted){
      const lights=main.querySelectorAll(".uplink-lights i");
      for(let i=tvPreviousFrame.submitted;i<v.submitted;i++)
        lights[i]?.animate([{transform:"scaleY(.5)"},{transform:"scaleY(1.6)",offset:.52},{transform:"scaleY(1)"}],{duration:270});
    }
    if(!newShot&&ph==="final"&&v.plans?.closed&&!tvPreviousFrame?.plansClosed)
      main.querySelector(".broadcast-plan")?.animate([{transform:"translateY(7px)",opacity:.4},{transform:"translateY(0)"}],{duration:300,easing:"ease-out"});
    if(speakingNow)main.querySelector(".broadcast-speaker > span")?.animate([{opacity:.55,transform:"translateX(-4px)"},{opacity:1,transform:"translateX(0)"}],{duration:220,easing:"ease-out"});
    if(a!==tvAbility&&a) animatePublicAbility(tvCurrentAbility());
  }
  tvPublicAccents(k,newShot,!matchMedia("(prefers-reduced-motion: reduce)").matches);
  tvRosterEvents(k);
  tvBeat=k; tvAbility=a;
  tvPreviousFrame={gameId:v.gameId,phase:ph,submitted:v.submitted,plansClosed:v.plans?.closed,round:v.round,activeId:v.activeId,speakerStage:v.speakerStage};
}
function stage() {
  const a = v.activeId,
    r = v.result,
    e = r?.eliminatedId,
    ids = v.phase === "defense" ? r.tiedIds : v.candidates;
  switch (ph) {
    case "intro":
      return v.introBeat === "catastrophe"
        ? poster()
        : v.introBeat === "shelter"
          ? title(art("badge11") + "Бункер № " + scenarioDisplayId(sc.id)) + shelter()
          : title(art("prop07") + "Мест всего " + v.capacity) +
            "<p>В первом раунде откройте профессию. Затем каждый круг выбирайте по одной карте и убеждайте остальных оставить вас в бункере.</p>" +
            tag(trait(15) + "Изгнания по раундам　" + v.schedule.join("　/　"));
    case "round":
      return (
        title(
          (v.round === 3
            ? trait(10)
            : art(
                currentDiscovery().startsWith("Секрет") ? "prop06" : "prop10",
              )) +
            "Раунд " +
            num(v.round),
        ) +
        sheet(currentDiscovery()) +
        tag(
          v.hasVote
            ? "Изгнаний в раунде　" + v.schedule[v.round - 1]
            : "Без изгнаний",
        )
      );
    case "reveal":
      return (
        '<div class="focus">' +
        avatar(a) +
        "<div>" +
        tag(art("sys03") + (v.mine === a ? "Твой ход" : nameOf(a))) +
        (v.speakerStage === "speaking" && v.lastRevealed
          ? title(esc(v.lastRevealed.card.text)) +
            tag(
              patch(v.lastRevealed.card) +
                icon(v.lastRevealed.card) +
                esc(v.lastRevealed.card.title),
            ) +
            art("stamp05", "seal")
          : title(
              v.speakerStage === "speaking"
                ? "Все карты открыты"
                : v.round === 1
                  ? "Профессия"
                  : "Выбор карты",
            )) +
        '</div></div><div id="emoji"></div>' +
        (me?.canReveal
          ? '<p class="hint">' +
            (v.round === 1
              ? "Нажми на профессию, чтобы открыть её группе."
              : "Выбери одну закрытую карту для группы.") +
            "</p>"
          : me && v.speakerStage === "choose"
            ? '<p class="hint">Ждём, пока игрок выберет карту.</p>'
            : "") +
        (me?.canDone
          ? btn("done", art("sys15") + "Завершить речь", "wide gold")
          : me && v.speakerStage === "speaking"
            ? '<div class="emotes">' +
              join(rx.map((x) => btn("react:" + x, reaction(x)))) +
              "</div>"
            : "")
      );
    case "discussion":
      return (
        title(art("prop04") + "Обсуждение") +
        tag(
          v.hasVote
            ? "Голосование " + v.ballot + " из " + v.schedule[v.round - 1]
            : "Без голосования",
        ) +
        (me?.canReady
          ? btn(
              "ready",
              ready(v.mine)
                ? "Отменить готовность"
                : v.hasVote
                  ? "Готов голосовать"
                  : "Готов продолжать",
              "wide gold",
            )
          : "") +
        (v.lastAbility?.round === v.round
          ? "<p>" +
            nameOf(v.lastAbility.playerId) +
            " • " +
            esc(v.lastAbility.title) +
            "</p>"
          : "") +
        (me?.ability?.canUse
          ? btn(
              "hand",
              trait(7) + "Спецкарта • " + esc(me.ability.title),
              "wide power",
            )
          : "") +
        summary() +
        (me && v.round === 1
          ? btn(
              "impression",
              me.firstPick
                ? "Доверяю • " + nameOf(me.firstPick)
                : "Кому доверяешь?",
              "wide",
            )
          : "")
      );
    case "defense":
    case "vote":
    case "runoff":
      return (
        title(
          (ph === "defense"
            ? art("badge10")
            : ph === "runoff"
              ? art("stamp03", "verdict")
              : art("prop01")) +
            (ph === "defense"
              ? "Ничья"
              : ph === "runoff"
                ? "Повторный выбор"
                : "Кого изгнать?"),
        ) +
        (ph === "defense" ? "<p>У кандидатов есть последнее слово.</p>" : "") +
        (me?.voteTargetId
          ? '<p class="receipt">' +
            art("prop02") +
            "Голос принят. Ждём остальных.</p>"
          : me && !v.paused && !me.canVote
            ? "<p>Лагерь наблюдает за голосованием.</p>"
            : "") +
        (me?.canVote
          ? join(
              ids
                .filter((id) => id !== v.mine)
                .map((id) =>
                  row(
                    { id },
                    btn("vote:" + id, art("w01") + "Изгнать", "danger"),
                  ),
                ),
            )
          : lineup(
              ps.filter((p) => ids.includes(p.id)),
              (p) =>
                ph === "defense"
                  ? r.counts[p.id] + " гол."
                  : p.ready
                    ? "✓"
                    : "",
              ids.length > 8 ? "many" : "",
            ))
      );
    case "elimination":
      return (
        '<div class="focus">' +
        avatar(e) +
        "<div>" +
        art("stamp01", "verdict") +
        tag(r.method === "draw" ? "Решил жребий" : "Уходит на поверхность") +
        title(nameOf(e)) +
        "</div></div><p>" +
        Object.entries(r.counts)
          .map(([id, n]) => nameOf(id) + " · " + n)
          .join("　 ") +
        "</p>"
      );
    case "threat":
      return (
        title(art("alarm_siren_red_caged") + "Последний совет") +
        "<p>" +
        esc(sc.finalChallenge) +
        "</p>" +
        (me?.advice
          ? '<p class="receipt">Совет отправлен. Ждём остальных.</p>'
          : "") +
        (me?.canAdvise
          ? '<textarea aria-label="Совет группе" maxlength="240" placeholder="Как поступить группе?">' +
            esc(draft) +
            "</textarea>" +
            btn("advice", "Отправить совет", "gold wide")
          : "")
      );
    case "final":
      return (
        title(art("badge12") + "В бункере" + art("stamp02", "verdict")) +
        honours() +
        lineup(
          ps.filter((p) => p.alive),
          () => "✓ внутри",
        ) +
        "<p>На поверхности　" +
        ps
          .filter((p) => !p.alive)
          .map((p) => nameOf(p.id))
          .join(" · ") +
        "</p>" +
        join(
          v.goalResults.map((g) =>
            tag(
              nameOf(g.playerId) +
                " • " +
                esc(g.title) +
                (g.achieved ? " ✓" : " ×"),
            ),
          ),
        ) +
        (me
          ? join(
              v.highlights.map(
                (h) =>
                  "<article>" +
                  tag(
                    nameOf(h.playerId) +
                      "　👏 " +
                      h.applause +
                      "　 Голосов против " +
                      h.votesAgainst,
                  ) +
                  esc(v.advice[h.playerId]) +
                  "</article>",
              ),
            )
          : "")
      );
  }
}
function controls(inline = false) {
  if(ph==="rules")return inline?"":narrationControl()+audioControl()+btn("manage","Передать ведение","wide");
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
    narrationControl() + audioControl() + btn("manage", "Передать ведение", "wide")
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
      if(!existing.has(id))parent.append(node.cloneNode(true));
      else{
        const old=existing.get(id);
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
    if(old.id==="timer" || old.id==="emoji") continue;
    for (const attr of [...old.attributes]) if (!next.hasAttribute(attr.name)) old.removeAttribute(attr.name);
    for (const attr of [...next.attributes]) if(old.getAttribute(attr.name)!==attr.value) old.setAttribute(attr.name,attr.value);
    patchTV(old,next);
  }
  while(parent.childNodes.length>fresh.length) parent.lastChild.remove();
}
/* The approved illustrated TV view follows server events, never the demo's timeline.
   The original phone controls, sessions, voice gates and server remain authoritative. */
let approvedShotKey="",approvedShotMarkup="",approvedFinalKey="",approvedFinalBeat="",approvedFinalPage=0,
    approvedFinalTimer=0,approvedTransitionTimer=0;
function approvedFit(){
  const stage=main.querySelector(".approved-stage");
  if(stage)stage.style.setProperty("--approved-tv-scale",String(Math.min(innerWidth/1600,innerHeight/900)));
}
function approvedTransitionKind(oldKey){
  if(tvCurrentAbility())return "bang";
  if(v.phase==="intro")return ({catastrophe:"light",shelter:"down",briefing:"push"})[v.introBeat]||"cut";
  if(v.phase==="round")return "shutter";
  if(v.phase==="reveal")return v.speakerStage==="choose"?"push":v.speakerStage==="announcing"?"bang":"pass";
  if(v.phase==="discussion")return "pull";
  if(["vote","runoff","threat"].includes(v.phase))return "alarm";
  if(v.phase==="elimination")return "slam";
  if(v.phase==="final")return approvedFinalBeat?"cut":"seal";
  return "cut";
}
function scheduleApprovedFinal(){
  if(approvedFinalTimer||v.phase!=="final")return;
  const game=v.gameId, goals=v.goalResults||[], hasPlan=!!v.plans?.closed, awards=(v.highlights||[]).some(x=>x.firstPicks>0||x.applause>0||x.votesAgainst>0);
  if(!goals.length&&!hasPlan&&!awards)return;
  approvedFinalTimer=setTimeout(()=>{
    approvedFinalTimer=0;
    if(v.phase!=="final"||v.gameId!==game)return;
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
  },approvedFinalBeat?7800:8500);
}
function renderApprovedTV(){
  const api=window.ShlyuzApproved;
  if(!api)return false;
  const fk=v.phase==="final"?(v.gameId||v.phaseId):"";
  if(approvedFinalKey!==fk){clearTimeout(approvedFinalTimer);approvedFinalTimer=0;approvedFinalKey=fk;approvedFinalBeat="";approvedFinalPage=0;}
  const usable=(v.urls||[]).map((url,i)=>({url,i})).filter(x=>!/^http:\/\/127\./.test(x.url));
  if(usable.length&&!usable.some(x=>x.i===network))network=usable[0].i;
  const urls=[v.urls?.[network],...(v.urls||[]).filter((_,i)=>i!==network)].filter(Boolean);
  const connect=urls[0]||"";
  const qr=connect&&!/^http:\/\/127\./.test(connect)?'<img alt="QR-код подключения" style="width:100%;height:100%;object-fit:contain" src="/qr'+network+'?v='+encodeURIComponent(connect)+'">':'<span style="font:21px approved-bold;color:#17121b;text-align:center;padding:12px">Подключите компьютер к Wi-Fi</span>';
  const cue=v.narrator?.cue,active=v.narrator?.enabled===true&&cue?.phaseId===v.phaseId&&tvCueKeys(v).includes(cue.cueKey);
  const ctx={players:ps,urls:connect&&!/^http:\/\/127\./.test(connect)?urls:[],qr,currentDiscovery:sc?currentDiscovery():"",discoveryDescription:sc?currentDiscoveryEntry()?.description:"",
    metrics:sc?tvMetrics().map(x=>({label:x[2],value:x[1]})):[],rules:v.rulesGuide,narration:{text:active?cue.text:"",active},
    voteConstraintText:voteConstraintText(),ability:tvCurrentAbility(),finalBeat:approvedFinalBeat,finalPage:approvedFinalPage};
  const html=api.render(v,ctx);
  if(html==null)return false;
  document.body.classList.add("approved-ui");
  const key=[v.gameId||"lobby",v.phaseId,v.phase,v.introBeat,v.rulesGuide?.page,v.activeId,v.speakerStage,ctx.ability?.id,approvedFinalBeat,approvedFinalPage].join("|");
  const changed=approvedShotKey!==key;
  let stage=main.querySelector(".approved-stage");
  if(!stage){main.innerHTML='<section id="approved-stage" class="approved-stage" data-approved-stage role="img"></section>';stage=main.firstElementChild;}
  stage.setAttribute("aria-label",labels[v.introBeat||ph]||"Шлюз");
  stage.dataset.phase=v.phase;
  const content='<div class="approved-shot">'+html+'</div><span class="broadcast-instruction approved-stage-caption" data-base-text=""></span>';
  if(changed||!stage.firstElementChild){
    clearTimeout(approvedTransitionTimer);
    const prev=approvedShotKey;
    stage.innerHTML=content;
    tvShotOpened=performance.now();
    approvedShotKey=key;approvedShotMarkup=html;
    if(prev&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      const f=api.transition(approvedTransitionKind(prev));
      const shot=stage.querySelector(".approved-shot");
      if(f.entrance)shot.style.animation=f.entrance+" both";
      if(f.overlay){const fx=document.createElement("div");fx.className="approved-transition";fx.innerHTML=f.overlay;stage.append(fx);approvedTransitionTimer=setTimeout(()=>fx.remove(),900);}
    }
  }else if(approvedShotMarkup!==html){
    const temp=document.createElement("template");temp.innerHTML=content;
    approvedShotMarkup=html;
    // Keep active motion, individually updating public text and status. Transition layer is outside this patch.
    const shot=stage.querySelector(".approved-shot");patchTV(shot,temp.content.firstElementChild);
    // Only sync the live caption via syncNarration; do not restart audio on every poll.
  }
  approvedFit();scheduleApprovedFinal();
  $("#announce").textContent=labels[v.introBeat||ph]||"Шлюз";
  clock();
  return true;
}
function render(keep = false) {
  window.ShlyuzApproved?.setContentArt?.(v.contentArt,v.scenarioCatalog,v.contentAvatars,v.players||v.roster);
  if(v.tv&&network>=v.urls.length)network=0;
  ph = v.phase;
  ps = v.players || v.roster;
  me = v.me;
  boss = v.mine && v.mine === v.leader;
  sc = v.scenario;
  if(v.tv)syncTVAbilityQueue();
  document.body.className = (v.tv ? "tv" : "phone") + " " + ph;
  if(v.tv){if(renderApprovedTV())return;main.innerHTML="<h1>Шлюз</h1><p>Ожидание обновления игрового состояния.</p>";return;}
  // The CSS scene owns its backdrop; no raster preload or background image.
  $("#scene").style.backgroundImage = "";
  $("#scene").dataset.id="approved-css";
  document.body.dataset.beat = v.introBeat || "";
  let header =
    "<header>" +
    logo +
    tag(ph === "lobby" ? "Зона сбора" : labels[v.introBeat || ph]) +
    (v.tv
      ? tag(
          ph === "lobby"
            ? art("bulb_tungsten_on") + "В эфире"
            : art(
                v.paused
                  ? "bulb_red"
                  : ph === "vote"
                    ? "bulb_amber"
                    : "bulb_green",
              ) +
                "Раунд　<span class=counter>" +
                num(v.round) +
                "</span> / 5",
        )
      : v.mine
        ? '<b class="phone-identity">'+miniAvatar(v.mine)+'<span>'+nameOf(v.mine)+'</span>'+(boss?art("sys11"):"")+'</b>'
        : "") +
    "</header>";
  if (!v.tv && ph !== "lobby" && !me) {
    main.innerHTML = header+phonePanel('phone-waiting',phoneHeading('Игра уже идёт','Подключение','sys03')+'<p>Новые участники смогут войти в следующую партию. Этот экран обновится автоматически.</p><p class="phone-hint">Если ты уже играл, открой игру в прежнем браузере или старой вкладке. После удаления данных сайта или смены браузера вернуть своё место не получится.</p>');
    return;
  }
  if (v.tv) header = tvHeader();
  let body = "";
  if (ph === "lobby") body = v.tv ? tvLobby() : phoneLobby();
  else if(ph==="rules")body=v.tv?'<section class="broadcast-stage">'+tvRules()+"</section>"+tvFooter():phoneRules();
  else {
    let stat =
      tag(
        ["discussion", "threat", "vote", "runoff","story-vote"].includes(ph)
          ? (ph === "discussion"
              ? "Готовы"
              : ph === "threat"
                ? "Советы"
                : "Голоса") +
              "　" +
              (ph==="story-vote"?v.story?.ballot?.submitted||0:v.submitted) +
              " / " +
              (ph==="story-vote"?v.story?.ballot?.eligible||0:v.eligible)
          : (ph==="final"?"Внутри　":"В отборе　") + ps.filter((p) => p.alive).length + " / " + ps.length,
      ) + '<b id="timer"></b>';
    let brief =
      esc(sc.title) +
      "　 /　 " +
      "Мест " +
      v.capacity +
      (sc.shelter
        ? "　·　" + esc(sc.shelter.split(". ").slice(1, 2).join(""))
        : "");
    if (v.tv)
      body = '<section class="broadcast-stage">' + tvStage() + tvAbilityTakeover() + "</section>" + tvFooter();
    else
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
  const actorFlight=v.tv?prepareTVActorFlight():null;
  const active = document.activeElement,
    key = keep && active?.dataset?.key;
  if (v.tv && (tvBeat===tvShotKey()||tvRevealOpening()) && main.firstElementChild) {
    const tmp=document.createElement("template");
    tmp.innerHTML=header+body;
    patchTV(main,tmp.content);
  } else if (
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
  if (!v.tv) { phoneSceneMotion(); animatePhoneAbility(); window.approvedPhoneEnhance?.(main,v); }
  if (key && !modal.open)
    Array.from(main.querySelectorAll("button"))
      .find((el) => el.dataset.key === key)
      ?.focus({ preventScroll: true });
  if (v.tv && ph === "lobby" && v.urls[network]?.startsWith("http://127.")) {
    const joinPanel=main.querySelector("aside");
    joinPanel.classList.add("broadcast-offline");
    joinPanel.innerHTML = "<b>Нет адреса Wi-Fi</b><span>Подключите ПК к сети. Адрес появится автоматически.</span>";
  }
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

  if (v.tv) animateTV();
  adjustTV();
  if(actorFlight)beginTVActorFlight(actorFlight);
  clock();
}
function clock() {
  if (!v) return;
  const now = Date.now() + offset;
  if (v.tv && ph === "lobby" && v.urls?.length > 1) {
    const available=v.urls.map((url,i)=>({url,i})).filter(x=>!/^http:\/\/127\./.test(x.url));
    let i = available.length?available[Math.floor(now / 15000)%available.length].i:0;
    if (i !== network) {
      network = i;
      render();
      return;
    }
  }
  if ($("#timer"))
    $("#timer").innerHTML = v.paused
      ? (v.tv&&document.body.classList.contains("approved-ui")?"Пауза":art("sys07") + "Пауза")
      : v.deadline && ph === "discussion" && v.eligible>0 && v.submitted===v.eligible
        ? "Все готовы · переход…"
        : v.deadline && ["vote","runoff","story-vote"].includes(ph)
        ? v.tv ? String(Math.max(0,Math.ceil((v.deadline-now)/1000))) : Math.max(0,Math.ceil((v.deadline-now)/1000))+" сек"
        : "";
  if(v.tv&&$("#timer"))$("#timer").classList.toggle("broadcast-urgent",!v.paused&&["vote","runoff","story-vote"].includes(ph)&&!!v.deadline&&v.deadline-now<=5000&&v.deadline>now);
  if ($("#emoji")) {
    if(v.tv)tvReactions($("#emoji"),now);
    else {
      const html=v.reactions.filter(r=>now-r.at<3800).map(r=>reaction(r.emoji)).join(" ");
      if($("#emoji").innerHTML!==html)$("#emoji").innerHTML=html;
    }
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
      $("#connection").textContent = "";
      if (res.status === 204) return;
      data = await res.json();
      if (data.error) {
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
    else if (v?.mine && !data.mine) note("Ты вышел из комнаты. Можно войти снова.");
    if (
      v?.phase === "discussion" &&
      data.phase === "discussion" &&
      ready(v.mine) &&
      !data.players.find((p) => p.id === v.mine)?.ready &&
      data.abilityEvents.length !== v.abilityEvents.length
    )
      note("Сыграна спецкарта. Подтверди готовность заново.");
    const abilityChanged=v?.abilityEvents?.length!==data.abilityEvents?.length;
    const samePhonePhase=!data.tv&&v?.gameId===data.gameId&&v?.phaseId===data.phaseId&&v?.mine===data.mine&&v?.leader===data.leader;
    // Another participant's special card must not dismiss a legal choice.
    // Revalidate the confirmation after installing authoritative state; refresh
    // an open hand's private data while keeping valid selected targets.
    const retainedHand=!action&&abilityChanged&&samePhonePhase?phoneHandSnapshot():null;
    const retainAbilityConfirmation=!action&&abilityChanged&&samePhonePhase&&modal.open&&["action-confirm","reveal-confirm","voice-skip"].includes(modal.dataset.menu);
    if (
      v?.phaseId !== data.phaseId ||
      v?.mine !== data.mine ||
      v?.leader !== data.leader ||
      action ||
      (abilityChanged&&!retainedHand&&!retainAbilityConfirmation)
    ) {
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
      )
        window.scrollTo(0,0);main.scrollTop=0;
    }
    const keep =
      !action &&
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
    v = data;
    if(v.phase==="lobby"&&chosen&&!v.scenarioOptions?.includes(chosen))chosen="";
    render(keep);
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
    const voiceStatus=modal.open&&modal.querySelector(".voice-status");
    if(voiceStatus&&boss&&v.narratorSettings)voiceStatus.textContent=narrationStatusText(v.narratorSettings);
    if((action?.type==="narration"||action?.type==="audio-settings")&&boss){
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
      !!(["vote", "runoff"].includes(ph) && (v.deadline || v.paused)) !==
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
    if (n === seq)
      $("#connection").textContent = "Связь с ПК потеряна. Восстанавливаем…";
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
  if (e.key === "Enter" && !e.isComposing && e.target.matches("input")){
    if(e.target.id==="profile-name"){e.preventDefault();modal.querySelector("[data-key=profile-save]")?.click();return;}
    main.querySelector("[data-key=join]")?.click();
  }
};
document.oninput = (e) => {
  if(e.target.matches('input[data-audio-level]')){const out=e.target.closest('label')?.querySelector('output');if(out)out.value=e.target.value+'%';return;}
  if (e.target.matches("input,textarea")) e.target.setCustomValidity("");
  if(e.target.id==="profile-name")return;
  if (e.target.matches("input,textarea")) draft = e.target.value;
  if (e.target.matches("textarea") && $("#plan-size")) $("#plan-size").textContent=draft.length+" / 240";
  if (e.target.id === "scenario") chosen = e.target.value;
};
document.addEventListener("change",e=>{const el=e.target;if(el.matches?.('input[data-audio-level]')&&boss&&v.audioSettings){const key=el.dataset.audioLevel,n=Number(el.value);if(Object.hasOwn(audioLabels,key)&&Number.isInteger(n)&&n>=0&&n<=100)void request({type:"audio-settings",phaseId:v.phaseId,value:{[key]:n}});}});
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
      return show(manage());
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
    case "react":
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
      Object.assign(a,{targetId:option.targetId,categoryId:option.categoryId,confirm:true});
      if(selected.id)a.abilityId=selected.id;
      return showActionConfirm(a,selected.timing==='later'?'Запланировать спецкарту?':'Сыграть спецкарту?',phonePanel('phone-action-power',art(abilityCardArt(selected.kind),'special atlas-illustration')+'<h3>'+esc(selected.title)+'</h3><p>'+esc(selected.description)+'</p><p><b>Цель:</b> '+esc(select.selectedOptions[0].textContent)+'</p>'),selected.timing==='later'?'Запланировать':'Применить','hand');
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
window.addEventListener("resize",()=>{if(tvCinematic)clearTVCinematic();clearTVActorFlight();tvRoundReveals.forEach(a=>a.cancel());tvRoundReveals=[];queueFit();});
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",()=>{if(tvCinematic)clearTVCinematic();clearTVActorFlight();tvRoundReveals.forEach(a=>a.cancel());tvRoundReveals=[];});
document.fonts.ready.then(adjustTV);
main.addEventListener(
  "load",
  (e) => {
    if (e.target.tagName === "IMG" && !e.target.closest("#emoji,#timer"))
      queueFit();
  },
  true,
);
