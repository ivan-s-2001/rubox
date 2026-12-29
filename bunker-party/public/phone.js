/* Mobile direction: one clear task per phase, independent of TV composition. */
const phoneTag = (text, iconKey) => '<span class="phone-kicker">' + (iconKey ? art(iconKey) : '') + text + '</span>';
const phonePanel = (className, body) => '<section class="phone-panel '+className+'">'+body+'</section>';
const phoneHeading = (titleText, eyebrow, iconKey) => '<div class="phone-heading">'+(eyebrow ? phoneTag(eyebrow,iconKey) : '')+'<h2>'+esc(titleText)+'</h2></div>';
function phoneSceneArt() {
  if (ph === 'lobby') return artPath('bg_lobby_entrance');
  if ((ph === 'intro' && v.introBeat === 'catastrophe') || ph === 'threat') return (+sc.id - 1) + '.webp';
  if (ph === 'round' && v.discoveries.at(-1)?.startsWith('Секрет')) return artPath('bg_secret_vault');
  return artPath('bg_'+({discussion:'corkboard',elimination:'catastrophe_wasteland',final:'finale_safe_room',intro:'secret_vault'}[ph] || 'bunker_wall'));
}
function phoneBrief() {
  return btn('info',incident(sc.id)+'<span><b>'+esc(sc.title)+'</b><small>Убежище · '+v.capacity+' мест</small></span><i aria-hidden="true">›</i>','phone-brief brief');
}
function phoneStatus(stat) {
  const round = v.round > 0 ? '<span class="phone-round">Раунд <b>'+num(v.round)+'</b></span>' : '<span class="phone-round">Вступление</span>';
  return '<div class="status phone-status">'+round+stat+(boss ? btn('host',art('sys11')+'Ведущий','hostMenu') : '')+'</div>';
}
function phoneOffline(id){return person(id).online===false ? '<span class="phone-offline">Нет связи</span>' : '';}
function phoneRosterRow(p, extra='') {
  return '<div class="row phone-person">'+avatar(p.id)+'<div class="phone-person-name"><b>'+nameOf(p.id)+'</b>'+phoneOffline(p.id)+'</div>'+extra+'</div>';
}
function phoneLobby() {
  if (!v.mine) {
    if (ps.length >= 16) return phonePanel('phone-join',phoneHeading('Все места заняты','16 из 16','sys06')+'<p>В комнате уже 16 игроков. Для переподключения открой прежнюю вкладку на том же устройстве.</p>');
    if (ps.some(p=>p.avatar===av)) { if (draft) note('Портрет заняли. Проверь новый выбор.'); av=Array.from({length:16},(_,i)=>i+1).find(n=>!ps.some(p=>p.avatar===n)); }
    return phonePanel('phone-join',phoneHeading('Вход в бункер',v.config.audience==='adult'?'Режим 18+':'Семейный режим','sys03')+'<p>Выбери портрет и введи имя.</p><div class="pick">'+join(Array.from({length:16},(_,i)=>btn('av:'+(i+1),photo(i+1),av===i+1?'sel':'',ps.some(p=>p.avatar===i+1))))+'</div><input aria-label="Твоё имя" enterkeyhint="go" autocomplete="nickname" maxlength="20" placeholder="Твоё имя" value="'+esc(draft)+'">'+btn('join','Войти в бункер →','gold wide phone-primary',!av));
  }
  const count=ps.filter(p=>p.ready).length, all=ps.length>=4&&count===ps.length, mineReady=ready(v.mine);
  const hint=ps.length<4?'Для старта нужно минимум 4 игрока.':!mineReady?'Нажми «Я готов», когда можно начинать.':!all?'Ждём игроков: '+(ps.length-count):boss?'Все готовы. Можно начинать.':'Игру запускает '+nameOf(v.leader)+'.';
  return phonePanel('phone-lobby-actions',phoneHeading('Лобби',(v.config.audience==='adult'?'18+':'Семейный')+' · '+ps.length+' / 16','sys06')+'<div class="phone-progress"><span style="width:'+100*count/Math.max(1,ps.length)+'%"></span></div><p class="phone-hint">'+hint+'</p>'+btn('ready',art(mineReady?'w07':'w06')+(mineReady?'Отменить готовность':'Я готов'),'wide '+(!mineReady?'gold phone-primary':''))+(boss?'<div class="phone-host-options">'+btn('stories',chosen?incident(chosen)+esc(titles[+chosen-1]):art('sys12')+'Случайная катастрофа','wide')+btn('settings',art('sys08')+'Настройки','wide')+'</div>'+btn('start','Начать игру →','wide '+(all?'gold phone-primary':''),!all):''))+
  phonePanel('phone-roster',phoneTag('Готовы '+count+' / '+ps.length,'bulb_green')+'<div class="phone-person-list">'+join(ps.map(p=>phoneRosterRow(p,'<span class="phone-roster-status">'+(v.leader===p.id?art('sys11'):'')+art(p.ready?'bulb_green':'bulb_off')+(p.ready?'Готов':'Ждёт')+'</span>')))+'</div>'+btn('help',art('sys05')+'Как играть','wide'));
}
function phoneCard(c, canReveal=false) {
  const content=icon(c)+'<span class="phone-card-copy"><small>'+esc(c.title)+'</small><b>'+esc(c.text)+'</b><span class="phone-card-state">'+(canReveal?'Раскрыть →':c.revealed?'✓ Уже открыто':'Не раскрыто')+'</span></span>';
  return canReveal?btn('reveal:'+c.id,content,'row phone-card open'):'<div class="row phone-card'+(c.revealed?' shown':'')+'">'+content+'</div>';
}
const phoneOptionKey = o => JSON.stringify([o.targetId??null,o.categoryId??null]);
function phoneHand() {
  const a=me.ability||me.goal;
  const legal=c=>me.canReveal&&!c.revealed&&(v.round!==1||c.categoryId==='profession');
  return '<div class="phone-card-list">'+join(me.cards.map(c=>phoneCard(c,legal(c))))+'</div>'+(a?phonePanel('phone-special',art(me.goal?'prop09':'badge07','special')+phoneTag(me.goal?'Личная цель':a.used?'Использовано':'Спецкарта')+'<h3>'+esc(a.title)+'</h3><p>'+esc(a.description)+'</p>'+(a.canUse?'<label for="power">Выберите действие</label><select id="power" aria-label="Цель спецкарты">'+join(a.options.map(o=>'<option value="'+esc(phoneOptionKey(o))+'">'+(o.targetId?nameOf(o.targetId)+(o.categoryId?' · '+esc(v.categories.find(c=>c.id===o.categoryId)?.title):''):'Удвоить голос')+'</option>'))+'</select>'+btn('ability',trait(7)+'Применить','gold wide phone-primary'):'')+(a.inspected?'<div class="phone-inspected">'+phoneTag('Только для тебя · '+nameOf(a.inspected.targetId))+phoneCard(a.inspected.card)+'</div>':'')):'');
}
function phoneSummary() {
  const alive=ps.filter(p=>p.alive), camp=ps.filter(p=>!p.alive), campVote=v.campVotes&&v.hasVote;
  return phonePanel('phone-summary-panel',phoneTag('В этом раунде · '+alive.length+' участников','prop04')+(campVote&&camp.length?'<p class="phone-camp-status">Лагерь на поверхности: готовы '+camp.filter(p=>p.ready).length+' / '+camp.length+'</p>':'')+'<div class="phone-summary-list">'+join(alive.map(p=>{const cs=v.roundCards.filter(c=>c.playerId===p.id).map(c=>c.card);return '<article class="phone-summary-entry">'+phoneRosterRow(p,'<span class="phone-roster-status">'+art(p.ready?'bulb_green':'bulb_off')+(p.ready?'Готов':'Обсуждает')+'</span>')+(cs.length?join(cs.map(c=>'<div class="phone-summary-card">'+icon(c)+'<div><small>'+esc(c.title)+'</small><b>'+esc(c.text)+'</b></div></div>')):'<p class="phone-muted">Нет новых карт в этом раунде.</p>')+'</article>';}))+'</div>'+btn('list',art('sys06')+'Все открытые характеристики','wide'));
}
function phoneGoalOutcome(g) {
  const who=nameOf(g.playerId), target=nameOf(g.targetId);
  const condition={together:who+' и '+target+' должны попасть в бункер.',outlast:who+' — в бункере, '+target+' — на поверхности.',sponsor:target+' должен попасть в бункер.'}[g.kind]||('Цель: '+target);
  return '<article class="phone-goal-result">'+phoneTag(who+' · '+(g.achieved?'Выполнена':'Не выполнена'),g.achieved?'bulb_green':'bulb_red')+'<h3>'+esc(g.title)+'</h3><p>'+condition+'</p></article>';
}
function phoneRules(){
  const g=v.rulesGuide;
  return phonePanel('phone-rules',phoneHeading(g.title,'Правила · '+g.page+' / '+g.total,'badge05')+
    (boss?btn('rule-next',g.page===g.total?'Начать катастрофу →':'Дальше →','gold wide phone-primary')+btn('rule-skip','Пропустить правила','wide')+btn('host',art('sys11')+'Ведущий','wide hostMenu'):'<p class="phone-hint">Смотрите общий экран. Продолжает ведущий.</p>')+
    '<p>'+esc(g.lead)+'</p><div class="phone-rule-list">'+g.items.map(x=>'<div class="phone-rule-item">'+art(x.icon)+'<div><b>'+esc(x.title)+'</b><p>'+esc(x.text)+'</p></div></div>').join('')+'</div>');
}
function phoneStage() {
  const a=v.activeId,r=v.result,e=r?.eliminatedId,ids=ph==='defense'?r.tiedIds:v.candidates;
  switch(ph){
    case 'intro':
      if(v.introBeat==='catastrophe') return phonePanel('phone-catastrophe', '<img class="phone-cat-image" src="'+(+sc.id-1)+'.webp" alt="">'+phoneTag('Экстренное сообщение','sys03')+art('logo'+sc.id,'phone-wordmark',sc.title)+'<p>'+esc(sc.description)+'</p>');
      if(v.introBeat==='shelter') return phonePanel('phone-shelter',phoneHeading('Бункер № '+sc.id,'Укрытие обнаружено','badge11')+shelter());
      return phonePanel('phone-briefing',phoneHeading('Мест всего '+v.capacity,'Задача группы','prop07')+'<p>В первом раунде раскрой профессию. Затем каждый круг выбирай по одной карте и убеждай группу оставить тебя в бункере.</p><div class="phone-schedule">'+v.schedule.map((n,i)=>'<div><small>Раунд '+(i+1)+'</small><b>'+n+'</b></div>').join('')+'</div><p class="phone-muted">Число изгнаний в каждом раунде.</p>'+btn('hand',art('prop04')+'Изучить свои карты','wide'));
    case 'round': return phonePanel('phone-round-intro',phoneHeading('Раунд '+num(v.round),'Брифинг убежища','prop10')+sheet(v.discoveries.at(-1))+phoneTag(v.hasVote?'Изгнаний в раунде '+v.schedule[v.round-1]:'Без изгнаний'));
    case 'reveal': {
      const mine=v.mine===a, speaking=v.speakerStage==='speaking', c=v.lastRevealed?.card;
      let body='<div class="phone-turn-person">'+avatar(a)+'<div>'+phoneTag(mine?'Твой ход':nameOf(a),'sys03')+'<b>'+(!speaking?'Выбор карты':mine?'Твоя речь':'Выступление')+'</b>'+phoneOffline(a)+'</div></div>';
      if(speaking && c) body+='<div class="phone-revealed-card">'+icon(c)+'<div>'+phoneTag(esc(c.title))+'<h2>'+esc(c.text)+'</h2></div></div>';
      else if(speaking)body+='<p>Все карты открыты. Можно аргументировать свою кандидатуру.</p>';
      else body+='<p>'+ (me?.canReveal?(v.round===1?'Открой профессию группе.':'Выбери одну закрытую карту для группы.'):'Ждём, пока участник выберет карту.')+'</p>';
      body+='<div id="emoji" aria-hidden="true"></div>';
      if(me?.canDone) body+=btn('done',art('sys15')+'Завершить речь','wide gold phone-primary');
      else if(me&&speaking)body+='<div class="phone-reaction-label">Реакция на выступление</div><div class="emotes">'+join(rx.map(x=>btn('react:'+x,reaction(x))))+'</div>';
      if(me?.canReveal){const legal=me.cards.filter(c=>!c.revealed&&(v.round!==1||c.categoryId==='profession'));body+='<div class="phone-card-list">'+join(legal.map(c=>phoneCard(c,true)))+'</div>';}
      return phonePanel('phone-turn',body);
    }
    case 'discussion': {
      const readyMe=ready(v.mine); const count=v.submitted; const n=v.eligible;
      return phonePanel('phone-discuss-actions',phoneHeading('Обсуждение',v.hasVote?'Голосование '+v.ballot+' из '+v.schedule[v.round-1]:'Без голосования','prop04')+'<p>'+ (readyMe?'Ты готов. Можно отменить готовность, пока группа обсуждает.':'Обсудите открытые карты. Времени на разговор не ограничено.')+'</p><div class="phone-progress" role="progressbar" aria-label="Готовность к продолжению" aria-valuenow="'+count+'" aria-valuemin="0" aria-valuemax="'+n+'"><span style="width:'+100*count/Math.max(1,n)+'%"></span></div>'+(me?.canReady?btn('ready',readyMe?'Отменить готовность':v.hasVote?'Готов голосовать':'Готов продолжать','wide '+(!readyMe?'gold phone-primary':'')):'')+(v.lastAbility?.round===v.round?'<p class="phone-notice">'+nameOf(v.lastAbility.playerId)+' • '+esc(v.lastAbility.title)+'</p>':'')+(me?.ability?.canUse?btn('hand',trait(7)+'Спецкарта • '+esc(me.ability.title),'wide power'):'')+(me&&v.round===1?btn('impression',me.firstPick?'Доверяю • '+nameOf(me.firstPick):'Кому доверяешь?','wide'):''))+phoneSummary();
    }
    case 'defense':
    case 'vote':
    case 'runoff': {
      const defense=ph==='defense', titleText=defense?'Ничья':ph==='runoff'?'Повторный выбор':'Кого изгнать?';
      let hint=defense?'У кандидатов есть последнее слово.':v.paused?'Голосование на паузе.':me?.voteTargetId?'Голос принят. Ждём остальных.':me?.canVote?'Выбери одного участника. Остальные не узнают твой выбор до общего результата.':'Лагерь наблюдает за голосованием.';
      const list=me?.canVote?ids.filter(id=>id!==v.mine).map(id=>phoneRosterRow({id},btn('vote:'+id,art('w01')+'Изгнать','danger'))):ids.map(id=>phoneRosterRow({id},'<span class="phone-roster-status">'+(defense?(r.counts[id]??0)+' гол.':(ps.find(p=>p.id===id)?.ready?'✓':''))+'</span>'));
      return phonePanel('phone-vote',phoneHeading(titleText,defense?'Последнее слово':'Тайный бюллетень',defense?'badge10':'prop01')+'<p class="'+(me?.voteTargetId?'receipt':'phone-hint')+'">'+hint+'</p><div class="phone-person-list">'+join(list)+'</div>'+(me?.canVote?btn('list',art('sys06')+'Сравнить открытые характеристики','wide'):''));
    }
    case 'elimination': return phonePanel('phone-elimination','<div class="phone-turn-person">'+avatar(e)+'<div>'+phoneTag(r.method==='draw'?'Решил жребий':'Решение группы')+'<h2>'+nameOf(e)+'</h2><p>Уходит на поверхность.</p></div></div>'+art('stamp01','phone-verdict')+phoneTag('Бюллетеней '+r.ballots+(r.weightBonus?.applied?' · Вес '+Object.values(r.counts).reduce((a,b)=>a+b,0):''))+'<div class="phone-result-list">'+Object.entries(r.counts).sort((a,b)=>b[1]-a[1]).map(([id,n])=>phoneRosterRow({id},'<strong>'+n+'</strong>')).join('')+'</div>');
    case 'threat': return phonePanel('phone-threat',phoneHeading('Последний совет','Испытание группы','alarm_siren_red_caged')+'<p>'+esc(sc.finalChallenge)+'</p>'+(me?.advice?'<p class="receipt">Совет отправлен. Ждём остальных.</p>':'')+(me?.canAdvise?'<textarea aria-label="Совет группе" maxlength="240" placeholder="Как поступить группе?">'+esc(draft)+'</textarea>'+btn('advice','Отправить совет','gold wide phone-primary'):''));
    case 'final': {
      const inside=ps.filter(p=>p.alive),outside=ps.filter(p=>!p.alive);
      return phonePanel('phone-final',phoneHeading(me?.alive?'Ты в бункере':'Ты на поверхности','Итоги партии','badge12')+phoneTag('Остались в бункере · '+inside.length)+'<div class="phone-person-list">'+inside.map(p=>phoneRosterRow(p,'<span class="phone-roster-status">✓ Внутри</span>')).join('')+'</div>'+phoneTag('На поверхности · '+outside.length)+'<div class="phone-person-list">'+outside.map(p=>phoneRosterRow(p,'<span class="phone-roster-status">Снаружи</span>')).join('')+'</div>'+(v.goalResults.length?phoneTag('Личные цели')+join(v.goalResults.map(phoneGoalOutcome)):'')+honours()+(v.highlights.length?phoneTag('Советы группы')+join(v.highlights.map(h=>'<article class="phone-goal-result">'+phoneTag(nameOf(h.playerId)+' · '+h.applause+' реакций')+'<p>'+esc(v.advice[h.playerId]||'—')+'</p></article>')):'') );
    }
    default: return stage();
  }
}

// The scene cue is not retriggered by presence polls or other players' taps.
let phoneMotionKey;
function phoneSceneMotion() {
  if(v.tv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const key=[ph,v.introBeat,v.round,v.activeId,v.speakerStage,v.result?.eliminatedId].join('|');
  if(key===phoneMotionKey)return;
  const old=phoneMotionKey;phoneMotionKey=key;
  if(!old)return;
  const el=document.querySelector('.phone-revealed-card, .phone-turn, .phone-elimination, .phone-catastrophe, .phone-shelter, .phone-round-intro, .phone-vote, .phone-final');
  if(el&&!document.activeElement?.matches('input,textarea,select')) el.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'ease-out'});
}
