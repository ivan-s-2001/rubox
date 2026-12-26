const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const button=(text,action,attrs="",cls="")=>`<button type="button" class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
const playerName=(v,id)=>v.players.find(p=>p.id===id)?.name??"Игрок";
const label={briefing:"Сбор приёмной",roundIntro:"Регистрация",warmup:"Книга регистрации",composeIntro:"Как составить ответ",compose:"Ответы на письма",voteIntro:"Как голосовать",letter:"Новое письмо",vote:"Решения",duelReveal:"Принято",reveal:"Итоги выпуска",complete:"Лучший решала"};
const chapters=["Бытовые обращения","Срочные обращения","Отчёт царю"];
const phaseTitle=v=>label[v.phase]||"Сбор чародеев";
const count=(v,n)=>`<span class="meter-text"><b>${v.submitted??0}</b> из ${n} готовы</span>`;
const timer=v=>v.tutorial||v.deadline===null||v.deadline===undefined?"":`<div class="timer" aria-label="Осталось времени"><span data-clock>--</span><small>сек.</small></div>`;
const scores=v=>`<div class="score-ribbon">${v.players.map((p,i)=>`<div class="score-person"><span class="rune r${i%5}">${i+1}</span><span>${esc(p.name)}</span><strong>${p.score??0}</strong></div>`).join("")}</div>`;
const lobbyControls=v=>v.host?`<div class="lobby-actions">${button("+ Добавить бота","bot","", "quiet")}${button("Начать турнир","start-lobby",v.players.length<4?"disabled":"", "primary")}</div>`:"";
function ballot(v){return `<div class="duel-scrolls">${v.ballot.length?v.ballot.map((a,i)=>`<article class="scroll answer answer-${i}"><span class="seal">${i?"Б":"А"}</span><p>${esc(a.text)}</p></article>`).join(""):`<div class="scroll"><h2>Чары не прозвучали</h2></div>`}</div>`;}
function duelResult(v){const r=v.duelResult;return `<div class="duel-scrolls">${r.answers.map((a,i)=>`<article class="scroll answer revealed answer-${i} ${a.won?"won":""}"><span class="seal">${i?"Б":"А"}</span><p>${esc(a.text)}</p><div class="answer-result"><strong>${esc(a.name)}</strong><span>${a.votes} гол.</span><b>+${a.points}</b></div></article>`).join("")||`<div class="scroll"><h2>Никто не произнёс заклинания</h2></div>`}</div><div class="source-awards">${r.bonuses.length?`Слова помогли: ${r.bonuses.map(b=>esc(b.name)+" +"+b.points).join(" · ")}`:""}${r.missed.length?`<span>Без ответа: ${r.missed.map(p=>esc(p.name)).join(", ")}</span>`:""}</div>`;}
const avatarNames={fox:"Лис",leshy:"Леший",witch:"Колдунья",bear:"Медведь",domovoy:"Домовёнок",raven:"Ворон",vasilisa:"Василиса",frog:"Жаба",mermaid:"Русалка",hare:"Заяц"};
const art="/assets/word-remix/";
const bonusText=rows=>{const sums=new Map();for(const r of rows)sums.set(r.id,(sums.get(r.id)||0)+r.points);const vals=[...sums.values()],n=vals.length;if(!n)return "";if(n<=3)return "Слова помогли: "+[...sums].map(([id,points])=>esc(rows.find(r=>r.id===id).name)+" +"+points).join(" · ");const lo=Math.min(...vals),hi=Math.max(...vals);return "Слова помогли "+n+" чародеям · +"+lo+(hi===lo?" каждому":"…+"+hi);};
const voteCount=n=>n+" "+(n%100>=11&&n%100<=14?"голосов":n%10===1?"голос":n%10>=2&&n%10<=4?"голоса":"голосов");
const sprite=(p,cls="")=>p?.avatar?`<figure data-player="${esc(p.id)}" class="witch-player ${cls} ${p.ready?"charged":""}"><img src="${art}avatar-${esc(p.avatar)}.webp" alt=""><figcaption>${cls.includes("actor-0")?'<span class="actor-marker">А</span>':cls.includes("actor-1")?'<span class="actor-marker">Б</span>':""}<span class="actor-name">${esc(p.name)}</span><b>${p.score??0}</b></figcaption></figure>`:"";
function cast(v){return `<div class="witch-cast">${v.players.filter(p=>p.avatar).map((p,i)=>sprite(p,"position-"+i)).join("")}</div>`;}
function prop(name,cls=""){return `<img class="world-prop ${cls}" src="${art}${name}.webp" alt="">`;}
function worldTimer(v){return v.tutorial||v.deadline==null?"":`<div class="world-timer"><div><b data-clock>--</b><span>сек.</span></div></div>`;}
function pairScene(v,revealing=false){
 const entries=revealing?v.duelResult.answers:v.ballot;
 const cards=entries.map((a,i)=>`<article class="story-scroll ${a.text.length>140?"very-long":a.text.length>95?"long":"short"} side-${i} ${revealing&&a.won?"victorious":""}"><span class="wax-letter">${i?"Б":"А"}</span><p>${esc(a.text)}</p>${revealing&&a.won?prop("wax-seal","victory-wax")+prop("stamp","stamp-hit")+'<span class="accepted-mark">ПРИНЯТО</span>':""}${revealing?`<div class="stamp-score"><span>${voteCount(a.votes)}</span><strong>+${a.points}</strong></div>`:""}</article>`).join("");
 const actors=entries.map((a,i)=>revealing?sprite(v.players.find(p=>p.id===a.id),"duel-actor actor-"+i+(a.won?" winner":" defeated")):`<div class="duel-actor actor-${i} anonymous" aria-hidden="true"><img class="concealed-figure" src="${art}masked-mage.webp" alt=""><span class="actor-letter">${i?"Б":"А"}</span></div>`).join("");
 return `<section class="duel-world"><div class="world-kicker">Дуэль ${v.duel} / ${v.duels}</div><h2 class="world-question"><small>От: ${esc(v.prompt.sender||"жителя")}</small>${esc(v.prompt.text)}</h2><div class="duel-words">${cards||'<article class="story-scroll"><p>Чары не прозвучали</p></article>'}</div>${actors}<div class="duel-caption">${revealing?v.duelResult.bonuses.length?bonusText(v.duelResult.bonuses):v.duelResult.missed.length?"Заклинание не прозвучало у: "+v.duelResult.missed.map(b=>esc(b.name)).join(", "):"Решение принято":"Выберите лучшее решение на телефоне. Авторы не голосуют."}</div></section>`;
}
function reportScene(v,revealing=false){
 const entries=revealing?v.duelResult.answers:v.ballot,pages=[];
 for(let i=0;i<entries.length;i+=2)pages.push(entries.slice(i,i+2));if(!pages.length)pages.push([]);
 return `<section class="report-world"><div class="world-kicker">Отчёт царю · ${v.duel} / 2</div><h2 class="world-question">${esc(v.prompt.text)}</h2><div class="report-pages" data-page-count="${pages.length}">${pages.map((page,i)=>`<div class="report-page ${i===0?"active":""}" data-page="${i}">${page.map((a,j)=>`<article class="story-scroll report-card ${a.text.length>140?"very-long":a.text.length>95?"long":"short"} ${revealing&&a.won?"victorious":""}" data-key="${esc(a.key)}"><span class="report-letter">${i*2+j+1}</span><p>${esc(a.text)}</p>${revealing?`<div class="report-author">${v.players.find(p=>p.id===a.id)?.avatar?`<img src="${art}avatar-${esc(v.players.find(p=>p.id===a.id).avatar)}.webp" alt="">`:""}<b>${esc(a.name)}</b><span>${voteCount(a.votes)} · +${a.points}</span></div>`:""}</article>`).join("")||'<article class="story-scroll"><p>Отчёт остался пустым.</p></article>'}</div>`).join("")}</div><div class="report-page-label"><span data-report-page>1</span> / ${pages.length}</div><div class="duel-caption">${revealing?bonusText(v.duelResult.bonuses):"Выбери одно лучшее продолжение на телефоне. За свой ответ голосовать нельзя."}</div>${prop("letter-stack","report-book")}${prop("stamp","report-seal")}</section>`;
}
const examples=["домовой","вчера","нашёл","чайник","в","сундуке"];
function tutorial(v){
 if(v.phase==="roundIntro")return `<section class="book-world tutorial-world"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll tutorial-note"><h1>${v.round===3?"Последний отчёт":"Книга регистрации"}</h1><p>Два вопроса на телефоне. Напиши по 5–12 слов.</p></article>${prop("desk","desk-tutorial")}${prop("book-open","tutorial-book")}${prop("pen","tutorial-pen")}<div class="sample-words">${examples.map((x,i)=>`<span class="sample-word word-${i}">${x}</span>`).join("")}</div><div class="world-instruction">Слова перейдут другим сотрудникам.</div></section>`;
 if(v.phase==="composeIntro")return `<section class="book-world tutorial-world"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll tutorial-note"><h1>${v.isReport?"Продолжи два начала":"Собери два решения"}</h1><p>Нажимай на слова, переставляй их, добавляй знаки.</p></article><div class="sample-words compose-example">${examples.map((x,i)=>`<span class="sample-word word-${i}">${x}</span>`).join("")}</div><article class="story-scroll tutorial-result"><p>вчера домовой нашёл чайник!</p></article><div class="world-instruction">Только слова из твоей стопки. Можно смешно, можно абсурдно.</div></section>`;
 return `<section class="book-world tutorial-world"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll tutorial-note"><h1>${v.isReport?"Общий бюллетень":"Выбери решение"}</h1><p>${v.isReport?"Увидишь все ответы. Один голос за любое чужое продолжение.":"Два анонимных решения. Один голос, авторы не голосуют."}</p></article><div class="tutorial-votes"><article class="story-scroll"><p>Погладить чайник!</p></article><article class="story-scroll"><p>Спрятать сундук!</p></article></div>${prop("seal","tutorial-seal")}<div class="world-instruction">Пул очков делится по голосам. Авторы полезных слов получают бонус.</div></section>`;
}
export function tv(v){
 let content="";
 if(v.phase==="briefing")content=`<section class="book-world initiation"><div class="world-kicker">СКАЗОЧНАЯ ПРИЁМНАЯ</div><h1>Жалобная книга</h1><p>Жители пишут. Баюн зовёт помощников!</p>${prop("desk","desk-main")}${prop("inbox","inbox-main")}${prop("letter-stack","letter-stack-main")}${prop("envelope","incoming-a")}${prop("envelope","incoming-b")}${prop("envelope","incoming-c")}${cast(v)}<div class="world-instruction">Выбери сотрудника на телефоне.</div></section>`;
 else if(v.phase==="roundIntro"||v.phase==="composeIntro"||v.phase==="voteIntro")content=tutorial(v);
 else if(v.phase==="letter")content=`<section class="book-world letter-world"><div class="world-kicker">${v.isReport?"Отчёт царю":"Новое обращение"}</div>${prop("envelope","arriving-letter")}<article class="story-scroll letter-note"><h2>От: ${esc(v.prompt.sender||"жителя")}</h2><p>${esc(v.prompt.text)}</p></article></section>`;
 else if(v.phase==="warmup")content=`<section class="book-world writing"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll intro-scroll"><h1>Книга регистрации</h1><p>На телефоне отвечайте на два вопроса. По 5–12 слов.</p>${count(v,v.players.length*2)}</article>${prop("book-open","book-main")}${prop("pen","pen-main")}${cast(v)}</section>`;
 else if(v.phase==="compose")content=`<section class="book-world spell"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll intro-scroll"><h1>${v.isReport?"Отчёт царю":"Ответьте на письма"}</h1><p>Два задания на телефоне. Собирайте ответы из предложенных слов.</p>${count(v,v.players.length*2)}</article>${prop(v.round===2?"scroll-closed":"book-open","book-main")}${cast(v)}</section>`;
 else if(v.phase==="vote")content=v.isReport?reportScene(v):pairScene(v);
 else if(v.phase==="duelReveal")content=v.isReport?reportScene(v,true):pairScene(v,true);
 else if(v.phase==="reveal")content=`<section class="book-world interlude"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll intro-scroll"><h1>Обращения обработаны</h1><p>Баюн подводит итог.</p><div class="ranking compact">${[...v.players].sort((a,b)=>b.score-a.score).slice(0,3).map((p,i)=>`<div><span>${i+1}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div></article>${prop("book-open","book-main")}${cast(v)}</section>`;
 else if(v.phase==="complete"){const winner=v.players.find(p=>p.id===v.winner.id);content=`<section class="final-world"><div class="world-kicker">ЛУЧШИЙ РЕШАЛА</div><h1>${esc(winner.name)}</h1>${sprite(winner,"champion")}${prop("seal","prize-seal")}<div class="winner-mark"><strong>${winner.score}</strong><span>очков · ${esc(v.winner.reason)}</span></div><article class="story-scroll final-list"><h2>Итоги круга</h2><div class="ranking">${v.ranking.slice(1).map((p,i)=>`<div><span>${i+2}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div></article></section>`;}
 else content=`<section class="book-world"><h1>Жалобная книга</h1>${prop("book-closed","book-main")}</section>`;
 return `<div class="tv-phase world-phase" data-phase="${v.phase}">${worldTimer(v)}<div class="tv-content world-content">${content}</div></div>`;
}
const join=v=>`<section class="phone-join"><div class="ornament">Круг у Баюна</div><h1>Жалобная книга</h1><p>Присоединяйся к турниру.</p><label>Имя<input id="join-name" maxlength="40" autocomplete="nickname" value=""></label><label>Код комнаты<input id="join-code" maxlength="4" inputmode="numeric" value="${esc(v.code??"")}"></label>${button("Войти","join","","primary")}</section>`;
function compose(v,local){
 const tasks=v.me.tasks,i=local.taskIndex??Math.max(0,tasks.findIndex(t=>!t.done)),t=tasks[i]??tasks[0],entry=local.drafts[t.slot]??{items:t.draft?.items??[],seq:t.draft?.seq??-1};
 const words=entry.items.filter(x=>!x.startsWith("p:")),used=new Set(words),lookup=new Map(t.tokens.map(x=>[x.id,x]));
 const display=entry.items.map((id,j)=>button(esc(id.startsWith("p:")?id.slice(2):lookup.get(id)?.text||"?"),"select-chosen",`data-index="${j}" aria-label="Выбрать слово ${j+1}" aria-pressed="${local.chosen===j}"`,"chip selected"+(local.chosen===j?" focus":""))).join("");
 if(t.done)return `<div class="composer done-composer"><nav class="tasks">${tasks.map((task,j)=>button((task.done?"Готово ":"Ответ ")+(j+1),"task",`data-index="${j}" aria-pressed="${j===i}"`,j===i?"active":"")).join("")}</nav><h2 class="task-prompt"><small>От: ${esc(t.prompt.sender||"жителя")}</small>${esc(t.prompt.text)}</h2><p class="done">${tasks.every(x=>x.done)?"Оба ответа готовы. Смотри на телевизор.":"Ответ отправлен. Перейди ко второму."}</p><div class="phrase">${entry.items.map(id=>esc(id.startsWith("p:")?id.slice(2):lookup.get(id)?.text||"")).join(" ")}</div></div>`;
 const tokens=entry.order?entry.order.map(id=>lookup.get(id)).filter(Boolean):t.tokens;
 const picks=tokens.filter(x=>!used.has(x.id));
 const chars=entry.items.map(x=>x.startsWith("p:")?x.slice(2):lookup.get(x)?.text??"").join(" ").length;
 return `<div class="composer"><nav class="tasks">${tasks.map((task,j)=>button((task.done?"Готово ":"Ответ ")+(j+1),"task",`data-index="${j}" aria-pressed="${j===i}"`,j===i?"active":"")).join("")}</nav><h2 class="task-prompt"><small>От: ${esc(t.prompt.sender||"жителя")}</small>${esc(t.prompt.text)}</h2>
 <section class="arrangement"><div class="phrase" aria-label="Твой ответ">${display||"<small>Нажимай на слова ниже</small>"}</div><div class="edit-actions">${button("←","move-left",local.chosen>0?"":"disabled")}${button("→","move-right",local.chosen!==undefined&&local.chosen<entry.items.length-1?"":"disabled")}${button("Убрать","remove-word",local.chosen===undefined?"disabled":"")}${button("Назад","undo",entry.items.length?"":"disabled")}</div></section>
 <div class="bank-tools">${button("А–Я","sort","","quiet")}${button("Перемешать","shuffle","","quiet")}${button("3 слова","suggest","","quiet")}</div><div class="punct">${v.me.punct.map(p=>button(esc(p),"pick",`data-token="p:${esc(p)}"`,"chip")).join("")}</div>
 <div class="word-bank">${picks.map(x=>button(esc(x.text),"pick",`data-token="${esc(x.id)}"`,"chip "+x.kind+(entry.suggested?.includes(x.id)?" suggested":""))).join("")}</div>
 <div class="submit-strip"><small>${words.length} / 16 слов · ${chars} / 180</small>${button(t.done?"Ответ отправлен":"Отправить ответ","compose",words.length<3||chars>180||t.done?"disabled":"", "primary")}</div></div>`;
}
export function phone(v,local){
 if(!v.me)return join(v);
 let html="";
 if(v.phase==="lobby")html=`<section class="phone-join"><h1>Ты в круге!</h1><p>Ожидаем остальных чародеев.</p><div class="ranking">${v.players.map(p=>`<div>${esc(p.name)}</div>`).join("")}</div>${lobbyControls(v)}</section>`;
 else if(v.phase==="briefing")html=`<section class="choose-phone"><h1>Твой помощник</h1><p>Выбери героя. Если не успеешь, Баюн назначит свободного.</p><div class="avatar-carousel">${v.me.avatarOptions.map(a=>button(`<img src="${art}avatar-${esc(a.avatar)}.webp" alt=""><span>${avatarNames[a.avatar]}</span>`,"avatar",`data-avatar="${esc(a.avatar)}" ${a.available?"":"disabled"} aria-pressed="${v.me.avatar===a.avatar}"`,"avatar-pick"+(v.me.avatar===a.avatar?" active":""))).join("")}</div><h2>Два вопроса. Два решения.</h2><p>Пиши ответы, собирай фразы из чужих слов, голосуй за самые смешные ответы.</p>${v.me.host?button("Начать","start","","primary"):""}</section>`;
 else if(v.tutorial)html=`<section class="phone-join tutorial-phone"><h1>${phaseTitle(v)}</h1><p>Смотри на ТВ. Баюн объясняет, что делать.</p><div class="done">Телефон готов</div>${v.me.host&&v.phase!=="letter"?button("Пропустить объяснение","next","","primary"):""}</section>`;
 else if(v.phase==="warmup")html=`<section class="warm-phone"><h1>Книга регистрации</h1><p>По 5–12 слов. Любые ответы!</p>${v.me.warmups.map(w=>`<section class="warm-question"><h2>${esc(w.question)}</h2>${w.done?"<p class='done'>Слова отданы</p>":`<textarea maxlength="180" rows="3" data-warm="${w.index}" placeholder="Твой ответ">${esc(local.warmTexts[w.index]??"")}</textarea>${button("Отдать слова","warmup",`data-index="${w.index}"`,"primary")}`}</section>`).join("")}</section>`;
 else if(v.phase==="compose")html=compose(v,local);
 else if(v.phase==="vote")html=`<section class="vote-phone"><h1>${v.isReport?"Отчёт":"Обращение"} ${v.duel}</h1><h2><small>От: ${esc(v.prompt.sender||"жителя")}</small>${esc(v.prompt.text)}</h2>${v.me.canVote?(v.me.done?`<p class="done">Голос принят</p>`:`${v.ballot.map((a,i)=>button(`<span class="seal">${v.isReport?i+1:i?"Б":"А"}</span><span>${esc(a.text)}${a.key===v.me.ownKey?" · Твой ответ":""}</span>`,"vote",`data-key="${esc(a.key)}" ${a.key===v.me.ownKey?"disabled":""}`,"vote-answer")).join("")}${button("Пропустить","vote","data-key=\"\"","quiet")}`):"<p class='done'>Твой ответ в этом обращении. Голосуют остальные.</p>"}</section>`;
 else if(v.phase==="duelReveal")html=`<section class="vote-phone"><h1>Решение принято</h1>${v.duelResult.answers.map(a=>`<div class="result-row"><b>${esc(a.name)}</b><p>${esc(a.text)}</p><strong>+${a.points}</strong></div>`).join("")}<p>${v.duelResult.bonuses.filter(b=>b.id===v.me.id).reduce((a,b)=>a+b.points,0)? "Твои слова помогли!":"Смотри на общий экран."}</p>${v.me.host?button("Далее","next","disabled","primary host-next"):""}</section>`;
 else if(v.phase==="reveal"||v.phase==="complete")html=`<section class="vote-phone"><h1>${v.phase==="complete"?"Победитель: "+esc(playerName(v,v.winner.id)):"Итоги круга"}</h1><div class="ranking">${[...v.players].sort((a,b)=>b.score-a.score).map(p=>`<div><span>${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div></section>`;
 return `<div class="phone-phase phase-${v.phase}"><header class="phone-header"><span>Жалобная книга<small>${v.round?"Круг "+v.round+"/3 · ":""}${phaseTitle(v)}</small></span>${timer(v)}</header>${html}</div>`;
}
export function bind(root,v,send,local,refresh){
 const el=root.querySelector("[data-warm]");
 root.oninput=e=>{if(e.target.hasAttribute("data-warm"))local.warmTexts[Number(e.target.dataset.warm)]=e.target.value;};
 root.onclick=async e=>{
 const b=e.target.closest("[data-action]");if(!b||b.disabled)return;const a=b.dataset.action;
 if(["join","bot","start-lobby","remove","start","next","avatar","vote","warmup"].includes(a)){
  if(a==="join")return send("join",{name:root.querySelector("#join-name").value,code:root.querySelector("#join-code").value});
  if(a==="warmup")return send(a,{index:Number(b.dataset.index),text:local.warmTexts[Number(b.dataset.index)]??""});
  if(a==="vote")return send(a,{key:b.dataset.key||null});
  if(a==="avatar")return send(a,{avatar:b.dataset.avatar});
  return send(a,{id:b.dataset.id});
 }
 if(v.phase!=="compose"||!v.me)return;
 const tasks=v.me.tasks,i=local.taskIndex??Math.max(0,tasks.findIndex(t=>!t.done)),t=tasks[i]??tasks[0];
 if(a==="task"){local.taskIndex=Number(b.dataset.index);delete local.chosen;return refresh();}
 if(t.done)return;
 const d=local.drafts[t.slot]??(local.drafts[t.slot]={items:[...(t.draft?.items??[])],seq:t.draft?.seq??-1});let changed=false;
 if(a==="pick"){
 const token=b.dataset.token;if(token.startsWith("p:")&&(!d.items.length||d.items.at(-1).startsWith("p:")))return;
 if(!token.startsWith("p:")&&d.items.filter(x=>!x.startsWith("p:")).length>=16)return;
 const proposed=[...d.items,token],lookup=new Map(t.tokens.map(x=>[x.id,x.text]));if(proposed.length>26||proposed.map(x=>x.startsWith("p:")?x.slice(2):lookup.get(x)??"").join(" ").length>180)return;d.items.push(token);changed=true;delete local.chosen;
 }else if(a==="select-chosen"){local.chosen=Number(b.dataset.index);}
 else if(a==="remove-word"&&local.chosen!==undefined){d.items.splice(local.chosen,1);if(d.items[0]?.startsWith("p:"))d.items.shift();d.items=d.items.filter((x,j)=>!x.startsWith("p:")||!d.items[j-1]?.startsWith("p:"));delete local.chosen;changed=true;}
 else if(a==="undo"){d.items.pop();delete local.chosen;changed=true;}
 else if(["move-left","move-right"].includes(a)&&local.chosen!==undefined){
 const n=local.chosen+(a==="move-left"?-1:1);if(n>=0&&n<d.items.length){const proposed=[...d.items];[proposed[n],proposed[local.chosen]]=[proposed[local.chosen],proposed[n]];if(!proposed[0].startsWith("p:")&&!proposed.some((x,j)=>x.startsWith("p:")&&proposed[j-1]?.startsWith("p:"))){d.items=proposed;local.chosen=n;changed=true;}}
 }else if(a==="sort"){d.order=[...t.tokens].sort((a,b)=>a.text.localeCompare(b.text,"ru")).map(x=>x.id);}
 else if(a==="shuffle"||a==="suggest"){const arr=[...t.tokens];for(let j=arr.length-1;j>0;j--){const k=Math.floor(Math.random()*(j+1));[arr[j],arr[k]]=[arr[k],arr[j]];}if(a==="shuffle")d.order=arr.map(x=>x.id);else{d.suggested=arr.filter(x=>!d.items.includes(x.id)).slice(0,3).map(x=>x.id);d.order=[...d.suggested,...arr.filter(x=>!d.suggested.includes(x.id)).map(x=>x.id)];}}
 else if(a==="compose"){d.seq++;return send("compose",{slot:t.slot,items:[...d.items],seq:d.seq});}
 if(changed){d.seq++;send("draft",{slot:t.slot,items:[...d.items],seq:d.seq},true);}
 refresh();
 };
 return ()=>{root.onclick=null;root.oninput=null;};
}
