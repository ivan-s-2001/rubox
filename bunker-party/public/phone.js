/* Mobile direction: one clear task per phase, independent of TV composition. */
const phoneVoiceNotice = (message='Диктор читает. Дождись окончания озвучки.') => '<p class="phone-cue phone-voice-wait" role="status">'+art('sys15')+message+'</p>';
const phoneTag = (text, iconKey) => '<span class="phone-kicker">' + (iconKey ? art(iconKey) : '') + text + '</span>';
const phonePanel = (className, body) => '<section class="phone-panel '+className+'">'+body+'</section>';
const phoneHeading = (titleText, eyebrow, iconKey) => '<div class="phone-heading">'+(eyebrow ? phoneTag(eyebrow,iconKey) : '')+'<h2>'+esc(titleText)+'</h2></div>';
function phoneBrief() {
  const seats=v.capacity===1?' место':v.capacity>=2&&v.capacity<=4?' места':' мест';
  return btn('info',incident(sc.id)+'<span><b>'+esc(sc.title)+'</b><small>Убежище · '+v.capacity+seats+'</small></span><i aria-hidden="true">›</i>','phone-brief brief');
}
function phoneStatus(stat) {
  const round = ph==='intro'?'<span class="phone-round">Вступление</span>':['threat','final'].includes(ph)?'<span class="phone-round">'+(ph==='threat'?'Испытание':'Финал')+'</span>':v.round > 0 ? '<span class="phone-round">Раунд <b>'+num(v.round)+'</b></span>' : '<span class="phone-round">Вступление</span>';
  return '<div class="status phone-status">'+round+stat+(boss ? btn('host','<span class="menu-label">Ведущий</span>','hostMenu').replace('<button','<button aria-label="Меню ведущего"') : '')+'</div>';
}
function phoneOffline(id){return person(id).online===false ? '<span class="phone-offline">Нет связи</span>' : '';}
function phoneRosterRow(p, extra='') {
  return '<div class="row phone-person">'+miniAvatar(p.id)+'<div class="phone-person-name"><b>'+nameOf(p.id)+'</b>'+phoneOffline(p.id)+'</div>'+extra+'</div>';
}
function avatarSlots(){return [...Array.from({length:16},(_,i)=>i+1),...Object.keys(v?.contentAvatars||{}).map(Number).filter(n=>Number.isInteger(n)&&n>=17&&n<=32).sort((a,b)=>a-b)];}
function phoneWaiting() {
  const seat = v.pairing;
  if (seat) return phonePanel('phone-waiting',phoneHeading('Покажи код ведущему','Возврат в игру','sys03')+
    '<output class="return-ticket" aria-label="Код нового телефона">'+esc(seat.code)+'</output>'+
    '<p>Оставь экран открытым. Ведущий выберет твоё имя и введёт эти цифры на своём телефоне.</p>'+
    '<p class="phone-hint">Код действует две минуты. После подтверждения ты вернёшься в партию автоматически.</p>'+
    btn('cancel-return','Отменить','wide'));
  return phonePanel('phone-waiting',phoneHeading('Игра уже идёт','Подключение','sys03')+
    '<p>Уже играешь? Открой игру в прежнем браузере. Если сменил телефон, запроси код и покажи его ведущему.</p>'+
    btn('return-code','Вернуть своё место','gold wide phone-primary')+
    '<p class="phone-hint">Войти впервые получится со следующей партии. Этот экран обновится сам.</p>');
}
function lostPlayers() {
  return v.roster.filter(p=>p.online===false && !p.bot && p.id!==v.mine);
}
function phoneReturnMenu() {
  const lost=lostPlayers();
  const canScan=Number.isInteger(v.joinQrIndex)&&v.joinQrIndex>=0&&!/^(127\.|localhost$)/.test(location.hostname);
  return title('Вернуть игрока')+'<p>Пусть игрок откроет игру на новом телефоне и нажмёт «Вернуть своё место».</p>'+
    (canScan?'<figure class="return-qr"><img src="/qr'+v.joinQrIndex+'?v='+encodeURIComponent(location.origin)+'" alt="Вход в игру"><figcaption>'+esc(location.host)+'</figcaption></figure>':'')+
    '<div class="return-players">'+(lost.length?'<h3>Чьё место вернуть?</h3>'+join(lost.map(p=>
      phoneRosterRow(p,btn('pair:'+p.id,'Выбрать','gold'))))+
      '<p class="hint">Сверь имя и портрет с владельцем. Новый телефон получит все его карты.</p>':
      '<p class="hint">Все на связи. Если кто-то сменил телефон, закройте игру на старом и подождите 10–12 секунд.</p>')+'</div>';
}
function phonePairInput(id) {
  return title('Новый телефон')+phoneRosterRow({id})+
    '<label class="pair-label" for="pair-digits">Код с экрана этого игрока</label>'+
    '<input id="pair-digits" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="6 цифр">'+
    btn('pair-check:'+id,'Проверить и продолжить','gold wide phone-primary')+btn('return-menu','Назад','wide');
}
function lobbyReadiness(){
  const lost=lostPlayers();
  const count=ps.filter(p=>p.ready&&p.online!==false).length, all=ps.length>=4&&count===ps.length, mineReady=ready(v.mine);
  const hint=lost.length?'Нет связи · '+lost.map(p=>nameOf(p.id)).join(', ')+(boss?'. Дождись подключения или удали отсутствующих в настройках.':'. Ждём подключения.'):ps.length<4?'Для старта нужно минимум 4 игрока.':!mineReady?'Нажми «Я готов», когда можно начинать.':!all?'Ждём игроков: '+(ps.length-count):boss?'':'Игру запускает '+nameOf(v.leader)+'.';
  return {count,all,mineReady,hint};
}
function lobbySeatStatus(p){
  return '<span class="phone-roster-status">'+(v.leader===p.id?art('sys11'):'')+(p.online===false?art('bulb_red'):art(p.ready?'bulb_green':'bulb_off')+(p.ready?'Готов':'Ждёт'))+'</span>';
}
// Readiness updates from other seats should not tear down the local portrait,
// disclosure, focus or the listener's controls. Structural edits use full render.
function patchLobbyReady(previous){
  const before=previous?.roster;
  if(!v.mine||previous?.phase!=='lobby'||previous.roomInstanceId!==v.roomInstanceId||
     previous.phaseId!==v.phaseId||previous.mine!==v.mine||previous.leader!==v.leader||
     previous.botSettings?.fast!==v.botSettings?.fast||before?.length!==ps.length)return false;
  const changed=[];
  for(const [i,p] of ps.entries()){
    const old=before[i];
    if(old.id!==p.id||old.name!==p.name||old.avatar!==p.avatar||old.bot!==p.bot||old.online!==p.online)return false;
    if(old.ready!==p.ready){if(p.id===v.mine)return false;changed.push(i);}
  }
  if(!changed.length)return false;
  const box=main.querySelector('.phone-lobby-actions'),seats=main.querySelectorAll('.phone-roster .phone-roster-status');
  const bar=box?.querySelector('.phone-progress'),tip=box?.querySelector('.phone-hint'),start=box?.querySelector('[data-key=start]');
  if(!bar||!tip||seats.length!==ps.length||(boss&&!start))return false;
  const {count,all,hint}=lobbyReadiness();
  box.querySelector('.phone-count').textContent='Готовы '+count+' из '+ps.length;
  bar.setAttribute('aria-valuenow',String(count));
  bar.firstElementChild.style.width=(100*count/ps.length)+'%';
  phoneProgressValue=count/ps.length;
  tip.hidden=!hint;tip.innerHTML=hint;
  if(start){
    start.disabled=!all;
    start.classList.toggle('gold',all);start.classList.toggle('phone-primary',all);
  }
  for(const i of changed)seats[i].outerHTML=lobbySeatStatus(ps[i]);
  window.approvedPhoneEnhance?.(main,v);
  return true;
}
function phoneLobby() {
  if (!v.mine) {
    if (ps.length >= 16) return phonePanel('phone-join',phoneHeading('Все места заняты','16 из 16','sys06')+'<p>В комнате уже 16 игроков. Если ты уже участник, открой игру в прежнем браузере или старой вкладке. После удаления данных сайта прежнее место восстановить нельзя.</p>');
    if (ps.some(p=>p.avatar===av)) { if (draft) note('Портрет заняли. Проверь новый выбор.'); av=avatarSlots().find(n=>!ps.some(p=>p.avatar===n)); }
    return phonePanel('phone-join',phoneHeading('Вход в бункер',v.config.audience==='adult'?'Режим 18+':'Семейный режим','sys03')+'<div class="phone-enrollment"><label for="phone-nickname">Имя участника</label><input id="phone-nickname" aria-label="Твоё имя" enterkeyhint="go" autocomplete="nickname" maxlength="20" placeholder="Как к тебе обращаться?" value="'+esc(draft)+'"><label id="portrait-label">Портрет</label><div class="pick" role="group" aria-labelledby="portrait-label">'+join(avatarSlots().map(n=>btn('av:'+n,photo(n),av===n?'sel':'',ps.some(p=>p.avatar===n)).replace('<button','<button aria-label="'+esc(v.contentAvatars?.[n]?.title||('Портрет '+n))+'" aria-pressed="'+(av===n)+'"')))+'</div></div>'+btn('join','Войти в бункер →','gold wide phone-primary',!av));
  }
  const {count,all,mineReady,hint}=lobbyReadiness();
  const start=boss?btn('start','Начать игру →','wide '+(all?'gold phone-primary':''),!all):'', bots=boss?botControl():'';
  return phonePanel('phone-lobby-actions',phoneHeading('Лобби',(v.config.audience==='adult'?'18+':'Семейный')+' · '+ps.length+' / 16','sys06')+'<div class="phone-readiness"><b class="phone-count">Готовы '+count+' из '+ps.length+'</b><div class="phone-progress" role="progressbar" aria-label="Готовность участников" aria-valuemin="0" aria-valuemax="'+ps.length+'" aria-valuenow="'+count+'"><span style="width:'+100*count/Math.max(1,ps.length)+'%"></span></div></div>'+'<p class="phone-hint"'+(hint?'':' hidden')+'>'+hint+'</p>'+btn('ready',art(mineReady?'w07':'w06')+(mineReady?'Отменить готовность':'Я готов'),'wide '+(!mineReady?'gold phone-primary':''))+(boss?start+'<div class="phone-host-options">'+btn('stories',chosen?incident(chosen)+esc(scenarioTitle(chosen)):art('sys12')+'Случайная катастрофа','wide')+btn('settings',art('sys08')+'Настройки','wide')+'</div>':'')+btn('profile-edit','Сменить имя или аватар','wide phone-secondary approved-profile-link'))+
  phonePanel('phone-roster',phoneTag('Участники','sys06')+'<div class="phone-person-list">'+join(ps.map(p=>phoneRosterRow(p,lobbySeatStatus(p))))+'</div>'+btn('help',art('sys05')+'Как играть','wide'))+(bots?phonePanel('phone-testing-tools',bots):'');
}
// Lobby identity editor: server remains the authority for unique avatars.
function approvedProfileEditor(nameValue=person(v.mine).name||''){
  const own=person(v.mine), selected=typeof profileAvatar!=='undefined'&&Number.isInteger(profileAvatar)?profileAvatar:own.avatar;
  const taken=n=>ps.some(p=>p.id!==v.mine&&p.avatar===n);
  const choices=join(avatarSlots().map(n=>{
    const used=taken(n), current=selected===n;
    return btn('profile-av:'+n,photo(n),current?'sel':'',used)
      .replace('<button','<button aria-label="Аватар '+n+(used?' занят':'')+'" aria-pressed="'+current+'"'+(used?' title="Аватар занят"':''));
  }));
  return '<section class="approved-profile-editor">'+phoneHeading('Твой пропуск','Редактирование пропуска')+
    '<p>Выбери другое имя или свободный аватар.</p><div class="phone-enrollment"><label for="profile-name">Имя участника</label>'+
    '<input id="profile-name" type="text" enterkeyhint="done" autocomplete="nickname" maxlength="20" placeholder="Как к тебе обращаться?" value="'+esc(nameValue)+'">'+
    '<label id="profile-avatar-label">Аватар</label><div class="pick approved-profile-pick" role="group" aria-labelledby="profile-avatar-label">'+choices+'</div></div>'+
    btn('profile-save','Сохранить пропуск','gold wide phone-primary',!selected||taken(selected))+'</section>';
}
function cardDescription(c){return typeof c?.description==='string'?c.description:'';}
function phoneCard(c, canReveal=false, detail=false) {
  const description=detail?cardDescription(c):'';
  const content=icon(c)+'<span class="phone-card-copy"><small>'+esc(c.title)+'</small><b>'+esc(c.text)+'</b>'+(description?'<span class="card-detail-note">'+esc(description)+'</span>':'')+'<span class="phone-card-state">'+(canReveal?'Раскрыть →':c.revealed?'✓ Уже открыто':'Не раскрыто')+'</span></span>';
  return canReveal?btn('reveal:'+c.id,content,'row phone-card open'):'<div class="row phone-card'+(c.revealed?' shown':'')+'">'+content+'</div>';
}
const phoneOptionKey = o => JSON.stringify([o.targetId??null,o.categoryId??null,o.cardId??null]);
function phoneAbilities(){return Array.isArray(me?.abilities)?me.abilities:(me?.ability?[me.ability]:[]);}
function phoneAbilityId(a){return a.id||a.kind;}
function phoneAbilityOptionLabel(o){
  const player=o.targetId?(o.targetId===v.mine?'Ты':nameOf(o.targetId)):"";
  const category=o.categoryId?v.categories?.find(c=>c.id===o.categoryId)?.title:"";
  // The server supplies only legal targets and a public-safe descriptive label.
  // Never look up a hidden card value from the opaque option/card ID.
  const parts=[player,category&&esc(category),o.label&&esc(o.label)].filter(Boolean);
  return [...new Set(parts)].join(" · ")||"Без отдельной цели";
}
function phoneAbilityTargets(a){
  const options=a.options||[], selectId=a.id?'power-'+phoneAbilityId(a):'power';
  const groups=new Map();
  for(const o of options){const key=o.targetId||'';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);}
  const option=o=>'<option value="'+esc(phoneOptionKey(o))+'">'+phoneAbilityOptionLabel(o)+'</option>';
  const grouped=groups.size>1&&options.length>12;
  const choices=grouped?join([...groups].map(([key,rows])=>'<optgroup label="'+(key?(key===v.mine?'Ты':nameOf(key)):'Общее действие')+'">'+join(rows.map(o=>option(o)))+'</optgroup>')):join(options.map(o=>option(o)));
  return '<div class="phone-power-target"><label for="'+esc(selectId)+'">'+(options.length===1?'Цель или действие':'Выбери цель или действие')+'</label><select id="'+esc(selectId)+'" aria-label="Цель · '+esc(a.title)+'">'+choices+'</select>'+(options.length>1?'<p class="phone-target-hint">'+options.length+' доступных вариантов. Перед применением проверь выбранную цель.</p>':'')+'</div>';
}
function phoneAbilityConfirmBody(a,o){
  return phonePanel('phone-action-power',phonePowerArt(a)+'<h3>'+esc(a.title)+'</h3><p>'+esc(a.description)+'</p><p class="phone-power-confirm-target"><b>Цель или действие</b><span>'+phoneAbilityOptionLabel(o)+'</span></p>');
}
function phoneSpecialCard(a){
  const id=phoneAbilityId(a), queued=a.pending||a.timing==="queued", can=a.canUse&&!queued&&!a.used&&Array.isArray(a.options)&&a.options.length>0;
  let status=a.used?"Использовано":queued?"В очереди":can?a.timing==="later"?"Можно запланировать":"Можно применить":"Пока недоступно";
  const inspected=a.inspectedCards?.length?a.inspectedCards:(a.inspected?[a.inspected]:[]);
  return phonePanel('phone-special'+(a.used?' phone-special-used':queued?' phone-special-queued':can?' phone-special-ready':''),phonePowerArt(a)+phoneTag(status,a.used?'bulb_green':queued?'bulb_amber':can?'w06':'sys10')+'<h3>'+esc(a.title)+'</h3><p>'+esc(a.description)+'</p>'+
    (a.notice?'<p class="phone-notice">'+esc(a.notice)+'</p>':'')+
    (queued?'<p class="phone-hint">'+(v.paused?'Игра на паузе. Отменить можно после её снятия.':!me?.alive?'Ты больше не участвуешь в отборе.':'Спецкарта применится в безопасный момент. До этого можно отменить.')+'</p>'+btn('cancel-ability:'+id,'Отменить запланированное','wide',v.paused||!me?.alive):"")+
    (can?phoneAbilityTargets(a)+btn(a.id?'ability:'+id:'ability',trait(7)+(a.timing==="later"?'Запланировать':'Применить'),'gold wide phone-primary'):"")+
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
  const a=phoneAbilities(), available=a.filter(x=>x.canUse&&!x.used&&!x.pending&&x.options?.length).length,pending=a.filter(x=>x.pending||x.timing==="queued").length;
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
    before=previous.me?.cards||[], after=next.me?.cards||[],
    prior=new Map(before.map(c=>[c.id,c])), updated=new Map(after.map(c=>[c.id,c])),
    changed=after.flatMap(c=>{const old=prior.get(c.id);return old&&(old.text!==c.text||old.revealed!==c.revealed)?[{old:{...old},next:{...c}}]:[];}),
    removed=before.filter(c=>!updated.has(c.id)), added=after.filter(c=>!prior.has(c.id));
  // Pair only unambiguous replacements; zero/two cards in one category must
  // not overwrite another card's identity in a category-keyed map.
  for(const old of removed){const matches=added.filter(c=>c.categoryId===old.categoryId);if(matches.length===1&&removed.filter(c=>c.categoryId===old.categoryId).length===1){const next=matches[0];changed.push({old:{...old},next:{...next}});added.splice(added.indexOf(next),1);}else changed.push({old:{...old},next:null});}
  for(const next of added)changed.push({old:null,next:{...next}});
  const previousPowers=new Map((previous.me?.abilities||[]).map(a=>[phoneAbilityId(a),a]));
  const gifts=(next.me?.abilities||[]).filter(a=>!previousPowers.has(phoneAbilityId(a))).map(a=>({title:a.title,description:a.description,kind:a.kind}));
  const cancelled=(next.me?.abilities||[]).filter(a=>{const old=previousPowers.get(phoneAbilityId(a));return old?.pending&&a.used&&!a.pending&&a.notice;}).map(a=>({title:a.title,notice:a.notice,kind:a.kind}));
  if(!mine&&!changed.length&&!gifts.length&&!cancelled.length)return;
  const inspected=mineEvents.flatMap(e=>{
    if(!["peek","reserve"].includes(abilityOp(e)))return [];
    const used=(next.me?.abilities||[next.me?.ability]).find(a=>a&&(a.id===e.abilityId||a.kind===e.kind));
    return used?.inspectedCards?.length?used.inspectedCards:(used?.inspected?[used.inspected]:[]);
  });
  phoneAbilityReceipt={gameId:next.gameId,round:next.round,id:(mine||occurred.at(-1)).id,kind:mine?.kind||"changed",title:occurred.length===1?(mine?.title||"Твоё досье изменилось"):"Изменения с последнего обновления",changed,gifts,cancelled,inspected:inspected.map(x=>({targetId:x.targetId,card:{...x.card},reserve:x.reserve===true}))};
}
function phonePrivateAbility(r=phoneAbilityReceipt){
  if(!r||r.gameId!==v.gameId||r.round!==v.round)return "";
  return '<div class="phone-ability-private" data-private-effect="'+esc(r.id)+'">'+phoneTag("ТОЛЬКО ДЛЯ ТЕБЯ","prop09")+'<h3>'+esc(r.title)+'</h3>'+
    join(r.changed.map(x=>!x.old?'<div class="phone-effect-reveal">'+phoneTag("Добавлена карта","prop06")+phoneCard(x.next,false,true)+'</div>':!x.next?'<div class="phone-effect-reveal">'+phoneTag("Карта выбыла","prop06")+phoneCard(x.old,false,true)+'</div>':x.old.id===x.next.id&&x.old.text===x.next.text&&x.old.revealed!==x.next.revealed?'<div class="phone-effect-reveal">'+phoneTag("Закрыта → Открыта","prop06")+phoneCard(x.next)+'</div>':'<div class="phone-effect-delta"><div>'+phoneTag('Было')+phoneCard(x.old)+'</div>'+art("w08","ability-effect-arrow")+'<div>'+phoneTag("Стало")+phoneCard(x.next)+'</div></div>'))+
    join((r.inspected||[]).map(x=>'<div class="phone-inspected">'+phoneTag(x.reserve?"Резерв · только для тебя":"Увиденная карта · "+nameOf(x.targetId))+phoneCard(x.card,false,true)+'</div>'))+
    join((r.gifts||[]).map(a=>'<div class="phone-inspected">'+phoneTag("Получена спецкарта","badge07")+'<b>'+esc(a.title)+'</b><p>'+esc(a.description)+'</p></div>'))+
    join((r.cancelled||[]).map(a=>'<div class="phone-inspected">'+phoneTag("Отложенное действие отменено","sys10")+'<b>'+esc(a.title)+'</b><p>'+esc(a.notice)+'</p></div>'))+
    (!r.changed.length&&!r.inspected?.length&&!r.gifts?.length&&!r.cancelled?.length?'<p>Спецкарта применена.</p>':'')+'</div>';
}
function phoneAbilityNotice(event){
  if(!event||event.round!==v.round)return "";
  return '<div class="phone-ability-effect" data-phone-effect="'+esc(event.id)+'">'+phoneTag("СПЕЦКАРТА · "+nameOf(event.playerId))+abilityEffectArt(event)+'<h3>'+esc(event.title)+'</h3><p>'+abilityPublicCaption(event)+'</p>'+join((event.discovered||[]).map(item=>{const d=discoveryEntries().find(e=>e.round===item.round&&e.text===item.text);return d?.description?'<p class="room-detail-note">'+esc(d.description)+'</p>':'';}))+phonePrivateAbility()+'</div>';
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
function phoneDiscussionStatus(p){
  return '<span class="phone-roster-status">'+art(p.ready?'bulb_green':'bulb_off')+(p.ready?'Готов':'Обсуждает')+'</span>';
}
function phoneSummaryList() {
  // Public disclosed cards only. Materialize when the native fold opens.
  const cardsByPlayer=new Map();
  for(const row of v.roundCards||[]){const cards=cardsByPlayer.get(row.playerId)||[];cards.push(row.card);cardsByPlayer.set(row.playerId,cards);}
  return '<div class="phone-summary-list">'+join(ps.filter(p=>p.alive).map(p=>{const cs=cardsByPlayer.get(p.id)||[];return '<article class="phone-summary-entry">'+phoneRosterRow(p,phoneDiscussionStatus(p))+(cs.length?join(cs.map(c=>'<div class="phone-summary-card">'+icon(c)+'<div><small>'+esc(c.title)+'</small><b>'+esc(c.text)+'</b></div></div>')):'<p class="phone-muted">Нет новых карт в этом раунде.</p>')+'</article>';}))+'</div>';
}
function phoneSummary() {
  const camp=ps.filter(p=>!p.alive),campVote=v.campVotes&&v.hasVote;
  const open=window.approvedPhoneFoldOpen?.(v,'discussion-cards',false)===true;
  return phonePanel('phone-summary-panel',(campVote&&camp.length?'<p class="phone-camp-status">'+phoneCampStatus(camp)+'</p>':'')+btn('list',art('sys06')+'Все открытые карты','wide')+'<details class="approved-fold" data-phone-summary-fold'+(open?' open data-fold-mounted="true"':'')+'><summary>Карты участников</summary>'+(open?phoneSummaryList():'')+'</details>');
}
function phoneGoalOutcome(g) {
  const who=nameOf(g.playerId), target=nameOf(g.targetId);
  const condition={together:who+' и '+target+' должны попасть в бункер.',outlast:who+' — в бункере, '+target+' — на поверхности.',sponsor:target+' должен попасть в бункер.'}[g.kind]||('Цель: '+target);
  return '<article class="phone-goal-result">'+phoneTag(who+' · '+(g.achieved?'Выполнена':'Не выполнена'),g.achieved?'bulb_green':'bulb_red')+'<h3>'+esc(g.title)+'</h3><p>'+condition+'</p></article>';
}
function phoneRules(){
  const g=v.rulesGuide;
  // These controls belong to the phone even when the host uses a custom guide.
  const tip=g.key==='discussion'?
    {icon:'sys15',title:'Вопрос из зала',text:'Пока говорит другой игрок, нажми «Задать вопрос». Выступающий может взять вопрос с ТВ и ответить вслух.'}:
    g.key==='vote'?
    {icon:'sys10',title:'После изгнания',text:'В лагере твой выбор вопроса весит вдвое больше. До голосования угадай, кто выйдет следующим. За попадание получишь очко.'}:null;
  const items=tip?[...g.items,tip]:g.items;
  return phonePanel('phone-rules',phoneHeading(g.title,'Правила · '+g.page+' / '+g.total,'badge05')+
    '<p class="phone-rules-lead">'+esc(g.lead)+'</p><div class="phone-rule-list">'+items.map(x=>'<div class="phone-rule-item">'+art(g.key==='survival'&&x.icon==='prop04'?'phone':x.icon)+'<div><b>'+esc(x.title)+'</b><p>'+esc(x.text)+'</p></div></div>').join('')+'</div><div class="phone-rules-actions">'+(boss?(currentVoiceGate()?phoneVoiceNotice()+btn('rule-next','Пропустить озвучку','wide phone-secondary',!currentVoiceGate().canSkip):btn('rule-next',g.page===g.total?'Начать катастрофу →':'Дальше →','gold wide phone-primary'))+btn('rule-skip','Пропустить правила','wide phone-secondary',Boolean(currentVoiceGate()&&!currentVoiceGate().canSkip))+btn('host',art('sys11')+'Ведущий','wide hostMenu'):'<p class="phone-hint">Смотри общий экран. Продолжает ведущий.</p>')+'</div>');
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


// Story UI uses only the server's public topology and the receiving phone's
// private choice receipt. The map never reconstructs hidden sectors or flags.
const storyCapabilityNames={access:"Доступ",water:"Вода","water-filtration":"Очистка воды",food:"Пища",energy:"Энергия",medical:"Медпомощь",monitoring:"Наблюдение",storage:"Запасы",ventilation:"Вентиляция",communications:"Связь",workshop:"Ремонт"};
const storyRoomStatus={available:["Работает","bulb_green"],disabled:["Недоступна","bulb_red"],locked:["Закрыто","sys10"],discovered:["Обнаружена","bulb_green"]};
function phoneStoryChoice(id){return v.story?.ballot?.options?.find(o=>o.id===id)||null;}
function phoneCanStoryVote(id){
  const option=phoneStoryChoice(id);
  return ph==="story-vote"&&!v.paused&&me?.canStoryVote===true&&!me.storyChoiceId&&option?.enabled===true;
}
function phoneStoryConfirmBody(id){
  const option=phoneStoryChoice(id);
  if(!option)return '<p>Этот вариант больше не существует.</p>';
  const secret=v.story?.ballot?.kind==="secret";
  return '<div class="phone-story-confirm">'+art(secret?"sys10":"prop07","ico")+'<h3>'+esc(option.label)+'</h3>'+
    (option.cost?'<p><b>Цена:</b> '+esc(option.cost)+'</p>':'')+
    '<p>Голосование тайное. Другие игроки не увидят твой выбор. После подтверждения изменить голос нельзя.</p></div>';
}
function phoneStoryContributionChoice(optionId,cardId){
  return me?.storyContributionOptions?.find(o=>o.optionId===optionId&&o.cardId===cardId)||null;
}
function phoneCanStoryContribute(optionId,cardId){
  return ph==="story-prepare"&&!v.story?.pending?.contribution&&Boolean(v.story?.pending?.options?.find(o=>o.id===optionId)&&phoneStoryContributionChoice(optionId,cardId));
}
function phoneStoryContributionConfirmBody(optionId,cardId){
  const c=phoneStoryContributionChoice(optionId,cardId),option=v.story?.pending?.options?.find(o=>o.id===optionId);
  if(!c||!option)return '<p>Этот вклад больше недоступен.</p>';
  return '<div class="phone-story-confirm">'+art("prop04","ico")+'<h3>'+esc(c.label)+'</h3><p>Ты предлагаешь открыть вариант: '+esc(option.label)+'.</p>'+(option.cost?'<p><b>Цена:</b> '+esc(option.cost)+'</p>':'')+'<p>Группа увидит только уже открытую карту и твой подтверждённый вклад. Окончательное решение принимается тайным голосованием.</p></div>';
}
function phoneStoryCapabilities(story){
  const names=(story?.capabilities||[]).map(k=>storyCapabilityNames[k]).filter(Boolean);
  return names.length?'<div class="phone-story-capabilities" aria-label="Доступные возможности">'+names.map(t=>'<span>'+esc(t)+'</span>').join("")+'</div>':"";
}
let phoneMapCache=null;
function phoneStoryMap(story){
  if(!story)return "";
  const key=JSON.stringify([v.gameId,v.mine,story.shelterId,story.shelterTitle,story.rooms,story.topology,story.capabilities,story.supplies]);
  if(phoneMapCache?.key===key)return phoneMapCache.html;
  const base=(story.rooms||[]).filter(r=>Number.isInteger(r.x)&&Number.isInteger(r.y)&&r.x>=0&&r.y>=0&&r.x<=20&&r.y<=20);
  const known=new Map(base.map((r,i)=>[r.id,{...r,n:i+1}]));
  const cols=Math.max(1,...base.map(r=>r.x+1)),rows=Math.max(1,...base.map(r=>r.y+1));
  const pct=(n,total)=>((n/total)*100).toFixed(3);
  const lines=(items,dependency)=>join((items||[]).map(l=>{
    const a=known.get(l.from),b=known.get(l.to);if(!a||!b)return"";
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.sqrt(dx*dx+dy*dy),angle=Math.atan2(dy,dx)*180/Math.PI;
    const style="left:"+pct(a.x+.5,cols)+"%;top:"+pct(a.y+.5,rows)+"%;width:"+pct(len,cols)+"%;transform:rotate("+angle.toFixed(3)+"deg)";
    return '<span class="phone-story-link '+(dependency?"dependency":"passage")+(l.available===false?" unavailable":"")+'" style="'+style+'"></span>';
  }));
  const diagram=base.length&&story.topology?'<div class="phone-story-map-diagram" role="img" aria-label="Схема расположения помещений. Номера соответствуют списку под схемой." style="--story-cols:'+cols+';--story-rows:'+rows+'">'+
    lines(story.topology.passages,false)+lines(story.topology.dependencies,true)+
    join([...known.values()].map(r=>'<div class="phone-story-map-node '+(r.available===true?"available":"unavailable")+(r.id===story.topology.entry?" entry":"")+'" style="left:'+pct(r.x+.5,cols)+'%;top:'+pct(r.y+.5,rows)+'%"><b>'+r.n+'</b>'+art(r.id===story.topology.entry?"sys03":r.available===true?"bulb_green":"bulb_red")+'</div>'))+
    '</div><div class="phone-story-map-legend"><span>━━ Проход</span><span>┄┄ Зависимость</span></div>':"";
  const list=join((story.rooms||[]).map(r=>{
    const status=storyRoomStatus[r.status]||[r.available===true?"Работает":"Недоступна",r.available===true?"bulb_green":"bulb_red"],number=known.get(r.id)?.n;
    const supports=(r.support||[]).map(l=>{const room=(story.rooms||[]).find(x=>x.id===l.roomId);return '<li><b>'+esc(room?.title||"Помещение")+'</b> · '+(l.available===false?'Недоступно':'Доступно')+(l.description?' — '+esc(l.description):'')+'</li>';}).join("");
    return '<li class="phone-story-room '+(r.available===true?"available":"unavailable")+'"><span class="phone-story-room-symbol">'+(number?'<b>'+number+'</b>':art(r.secret?"prop09":"sys10","glyph"))+'</span><div><h3>'+esc(r.title)+'</h3><span class="phone-story-room-status">'+art(status[1])+status[0]+(story.topology?.entry===r.id?" · Вход":"")+'</span>'+(r.description?'<p>'+esc(r.description)+'</p>':'')+(supports?'<ul class="phone-story-support">'+supports+'</ul>':'')+'</div></li>';
  }));
  const stocks=(story.supplies||[]).filter(r=>Number.isSafeInteger(r.amount)&&Number.isSafeInteger(r.max)&&r.max>0&&r.amount>=0&&r.amount<=r.max);
  const supplies=stocks.length?'<section class="phone-story-stocks"><h3>Запасы</h3>'+join(stocks.map(r=>'<div class="phone-story-stock"><span>'+esc(r.title)+'</span><b>'+r.amount+' из '+r.max+'</b><div class="phone-stock-meter" role="meter" aria-label="'+esc(r.title)+'" aria-valuemin="0" aria-valuemax="'+r.max+'" aria-valuenow="'+r.amount+'"><span style="width:'+100*r.amount/r.max+'%"></span></div>'+(!r.available?'<small>Сейчас недоступны</small>':'')+'</div>'))+'</section>':'';
  const html='<div class="phone-story-map"><h3>'+esc(story.shelterTitle||"Убежище")+'</h3>'+diagram+phoneStoryCapabilities(story)+supplies+'<ul class="phone-story-rooms" aria-label="Помещения и их состояние">'+list+'</ul></div>';
  phoneMapCache={key,html};return html;
}
function phoneStoryHistory(story){
  const rows=story?.decisions||[];
  if(!rows.length)return"";
  return '<section class="phone-story-history"><h3>Что изменилось</h3>'+join(rows.map(d=>'<article><b>'+esc(d.label)+'</b><p>'+esc(d.consequence)+'</p>'+(d.cost?'<small>'+esc(d.cost)+'</small>':'')+'</article>'))+'</section>';
}
function phoneStoryInfo(){
  const story=v.story;if(!story)return "";
  return '<section class="phone-story-info">'+phoneTag("СХЕМА УБЕЖИЩА") + phoneStoryMap(story)+phoneStoryHistory(story)+'</section>';
}
function phoneStoryFold(story,defaultOpen=false){
  const open=window.approvedPhoneFoldOpen?.(v,'story-map',defaultOpen)??defaultOpen;
  return '<details class="phone-story-fold" data-story-fold="map"'+(open?' open data-fold-mounted="true"':'')+'><summary>Схема убежища и помещения</summary>'+(open?phoneStoryMap(story)+phoneStoryHistory(story):'')+'</details>';
}
function phoneTally() {
  const source=ph==='story-vote'?v.story?.ballot:v;
  const total=Math.max(0,Number(source?.eligible)||0);
  const count=Math.max(0,Math.min(total,Number(source?.submitted)||0));
  const label=ph==='discussion'?'Готовы':ph==='threat'?'Советы':'Голоса';
  return {count,total,label,ratio:count/Math.max(1,total),status:label+'　'+count+' / '+total};
}
function phoneProgress(aria) {
  const {count,total,label,ratio}=phoneTally();
  return '<b class="phone-count">'+label+' '+count+' из '+total+'</b>'+
    '<div class="phone-progress" role="progressbar" aria-label="'+aria+'" aria-valuenow="'+count+'" aria-valuemin="0" aria-valuemax="'+total+'"><span style="width:100%;transform:scaleX('+ratio+')"></span></div>';
}
// Compare the complete state except for live indicators we update below.
// In particular, keep the private hand, permissions, player identity, phase,
// pause, voice gate and list of candidates in the comparison. No retained copy.
function phonePanelState(view) {
  const {revision,clock,stamp,serverNow,submitted,reactions,players,story,floor,...panel}=view;
  // Only the local receipt may change here. A new menu, weight, list of
  // eligible targets or shield still goes through a full permission check.
  if(panel.phase==='reveal'&&view.me?.radio)
    panel.me={...view.me,radio:{...view.me.radio,chosen:null}};
  if(panel.phase==='discussion'&&view.me?.camp?.targets?.length)
    panel.me={...view.me,camp:{...view.me.camp,pick:null,voided:null}};
  if(panel.phase==='discussion')delete panel.deadline;
  panel.players=players.map(({ready,ballotState,ballotTargetId,...p})=>
    p.id===view.mine?{...p,ready,ballotState,ballotTargetId}:p);
  if(story?.ballot){
    const {submitted,submittedIds,...ballot}=story.ballot;
    panel.story={...story,ballot};
  }else panel.story=story;
  return JSON.stringify(panel);
}
function patchPhoneLive(previous) {
  if(!me||!previous?.players||!['vote','runoff','story-vote','discussion','reveal'].includes(ph)||
     previous.phaseId!==v.phaseId||previous.mine!==v.mine||previous.paused!==v.paused||
     phonePanelState(previous)!==phonePanelState(v))return false;
  const status=main.querySelector('.phone-status > small');
  if(!status)return false;
  if(ph==='reveal'&&previous.me?.radio?.chosen!==me.radio?.chosen){
    const air=main.querySelector('.phone-air');
    if(!air)return false;
    air.outerHTML=phoneRadio();
  }
  else if(ph==='reveal'&&JSON.stringify(previous.floor)!==JSON.stringify(v.floor)){
    const live=main.querySelector('.phone-air-live');
    if(!live)return false;
    if(v.floor&&previous.floor?.id===v.floor.id&&previous.floor.text===v.floor.text&&previous.floor.locked===v.floor.locked)
      live.querySelector('.air-support').textContent=String(v.floor.support);
    else live.innerHTML=phoneQuestion();
    if(v.floor?.locked)main.querySelector('[data-key="radio-menu"]')?.remove();
  }
  if(ph!=='reveal'){
    const {count,total,label,ratio,status:line}=phoneTally();
    if(status.textContent!==line)status.textContent=line;
    const bar=main.querySelector('.phone-progress');
    if(bar&&bar.getAttribute('aria-valuenow')!==String(count)){
      bar.previousElementSibling.textContent=label+' '+count+' из '+total;
      bar.setAttribute('aria-valuenow',String(count));
      bar.firstElementChild.style.transform='scaleX('+ratio+')';
      phoneProgressValue=ratio;
    }
  }
  if(ph==='discussion'){
    if(previous.me?.camp?.pick!==me.camp?.pick||previous.me?.camp?.voided!==me.camp?.voided){
      const button=main.querySelector('.camp-pick>span:last-child');
      if(!button||!me.camp?.targets?.length)return false;
      button.innerHTML=phoneForecastLabel(me.camp);
    }
    const living=ps.filter(p=>p.alive);
    const faces=main.querySelectorAll('.approved-discuss-face');
    const rows=main.querySelectorAll('.phone-summary-entry .phone-roster-status');
    if(faces.length!==living.length||(rows.length&&rows.length!==living.length))return false;
    const prior=previous.players.filter(p=>p.alive);
    living.forEach((p,i)=>{
      if(p.ready===prior[i].ready)return;
      if(p.ready)faces[i].insertAdjacentHTML('beforeend',phoneReadyTick());
      else faces[i].querySelector('.approved-ready-tick')?.remove();
      if(rows[i])rows[i].outerHTML=phoneDiscussionStatus(p);
    });
    const camp=main.querySelector('.phone-camp-status');
    if(camp)camp.textContent=phoneCampStatus(ps.filter(p=>!p.alive));
  }
  clock();
  return true;
}
function phoneReadyTick(){return '<i class="approved-ready-tick" aria-label="Готов">✓</i>';}
function phoneReactionPending(now){
  const last=v.reactions?.findLast(r=>r.playerId===v.mine);
  return !!last&&now-last.at<v.reactionCooldownMs;
}
function syncPhoneReactions(now){
  const pad=main.querySelector('.emotes');
  if(!pad)return;
  const pending=phoneReactionPending(now);
  if(pad.classList.contains('is-cooling')===pending)return;
  pad.classList.toggle('is-cooling',pending);
  for(const button of pad.querySelectorAll('button')){
    if(pending)button.setAttribute('aria-disabled','true');
    else button.removeAttribute('aria-disabled');
  }
}
function phoneQuestion(){
  const f=v.floor;
  if(!f)return '';
  const speaker=me?.canDone;
  return '<div class="air-ticket"><small>'+(f.locked?'Вопрос принят':'В эфире')+
    ' · поддержка ×<span class="air-support">'+f.support+'</span></small><b>'+esc(f.text)+'</b>'+
    (speaker?(f.locked?'<span>Ответь вслух</span>':btn('take-question:'+f.id,'Беру вопрос','wide')):'')+'</div>';
}
function phoneRadio(){
  const r=me?.radio;
  return '<div class="phone-air">'+(r&&r.chosen===null&&!v.floor?.locked?
    btn('radio-menu',art('sys15')+'Задать вопрос'+(r.weight===2?' · ×2':''),'wide air-call'):
    r&&r.chosen!==null?'<small class="air-sent">Твой вопрос · '+esc(r.choices[r.chosen])+'</small>':'')+
    '<div class="phone-air-live" role="status">'+phoneQuestion()+'</div></div>';
}
function phoneQuestionMenu(){
  const r=me.radio;
  return title('Вопрос из зала')+'<p>Сейчас говорит '+nameOf(v.activeId)+
    '. Выбери один вопрос. В эфир попадёт самый популярный. '+(r.weight===2?'Ты в лагере, твой выбор даёт два очка поддержки.':'Выступающий может закрепить вопрос и ответить вслух.')+'</p>'+
    '<div class="air-options">'+join(r.choices.map((text,i)=>btn('ask:'+i,esc(text),'wide')) )+'</div>';
}
function phoneForecastButton(){
  const c=me?.camp;
  if(!c?.targets?.length)return '';
  return btn('forecast-menu',art('sys10')+'<span>'+phoneForecastLabel(c)+'</span>','wide air-call camp-pick');
}
function phoneForecastLabel(c){
  return (c.pick?'Мой прогноз · '+nameOf(c.pick):c.voided?'Прогноз отменён · выбрать новый':'Кто вылетит следующим?')+
    '<small>'+(c.pick?'Сохранено · Изменить':'Прогноз лагеря')+' · '+c.hits+' из '+c.played+'</small>';
}
function phoneForecastMenu(){
  const c=me.camp;
  return title('Прогноз лагеря')+'<p>Угадай, кто следующим выйдет на поверхность. За попадание получишь очко. Прогноз видишь только ты. Его можно изменить до конца обсуждения.</p>'+
    '<p>На изгнание прогноз не влияет.</p><div class="air-options">'+join(c.targets.map(id=>
      btn('forecast:'+esc(id),miniAvatar(id)+'<span>'+nameOf(id)+'</span>'+(id===c.pick?'✓':''),'wide'+(id===c.pick?' gold':''))))+'</div>';
}
function phoneForecastReceipt(){
  const c=me?.camp;
  if(!c?.pick&&!c?.voided)return '';
  if(c.voided)return '<div class="air-ticket camp-outcome" role="status"><small>Личный прогноз</small><b>'+nameOf(c.voided)+' получил защиту</b><span>Прогноз отменён. Это не промах.</span></div>';
  return '<div class="air-ticket camp-outcome" role="status"><small>Личный прогноз · '+c.hits+' из '+c.played+'</small>'+
    '<b>'+nameOf(c.pick)+'</b><span>Прогноз принят. Ждём решение группы.</span></div>';
}
function phoneForecastResult(){
  const c=me?.camp,last=c?.last;
  if(!last)return c?.voided?phoneForecastReceipt():'';
  return '<div class="air-ticket camp-outcome" role="status"><small>Прогноз лагеря · '+c.hits+' из '+c.played+'</small>'+
    '<b>'+(last.hit?'Точно! +1 очко':'Мимо')+'</b><span>Твой прогноз · '+nameOf(last.pick)+'</span></div>';
}
function phoneCampHonours(){
  const best=Math.max(0,...v.highlights.map(x=>x.forecasts||0));
  const leaders=v.highlights.filter(x=>x.forecasts===best);
  const c=me?.camp;
  return (best?'<div class="air-ticket"><small>Чутьё лагеря · точных прогнозов '+best+'</small><b>'+
    leaders.map(x=>nameOf(x.playerId)).join(' · ')+'</b></div>':'')+
    (c?.played?phoneTag('Твои прогнозы · '+c.hits+' из '+c.played):'');
}
function phoneCampStatus(camp){return 'Лагерь на поверхности: готовы '+camp.filter(p=>p.ready).length+' / '+camp.length;}
function phoneStoryStage(){
  const story=v.story;
  if(!story)return phonePanel("phone-story",phoneHeading("Ждём сведения","Убежище","prop04")+'<p>Состояние обновится автоматически.</p>');
  const b=story.ballot,result=story.result;
  if(ph==="story-result"){
    if(!result)return phonePanel("phone-story",phoneHeading("Решение принято","Убежище","w07") + '<p>Сведения обновятся автоматически.</p>');
    const method=result.method==="tie"?"Равный счёт · решено по правилам":result.method==="abstained"?"Нет голосов · сработал запасной вариант":"Решение группы";
    const total=Object.values(result.counts||{}).filter(n=>Number.isFinite(n)&&n>=0).reduce((a,b)=>a+b,0);
    const count=Number(result.counts?.[result.optionId]);
    const slot=result.kind==='secret'&&/^secret-slot-\d+$/.test(result.optionId||'')?Number(result.optionId.split('-').at(-1))-1:-1;
    const opened=result.kind==='secret'?(story.rooms||[]).find(r=>r.secret&&r.slot===slot):null;
    const tally=(result.options||[]).map(o=>'<li><span>'+esc(o.label)+'</span><b>'+Math.max(0,Number(result.counts?.[o.id])||0)+'</b></li>').join("");
    return phonePanel("phone-story phone-story-result",phoneHeading(result.kind==="secret"?"Сектор открыт":"Решение принято",method,"w07")+
      '<article class="phone-story-result-card">'+art(result.kind==="secret"?"prop09":"badge12","ico")+'<h3>'+esc(opened?.title||result.label||"Решение группы")+'</h3><p>'+esc(result.consequence||"")+'</p>'+(Number.isFinite(count)&&total>0?'<b>Голосов за решение: '+count+' из '+total+'</b>':'')+'</article>'+
      (result.rationale?'<p class="phone-hint">'+esc(result.rationale)+'</p>':'')+(tally?'<ul class="phone-story-tally" aria-label="Общие итоги тайного голосования">'+tally+'</ul>':'')+
      '<p class="phone-hint">Обновлённое состояние действует до конца партии.</p>'+phoneStoryFold(story,true));
  }
  if(ph==="story-prepare"){
    const pending=story.pending;
    if(!pending)return phonePanel("phone-story",phoneHeading("Обсуждение плана","Убежище","prop04")+'<p>Смотри общий экран.</p>');
    const contribution=pending.contribution;
    const offers=join((pending.options||[]).map((o,i)=>{
      const pledges=(me?.storyContributionOptions||[]).filter(c=>c.optionId===o.id&&phoneCanStoryContribute(c.optionId,c.cardId));
      return '<article class="phone-story-option '+(o.enabled===true?"enabled":"unavailable")+'"><span class="phone-story-option-stamp"><b>'+String.fromCharCode(1040+i)+'</b></span><div class="phone-story-option-copy"><h3>'+esc(o.label)+'</h3>'+(o.cost?'<p><b>Цена:</b> '+esc(o.cost)+'</p>':'')+(o.enabled===true?'<p class="phone-story-enabled">Вариант доступен.</p>':o.reason?'<p class="phone-story-denied">'+esc(o.reason)+'</p>':'')+'</div>'+
        (pledges.length?'<div class="phone-story-pledges"><b>Твои открытые карты</b>'+join(pledges.map(c=>btn("story-contribute:"+esc(c.optionId)+":"+esc(encodeURIComponent(c.cardId)),esc(c.label)+" · Предложить","wide gold phone-primary",!phoneCanStoryContribute(c.optionId,c.cardId))))+'</div>':'')+'</article>';
    }));
    return phonePanel("phone-story phone-story-prepare",phoneHeading(pending.title,"Обсуждение плана","prop04")+'<p class="phone-story-description">'+esc(pending.description)+'</p>'+
      '<p class="phone-hint">Обсудите варианты. Времени на разговор не ограничено. Ведущий запустит голосование отдельно.</p>'+
      (contribution?'<p class="phone-story-contribution" role="status">Вклад подтверждён: '+esc(contribution.text||"открытая карта")+'</p>':'')+'<div class="phone-story-options">'+offers+'</div>'+phoneStoryFold(story));
  }
  if(!b)return phonePanel("phone-story",phoneHeading("Ждём голосование","Убежище","prop04")+'<p>Смотри общий экран.</p>');
  const secret=b.kind==="secret", pending=story.pending;
  const myId=me?.storyChoiceId, mine=b.options?.find(o=>o.id===myId);
  const heading=secret?"Какой сектор открыть?":pending?.title||"Как поступить?";
  const description=secret?"Доступны два закрытых сектора. Содержимое узнаем только после выбора.":pending?.description||"Обсудите варианты и примите решение.";
  const can=me?.canStoryVote===true&&!v.paused&&!myId;
  const choices=join((b.options||[]).map((o,i)=>{
    const choice=phoneCanStoryVote(o.id);
    const content='<span class="phone-story-option-stamp">'+(secret?art("sys10","ico"):'<b>'+String.fromCharCode(1040+i)+'</b>')+'</span><div class="phone-story-option-copy"><h3>'+esc(o.label)+'</h3>'+(o.cost?'<p><b>Цена:</b> '+esc(o.cost)+'</p>':'')+(!o.enabled&&o.reason?'<p class="phone-story-denied" role="status">'+esc(o.reason)+'</p>':'')+'</div>';
    return '<article class="phone-story-option '+(o.enabled===true?"enabled":"unavailable")+'">'+content+(can?btn("story-vote:"+esc(o.id),o.enabled===true?"Выбрать":"Недоступно","wide "+(o.enabled===true?"gold phone-primary":"phone-secondary"),!choice):"")+'</article>';
  }));
  const receipt=myId?'<div class="phone-ballot-receipt phone-story-receipt" role="status">'+art("w07")+'<div><b>Твой голос принят</b>'+(mine?'<p>'+esc(mine.label)+'</p>':'')+'<p>Только ты видишь свой выбор. Ждём остальных.</p></div></div>':"";
  const contribution=pending?.contribution?'<p class="phone-story-contribution" role="status">Вклад подтверждён: '+esc(pending.contribution.text||"открытая карта")+'</p>':"";
  return phonePanel("phone-story phone-story-vote",phoneHeading(heading,"Тайное голосование",secret?"sys10":"sys07")+
    '<p class="phone-story-description">'+esc(description)+'</p>'+
    (v.paused?'<p class="phone-hint">Голосование на паузе.</p>':!can&&!myId?'<p class="phone-hint">Ты наблюдаешь. Итог станет известен после голосования.</p>':"")+
    contribution+receipt+(myId?"":'<div class="phone-story-options">'+choices+'</div>')+'<div class="phone-story-progress" role="status">'+phoneProgress('Голоса приняты')+'</div>'+phoneStoryFold(story));
}

function phoneStage() {
  const a=v.activeId,r=v.result,e=r?.eliminatedId,ids=ph==='defense'?r.tiedIds:v.candidates;
  switch(ph){
    case 'story-prepare':
    case 'story-vote':
    case 'story-result': return phoneStoryStage();
    case 'intro':
      if(v.introBeat==='catastrophe') return phonePanel('phone-catastrophe', (window.ShlyuzApproved?.scenario?.(sc,320,'phone-cat-image')||'')+phoneHeading(sc.title,'Экстренное сообщение','sys03')+'<p>'+esc(sc.description)+'</p>');
      if(v.introBeat==='shelter') return phonePanel('phone-shelter',phoneHeading(v.story?.shelterTitle||('Бункер № '+scenarioDisplayId(sc.id)),'Укрытие обнаружено','badge11')+(v.story?'<div class="phone-story-shelter-fact">'+art('badge11')+'<b>Мест: '+v.capacity+'</b></div>':shelter())+(v.story?phoneStoryFold(v.story,true):(sc.shelterDescription?'<p class="room-detail-note">'+esc(sc.shelterDescription)+'</p>':'')));
      return phonePanel('phone-briefing',phoneHeading('Мест всего '+v.capacity,'Задача группы','prop07')+'<p>В первом раунде раскрой профессию. Затем каждый круг выбирай по одной карте и убеждай группу оставить тебя в бункере.</p><div class="phone-schedule">'+v.schedule.map((n,i)=>'<div><small>Раунд '+(i+1)+'</small><b>'+n+'</b></div>').join('')+'</div><p class="phone-muted">Число изгнаний в каждом раунде.</p>'+btn('hand',art('prop04')+'Изучить свои карты','wide'));
    case 'round': return phonePanel('phone-round-intro',phoneHeading('Раунд '+num(v.round),'Брифинг убежища','prop10')+sheet(currentDiscovery())+(currentDiscoveryEntry()?.description?'<p class="room-detail-note">'+esc(currentDiscoveryEntry().description)+'</p>':'')+phoneTag(v.hasVote?'Изгнаний в раунде '+v.schedule[v.round-1]:'Без изгнаний'));
    case 'reveal': {
      const mine=v.mine===a, speaking=v.speakerStage==='speaking', announcing=v.speakerStage==='announcing',
        c=v.lastRevealed?.playerId===a&&v.lastRevealed.card?.revealed?v.lastRevealed.card:null;
      const turnTitle=announcing?'Карточка открыта':speaking?(mine?'Убеди группу':'Выступает'):mine?'Выбери карту':'Выбирает карту';
      let body='<div class="phone-turn-person'+(mine?' phone-turn-mine':'')+'">'+avatar(a)+'<div>'+phoneTag(mine?'Твой ход':nameOf(a),'sys03')+'<b>'+turnTitle+'</b>'+phoneOffline(a)+'</div></div>';
      if((speaking||announcing) && c) body+='<div class="phone-revealed-card" data-category="'+esc(c.categoryId||'')+'">'+icon(c)+'<div>'+phoneTag(esc(c.title))+'<h2>'+esc(c.text)+'</h2>'+(cardDescription(c)?'<p class="card-detail-note">'+esc(cardDescription(c))+'</p>':'')+'</div></div>';
      else if(speaking)body+='<p>'+(mine?'Все карты открыты. Объясни, почему тебя стоит оставить.':'Все карты участника открыты. Послушай его аргументы.')+'</p>';
      else body+='<p>'+ (me?.canReveal?(v.round===1?'Открой профессию группе.':'Выбери одну закрытую карту для группы.'):'Ждём, пока участник выберет карту.')+'</p>';
      if(announcing){const gate=v.voiceGate?.phaseId===v.phaseId?v.voiceGate:null;body+='<p class="phone-cue" role="status">'+art('sys15')+(gate?.state==='playing'?(mine?'Диктор читает карту. Затем твоя речь.':'Диктор читает карту. Затем выступит игрок.'):gate?.state==='waiting'?'Подготовка реплики.':gate?.state==='done'?(mine?'Озвучка завершена. Можно выступать.':'Озвучка завершена. Ждём выступления.'):(mine?'Можно начать выступление.':'Ждём начала выступления.'))+'</p>';}
      if(speaking)body+='<div id="emoji" aria-hidden="true"></div>';
      if(me?.canBeginSpeech){const gate=currentVoiceGate();body+=btn('begin-speech',art('sys15')+(gate?'Пропустить озвучку':'Начать выступление'),gate?'wide phone-secondary':'wide gold phone-primary',Boolean(gate&&!gate.canSkip));}
      else if(me?.canDone) body+=btn('done',art('sys15')+'Завершить речь','wide gold phone-primary')+phoneRadio();
      else if(me&&speaking)body+=phoneRadio()+'<div class="phone-reaction-label">Послушай аргументы и поделись реакцией</div><div class="emotes">'+join(rx.map(x=>btn('react:'+x,reaction(x))))+'</div>';
      if(me?.canReveal){const legal=me.cards.filter(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession'));body+='<div class="phone-card-list">'+join(legal.map(c=>phoneCard(c,true)))+'</div>';}
      return phonePanel('phone-turn'+(mine?' phone-turn-own':'')+(announcing||speaking?' phone-turn-open':' phone-turn-choose'),body);
    }
    case 'discussion': {
      const readyMe=ready(v.mine);
      return phonePanel('phone-discuss-actions',phoneHeading('Обсуждение',v.hasVote?'Голосование '+v.ballot+' из '+v.schedule[v.round-1]:'Без голосования','prop04')+'<p>'+ (readyMe?'Ты готов. Можно отменить готовность, пока группа обсуждает.':'Обсудите открытые карты. Времени на разговор не ограничено.')+'</p>'+phoneProgress('Готовность к продолжению')+(me?.canReady?btn('ready',readyMe?'Отменить готовность':v.hasVote?'Готов голосовать':'Готов продолжать','wide '+(!readyMe?'gold phone-primary':'')):'')+phoneAbilityNotice(v.lastAbility)+'<div class="phone-discussion-tools">'+phoneForecastButton()+phoneSpecialShortcut()+(me&&v.round===1?btn('impression',me.firstPick?'Доверяю • '+nameOf(me.firstPick):'Кому доверяешь?','wide'):'')+'</div>')+phoneSummary();
    }
    case 'defense':
    case 'vote':
    case 'runoff': {
      const defense=ph==='defense', voted=!defense&&Boolean(me?.voteTargetId), observing=!defense&&!voted&&!me?.canVote&&!v.paused;
      const openVote=v.config?.anonymousVote===false, mode=openVote?'Открытое голосование':'Тайное голосование';
      const titleText=defense?'Ничья':voted?'Голос учтён':observing?'Голосует группа':ph==='runoff'?'Повторный выбор':'Кого изгнать?';
      const barred=(v.voteConstraints?.bannedIds||[]).includes(v.mine);
      const hint=defense?'У кандидатов есть последнее слово.':barred?'В этом голосовании твой бюллетень заблокирован спецкартой. Ты можешь наблюдать за результатом.':voted?(openVote?'Твой выбор: '+nameOf(me.voteTargetId)+'. Он виден на общем экране.':'Твой голос сохранён. Другие игроки не увидят твой выбор.'):v.paused?'Голосование на паузе.':me?.canVote?(openVote?'Выбери участника. На общем экране будет видно, за кого ты проголосовал.':'Выбери участника. Никто не узнает, за кого ты проголосовал.'):(openVote?'Ты наблюдаешь. Открытые голоса видны на общем экране.':'Ты наблюдаешь. Результат появится на общем экране.');
      if(voted)return phonePanel('phone-vote phone-vote-submitted',phoneHeading(titleText,mode,'prop01')+
        '<div class="phone-ballot-receipt" role="status">'+art('w07')+'<div><b>'+hint+'</b><p>'+(v.paused?'Голосование на паузе.':'Ждём остальных игроков.')+'</p></div></div>'+
        phoneProgress('Учтено голосов')+phoneForecastReceipt()+
        btn('list',art('sys06')+'Сравнить открытые карты','wide'));
      const list=me?.canVote?ids.filter(id=>id!==v.mine).map(id=>phoneRosterRow({id},btn('vote:'+id,art('w01')+'Изгнать','danger'))):ids.map(id=>phoneRosterRow({id},defense?'<span class="phone-roster-status">'+(r.counts[id]??0)+' гол.</span>':''));
      return phonePanel('phone-vote',phoneHeading(titleText,defense?'Последнее слово':mode,defense?'badge10':'prop01')+'<p class="phone-hint">'+hint+'</p>'+phoneForecastReceipt()+(voteConstraintText()?'<p class="phone-notice">'+voteConstraintText()+'</p>':'')+(me?.canVote?btn('list',art('sys06')+'Сравнить открытые карты','wide'):'')+'<div class="phone-person-list">'+join(list)+'</div>');
    }
    case 'elimination': {
      const mine=e===v.mine;
      return phonePanel('phone-elimination','<div class="phone-turn-person">'+avatar(e)+'<div>'+phoneTag(r.method==='draw'?'Решил жребий':'Решение группы')+'<h2>'+(mine?'Ты выбываешь':nameOf(e))+'</h2><p>'+(mine?'Переходишь в лагерь на поверхности.':'Уходит на поверхность.')+'</p></div></div>'+
        '<p class="phone-verdict-personal'+(mine?' expelled':'')+'">'+art(mine?'sys14':me.alive?'bulb_green':'sys14')+(mine?(ps.filter(p=>p.alive).length===v.capacity?'Ты в лагере. Предложи свой план спасения в финале.':'Теперь у тебя двойной вес при выборе вопроса и личный прогноз перед каждым изгнанием.'+(v.campVotes?' Ты по-прежнему голосуешь.':'')):me.alive?'Ты продолжаешь борьбу за место в бункере.':'Ты в лагере на поверхности.')+'</p>'+art('stamp01','phone-verdict')+phoneForecastResult()+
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
        (answers.length?phonePlans(answers):'')+phoneCampHonours()+
        (v.goalResults.length?phoneTag('Личные цели')+join(v.goalResults.map(phoneGoalOutcome)):'')+honours());
    }
    default: return phonePanel('phone-waiting',phoneHeading('Ожидание обновления игрового состояния','Подключение','sys03'));
  }
}

// The scene cue is not retriggered by presence polls or other players' taps.
let phoneMotionKey, phoneProgressKey, phoneProgressValue;
function phoneSceneMotion(previous) {
  if(v.tv)return;
  const key=[v.gameId,ph,v.rulesGuide?.page,v.introBeat,v.round,v.activeId,v.speakerStage,v.result?.eliminatedId,ph==='vote'||ph==='runoff'?v.ballot:null,Boolean(me?.voteTargetId),!!v.plans?.closed,v.story?.ballot?.id,v.story?.result?.id,Boolean(me?.storyChoiceId),v.story?.pending?.contribution?.optionId].join('|');
  const progress=main.querySelector(".phone-progress span");
  const progressScope=ph==='lobby'?[ph,v.gameId].join('|'):[v.gameId,ph,v.round,v.ballot,v.story?.ballot?.id].join('|');
  const progressValue=ph==='lobby'?ps.filter(p=>p.ready&&p.online!==false).length/Math.max(1,ps.length):phoneTally().ratio;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(progress&&phoneProgressKey===progressScope&&!reduce&&Number.isFinite(progressValue)&&Number.isFinite(phoneProgressValue)&&progressValue!==phoneProgressValue){
    const from=Math.max(0,Math.min(1,phoneProgressValue)),to=Math.max(0,Math.min(1,progressValue));
    // A replacement panel starts from the last displayed ratio. In-place
    // changes use a CSS transition so a second vote can interrupt the first.
    if(ph!=='lobby'||to>0)progress.animate([
      {transform:'scaleX('+(ph==='lobby'?from/to:from)+')'},
      {transform:'scaleX('+(ph==='lobby'?1:to)+')'}
    ],{duration:280,easing:'ease-out'});
  }
  phoneProgressKey=progressScope;phoneProgressValue=progressValue;
  if(key===phoneMotionKey)return;
  const old=phoneMotionKey;phoneMotionKey=key;
  if(!old||reduce||document.activeElement?.matches('input,textarea,select'))return;
  const panel=document.querySelector('.phone-lobby-actions,.phone-rules,.phone-turn,.phone-elimination,.phone-catastrophe,.phone-shelter,.phone-briefing,.phone-round-intro,.phone-discuss-actions,.phone-vote,.phone-threat,.phone-final,.phone-story');
  let el=panel,frames=[{opacity:.68,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],duration=230;
  const justOpened=previous?.phase==='reveal'&&previous.speakerStage==='choose'&&previous.gameId===v.gameId&&
    previous.round===v.round&&previous.activeId===v.activeId&&previous.mine===v.mine&&v.lastRevealed?.card?.revealed;
  if(ph==='reveal'&&(v.speakerStage==='announcing'||(justOpened&&v.speakerStage==='speaking'))){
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
