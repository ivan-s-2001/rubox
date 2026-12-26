const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const button=(text,action,attrs="",cls="")=>`<button type="button" class="${cls}" data-action="${action}" ${attrs}>${text}</button>`;
const playerName=(v,id)=>v.players.find(p=>p.id===id)?.name??"Игрок";
const label={briefing:"Посвящение",warmup:"Посиделки",compose:"Сложи чары",vote:"Дуэль",duelReveal:"Раскрытие",reveal:"Итоги круга",complete:"Великий волхв"};
const chapters=["Бытовое волшебство","Царское поручение","Великая клятва"];
const phaseTitle=v=>label[v.phase]||"Сбор чародеев";
const count=(v,n)=>`<span class="meter-text"><b>${v.submitted??0}</b> из ${n} готовы</span>`;
const timer=v=>v.deadline===null||v.deadline===undefined?"":`<div class="timer" aria-label="Осталось времени"><span data-clock>--</span><small>сек.</small></div>`;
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
function worldTimer(v){return v.deadline==null?"":`<div class="world-timer"><div><b data-clock>--</b><span>сек.</span></div></div>`;}
function pairScene(v,revealing=false){
 const entries=revealing?v.duelResult.answers:v.ballot;
 const cards=entries.map((a,i)=>`<article class="story-scroll ${a.text.length>140?"very-long":a.text.length>95?"long":"short"} side-${i} ${revealing&&a.won?"victorious":""}"><span class="wax-letter">${i?"Б":"А"}</span><p>${esc(a.text)}</p>${revealing&&a.won?prop("seal","victory-seal"):""}${revealing?`<div class="stamp-score"><span>${voteCount(a.votes)}</span><strong>+${a.points}</strong></div>`:""}</article>`).join("");
 const actors=entries.map((a,i)=>revealing?sprite(v.players.find(p=>p.id===a.id),"duel-actor actor-"+i+(a.won?" winner":" defeated")):`<div class="duel-actor actor-${i} anonymous" aria-hidden="true"><img class="concealed-figure" src="${art}masked-mage.webp" alt=""><span class="actor-letter">${i?"Б":"А"}</span></div>`).join("");
 return `<section class="duel-world"><div class="world-kicker">Дуэль ${v.duel} / ${v.duels}</div><h2 class="world-question">${esc(v.prompt.text)}</h2><div class="duel-words">${cards||'<article class="story-scroll"><p>Чары не прозвучали</p></article>'}</div>${actors}<div class="duel-caption">${revealing?v.duelResult.bonuses.length?bonusText(v.duelResult.bonuses):v.duelResult.missed.length?"Заклинание не прозвучало у: "+v.duelResult.missed.map(b=>esc(b.name)).join(", "):"Решение принято":"Выберите лучшие чары на телефоне. Авторы не голосуют."}</div></section>`;
}
export function tv(v){
 let content="";
 if(v.phase==="briefing")content=`<section class="book-world initiation"><div class="world-kicker">ТУРНИР ЧАРОДЕЕВ</div><h1>Слово волхва</h1><p>Книга растеряла свои слова. Верни их!</p>${prop("book-closed","book-main")}${cast(v)}<div class="world-instruction">Выбери персонажа на телефоне.</div></section>`;
 else if(v.phase==="warmup")content=`<section class="book-world writing"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll intro-scroll"><h1>Две истории у костра</h1><p>На телефоне отвечайте на два вопроса. По 5–12 слов. Смешное, странное, обычное – всё пригодится.</p>${count(v,v.players.length*2)}</article>${prop("book-open","book-main")}${prop("pen","pen-main")}${cast(v)}</section>`;
 else if(v.phase==="compose")content=`<section class="book-world spell"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll intro-scroll"><h1>Сложите чары!</h1><p>Два поручения на телефоне. Собирайте ответы только из предложенных слов.</p>${count(v,v.players.length*2)}</article>${prop(v.round===2?"scroll-closed":"book-open","book-main")}${cast(v)}</section>`;
 else if(v.phase==="vote")content=pairScene(v);
 else if(v.phase==="duelReveal")content=pairScene(v,true);
 else if(v.phase==="reveal")content=`<section class="book-world interlude"><div class="world-kicker">${chapters[v.round-1]}</div><article class="story-scroll intro-scroll"><h1>Круг замкнулся</h1><p>Книга обрела ещё немного силы.</p><div class="ranking compact">${[...v.players].sort((a,b)=>b.score-a.score).slice(0,3).map((p,i)=>`<div><span>${i+1}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div></article>${prop("book-open","book-main")}${cast(v)}</section>`;
 else if(v.phase==="complete"){const winner=v.players.find(p=>p.id===v.winner.id);content=`<section class="final-world"><div class="world-kicker">ВЕЛИКИЙ ЧАРОДЕЙ</div><h1>${esc(winner.name)}</h1>${sprite(winner,"champion")}${prop("seal","prize-seal")}<div class="winner-mark"><strong>${winner.score}</strong><span>очков · ${esc(v.winner.reason)}</span></div><article class="story-scroll final-list"><h2>Итоги круга</h2><div class="ranking">${v.ranking.slice(1).map((p,i)=>`<div><span>${i+2}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div></article></section>`;}
 else content=`<section class="book-world"><h1>Слово волхва</h1>${prop("book-closed","book-main")}</section>`;
 return `<div class="tv-phase world-phase" data-phase="${v.phase}">${worldTimer(v)}<div class="tv-content world-content">${content}</div></div>`;
}
const join=v=>`<section class="phone-join"><div class="ornament">Круг у Баюна</div><h1>Слово волхва</h1><p>Присоединяйся к турниру.</p><label>Имя<input id="join-name" maxlength="40" autocomplete="nickname" value=""></label><label>Код комнаты<input id="join-code" maxlength="4" inputmode="numeric" value="${esc(v.code??"")}"></label>${button("Войти","join","","primary")}</section>`;
function compose(v,local){
 const tasks=v.me.tasks,i=local.taskIndex??Math.max(0,tasks.findIndex(t=>!t.done)),t=tasks[i]??tasks[0],entry=local.drafts[t.slot]??{items:t.draft?.items??[],seq:t.draft?.seq??-1};
 const words=entry.items.filter(x=>!x.startsWith("p:")),used=new Set(words),lookup=new Map(t.tokens.map(x=>[x.id,x]));
 const display=entry.items.map((id,j)=>button(esc(id.startsWith("p:")?id.slice(2):lookup.get(id)?.text||"?"),"select-chosen",`data-index="${j}" aria-label="Выбрать слово ${j+1}" aria-pressed="${local.chosen===j}"`,"chip selected"+(local.chosen===j?" focus":""))).join("");
 if(t.done)return `<div class="composer done-composer"><nav class="tasks">${tasks.map((task,j)=>button((task.done?"Готово ":"Чары ")+(j+1),"task",`data-index="${j}" aria-pressed="${j===i}"`,j===i?"active":"")).join("")}</nav><h2 class="task-prompt">${esc(t.prompt.text)}</h2><p class="done">${tasks.every(x=>x.done)?"Оба заклинания готовы. Смотри на телевизор.":"Заклинание отправлено. Перейди ко второму."}</p><div class="phrase">${entry.items.map(id=>esc(id.startsWith("p:")?id.slice(2):lookup.get(id)?.text||"")).join(" ")}</div></div>`;
 const tokens=entry.order?entry.order.map(id=>lookup.get(id)).filter(Boolean):t.tokens;
 const picks=tokens.filter(x=>!used.has(x.id));
 const chars=entry.items.map(x=>x.startsWith("p:")?x.slice(2):lookup.get(x)?.text??"").join(" ").length;
 return `<div class="composer"><nav class="tasks">${tasks.map((task,j)=>button((task.done?"Готово ":"Чары ")+(j+1),"task",`data-index="${j}" aria-pressed="${j===i}"`,j===i?"active":"")).join("")}</nav><h2 class="task-prompt">${esc(t.prompt.text)}</h2>
 <section class="arrangement"><div class="phrase" aria-label="Твой ответ">${display||"<small>Нажимай на слова ниже</small>"}</div><div class="edit-actions">${button("←","move-left",local.chosen>0?"":"disabled")}${button("→","move-right",local.chosen!==undefined&&local.chosen<entry.items.length-1?"":"disabled")}${button("Убрать","remove-word",local.chosen===undefined?"disabled":"")}${button("Назад","undo",entry.items.length?"":"disabled")}</div></section>
 <div class="bank-tools">${button("А–Я","sort","","quiet")}${button("Перемешать","shuffle","","quiet")}${button("3 слова","suggest","","quiet")}</div><div class="punct">${v.me.punct.map(p=>button(esc(p),"pick",`data-token="p:${esc(p)}"`,"chip")).join("")}</div>
 <div class="word-bank">${picks.map(x=>button(esc(x.text),"pick",`data-token="${esc(x.id)}"`,"chip "+x.kind+(entry.suggested?.includes(x.id)?" suggested":""))).join("")}</div>
 <div class="submit-strip"><small>${words.length} / 16 слов · ${chars} / 180</small>${button(t.done?"Чары отправлены":"Отправить чары","compose",words.length<3||chars>180||t.done?"disabled":"", "primary")}</div></div>`;
}
export function phone(v,local){
 if(!v.me)return join(v);
 let html="";
 if(v.phase==="lobby")html=`<section class="phone-join"><h1>Ты в круге!</h1><p>Ожидаем остальных чародеев.</p><div class="ranking">${v.players.map(p=>`<div>${esc(p.name)}</div>`).join("")}</div>${lobbyControls(v)}</section>`;
 else if(v.phase==="briefing")html=`<section class="choose-phone"><h1>Твой чародей</h1><p>Выбери героя. Если не успеешь, Баюн назначит свободного.</p><div class="avatar-carousel">${v.me.avatarOptions.map(a=>button(`<img src="${art}avatar-${esc(a.avatar)}.webp" alt=""><span>${avatarNames[a.avatar]}</span>`,"avatar",`data-avatar="${esc(a.avatar)}" ${a.available?"":"disabled"} aria-pressed="${v.me.avatar===a.avatar}"`,"avatar-pick"+(v.me.avatar===a.avatar?" active":""))).join("")}</div><h2>Две истории. Два заклинания.</h2><p>Пиши ответы, собирай фразы из чужих слов, голосуй за самые смешные чары.</p>${v.me.host?button("Начать","start","","primary"):""}</section>`;
 else if(v.phase==="warmup")html=`<section class="warm-phone"><h1>Посиделки</h1><p>По 5–12 слов. Любые ответы!</p>${v.me.warmups.map(w=>`<section class="warm-question"><h2>${esc(w.question)}</h2>${w.done?"<p class='done'>Слова отданы</p>":`<textarea maxlength="180" rows="3" data-warm="${w.index}" placeholder="Твой ответ">${esc(local.warmTexts[w.index]??"")}</textarea>${button("Отдать слова","warmup",`data-index="${w.index}"`,"primary")}`}</section>`).join("")}</section>`;
 else if(v.phase==="compose")html=compose(v,local);
 else if(v.phase==="vote")html=`<section class="vote-phone"><h1>Дуэль ${v.duel}</h1><h2>${esc(v.prompt.text)}</h2>${v.me.canVote?(v.me.done?`<p class="done">Голос принят</p>`:`${v.ballot.map((a,i)=>button(`<span class="seal">${i?"Б":"А"}</span><span>${esc(a.text)}</span>`,"vote",`data-key="${esc(a.key)}"`,"vote-answer")).join("")}${button("Пропустить","vote","data-key=\"\"","quiet")}`):"<p class='done'>Твои чары в этой дуэли. Голосуют остальные.</p>"}</section>`;
 else if(v.phase==="duelReveal")html=`<section class="vote-phone"><h1>Решение принято</h1>${v.duelResult.answers.map(a=>`<div class="result-row"><b>${esc(a.name)}</b><p>${esc(a.text)}</p><strong>+${a.points}</strong></div>`).join("")}<p>${v.duelResult.bonuses.filter(b=>b.id===v.me.id).reduce((a,b)=>a+b.points,0)? "Твои слова помогли!":"Смотри на общий экран."}</p>${v.me.host?button("Далее","next","disabled","primary"):""}</section>`;
 else if(v.phase==="reveal"||v.phase==="complete")html=`<section class="vote-phone"><h1>${v.phase==="complete"?"Победитель: "+esc(playerName(v,v.winner.id)):"Итоги круга"}</h1><div class="ranking">${[...v.players].sort((a,b)=>b.score-a.score).map(p=>`<div><span>${esc(p.name)}</span><b>${p.score}</b></div>`).join("")}</div></section>`;
 return `<div class="phone-phase phase-${v.phase}"><header class="phone-header"><span>Слово волхва<small>${v.round?"Круг "+v.round+"/3 · ":""}${phaseTitle(v)}</small></span>${timer(v)}</header>${html}</div>`;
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
