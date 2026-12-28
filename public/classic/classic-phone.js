const root=document.querySelector("#classic-phone");
const ALPHABET="АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";
const GAMES={board:{name:"Своя игра",eyebrow:"Выбрать вопрос"},word:{name:"Поле слов",eyebrow:"Назвать букву"},popular:{name:"Сто ответов",eyebrow:"Назвать ответ"},closest:{name:"Ближе всех",eyebrow:"Угадать число"},quiz:{name:"Большой квиз",eyebrow:"Выбрать вариант"}};
const avatarIds=kind=>Array.from({length:10},(_,i)=>kind+"-"+String(i+1).padStart(2,"0"));
const esc=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
let avatarManifest=null;
let boardClockOffset=0;
let code=new URLSearchParams(location.search).get("room")?.toUpperCase()||"",token="",state=null,renderKey="",polling=false,busy=false,connected=true,message="",lastInput=null;
const storageKey=()=> "rubox-classic-player-"+code;
function loadToken(){try{token=localStorage.getItem(storageKey())||""}catch{token=""}}
function setToken(next){token=next||"";try{if(token)localStorage.setItem(storageKey(),token);else localStorage.removeItem(storageKey())}catch{}}
function saveInput(kind,value,epoch){lastInput={kind,value,epoch};try{localStorage.setItem(storageKey()+"-last",JSON.stringify(lastInput))}catch{}}
function loadInput(){try{lastInput=JSON.parse(localStorage.getItem(storageKey()+"-last")||"null")}catch{lastInput=null}}
loadToken();loadInput();
const headers=()=>({"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})});
async function request(path,data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6500);
 try{
  const r=await fetch(path,{headers:headers(),cache:"no-store",signal:controller.signal,...(data?{method:"POST",body:JSON.stringify(data)}:{})});
  const v=await r.json();if(!r.ok)throw Object.assign(Error(v.error||"Ошибка подключения."),{status:r.status});return v
 }catch(e){if(e.name==="AbortError")throw Error("Связь прервалась. Проверяем, записалось ли действие…");throw e}finally{clearTimeout(timeout)}
}
function own(){return state?.me}
function player(id){return state?.players.find(p=>p.id===id)}
function lock(kind){return state?.locked?.includes(kind)}
function readyCount(kind){const which=kind==="closest"?"numeric":"quiz";const ids=kind==="closest"?state?.snapshot.numericSubmitted:state?.snapshot.quizSubmitted;return state?.progress?.[which]??ids?.length??0}
function avatarInfo(id,kind){
 const n=avatarIds(kind).indexOf(id);if(n<0)return null;
 const item=avatarManifest?.games?.[kind]?.find?.(a=>a?.id===id);
 return {id,label:typeof item?.label==="string"?item.label:"Персонаж "+(n+1),src:"/classic/art-stage/avatars/"+kind+"/"+String(n+1).padStart(2,"0")+".webp",number:n+1}
}
function avatarImage(id,kind,css="avatar-image"){
 const a=avatarInfo(id,kind);return a?`<span class="${css}"><span class="avatar-fallback" aria-hidden="true">${a.number}</span><img src="${esc(a.src)}" alt="" loading="eager" aria-hidden="true"></span>`:""
}
function picker(s,selected="",prejoin=false){
 const kind=s?.kind;if(!GAMES[kind]||s.phase!=="lobby")return "";
 const taken=new Set(s.players.filter(p=>!s.me||p.id!==s.me.id).map(p=>p.avatarId));
 const ids=avatarIds(kind);if(!ids.includes(selected)||taken.has(selected))selected=s.me?.avatarId||ids.find(id=>!taken.has(id))||"";
 return `<fieldset class="avatar-picker"><legend>Выберите своего персонажа</legend><div class="avatar-grid">${ids.map(id=>{const a=avatarInfo(id,kind),disabled=taken.has(id)||busy||s.hostActionsPending,chosen=selected===id;
  return prejoin?`<label class="avatar-choice ${disabled?"taken":""}"><input type="radio" name="avatarId" value="${id}" ${chosen?"checked":""} ${disabled?"disabled":""} aria-label="${esc(a.label)}${disabled?", занят":""}">${avatarImage(id,kind)}<span class="avatar-label">${esc(a.label)}</span></label>`:`<button type="button" class="avatar-choice ${chosen?"selected":""}" data-avatar="${id}" aria-pressed="${chosen}" aria-label="${esc(a.label)}${disabled?", занят":""}" ${disabled?"disabled":""}>${avatarImage(id,kind)}<span class="avatar-label">${esc(a.label)}</span></button>`
 }).join("")}</div></fieldset>`
}
fetch("/classic/art-stage/avatars/manifest.json",{cache:"no-cache"}).then(r=>r.ok?r.json():null).then(m=>{if(m){avatarManifest=m;if(!state?.me&&state?.phase==="lobby"||state?.phase==="lobby")render(true)}}).catch(()=>{});
function status(){const el=root.querySelector("[data-network]");if(el){el.textContent=connected?busy?"Записываем…":"На связи":"Переподключаемся…";el.classList.toggle("offline",!connected)}const err=root.querySelector("[role=alert]");if(err)err.textContent=message}
function setMessage(v=""){message=v;status()}
function button(kind,label,attrs="",cls="primary"){return `<button type="button" class="${cls}" data-kind="${kind}" ${attrs}>${esc(label)}</button>`}
const blocked=()=>"";
function waiting(label,sub="Смотрите на телевизор.",receipt=""){return `<div class="waiting"><span class="wait-mark" aria-hidden="true"></span><strong>${esc(label)}</strong><small>${esc(sub)}</small>${receipt?`<p class="receipt">${esc(receipt)}</p>`:""}</div>`}
function receipt(kind,format=v=>String(v)){return lastInput?.epoch===state?.epoch&&lastInput?.kind===kind?format(lastInput.value):""}
function resultText(s){return s.result?`<p class="result">${esc(s.result)}</p>`:""}
function join(){
 const draftName=root.querySelector('form[data-form=join] input[name=name]')?.value||"",draftCode=root.querySelector('form[data-form=join] input[name=code]')?.value||code,draftAvatar=root.querySelector('input[name=avatarId]:checked')?.value||"";document.body.dataset.game=state?.kind||"join";root.innerHTML=`<section class="frame"><div class="wordmark">RuBox<span>.</span></div><div class="join-art"><img alt="" src="/assets/shursh.webp" width="100" height="100"></div><p class="kicker">Личный пульт</p><h1>В игре!</h1><p class="sub">Введите код комнаты с телевизора и своё имя.</p><form data-form="join"><label>Код комнаты<input name="code" value="${esc(draftCode)}" minlength="6" maxlength="6" pattern="[0-9A-Fa-f]{6}" inputmode="text" autocapitalize="characters" autocomplete="off" required placeholder="123ABC"></label><label>Ваше имя<input name="name" maxlength="24" autocomplete="nickname" required placeholder="Как вас зовут?" value="${esc(draftName)}"></label>${picker(state,draftAvatar,true)}<button class="primary" type="submit"${blocked()}>Войти в игру</button></form><p data-network class="connection"></p><p role="alert" class="error"></p></section>`;status()
}
function heading(s,game){
 const p=player(s.me.id),number=s.snapshot.roundIndex||0;
 return `<header class="phone-head"><span class="mini-brand">RuBox<span>.</span></span><span class="game-name">${esc(game.name)}</span><span class="player-identity">${avatarImage(s.me.avatarId,s.kind,"mini-avatar")}${s.kind==="board"?`<span class="phone-seat-number" aria-label="Место ${s.players.findIndex(x=>x.id===s.me.id)+1}">${String(s.players.findIndex(x=>x.id===s.me.id)+1).padStart(2,"0")}</span>`:""}<span class="player-name">${esc(s.me.name)}</span></span></header><div class="status-line"><span data-network class="connection"></span><span class="score-pill"><b>${esc(p?.score??0)}</b> очков</span></div><div class="stage-head"><span class="kicker">${s.phase==="lobby"?"Комната "+esc(s.code):s.phase==="final"?"Финал":s.phase==="revealed"?"Результат":s.phase==="intro"?"Правила":s.kind==="board"&&s.phase==="prompt"?(s.snapshot.boardState?({"transfer":"Кот в мешке","cat-open":"Кот в мешке","bid":"Аукцион","auction-resolve":"Аукцион","retry":"Перехват","read":"Слушаем вопрос","buzz":"Ответить первым","answer":"Ответ игрока","final-bid":"Финальная ставка","final-read":"Финальный вопрос","final-answer":"Финальный ответ"}[s.snapshot.boardState.stage]||"Своя игра"):(s.snapshot.buzzPlayer?"Ответ игрока":"Ответить первым")):number?"Раунд "+number+(s.snapshot.rounds?" / "+s.snapshot.rounds:""):game.eyebrow}</span>${s.phase==="lobby"?`<img class="mini-host" src="/classic/hosts/${s.kind}-idle.webp" alt="">`:""}</div>`
}
function lobby(s){
 return `<h1>${esc(GAMES[s.kind].name)}</h1><p class="sub">${s.me.host?"Вы ведущий комнаты. Начните игру, когда все подключатся.":"Ожидаем начало на телевизоре."}</p><p class="ready-line"><b>${s.players.length}</b> / ${s.maxPlayers} игроков</p><div class="roster">${s.players.map(p=>`<div>${avatarImage(p.avatarId,s.kind,"roster-avatar")}<span class="online-dot ${p.ready?"":"gone"}"></span><b>${esc(p.name)}</b>${p.id===s.me.id?'<small>Вы</small>':""}${p.host?'<small>Ведущий</small>':""}</div>`).join("")}</div>${picker(s,s.me.avatarId)}${s.me.host?button("start",s.hostActionsPending?"Запускаем…":s.players.length>=s.minPlayers?"Начать игру":"Нужно ещё "+(s.minPlayers-s.players.length),s.players.length<s.minPlayers||s.hostActionsPending?"disabled":blocked()):waiting("Скоро начнём")}`
}
function intro(s){return `<h1>${esc(GAMES[s.kind].name)}</h1><p class="sub">Ведущий объясняет правила на телевизоре.</p>${waiting("Слушаем ведущего")}`}
function question(s){return s.question?`<h2 class="question">${esc(s.question)}</h2>`:""}
function boardBuzzer(state,label,active){return `<button type="button" class="physical-buzzer" data-kind="board-buzz" ${active?"":"disabled"}><img src="/classic/art-stage/board-v2/buzzer/${state}.webp" alt=""><span>${esc(label)}</span></button>`}
function boardClock(s){return s.deadline?`<p class="round-clock" data-board-clock="${s.deadline}">Выберите действие</p>`:""}
function boardLive(s){
 const b=s.boardState,me=own(),active=b.chooser===me.id,score=player(me.id)?.score||0,clock=boardClock(b),name=i=>esc(player(i)?.name||"Игрок"),pending=state.actionsPending;
 if(b.stage==="select")return `<h1>${active?"Ваш ход":name(b.chooser)+" выбирает"}</h1>${clock}<div class="board-picks">${s.board.map((c,ci)=>`<section><b>${esc(c.name)}</b><div>${c.questions.map((q,qi)=>`<button type="button" class="tile" data-kind="board-select" data-category="${ci}" data-question="${qi}" ${!active||q.used||pending?"disabled":""}>${q.used?"—":q.points}</button>`).join("")}</div></section>`).join("")}</div>`;
 if(b.stage==="transfer")return `<h1>Кот в мешке!</h1>${clock}${active&&!pending?`<p class="sub">Передайте скрытый вопрос другому игроку.</p><div class="board-targets">${state.players.filter(p=>p.id!==me.id).map(p=>button("board-transfer",p.name,`data-value="${esc(p.id)}"`,"tile")).join("")}</div>`:waiting(name(b.chooser)+" выбирает получателя")}`;
 if(["bid","final-bid"].includes(b.stage)){const min=b.stage==="final-bid"?0:b.face,max=Math.min(10000,Math.max(b.stage==="final-bid"?100:b.face,score)),done=b.bidDone.includes(me.id)||lock("board-bid")||pending;return `<h1>${b.stage==="final-bid"?"Финальная ставка":"Аукцион"}</h1><p class="sub">${b.stage==="final-bid"?esc(b.category):"Ставки скрыты. Побеждает наибольшая; при ничьей — по порядку от выбирающего."}</p>${clock}${done?waiting("Ставка принята","Дождитесь остальных.",receipt("board-bid")):`<p>От ${min} до ${max} очков. Правильно +ставка, неверно −ставка.</p><form data-form="board-bid"><label>Ваша ставка<input name="value" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${min}" required></label><button class="primary" type="submit">Подтвердить ставку</button></form>${button("board-bid","Пас · 0",'data-value="0"',"secondary")}`}`;
 }
 if(b.stage==="cat-open"||b.stage==="auction-resolve")return `<h1>${name(b.actor)} получает вопрос</h1>${waiting("Смотрите на экран")}`;if(b.stage==="retry")return `<h1>Перехват</h1>${waiting(b.attempted.includes(me.id)?"Вы уже отвечали":"Приготовьтесь нажать")}`;if(b.stage==="read"||b.stage==="final-read")return `<h1>Слушаем вопрос</h1>${question(s)}${clock}${waiting("Смотрите на экран","Ответы откроются после объявления.")}`;
 if(b.stage==="buzz"){if(!b.eligible.includes(me.id))return `${question(s)}${boardBuzzer("locked","Вы уже отвечали",false)}`;return `${question(s)}${clock}<p class="sub">${b.attempted.length?"Перехват!":"Готовы ответить?"}</p>${lock("board-buzz")?boardBuzzer("accepted","Заявка принята",false):pending?boardBuzzer("locked","Отправляем…",false):boardBuzzer("ready","Знаю!",true)}`}
 if(b.stage==="final-answer"){const done=b.answerDone.includes(me.id)||pending||lock("board-answer");return `${question(s)}${clock}${done?waiting("Ответ записан","Ставка и ответ скрыты до раскрытия.",receipt("board-answer")):form("board-answer","Ваш ответ","Записать ответ",280)}`}
 if(b.stage==="answer"){if(b.actor!==me.id)return `${question(s)}${clock}${waiting(name(b.actor)+" отвечает")}`;return `${question(s)}${clock}${pending||lock("board-answer")?waiting("Ответ принят"):form("board-answer","Ваш ответ","Ответить",280)+button("board-pass","Не знаю · −"+b.stake,"","secondary")}`}
 return revealed(s);
}
function tickBoardClock(){const t=root.querySelector("[data-board-clock]");if(t)t.textContent=Math.max(0,Math.ceil((Number(t.dataset.boardClock)-Date.now()-boardClockOffset)/1000))+" с";}
setInterval(tickBoardClock,150);
function board(s){
 if(s.boardState)return boardLive(s);
 const me=own(),turn=s.turn===me.id;
 if(s.phase==="board"){
  if(!turn)return `<h1>Выбор вопроса</h1>${waiting((player(s.turn)?.name||"Игрок")+" выбирает вопрос")}`;
  return `<h1>${turn?"Ваш ход":"Выбор вопроса"}</h1><p class="sub">${turn?"Выберите категорию и стоимость.":esc(player(s.turn)?.name||"Игрок")+" выбирает вопрос."}</p><div class="board-picks">${s.board.map((c,ci)=>`<section><b>${esc(c.name)}</b><div>${c.questions.map((q,qi)=>`<button type="button" data-kind="board-select" data-category="${ci}" data-question="${qi}" class="tile" ${!turn||q.used||lock("board-select")?"disabled":""}>${q.used?"—":esc(q.points)}</button>`).join("")}</div></section>`).join("")}</div>`
 }
 if(!s.buzzPlayer){
  return `${question(s)}<p class="sub">Знаете ответ? Нажмите первым.</p>${button("board-buzz",state.boardBuzzPending?"Ответ уже принят":"Я знаю!",state.boardBuzzPending?"disabled":"","buzzer primary")}`
 }
 if(s.buzzPlayer!==me.id)return `${question(s)}${waiting((player(s.buzzPlayer)?.name||"Игрок")+" отвечает")}`
 if(s.canJudge||state.actionsPending||lock("board-answer"))return `${question(s)}${waiting("Ответ записан","Ведущий проверяет ответ.",receipt("board-answer"))}`
 return `${question(s)}<p class="sub">Вы успели первым. Напишите ответ.</p>${form("board-answer","Ваш ответ","Отправить",280)}`
}
function form(kind,label,submit,max,inputMode="text"){
 return `<form data-form="${kind}"><label>${esc(label)}<input name="value" maxlength="${max}" autocomplete="off" inputmode="${inputMode}" required placeholder="${kind==="numeric"?"0":"Введите ответ"}"></label><button type="submit" class="primary"${blocked()}>${esc(submit)}</button></form>`
}
function word(s){let active=s.turn===own().id,pending=state.actionsPending||lock("word");return `${question(s)}<div class="word-mask" aria-label="Загаданное слово">${[...s.wordMask].map(c=>c===" "?"<span class=space></span>":`<span class="${c==="_"||c==="*"||c==="•"?"blank":"inked"}">${esc(c==="_"||c==="*"||c==="•"?"":c)}</span>`).join("")}</div>${active&&!pending?`<p class="sub">Ваш ход: выберите букву или назовите слово.</p><div class="alphabet">${[...ALPHABET].map(c=>button("letter",c,`data-value="${c}" ${s.guessed.includes(c)?"disabled":""}`,"tile")).join("")}</div>${form("solve","Назвать всё слово","Ответить",24)}`:waiting(pending?"Ход записан":(player(s.turn)?.name||"Игрок")+" отвечает")}`}
function popular(s){let active=s.turn===own().id,pending=state.actionsPending||lock("popular");return `${question(s)}${active&&!pending?form("popular","Ваш ответ","Назвать",160):waiting(pending?"Ответ записан":(player(s.turn)?.name||"Игрок")+" отвечает",undefined,receipt("popular"))}<div class="answer-list">${s.popularRows.map(r=>`<div class="${r.revealed?"open":"closed"}"><span>${esc(r.rank)}.</span><b>${r.revealed?esc(r.text):"—"}</b><strong>${r.revealed?esc(r.points):"?"}</strong></div>`).join("")}</div>`}
function closest(s){let done=s.numericSubmitted.includes(own().id)||lock("numeric")||state.actionsPending;return `${question(s)}<div class="submit-stat"><span data-ready-count>${readyCount("closest")}</span> / ${state.players.length} ответили</div>${done?waiting("Ответ принят","Другие игроки ещё отвечают.",receipt("numeric",v=>String(v)+(s.unit?" "+s.unit:""))):form("numeric",s.unit?"Ваш ответ · "+s.unit:"Ваш ответ","Записать число",18,"decimal")}`}
function quiz(s){let done=s.quizSubmitted.includes(own().id)||lock("quiz-choice")||state.actionsPending;return `${question(s)}<div class="submit-stat"><span data-ready-count>${readyCount("quiz")}</span> / ${state.players.length} ответили</div>${done?waiting("Выбор принят","Дождитесь раскрытия на телевизоре.",receipt("quiz-choice",v=>s.options[v]||"")):`<div class="quiz-options">${s.options.map((x,i)=>button("quiz-choice",x,`data-value="${i}" data-label="${["А","Б","В","Г"][i]}"`,"choice")).join("")}</div>`}`}
function revealed(s){if(["result","final-review"].includes(s.boardState?.stage)){const ownResult=s.boardState.outcomes?.find(x=>x.id===own().id),last=s.boardState.last;return `<p class="kicker">Раунд завершён</p><h1>${ownResult?ownResult.correct?"Верно!":"Ответ не принят":last?.id===own().id?last.correct?"Верно!":"Ответ не принят":"Правильный ответ"}</h1>${resultText(s)}${ownResult?`<p class="sub">Ставка: ${ownResult.stake} · ${ownResult.points>0?"+":""}${ownResult.points} очков</p>`:last?.id===own().id?`<p class="sub">${last.points>0?"+":""}${last.points} очков</p>`:""}${waiting("Смотрите на экран")}`}return `<p class="kicker">Раунд завершён</p><h1>Смотрите на экран</h1>${resultText(s)}${waiting("Результаты на телевизоре",own().host?"Нажмите «Далее», когда все готовы.":"Ведущий начнёт следующий раунд.")}`}
function final(s){return `<p class="kicker">Финал</p><h1>Итоги игры</h1><div class="roster ranking">${[...s.players].sort((a,b)=>b.score-a.score).map((p,i,all)=>`<div><span>${all.findIndex(x=>x.score===p.score)+1}.</span>${avatarImage(p.avatarId,s.kind,"roster-avatar")}<b>${esc(p.name)}</b><strong>${esc(p.score)}</strong></div>`).join("")}</div>${resultText(s)}`}
function admin(s){if(!s.me.host||s.phase==="lobby")return "";const q=s.snapshot;let content="";
 if(s.phase==="intro")content=button("intro-next","Далее")+button("intro-skip","Пропустить вступление","","secondary");
 if(s.phase==="revealed"&&q.canJudge)content+=`<p class="judge-text">${esc(q.boardAnswer||"Ответ игрока")}</p>${button("board-judge","Верно",'data-correct="true"')}${button("board-judge","Неверно",'data-correct="false"',"secondary")}`;
 if(s.phase==="prompt"&&q.mayReveal)content+=button("reveal","Показать ответ","","secondary");
 if(q.canNext)content+=button("next",s.phase==="final"?"В меню":"Далее");
 if(!["lobby","final"].includes(s.phase))content+=button("finish","Завершить игру","","secondary quiet");
 if(!content)return "";if(s.hostActionsPending)content="<p class=admin-pending>Действие принято. Телевизор обновляется…</p>";return `<details class="admin"${s.phase==="intro"||s.phase==="revealed"||q.canJudge||s.phase==="final"||(q.mayReveal&&(q.turn!==s.me.id||s.actionsPending||s.locked?.length))?" open":""}><summary>${q.mayReveal?"Управление ведущего · открыть ответ":"Управление ведущего"}</summary><div>${content}</div></details>`
}
function boardDraftKey(kind){return "rubox-board-draft:"+code+":"+state?.me?.id+":"+state?.epoch+":"+kind}
function restoreBoardDraft(){if(state?.kind!=="board")return;const f=root.querySelector('form[data-form="board-answer"],form[data-form="board-bid"]');if(!f)return;try{const v=sessionStorage.getItem(boardDraftKey(f.dataset.form));if(v!==null)f.querySelector("[name=value]").value=v}catch{}}
root.addEventListener("input",e=>{const f=e.target.closest('form[data-form="board-answer"],form[data-form="board-bid"]');if(state?.kind==="board"&&f&&e.target.name==="value")try{sessionStorage.setItem(boardDraftKey(f.dataset.form),e.target.value)}catch{}});
function render(force=false){
 if(!state||!state.me){const k="join:"+code+":"+(state?.kind||"")+":"+(state?.players?.map(p=>p.avatarId).join(",")||"");if(force||renderKey!==k){renderKey=k;join()}else status();return}
 const s=state,q=s.snapshot,game=GAMES[s.kind]||GAMES.board;
 // Inputs stay mounted while other players submit. Live count and player
 // score are updated in place; only own action/phase/turn rotates the form.
 const key=[code,s.kind,s.phase,s.epoch,q.turn,q.boardState?.stage,q.boardState?.outcomes?.length,q.boardState?.actor,q.boardState?.bidDone?.includes(s.me.id),q.boardState?.answerDone?.includes(s.me.id),q.buzzPlayer,q.canJudge,q.canNext,q.mayReveal,s.actionsPending,s.hostActionsPending,s.boardBuzzPending,s.locked?.join(","),q.numericSubmitted.includes(s.me.id),q.quizSubmitted.includes(s.me.id),s.phase==="lobby"?s.rev+":"+s.players.map(p=>p.ready).join(""):""].join("|");
 if(!force&&renderKey===key){root.querySelector("[data-ready-count]")?.replaceChildren(String(readyCount(s.kind)));let score=root.querySelector(".score-pill b");if(score)score.textContent=player(s.me.id)?.score??0;status();return}
 renderKey=key;document.body.dataset.game=s.kind;
 const html=s.phase==="lobby"?lobby(s):s.phase==="intro"?intro(s):s.phase==="revealed"?revealed(q):s.phase==="final"?final(s):s.kind==="board"?board(q):({word,popular,closest,quiz}[s.kind]||(()=>waiting("Смотрите на экран")))(q);
 root.innerHTML=`<section class="frame">${heading(s,game)}<div class="game-body">${html}</div><p class="error" role="alert"></p>${admin(s)}</section>`;restoreBoardDraft();tickBoardClock();status()
}
async function poll(){
 if(!/^[A-F0-9]{6}$/.test(code)||polling)return;polling=true;const observedCode=code,observedToken=token;
 try{
  const fresh=await request("/api/classic/state?room="+encodeURIComponent(code));if(observedCode!==code||observedToken!==token)return;
  if(!state||fresh.rev>=state.rev){state=fresh;boardClockOffset=(fresh.serverNow||Date.now())-Date.now();connected=true;render()}
 }catch(e){
  if(observedCode!==code||observedToken!==token)return;
  if(e.status===401){setToken("");state=null;render(true);setMessage("Сеанс истёк. Войдите заново.")}
  else if(e.status===404){const wasJoined=!!token;setToken("");code="";state=null;lastInput=null;history.replaceState(null,"",location.pathname);render(true);setMessage(wasJoined?"Игра завершена. Введите новый код комнаты.":e.message)}
  connected=false;status()
 }finally{polling=false}
}
async function send(kind,value){
 if(busy||!state?.me)return;const epoch=state.epoch,draftKey=state.kind==="board"?boardDraftKey(kind):"";
 if(kind==="finish"&&!confirm("Завершить текущую игру?"))return;
 busy=true;setMessage("");root.querySelectorAll("button:not(:disabled)").forEach(x=>{x.dataset.tempDisabled="1";x.disabled=true});status();
 try{
  const result=await request("/api/classic/action",{action:"input",code,epoch,kind,value});
  if(!state||result.state.rev>=state.rev)state=result.state;
  saveInput(kind,value,epoch);if(draftKey)try{sessionStorage.removeItem(draftKey)}catch{}connected=true;render()
 }catch(e){setMessage(e.message||"Не удалось отправить.")}
 finally{
  busy=false;root.querySelectorAll("button[data-temp-disabled]").forEach(x=>{delete x.dataset.tempDisabled;x.disabled=false});status();poll()
 }
}
root.addEventListener("submit",async e=>{
 e.preventDefault();const f=e.target,data=new FormData(f),kind=f.dataset.form;if(busy)return;
 if(kind!=="join"){send(kind,kind==="board-bid"?Number(data.get("value")):data.get("value"));return}
 const newCode=String(data.get("code")||"").trim().toUpperCase();if(!/^[A-F0-9]{6}$/.test(newCode)){setMessage("Укажите 6 символов кода с телевизора.");return}
 code=newCode;loadToken();loadInput();busy=true;setMessage("");status();
 try{
  // Reuse a still-valid token for same room, never create duplicate roster entries.
  if(token){try{const fresh=await request("/api/classic/state?room="+encodeURIComponent(code));if(fresh.me){state=fresh;connected=true;history.replaceState(null,"","?room="+encodeURIComponent(code));render(true);return}}catch(e){if(e.status===401)setToken("");else throw e}}
  const chosen=data.get("avatarId");const r=await request("/api/classic/action",{action:"join",code,name:data.get("name"),...(chosen?{avatarId:chosen}:{})});
  setToken(r.token);state=r.state;history.replaceState(null,"","?room="+encodeURIComponent(code));connected=true;render(true)
 }catch(e){setMessage(e.message||"Не удалось подключиться")}
 finally{busy=false;status();poll()}
});
root.addEventListener("error",e=>{if(e.target instanceof HTMLImageElement&&e.target.closest(".avatar-image,.mini-avatar,.roster-avatar"))e.target.hidden=true},true);
async function selectAvatar(id){if(busy||!state?.me||state.phase!=="lobby")return;busy=true;setMessage("");status();try{const r=await request("/api/classic/action",{action:"avatar-select",code,avatarId:id});if(!state||r.state.rev>=state.rev)state=r.state;render()}catch(e){setMessage(e.message)}finally{busy=false;render(true);poll()}}
root.addEventListener("click",e=>{const av=e.target.closest("button[data-avatar]");if(av&&!av.disabled){selectAvatar(av.dataset.avatar);return}const b=e.target.closest("button[data-kind]");if(!b||b.disabled)return;let v=b.dataset.value??null;if(b.dataset.kind==="board-select")v={category:Number(b.dataset.category),question:Number(b.dataset.question)};if(b.dataset.kind==="board-judge")v={correct:b.dataset.correct==="true"};if(b.dataset.kind==="quiz-choice"||b.dataset.kind==="board-bid")v=Number(v);send(b.dataset.kind,v)});
window.addEventListener("online",poll);window.addEventListener("offline",()=>{connected=false;status()});
render(true);await poll();setInterval(poll,600);
