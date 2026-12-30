/* Mobile direction: one clear task per phase, independent of TV composition. */
const phoneVoiceNotice = (message='Диктор читает. Дождись окончания озвучки.') => '<p class="phone-cue phone-voice-wait" role="status">'+art('sys15')+message+'</p>';
const phoneTag = (text, iconKey) => '<span class="phone-kicker">' + (iconKey ? art(iconKey) : '') + text + '</span>';
const phonePanel = (className, body) => '<section class="phone-panel '+className+'">'+body+'</section>';
const phoneHeading = (titleText, eyebrow, iconKey) => '<div class="phone-heading">'+(eyebrow ? phoneTag(eyebrow,iconKey) : '')+'<h2>'+esc(titleText)+'</h2></div>';
function phoneSceneArt() {
  if (seasonalArt&&!((ph==='intro'&&v.introBeat==='catastrophe')||ph==='threat'))return artPath('bg_phone_clipboard_9x16');
  if (ph === 'lobby') return artPath('bg_lobby_entrance');
  if ((ph === 'intro' && v.introBeat === 'catastrophe') || ph === 'threat') return scenarioPicture(sc.id);
  if (ph === 'round' && currentDiscovery().startsWith('Секрет')) return artPath('bg_secret_vault');
  return artPath('bg_'+({discussion:'corkboard',elimination:'catastrophe_wasteland',final:'finale_safe_room',intro:'secret_vault'}[ph] || 'bunker_wall'));
}
function phoneBrief() {
  const seats=v.capacity===1?' место':v.capacity>=2&&v.capacity<=4?' места':' мест';
  return btn('info',incident(sc.id)+'<span><b>'+esc(sc.title)+'</b><small>Убежище · '+v.capacity+seats+'</small></span><i aria-hidden="true">›</i>','phone-brief brief');
}
function phoneStatus(stat) {
  const round = ['threat','final'].includes(ph)?'<span class="phone-round">'+(ph==='threat'?'Испытание':'Финал')+'</span>':v.round > 0 ? '<span class="phone-round">Раунд <b>'+num(v.round)+'</b></span>' : '<span class="phone-round">Вступление</span>';
  return '<div class="status phone-status">'+round+stat+(boss ? btn('host',art('sys11')+'Ведущий','hostMenu') : '')+'</div>';
}
function phoneOffline(id){return person(id).online===false ? '<span class="phone-offline">Нет связи</span>' : '';}
function phoneRosterRow(p, extra='') {
  return '<div class="row phone-person">'+miniAvatar(p.id)+'<div class="phone-person-name"><b>'+nameOf(p.id)+'</b>'+phoneOffline(p.id)+'</div>'+extra+'</div>';
}
function phoneLobby() {
  if (!v.mine) {
    if (ps.length >= 16) return phonePanel('phone-join',phoneHeading('Все места заняты','16 из 16','sys06')+'<p>В комнате уже 16 игроков. Если ты уже участник, открой игру в прежнем браузере или старой вкладке. После удаления данных сайта прежнее место восстановить нельзя.</p>');
    if (ps.some(p=>p.avatar===av)) { if (draft) note('Портрет заняли. Проверь новый выбор.'); av=Array.from({length:16},(_,i)=>i+1).find(n=>!ps.some(p=>p.avatar===n)); }
    return phonePanel('phone-join',phoneHeading('Вход в бункер',v.config.audience==='adult'?'Режим 18+':'Семейный режим','sys03')+'<div class="phone-enrollment"><label for="phone-nickname">Имя участника</label><input id="phone-nickname" aria-label="Твоё имя" enterkeyhint="go" autocomplete="nickname" maxlength="20" placeholder="Как к тебе обращаться?" value="'+esc(draft)+'"><label id="portrait-label">Портрет</label><div class="pick" role="group" aria-labelledby="portrait-label">'+join(Array.from({length:16},(_,i)=>btn('av:'+(i+1),photo(i+1),av===i+1?'sel':'',ps.some(p=>p.avatar===i+1)).replace('<button','<button aria-label="Портрет '+(i+1)+'" aria-pressed="'+(av===i+1)+'"')))+'</div></div>'+btn('join','Войти в бункер →','gold wide phone-primary',!av));
  }
  const count=ps.filter(p=>p.ready).length, all=ps.length>=4&&count===ps.length, mineReady=ready(v.mine);
  const hint=ps.length<4?'Для старта нужно минимум 4 игрока.':!mineReady?'Нажми «Я готов», когда можно начинать.':!all?'Ждём игроков: '+(ps.length-count):boss?'Все готовы. Можно начинать.':'Игру запускает '+nameOf(v.leader)+'.';
  const start=boss?btn('start','Начать игру →','wide '+(all?'gold phone-primary':''),!all):'', bots=boss?botControl():'';
  return phonePanel('phone-lobby-actions',phoneHeading('Лобби',(v.config.audience==='adult'?'18+':'Семейный')+' · '+ps.length+' / 16','sys06')+'<div class="phone-readiness"><b class="phone-count">Готовы '+count+' из '+ps.length+'</b><div class="phone-progress" role="progressbar" aria-label="Готовность участников" aria-valuemin="0" aria-valuemax="'+ps.length+'" aria-valuenow="'+count+'"><span style="width:'+100*count/Math.max(1,ps.length)+'%"></span></div></div><p class="phone-hint">'+hint+'</p>'+btn('ready',art(mineReady?'w07':'w06')+(mineReady?'Отменить готовность':'Я готов'),'wide '+(!mineReady?'gold phone-primary':''))+(boss?start+'<div class="phone-host-options">'+btn('stories',chosen?incident(chosen)+esc(scenarioTitle(chosen)):art('sys12')+'Случайная катастрофа','wide')+btn('settings',art('sys08')+'Настройки','wide')+'</div>':'')+btn('profile-edit','Сменить имя или аватар','wide phone-secondary approved-profile-link'))+
  phonePanel('phone-roster',phoneTag('Участники','sys06')+'<div class="phone-person-list">'+join(ps.map(p=>phoneRosterRow(p,'<span class="phone-roster-status">'+(v.leader===p.id?art('sys11'):'')+art(p.ready?'bulb_green':'bulb_off')+(p.ready?'Готов':'Ждёт')+'</span>')))+'</div>'+btn('help',art('sys05')+'Как играть','wide'))+(bots?phonePanel('phone-testing-tools',bots):'');
}
// Lobby identity editor: server remains the authority for unique avatars.
function approvedProfileEditor(nameValue=person(v.mine).name||''){
  const own=person(v.mine), selected=typeof profileAvatar!=='undefined'&&Number.isInteger(profileAvatar)?profileAvatar:own.avatar;
  const taken=n=>ps.some(p=>p.id!==v.mine&&p.avatar===n);
  const choices=join(Array.from({length:16},(_,i)=>{
    const n=i+1, used=taken(n), current=selected===n;
    return btn('profile-av:'+n,photo(n),current?'sel':'',used)
      .replace('<button','<button aria-label="Аватар '+n+(used?' занят':'')+'" aria-pressed="'+current+'"'+(used?' title="Аватар занят"':''));
  }));
  return '<section class="approved-profile-editor">'+phoneHeading('Твой пропуск','Редактирование пропуска')+
    '<p>Выбери другое имя или свободный аватар.</p><div class="phone-enrollment"><label for="profile-name">Имя участника</label>'+
    '<input id="profile-name" type="text" enterkeyhint="done" autocomplete="nickname" maxlength="20" placeholder="Как к тебе обращаться?" value="'+esc(nameValue)+'">'+
    '<label id="profile-avatar-label">Аватар</label><div class="pick approved-profile-pick" role="group" aria-labelledby="profile-avatar-label">'+choices+'</div></div>'+
    btn('profile-save','Сохранить пропуск','gold wide phone-primary',!selected||taken(selected))+'</section>';
}
function winterCardDetail(c){return v.config?.newYear===true&&typeof c?.description==='string'&&String(c.id||'').split(':').at(-1).startsWith('ny-')?c.description:'';}
function phoneCard(c, canReveal=false, detail=false) {
  const description=detail?winterCardDetail(c):'';
  const content=icon(c)+'<span class="phone-card-copy"><small>'+esc(c.title)+'</small><b>'+esc(c.text)+'</b>'+(description?'<span class="winter-card-note">'+esc(description)+'</span>':'')+'<span class="phone-card-state">'+(canReveal?'Раскрыть →':c.revealed?'✓ Уже открыто':'Не раскрыто')+'</span></span>';
  return canReveal?btn('reveal:'+c.id,content,'row phone-card open'):'<div class="row phone-card'+(c.revealed?' shown':'')+'">'+content+'</div>';
}
const phoneOptionKey = o => JSON.stringify([o.targetId??null,o.categoryId??null]);
function phoneAbilities(){return Array.isArray(me?.abilities)?me.abilities:(me?.ability?[me.ability]:[]);}
function phoneAbilityId(a){return a.id||a.kind;}
function phoneAbilityOptionLabel(o){
  return [o.targetId?nameOf(o.targetId):"",o.categoryId?esc(v.categories?.find(c=>c.id===o.categoryId)?.title):"",o.label?esc(o.label):""].filter(Boolean).join(" · ")||"Удвоить голос";
}
function phoneSpecialCard(a){
  const id=phoneAbilityId(a), queued=a.pending||a.timing==="queued", can=a.canUse&&!queued&&!a.used;
  let status=a.used?"Использовано":queued?"В очереди":can?a.timing==="later"?"Можно запланировать":"Можно применить":"Пока недоступно";
  const inspected=a.inspectedCards?.length?a.inspectedCards:(a.inspected?[a.inspected]:[]);
  return phonePanel('phone-special'+(a.used?' phone-special-used':queued?' phone-special-queued':can?' phone-special-ready':''),art(abilityCardArt(a.kind),'special atlas-illustration')+phoneTag(status,a.used?'bulb_green':queued?'bulb_amber':can?'w06':'sys10')+'<h3>'+esc(a.title)+'</h3><p>'+esc(a.description)+'</p>'+
    (a.notice?'<p class="phone-notice">'+esc(a.notice)+'</p>':'')+
    (queued?'<p class="phone-hint">Спецкарта применится в безопасный момент. До этого можно отменить.</p>'+btn('cancel-ability:'+id,'Отменить запланированное','wide'):"")+
    (can?'<label for="'+(a.id?'power-'+esc(id):'power')+'">Выбери цель или действие</label><select id="'+(a.id?'power-'+esc(id):'power')+'" aria-label="Цель · '+esc(a.title)+'">'+join(a.options.map(o=>'<option value="'+esc(phoneOptionKey(o))+'">'+phoneAbilityOptionLabel(o)+'</option>'))+'</select>'+btn(a.id?'ability:'+id:'ability',trait(7)+(a.timing==="later"?'Запланировать':'Применить'),'gold wide phone-primary'):"")+
    join(inspected.filter(x=>x?.card&&!(phoneAbilityReceipt?.inspected?.some(y=>y.card.id===x.card.id)&&phoneAbilityReceipt.gameId===v.gameId&&phoneAbilityReceipt.round===v.round)).map(x=>'<div class="phone-inspected">'+phoneTag('Только для тебя'+(x.targetId?' · '+nameOf(x.targetId):''))+phoneCard(x.card,false,true)+'</div>')));
}
function phoneHand(){
  const legal=c=>me.canReveal&&!c.revealed&&(v.round!==1||c.categoryId==='profession'),
    abilities=phoneAbilities(), list='<div class="phone-card-list">'+join(me.cards.map(c=>phoneCard(c,legal(c),true)))+'</div>',
    special=abilities.length?phonePanel('phone-special-list',phoneTag('СПЕЦКАРТЫ · '+abilities.filter(a=>!a.used).length+' / '+abilities.length,'badge07')+join(abilities.map(phoneSpecialCard))):"",
    goal=me.goal?phonePanel('phone-special',art('prop09','special')+phoneTag('Личная цель')+'<h3>'+esc(me.goal.title)+'</h3><p>'+esc(me.goal.description)+'</p>'):"";
  const reason=me.canReveal?(v.round===1?'Сейчас можно раскрыть профессию.':'Сейчас можно открыть одну карту.'):
    !me.alive?'Ты в лагере на поверхности. Досье доступно для просмотра.':v.phase==='reveal'&&v.activeId===v.mine&&v.speakerStage==='announcing'?'Карта уже открыта. Диктор читает карту. После озвучки начнётся твоя речь.':v.phase==='reveal'&&v.activeId===v.mine?'Карта уже открыта. Сейчас твоё выступление.':v.phase==='reveal'?'Дождись своего хода, чтобы открыть карту.':'Карты можно открывать только в свой ход.';
  const status='<p class="phone-card-help" role="status">'+reason+'</p>';
  return status+(me.canReveal?list+special:special+list)+goal+phonePrivateAbility();
}
function openPhoneHand(snapshot=null){
  show(title(art("prop05")+"Мои карты")+phoneHand());modal.dataset.menu="hand";
  if(snapshot){
    for(const [id,value] of snapshot.values){
      const select=document.getElementById(id);
      if(!select)continue;
      if([...select.options].some(o=>o.value===value))select.value=value;
      else select.selectedIndex=-1; // do not silently substitute a different target
    }
    modal.scrollTop=snapshot.scroll;
    if(snapshot.focusId)document.getElementById(snapshot.focusId)?.focus({preventScroll:true});
  }
}
function phoneHandSnapshot(){
  if(!modal.open||modal.dataset.menu!=="hand")return null;
  return {values:[...modal.querySelectorAll("select[id]")].map(s=>[s.id,s.value]),scroll:modal.scrollTop,focusId:document.activeElement?.id};
}
function phoneSpecialShortcut(){
  const a=phoneAbilities(), available=a.filter(x=>x.canUse&&!x.used&&!x.pending).length,pending=a.filter(x=>x.pending||x.timing==="queued").length;
  return available||pending?btn('hand',trait(7)+'Спецкарты · '+(available?'Доступно '+available:'')+(available&&pending?' · ':'')+(pending?pending+' в очереди':''),'wide power'):"";
}
/* Private differences stay in the receiving phone's RAM only. Never transferred
   to TV, other players, narration, logs or storage. */
