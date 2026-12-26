const e=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const keyNames={job:'Профессия',skill:'Подготовка',trait:'Характер',tool:'Инвентарь',mission:'Опыт'};
const phases={brief:['ПРИЁМ КАНДИДАТОВ','Начинается отбор'],reveal:['ЛИЧНОЕ ДЕЛО','Раскройте одну карту'],event:['СРОЧНОЕ СООБЩЕНИЕ','Новый инцидент'],planning:['РЕЗЕРВЫ СТАНЦИИ','Распределите ресурсы'],discussion:['СОВЕТ СТАНЦИИ','Необходимо договориться'],argument:['ЗАЩИТА КАНДИДАТОВ','Последнее слово'],'ballot-brief':['ЗАЩИТА КАНДИДАТОВ','Кого оставим за дверью?'],vote:['ТАЙНЫЙ ОТБОР','Кого вывести из отбора?'],review:['ПРОТОКОЛ ОТБОРА','Решение принято'],'final-task':['КОНТРОЛЬНАЯ ПРОВЕРКА','Последняя задача'],final:['ИТОГ ЭКСПЕДИЦИИ','Станция закрыта']};
const names={brief:'Начать отбор',event:'Распределить ресурсы',discussion:'Открыть защиту','ballot-brief':'Начать голосование',review:'Продолжить'};
const readyPhases=new Set(Object.keys(names));
const label=(s,id)=>s.players.find(p=>p.id===id)?.name??'Игрок';
const count=s=>s.players.filter(p=>p.alive).length;
const heading=s=>phases[s.phase]??['СТАНЦИЯ','Подождите'];
const short=(str,max=180)=>String(str??'').slice(0,max);
const timer=(s,ctx)=>s.deadline===null?'':`<div class="sh-clock" aria-label="Осталось секунд"><span>ВРЕМЯ</span><strong data-shelter-clock>${Math.max(0,Math.ceil((s.deadline-(ctx?.now??Date.now()))/1000))}</strong></div>`;
const screenHeading=s=>`<div class="sh-title"><span class="sh-section-label">${heading(s)[0]}</span><h1>${e(heading(s)[1])}</h1></div>`;
const seatStatus=s=>`<div class="sh-seat-stat"><strong>${s.capacity}</strong><span>мест в<br>убежище</span></div>`;
const bar=(available,needed)=>`<div class="sh-meter" aria-hidden="true">${Array.from({length:Math.max(needed,available)},(_,i)=>`<i class="${i<available?'sh-full':''} ${i>=needed?'sh-extra':''}"></i>`).join('')}</div>`;
function ledger(s,final=false){
 const l=s.ledger;
 return `<aside class="sh-ledger"><div class="sh-panel-label">РЕСУРСЫ СТАНЦИИ <span>${final?'ИТОГ':'РАСЧЁТ'}</span></div>${Object.keys(s.domains).map(k=>{
  const prepared=final?s.result?.supply[k]??0:l.prepared[k],potential=final?0:l.revealedPotential[k],need=final?s.result?.needed[k]??0:l.needed[k];
  return `<section class="sh-resource sh-resource-${k}"><div><strong>${e(s.domains[k])}</strong><b>${prepared+potential}<small> / ${need}</small></b></div>${bar(prepared+potential,need)}${final?'':`<small>Запас ${prepared} · известно навыков ${potential}</small>`}</section>`;
 }).join('')}${final?'':`<p class="sh-quiet">Нераскрытые профессии уточнят итог. Известные навыки отражены предварительно.</p>`}</aside>`;
}
const header=(s,ctx)=>`<header class="sh-header"><div class="sh-brand"><span class="sh-mark" aria-hidden="true"></span><span>УБЕЖИЩЕ<small>ПРОТОКОЛ ВЫЖИВАНИЯ</small></span></div><div class="sh-round">ОТБОР <b>${Math.min(s.round,s.totalRounds)} / ${s.totalRounds}</b></div>${timer(s,ctx)}</header>`;
function playerStrip(s){return `<footer class="sh-crews" aria-label="Кандидаты">${s.players.map((p,i)=>`<article class="sh-person ${p.alive?'':'sh-excluded'}"><span class="sh-id">${String(i+1).padStart(2,'0')}</span><div><b title="${e(p.name)}">${e(p.name)}</b><small>${p.alive?'КАНДИДАТ':'НАРУЖНЫЙ ПОСТ'}</small></div><strong title="Личные очки">${p.points}</strong></article>`).join('')}</footer>`;}
const status=(n,d,text)=>`<div class="sh-progress"><strong>${n}<small>/${d}</small></strong><p>${e(text)}</p></div>`;
const options=s=>`<div class="sh-tv-options">${s.drill?.a.map((a,i)=>`<div><span>${String.fromCharCode(65+i)}</span><b>${e(a)}</b></div>`).join('')??''}</div>`;
function dossiers(s,{args=false,votes=false}={}){
 return `<section class="sh-dossiers">${s.players.filter(p=>p.alive||(votes&&p.id===s.result.removed)).map(p=>`<article class="sh-dossier ${votes&&p.id===s.result.removed?'sh-removed':''}"><div class="sh-dossier-head"><span class="sh-id">${String(s.players.indexOf(p)+1).padStart(2,'0')}</span><b>${e(p.name)}</b>${votes?`<strong>${s.result.votes[p.id]??0} <small>гол.</small></strong>`:''}</div>${args?`<p>${e(short(p.argument)||'Аргумент не подан')}</p>`:`<div class="sh-revealed">${p.revealed.map(c=>`<span>${e(c.label)}</span>`).join('')||'<span>Секретные данные</span>'}</div>`}</article>`).join('')}</section>`;
}
export function tv(s,ctx={}){
 let main='',side=ledger(s),footer=playerStrip(s);
 switch(s.phase){
 case 'brief':main=`<div class="sh-brief"><div class="sh-section-label">СИГНАЛ БЕДСТВИЯ / ${s.players.length} КАНДИДАТОВ</div><h1>${e(s.disaster.title)}</h1><p class="sh-lead">${e(s.disaster.story)}</p>${seatStatus(s)}<p class="sh-caption">Мест меньше, чем гостей. Раскройте необходимые навыки и выберите, кто войдёт на станцию.</p></div>`;break;
 case 'reveal':main=`<div class="sh-hero-text">${screenHeading(s)}<p class="sh-lead">Личное дело на вашем телефоне. Остальные увидят только выбранную карту.</p>${status(s.progress.reveal,count(s),'кандидатов раскрыли данные')}</div>`;break;
 case 'event':main=`<div class="sh-alert"><div class="sh-section-label">АВАРИЙНОЕ СООБЩЕНИЕ / ${s.round}</div><h1>${e(s.event.title)}</h1><p class="sh-lead">${e(s.event.text)}</p><div class="sh-event-domain">ПОВЫШЕННАЯ ПОТРЕБНОСТЬ <b>${e(s.domains[s.event.domain])}</b></div></div>`;break;
 case 'planning':main=`<div class="sh-planning">${screenHeading(s)}<h2>${e(s.drill.q)}</h2>${options(s)}<p class="sh-caption">Все отвечают на задачу. Кандидаты дополнительно выбирают ресурс для подготовки.</p></div>`;side=`<div class="sh-side-stack">${ledger(s)}${status(s.progress.planning,count(s),'планов принято')}${status(s.progress.drill,s.players.length,'проверок завершено')}</div>`;break;
 case 'discussion':main=`<div class="sh-wide-stage">${screenHeading(s)}<p class="sh-caption">Изучите открытые данные. Заполнение всех мест ещё не гарантирует выживание.</p>${dossiers(s)}</div>`;break;
 case 'argument':main=`<div class="sh-hero-text">${screenHeading(s)}<p class="sh-lead">Убедите остальных, почему именно ваш персонаж нужен станции. До 180 символов.</p>${status(s.progress.argument,count(s),'аргументов записано')}</div>`;break;
 case 'ballot-brief':case 'vote':
  main=`<div class="sh-wide-stage">${screenHeading(s)}<p class="sh-caption">${s.phase==='vote'?'Голосование на телефонах. За себя голосовать нельзя.':'Защита закончена. Прочитайте аргументы и обсудите выбор.'}</p>${dossiers(s,{args:true})}</div>`;
  if(s.phase==='vote')side=`<div class="sh-side-stack">${ledger(s)}${status(s.progress.vote,count(s),'голосов принято')}</div>`;break;
 case 'review':main=`<div class="sh-wide-stage"><div class="sh-section-label">ПРОТОКОЛ ОТБОРА</div><h1 class="sh-name-heading">${e(label(s,s.result.removed))}</h1><p class="sh-lead">Переходит на наружный пост</p><p class="sh-caption">${e(s.result.tieReason??'Выбор сделан тайным голосованием.')}</p>${dossiers(s,{votes:true})}<p class="sh-check-result">Проверку прошли: <b>${s.result.drillCorrect.length} / ${s.players.length}</b></p></div>`;break;
 case 'final-task':main=`<div class="sh-planning">${screenHeading(s)}<h2>${e(s.drill.q)}</h2>${options(s)}${status(s.progress.final,s.players.length,'ответов на финальную задачу')}</div>`;break;
 case 'final':{const r=s.result;main=`<div class="sh-finale"><div class="sh-section-label">ИТОГ ЭКСПЕДИЦИИ</div><h1 class="${r.teamWin?'sh-win':'sh-loss'}">${r.teamWin?'СТАНЦИЯ ВЫСТОЯЛА':'СТАНЦИЯ НЕ ВЫСТОЯЛА'}</h1><p class="sh-caption">${r.teamWin?'Команда закрыла все нормы ресурсов.':'Не хватает: '+r.gaps.map(k=>s.domains[k]).join(', ')}</p><div class="sh-winner"><span>ЛИЧНЫЙ ПОБЕДИТЕЛЬ</span><strong>${e(label(s,r.winner))}</strong><small>${r.ranking[0].points} оч. ${r.individualTie?'· тай-брейк':''}</small></div><div class="sh-final-crew">Внутри: <b>${r.crew.map(id=>e(label(s,id))).join(' · ')}</b></div></div>`;side=ledger(s,true);break;}
 }
 return `<section class="game-shelter sh-tv ${s.players.length>=7?'sh-many':''} sh-phase-${e(s.phase)}">${header(s,ctx)}<div class="sh-scene"><main class="sh-main" data-phase="${e(s.phase)}">${main}</main>${side}</div>${footer}</section>`;
}
const done=(txt='Записано. Ждём остальных.')=>`<div class="sh-done" role="status"><span>ПРИНЯТО</span><strong>${e(txt)}</strong></div>`;
const prompt=(title,desc='')=>`<div class="sh-phone-title"><h1>${e(title)}</h1>${desc?`<p>${e(desc)}</p>`:''}</div>`;
const button=(act,prop,value,txt,detail='')=>`<button type="button" class="sh-option" data-sh-action="${e(act)}" data-sh-key="${e(prop)}" data-sh-val="${e(value)}"><b>${e(txt)}</b>${detail?`<small>${e(detail)}</small>`:''}<span aria-hidden="true">›</span></button>`;
const hostAction=s=>s.you.host&&readyPhases.has(s.phase)?`<div class="sh-host"><small>ПУЛЬТ ВЕДУЩЕГО</small><button type="button" class="sh-primary" data-sh-action="advance">${e(s.phase==='review'&&count(s)<=s.capacity?'Перейти к финалу':names[s.phase])} <span aria-hidden="true">›</span></button></div>`:'';
const observer=s=>`<div class="sh-observer"><b>Наружный пост</b><p>Вы не участвуете в отборе, но продолжаете набирать личные очки.</p></div>`;
const drill=(s,final=false)=>`<section class="sh-form-section"><h2>${final?'Последняя задача':'Личная задача · +2 оч.'}</h2><p>${e(s.drill.q)}</p><div class="sh-phone-options">${s.drill.a.map((a,i)=>button(final?'final-answer':'drill','value',i,a)).join('')}</div></section>`;
const drafts=new Map();
const draftKey=s=>s.you.id+':'+s.phaseId;
export function phone(s,ctx={}){
 if(!s.you)return '<section class="game-shelter sh-phone"><h1>Подключение к станции</h1></section>';
 const y=s.you,person=s.players.find(p=>p.id===y.id);let content='';
 switch(s.phase){
 case 'brief':content=prompt(s.disaster.title,s.disaster.story)+`<div class="sh-phone-rule"><strong>${s.capacity} места</strong><p>Профили вымышлены. Раскрывайте по одной карте, делайте выбор, аргументируйте и голосуйте. Убежище должно собрать нужные ресурсы.</p><p>Личные задачи доступны всем, даже после выхода из отбора.</p></div>`;break;
 case 'reveal':content=prompt('Ваше личное дело','Данные видны только вам. Откройте одну карточку остальным.')+(!y.alive?observer(s):y.revealed?done('Карта выбрана.'):`<div class="sh-secret-grid">${y.available.map(c=>`<button type="button" class="sh-secret" data-sh-action="reveal" data-sh-key="card" data-sh-val="${e(c.id)}"><span>${e(keyNames[c.id]??'ДАННЫЕ')}</span><b>${e(c.label)}</b><small>${e(c.detail)}</small><em>РАСКРЫТЬ ›</em></button>`).join('')}</div>`);break;
 case 'event':content=prompt(s.event.title,s.event.text)+`<div class="sh-phone-rule"><small>ТРЕБУЕТСЯ РЕСУРС</small><strong>${e(s.domains[s.event.domain])}</strong></div>`+(!y.alive?observer(s):'');break;
 case 'planning':content=prompt('Ресурсы станции',y.alive?'Два независимых действия: план экипажа и личная задача.':'Ответьте на личную задачу.')+(!y.alive?observer(s):y.planned?done('План ресурсов принят.'):`<section class="sh-form-section"><h2>План экипажа</h2><p>Подготовьте один из ресурсов.</p><div class="sh-phone-options">${Object.entries(s.domains).map(([k,v])=>button('plan','domain',k,v,k===s.event.domain?'Инцидент повышает потребность':'' )).join('')}</div></section>`)+(y.drilled?done('Ответ на задачу принят.'):drill(s));break;
 case 'discussion':content=prompt('Совет станции','Посмотрите на телевизор. Обсудите открытые карточки и необходимые ресурсы.')+(!y.alive?observer(s):'');break;
 case 'argument':content=prompt('Ваш аргумент','Объясните, почему персонаж должен остаться.')+(!y.alive?observer(s):y.argued?done('Аргумент принят.'):`<form data-sh-form><label for="sh-argument">До 180 символов</label><textarea id="sh-argument" maxlength="180" required placeholder="Мой персонаж полезен, потому что…">${e(drafts.get(draftKey(s))??'')}</textarea><button type="submit" class="sh-primary">Отправить аргумент</button></form>`);break;
 case 'ballot-brief':content=prompt('Выслушайте остальных','Обсудите открытые аргументы. К тайному голосованию перейдёт ведущий.')+(!y.alive?observer(s):'')+`<div class="sh-argument-list">${s.players.filter(p=>p.alive).map(p=>`<article><b>${e(p.name)}</b><p>${e(p.argument??'Аргумент не подан')}</p></article>`).join('')}</div>`;break;
 case 'vote':content=prompt('Кого вывести из отбора?','Выберите одного кандидата. Изменить голос после отправки нельзя.')+(!y.alive?observer(s):y.voted?done('Голос принят.'):`<div class="sh-phone-options">${s.players.filter(p=>p.alive&&p.id!==y.id).map(p=>button('vote','target',p.id,p.name,[p.revealed.map(c=>c.label).join(' · '),p.argument].filter(Boolean).join(' / '))).join('')}</div>`);break;
 case 'review':content=prompt(label(s,s.result.removed),'Переходит на наружный пост')+`<div class="sh-phone-rule"><b>${s.result.drillCorrect.includes(y.id)?'За личную задачу: +2 оч.':'Личная задача: 0 оч.'}</b><p>Всего: ${person?.points??0} оч.</p></div>`+(!y.alive?observer(s):'');break;
 case 'final-task':content=prompt('Последняя задача','Верный ответ приносит +3 личных очка. Участвуют все.')+(y.finalAnswered?done('Финальный ответ принят.'):drill(s,true));break;
 case 'final':content=prompt(s.result.teamWin?'Станция выстояла':'Станция не выстояла',y.id===s.result.winner?'Вы — личный победитель!':'Личный победитель: '+label(s,s.result.winner))+`<div class="sh-phone-rule"><strong>${person?.points??0} оч.</strong><p>Внутри убежища: ${s.result.crew.map(id=>e(label(s,id))).join(', ')}</p></div>`;break;
 }
 return `<section class="game-shelter sh-phone sh-phase-${e(s.phase)}">${header(s,ctx)}<div class="sh-phone-user"><span>${e(person?.name??'Игрок')}</span><b>${y.alive?'КАНДИДАТ':'НАРУЖНЫЙ ПОСТ'} · ${person?.points??0} ОЧ.</b></div><div class="sh-phone-content">${content}</div><p data-sh-error class="sh-error" role="alert" hidden></p>${hostAction(s)}</section>`;
}
export function bind(root,s,send){
 const section=root.matches?.('.game-shelter')?root:root.querySelector('.game-shelter');if(!section)return;
 if(section._shelterBind)section._shelterBind.abort();const abort=new AbortController();section._shelterBind=abort;const opt={signal:abort.signal};
 const clock=section.querySelector('[data-shelter-clock]');
 if(clock){const started=performance.now(),initial=Number(clock.textContent)||0;
  const interval=setInterval(()=>{if(!section.isConnected){clearInterval(interval);return;}clock.textContent=String(Math.max(0,initial-Math.floor((performance.now()-started)/1000)));},250);
  abort.signal.addEventListener('abort',()=>clearInterval(interval),{once:true});
 }
 let busy=false;
 const run=async(action,payload)=>{
  if(busy)return;busy=true;const buttons=[...section.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
  try{await send(action,payload);if(action==='argument'&&s.you)drafts.delete(draftKey(s));}
  catch(err){const box=section.querySelector('[data-sh-error]');if(box){box.textContent=err?.message??'Не удалось отправить. Повторите.';box.hidden=false;}}
  finally {busy=false;buttons.forEach(b=>b.disabled=false);}
 };
 section.addEventListener('click',ev=>{
  const b=ev.target.closest('button[data-sh-action]');if(!b||!section.contains(b))return;
  const key=b.dataset.shKey,val=b.dataset.shVal,payload=key?{[key]:key==='value'?Number(val):val}:{};
  void run(b.dataset.shAction,payload);
 },opt);
 section.addEventListener('input',ev=>{if(ev.target.id==='sh-argument'&&s.you)drafts.set(draftKey(s),ev.target.value.slice(0,180));},opt);
 section.addEventListener('submit',ev=>{if(!ev.target.matches('[data-sh-form]'))return;ev.preventDefault();const text=ev.target.querySelector('textarea').value.trim();if(text)void run('argument',{text});},opt);
}