let phoneAbilityReceipt=null, phoneAbilityAnimated="";
function rememberPrivateAbility(previous,next){
  if(!previous||!next.mine||previous.mine!==next.mine||previous.gameId!==next.gameId||next.phase==="lobby"){
    phoneAbilityReceipt=null;return;
  }
  const known=new Set((previous.abilityEvents||[]).map(e=>e.id)),
    occurred=(next.abilityEvents||[]).filter(e=>!known.has(e.id));
  if(!occurred.length)return;
  const mineEvents=occurred.filter(e=>e.playerId===next.mine),mine=mineEvents.at(-1),
    prior=new Map((previous.me?.cards||[]).map(c=>[c.categoryId,c])),
    changed=(next.me?.cards||[]).flatMap(c=>{
      const old=prior.get(c.categoryId);
      return old&&(old.id!==c.id||old.text!==c.text||old.revealed!==c.revealed)?[{old:{...old},next:{...c}}]:[];
    });
  if(!mine&&!changed.length)return;
  const inspected=mineEvents.flatMap(e=>{
    if(!["peek","reserve"].includes(abilityOp(e)))return [];
    const used=(next.me?.abilities||[next.me?.ability]).find(a=>a&&(a.id===e.abilityId||a.kind===e.kind));
    return used?.inspectedCards?.length?used.inspectedCards:(used?.inspected?[used.inspected]:[]);
  });
  phoneAbilityReceipt={gameId:next.gameId,round:next.round,id:(mine||occurred.at(-1)).id,kind:mine?.kind||"changed",title:occurred.length===1?(mine?.title||"Твоё досье изменилось"):"Изменения с последнего обновления",changed,inspected:inspected.map(x=>({targetId:x.targetId,card:{...x.card},reserve:x.reserve===true}))};
}
function phonePrivateAbility(r=phoneAbilityReceipt){
  if(!r||r.gameId!==v.gameId||r.round!==v.round)return "";
  return '<div class="phone-ability-private" data-private-effect="'+esc(r.id)+'">'+phoneTag("ТОЛЬКО ДЛЯ ТЕБЯ","prop09")+'<h3>'+esc(r.title)+'</h3>'+
    join(r.changed.map(x=>x.old.id===x.next.id&&x.old.text===x.next.text&&x.old.revealed!==x.next.revealed?'<div class="phone-effect-reveal">'+phoneTag("Закрыта → Открыта","prop06")+phoneCard(x.next)+'</div>':'<div class="phone-effect-delta"><div>'+phoneTag('Было')+phoneCard(x.old)+'</div>'+art("w08","ability-effect-arrow")+'<div>'+phoneTag("Стало")+phoneCard(x.next)+'</div></div>'))+
    join((r.inspected||[]).map(x=>'<div class="phone-inspected">'+phoneTag(x.reserve?"Резерв · только для тебя":"Увиденная карта · "+nameOf(x.targetId))+phoneCard(x.card,false,true)+'</div>'))+
    (!r.changed.length&&!r.inspected?.length?'<p>Спецкарта применена.</p>':'')+'</div>';
}
function phoneAbilityNotice(event){
  if(!event||event.round!==v.round)return "";
  return '<div class="phone-ability-effect" data-phone-effect="'+esc(event.id)+'">'+phoneTag("СПЕЦКАРТА · "+nameOf(event.playerId))+abilityEffectArt(event)+'<h3>'+esc(event.title)+'</h3><p>'+abilityPublicCaption(event)+'</p>'+join((event.discovered||[]).map(item=>{const d=discoveryEntries().find(e=>e.round===item.round&&e.text===item.text);return d?.description?'<p class="winter-room-note">'+esc(d.description)+'</p>':'';}))+phonePrivateAbility()+'</div>';
}
function animatePhoneAbility(){
  const event=v.lastAbility;
  if(!event||event.id===phoneAbilityAnimated)return;
  phoneAbilityAnimated=event.id;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const strip=main.querySelector(".phone-ability-effect");
  strip?.animate([{opacity:.25,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],{duration:280});
  const right=strip?.querySelector(".ability-after");
  right?.animate(abilityOp(event)==="reveal"?[{opacity:.15,transform:"perspective(400px) rotateY(-70deg)"},{opacity:1,transform:"perspective(400px) rotateY(0)"}]:[{opacity:.3,transform:"scale(.85)"},{opacity:1,transform:"scale(1.09)",offset:.65},{opacity:1,transform:"scale(1)"}],{duration:360,delay:80,fill:"backwards"});
}
function phoneSummary() {
  const alive=ps.filter(p=>p.alive), camp=ps.filter(p=>!p.alive), campVote=v.campVotes&&v.hasVote;
  return phonePanel('phone-summary-panel',phoneTag('В этом раунде · '+alive.length+' участников','prop04')+(campVote&&camp.length?'<p class="phone-camp-status">Лагерь на поверхности: готовы '+camp.filter(p=>p.ready).length+' / '+camp.length+'</p>':'')+btn('list',art('sys06')+'Все открытые карты','wide')+'<div class="phone-summary-list">'+join(alive.map(p=>{const cs=v.roundCards.filter(c=>c.playerId===p.id).map(c=>c.card);return '<article class="phone-summary-entry">'+phoneRosterRow(p,'<span class="phone-roster-status">'+art(p.ready?'bulb_green':'bulb_off')+(p.ready?'Готов':'Обсуждает')+'</span>')+(cs.length?join(cs.map(c=>'<div class="phone-summary-card">'+icon(c)+'<div><small>'+esc(c.title)+'</small><b>'+esc(c.text)+'</b></div></div>')):'<p class="phone-muted">Нет новых карт в этом раунде.</p>')+'</article>';}))+'</div>');
}
function phoneGoalOutcome(g) {
  const who=nameOf(g.playerId), target=nameOf(g.targetId);
  const condition={together:who+' и '+target+' должны попасть в бункер.',outlast:who+' — в бункере, '+target+' — на поверхности.',sponsor:target+' должен попасть в бункер.'}[g.kind]||('Цель: '+target);
  return '<article class="phone-goal-result">'+phoneTag(who+' · '+(g.achieved?'Выполнена':'Не выполнена'),g.achieved?'bulb_green':'bulb_red')+'<h3>'+esc(g.title)+'</h3><p>'+condition+'</p></article>';
}
function phoneRules(){
  const g=v.rulesGuide;
  return phonePanel('phone-rules',phoneHeading(g.title,'Правила · '+g.page+' / '+g.total,'badge05')+
    '<p class="phone-rules-lead">'+esc(g.lead)+'</p><div class="phone-rule-list">'+g.items.map(x=>'<div class="phone-rule-item">'+art(x.icon)+'<div><b>'+esc(x.title)+'</b><p>'+esc(x.text)+'</p></div></div>').join('')+'</div><div class="phone-rules-actions">'+(boss?(currentVoiceGate()?phoneVoiceNotice()+btn('rule-next','Пропустить озвучку','wide phone-secondary',!currentVoiceGate().canSkip):btn('rule-next',g.page===g.total?'Начать катастрофу →':'Дальше →','gold wide phone-primary'))+btn('rule-skip','Пропустить правила','wide phone-secondary',Boolean(currentVoiceGate()&&!currentVoiceGate().canSkip))+btn('host',art('sys11')+'Ведущий','wide hostMenu'):'<p class="phone-hint">Смотри общий экран. Продолжает ведущий.</p>')+'</div>');
}
let planDraft=null;
function resourceLabel(ref){
  const card=ref&&ps.find(p=>p.id===ref.playerId)?.revealed.find(c=>c.id===ref.cardId);
  return card?'<span class="plan-resource">'+nameOf(ref.playerId)+' · '+esc(card.text)+'</span>':'';
}
function phoneResources(){
  // No hidden hand or privately inspected cards enter this list.
  return title('Открытые карты')+'<p>Выбери участника и карту для своего плана.</p>'+
    ps.map((p,i)=>'<details class="plan-source"><summary>'+nameOf(p.id)+'<small>'+(p.alive?'Бункер':'Поверхность')+'</small></summary>'+
      (p.revealed.length?p.revealed.map((c,j)=>btn('resource-pick:'+i+':'+j,phoneTag(esc(c.title))+esc(c.text),'wide')).join(''):'<p>Открытых карт нет</p>')+
    '</details>').join('');
}
function phonePlans(answers){
  const plan=v.plans,chosen=me?.supportedPlan;
  const leaders=plan?.leaders||[];
  const result=!plan||plan.total<2?'':plan.closed?
    (leaders.length===1?'План группы · '+nameOf(leaders[0]):leaders.length?'Ничья · '+leaders.map(nameOf).join(', '):'Выбор завершён без голосов'):
    (chosen?'Твой голос принят':'Поддержи один чужой план')+' · '+plan.submitted+' / '+ps.length;
  return '<div class="plan-board">'+phoneTag('Советы группы · '+answers.length)+
    (result?'<h3 role="status">'+result+'</h3>':'')+
    '<p class="phone-muted">'+esc(sc.finalChallenge)+'</p>'+
    btn('crew','К составу групп ↓','crew-link')+
    (v.leader&&v.mine===v.leader&&plan&&!plan.closed?btn('close-plans','Завершить выбор досрочно','wide'):'')+
    answers.map(({playerId:id})=>{
      const winner=leaders.includes(id);
      return '<article class="phone-goal-result'+(winner?' plan-winner':'')+'">'+
        phoneTag(nameOf(id)+(id===me?.id?' · Ты':'')+(winner?' · ★':''))+
        '<p>'+esc(v.advice[id])+'</p>'+resourceLabel(v.planCards?.[id])+
        (chosen===id?'<b>✓ Твой выбор</b>':'')+
        (plan?.closed&&plan.submitted?'<span>Голосов · '+plan.counts[id]+'</span>':'')+
        (me?.canSupportPlan&&id!==me.id?btn('support-plan:'+id,'Поддержать','wide'):'')+'</article>';
    }).join('')+'</div>';
}

function phoneStage() {
  const a=v.activeId,r=v.result,e=r?.eliminatedId,ids=ph==='defense'?r.tiedIds:v.candidates;
  switch(ph){
    case 'intro':
      if(v.introBeat==='catastrophe') return phonePanel('phone-catastrophe', '<img class="phone-cat-image" src="'+scenarioPicture(sc.id)+'" alt="">'+phoneHeading(sc.title,'Экстренное сообщение','sys03')+'<p>'+esc(sc.description)+'</p>');
      if(v.introBeat==='shelter') return phonePanel('phone-shelter',phoneHeading('Бункер № '+scenarioDisplayId(sc.id),'Укрытие обнаружено','badge11')+shelter()+(sc.shelterDescription?'<p class="winter-room-note">'+esc(sc.shelterDescription)+'</p>':''));
      return phonePanel('phone-briefing',phoneHeading('Мест всего '+v.capacity,'Задача группы','prop07')+'<p>В первом раунде раскрой профессию. Затем каждый круг выбирай по одной карте и убеждай группу оставить тебя в бункере.</p><div class="phone-schedule">'+v.schedule.map((n,i)=>'<div><small>Раунд '+(i+1)+'</small><b>'+n+'</b></div>').join('')+'</div><p class="phone-muted">Число изгнаний в каждом раунде.</p>'+btn('hand',art('prop04')+'Изучить свои карты','wide'));
    case 'round': return phonePanel('phone-round-intro',phoneHeading('Раунд '+num(v.round),'Брифинг убежища','prop10')+sheet(currentDiscovery())+(currentDiscoveryEntry()?.description?'<p class="winter-room-note">'+esc(currentDiscoveryEntry().description)+'</p>':'')+phoneTag(v.hasVote?'Изгнаний в раунде '+v.schedule[v.round-1]:'Без изгнаний'));
    case 'reveal': {
      const mine=v.mine===a, speaking=v.speakerStage==='speaking', announcing=v.speakerStage==='announcing', c=v.lastRevealed?.card;
      const turnTitle=announcing?'Карточка открыта':speaking?(mine?'Убеди группу':'Выступает'):mine?'Выбери карту':'Выбирает карту';
      let body='<div class="phone-turn-person'+(mine?' phone-turn-mine':'')+'">'+avatar(a)+'<div>'+phoneTag(mine?'Твой ход':nameOf(a),'sys03')+'<b>'+turnTitle+'</b>'+phoneOffline(a)+'</div></div>';
      if((speaking||announcing) && c) body+='<div class="phone-revealed-card" data-category="'+esc(c.categoryId||'')+'">'+icon(c)+'<div>'+phoneTag(esc(c.title))+'<h2>'+esc(c.text)+'</h2>'+(winterCardDetail(c)?'<p class="winter-card-note">'+esc(winterCardDetail(c))+'</p>':'')+'</div></div>';
      else if(speaking)body+='<p>'+(mine?'Все карты открыты. Объясни, почему тебя стоит оставить.':'Все карты участника открыты. Послушай его аргументы.')+'</p>';
      else body+='<p>'+ (me?.canReveal?(v.round===1?'Открой профессию группе.':'Выбери одну закрытую карту для группы.'):'Ждём, пока участник выберет карту.')+'</p>';
      if(announcing){const gate=v.voiceGate?.phaseId===v.phaseId?v.voiceGate:null;body+='<p class="phone-cue" role="status">'+art('sys15')+(gate?.state==='playing'?(mine?'Диктор читает карту. Затем твоя речь.':'Диктор читает карту. Затем выступит игрок.'):gate?.state==='waiting'?'Подготовка реплики.':gate?.state==='done'?(mine?'Озвучка завершена. Можно выступать.':'Озвучка завершена. Ждём выступления.'):(mine?'Можно начать выступление.':'Ждём начала выступления.'))+'</p>';}
      body+='<div id="emoji" aria-hidden="true"></div>';
      if(me?.canBeginSpeech){const gate=currentVoiceGate();body+=btn('begin-speech',art('sys15')+(gate?'Пропустить озвучку':'Начать выступление'),gate?'wide phone-secondary':'wide gold phone-primary',Boolean(gate&&!gate.canSkip));}
      else if(me?.canDone) body+=btn('done',art('sys15')+'Завершить речь','wide gold phone-primary');
      else if(me&&speaking)body+='<div class="phone-reaction-label">Послушай аргументы и поделись реакцией</div><div class="emotes">'+join(rx.map(x=>btn('react:'+x,reaction(x))))+'</div>';
      if(me?.canReveal){const legal=me.cards.filter(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession'));body+='<div class="phone-card-list">'+join(legal.map(c=>phoneCard(c,true)))+'</div>';}
      return phonePanel('phone-turn'+(mine?' phone-turn-own':'')+(announcing||speaking?' phone-turn-open':' phone-turn-choose'),body);
    }
    case 'discussion': {
      const readyMe=ready(v.mine); const count=v.submitted; const n=v.eligible;
      return phonePanel('phone-discuss-actions',phoneHeading('Обсуждение',v.hasVote?'Голосование '+v.ballot+' из '+v.schedule[v.round-1]:'Без голосования','prop04')+'<p>'+ (readyMe?'Ты готов. Можно отменить готовность, пока группа обсуждает.':'Обсудите открытые карты. Времени на разговор не ограничено.')+'</p><b class="phone-count">Готовы '+count+' из '+n+'</b><div class="phone-progress" role="progressbar" aria-label="Готовность к продолжению" aria-valuenow="'+count+'" aria-valuemin="0" aria-valuemax="'+n+'"><span style="width:'+100*count/Math.max(1,n)+'%"></span></div>'+(me?.canReady?btn('ready',readyMe?'Отменить готовность':v.hasVote?'Готов голосовать':'Готов продолжать','wide '+(!readyMe?'gold phone-primary':'')):'')+phoneAbilityNotice(v.lastAbility)+'<div class="phone-discussion-tools">'+phoneSpecialShortcut()+(me&&v.round===1?btn('impression',me.firstPick?'Доверяю • '+nameOf(me.firstPick):'Кому доверяешь?','wide'):'')+'</div>')+phoneSummary();
    }
    case 'defense':
    case 'vote':
    case 'runoff': {
      const defense=ph==='defense', voted=!defense&&Boolean(me?.voteTargetId), observing=!defense&&!voted&&!me?.canVote&&!v.paused;
      const openVote=v.config?.anonymousVote===false, mode=openVote?'Открытое голосование':'Тайное голосование';
      const titleText=defense?'Ничья':voted?'Голос учтён':observing?'Голосует группа':ph==='runoff'?'Повторный выбор':'Кого изгнать?';
      const hint=defense?'У кандидатов есть последнее слово.':voted?(openVote?'Твой выбор: '+nameOf(me.voteTargetId)+'. Он виден на общем экране.':'Твой голос сохранён. Другие игроки не увидят твой выбор.'):v.paused?'Голосование на паузе.':me?.canVote?(openVote?'Выбери участника. На общем экране будет видно, за кого ты проголосовал.':'Выбери участника. Никто не узнает, за кого ты проголосовал.'):(openVote?'Ты наблюдаешь. Открытые голоса видны на общем экране.':'Ты наблюдаешь. Результат появится на общем экране.');
      if(voted)return phonePanel('phone-vote phone-vote-submitted',phoneHeading(titleText,mode,'prop01')+
        '<div class="phone-ballot-receipt" role="status">'+art('w07')+'<div><b>'+hint+'</b><p>'+(v.paused?'Голосование на паузе.':'Ждём остальных игроков.')+'</p></div></div>'+
        '<b class="phone-count">Голоса '+v.submitted+' из '+v.eligible+'</b><div class="phone-progress" role="progressbar" aria-label="Учтено голосов" aria-valuenow="'+v.submitted+'" aria-valuemin="0" aria-valuemax="'+v.eligible+'"><span style="width:'+100*v.submitted/Math.max(1,v.eligible)+'%"></span></div>'+
        btn('list',art('sys06')+'Сравнить открытые карты','wide'));
      const list=me?.canVote?ids.filter(id=>id!==v.mine).map(id=>phoneRosterRow({id},btn('vote:'+id,art('w01')+'Изгнать','danger'))):ids.map(id=>phoneRosterRow({id},defense?'<span class="phone-roster-status">'+(r.counts[id]??0)+' гол.</span>':''));
      return phonePanel('phone-vote',phoneHeading(titleText,defense?'Последнее слово':mode,defense?'badge10':'prop01')+'<p class="phone-hint">'+hint+'</p>'+(voteConstraintText()?'<p class="phone-notice">'+voteConstraintText()+'</p>':'')+(me?.canVote?btn('list',art('sys06')+'Сравнить открытые карты','wide'):'')+'<div class="phone-person-list">'+join(list)+'</div>');
    }
    case 'elimination': {
      const mine=e===v.mine;
      return phonePanel('phone-elimination','<div class="phone-turn-person">'+avatar(e)+'<div>'+phoneTag(r.method==='draw'?'Решил жребий':'Решение группы')+'<h2>'+(mine?'Ты выбываешь':nameOf(e))+'</h2><p>'+(mine?'Переходишь в лагерь на поверхности.':'Уходит на поверхность.')+'</p></div></div>'+
        '<p class="phone-verdict-personal'+(mine?' expelled':'')+'">'+art(mine?'sys14':me.alive?'bulb_green':'sys14')+(mine?'Партия продолжается. Ты сможешь дать последний совет.':me.alive?'Ты продолжаешь борьбу за место в бункере.':'Ты в лагере на поверхности.')+'</p>'+art('stamp01','phone-verdict')+
        phoneTag(tvBallots(r))+'<div class="phone-result-list">'+Object.entries(r.counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>phoneRosterRow({id},'<strong>'+n+'</strong>')).join('')+'</div>');
    }
    case 'threat': {
      const attached=me?.planCard||planDraft;
      return phonePanel('phone-threat',phoneHeading('Последний совет',esc(sc.title),'alarm_siren_red_caged')+
        '<p>'+esc(sc.finalChallenge)+'</p>'+
        (me?.advice?'<div class="plan-receipt">'+phoneTag('Совет принят','bulb_green')+'<p>'+esc(me.advice)+'</p>'+resourceLabel(attached)+
          '<p class="phone-muted">После закрытия шлюза выберем общий план.</p></div>':'')+
        (me?.canAdvise?'<textarea aria-label="Совет группе" rows="2" maxlength="240" placeholder="Кто что сделает?" aria-describedby="advice-visibility">'+esc(draft)+'</textarea>'+
          '<div class="plan-tools">'+btn('resources',attached?resourceLabel(attached):'＋ Приложить открытую карту','plan-attach')+
          (attached?btn('detach','Убрать','plan-detach'):'<output id="plan-size">'+draft.length+' / 240</output>')+'</div>'+
          '<p class="phone-muted" id="advice-visibility">В итогах все увидят совет и твоё имя.</p>'+
          btn('advice','Отправить совет','gold wide phone-primary'):''));
    }
    case 'final': {
      const inside=ps.filter(p=>p.alive),outside=ps.filter(p=>!p.alive);
      const answers=v.highlights.filter(h=>v.advice[h.playerId]);
      return phonePanel('phone-final',phoneHeading(me?.alive?'Ты в бункере':'Ты на поверхности','Итоги партии','badge12')+
        '<div id="crew" tabindex="-1">'+phoneTag('Остались в бункере · '+inside.length)+'<div class="phone-person-list">'+
        inside.map(p=>phoneRosterRow(p,'<span class="phone-roster-status">✓ Внутри</span>')).join('')+'</div></div>'+
        phoneTag('На поверхности · '+outside.length)+'<div class="phone-person-list">'+
        outside.map(p=>phoneRosterRow(p,'<span class="phone-roster-status">Снаружи</span>')).join('')+'</div>'+
        (answers.length?phonePlans(answers):'')+
        (v.goalResults.length?phoneTag('Личные цели')+join(v.goalResults.map(phoneGoalOutcome)):'')+honours());
    }
    default: return stage();
  }
}

// The scene cue is not retriggered by presence polls or other players' taps.
let phoneMotionKey, phoneProgressKey, phoneProgressValue;
function phoneSceneMotion() {
  if(v.tv)return;
  const key=[v.gameId,ph,v.rulesGuide?.page,v.introBeat,v.round,v.activeId,v.speakerStage,v.result?.eliminatedId,ph==='vote'||ph==='runoff'?v.ballot:null,Boolean(me?.voteTargetId),!!v.plans?.closed].join('|');
  const progress=main.querySelector(".phone-progress span");
  const progressScope=ph==='lobby'?[ph,v.gameId].join('|'):[v.gameId,ph,v.round,v.ballot].join('|');
  const progressValue=ph==='lobby'?ps.filter(p=>p.ready).length/Math.max(1,ps.length):v.submitted/Math.max(1,v.eligible);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(progress&&phoneProgressKey===progressScope&&!reduce&&Number.isFinite(progressValue)&&Number.isFinite(phoneProgressValue)&&progressValue!==phoneProgressValue){
    const from=Math.max(0,Math.min(1,phoneProgressValue)),to=Math.max(0,Math.min(1,progressValue));
    // The width property is already authoritative; transform simulates the
    // change without changing layout or replaying on unchanged polls.
    if(to>0)progress.animate([{transform:'scaleX('+from/to+')'},{transform:'scaleX(1)'}],{duration:280,easing:'ease-out'});
  }
  phoneProgressKey=progressScope;phoneProgressValue=progressValue;
  if(key===phoneMotionKey)return;
  const old=phoneMotionKey;phoneMotionKey=key;
  if(!old||reduce||document.activeElement?.matches('input,textarea,select'))return;
  const panel=document.querySelector('.phone-lobby-actions,.phone-rules,.phone-turn,.phone-elimination,.phone-catastrophe,.phone-shelter,.phone-briefing,.phone-round-intro,.phone-discuss-actions,.phone-vote,.phone-threat,.phone-final');
  let el=panel,frames=[{opacity:.68,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],duration=230;
  if(ph==='reveal'&&v.speakerStage==='announcing'){
    el=panel?.querySelector('.phone-revealed-card')||panel;
    frames=[{opacity:.45,transform:'perspective(660px) rotateY(-25deg) translateY(7px)'},{opacity:1,transform:'perspective(660px) rotateY(0) translateY(0) scale(1.015)',offset:.75},{opacity:1,transform:'perspective(660px) rotateY(0) scale(1)'}];duration=380;
  }else if(ph==='reveal'&&v.speakerStage==='choose'&&v.mine===v.activeId){
    el=panel?.querySelector('.phone-card-list')||panel;
    frames=[{opacity:.6,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}];duration=280;
    panel?.querySelector('.phone-turn-mine')?.animate([{opacity:.55,transform:'translateX(-7px)'},{opacity:1,transform:'translateX(0)'}],{duration:240,easing:'ease-out'});
  }else if(ph==='reveal'&&v.speakerStage==='speaking'){
    el=panel?.querySelector('[data-key=done], .emotes')||panel;
    frames=[{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}];duration=180;
  }else if((ph==='vote'||ph==='runoff')&&me?.voteTargetId){
    el=panel?.querySelector('.phone-ballot-receipt')||panel;
    frames=[{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}];duration=280;
    el?.querySelector('.glyph')?.animate([{transform:'scale(.72)',opacity:.1},{transform:'scale(1.08)',opacity:1,offset:.7},{transform:'scale(1)',opacity:1}],{duration:370,easing:'ease-out'});
  }
  el?.animate(frames,{duration,easing:'ease-out'});
}
