import type {HostView,PlayerView} from '../../protocol';
const h=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const fmt=(n:number|null|undefined)=>n==null?'—':new Intl.NumberFormat('ru-RU').format(n);
export function hostGameHTML(v:HostView,disabled:boolean){
 const g=v.game!;const ranks=g.ranks.map(r=>`<li><b>${r.rank}.</b> ${h(v.players.find(p=>p.id===r.id)?.name)} <strong>${fmt(r.score)}</strong></li>`).join('');
 const rows=(g.result?.rows||[]).map(r=>`<li>${h(v.players.find(p=>p.id===r.id)?.name)} <b>${fmt(r.guess)}</b> <span>+${r.points}</span></li>`).join('');
 return `<section class="game-readout" data-phase="${g.phase}"><p class="eyebrow">На глаз! · ${g.round}/${g.totalRounds}${g.multiplier===2?' · двойные очки':''}</p>${g.question?`<h1>${h(g.question.text)}</h1>`: '<h1>Итоги партии</h1>'}<div class="game-compact">${g.phase==='prompt'? `<p>Ответили ${g.players.filter(p=>p.submitted).length} из ${g.players.length} · <span data-deadline="${g.deadlineAt}"></span></p>`:g.result?`<h2>${fmt(g.result.answer)} ${h(g.question?.unit||'')}</h2><p>${h(g.result.explanation)}</p>`:''}</div><div class="fallback-details">${g.phase==='reveal'? `<ul>${rows}</ul>`:g.phase==='score'||g.phase==='final'?`<ul>${ranks}</ul>`:''}</div></section><nav class="game-actions">${g.phase==='reveal'||g.phase==='score'?`<button id="advance" ${disabled?'disabled':''}>Дальше</button>`:''}${g.phase==='final'?`<button id="return" ${disabled?'disabled':''}>Сыграть снова</button>`:''}<button class="secondary" id="close" ${disabled?'disabled':''}>Закрыть комнату</button></nav>`;
}
const key=(v:PlayerView)=>'rubox-na-glaz-draft:'+v.code+':'+v.me.id+':'+v.gameEpoch+':'+v.game?.phaseId;
export function playerGameHTML(v:PlayerView,disabled:boolean){
 const g=v.game!;const prefix='rubox-na-glaz-draft:'+v.code+':'+v.me.id+':';for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith(prefix)&&(k!==key(v)||g.submitted||g.phase!=='prompt'))sessionStorage.removeItem(k)}const draft=sessionStorage.getItem(key(v))||'';
 const row=g.result?.rows.find(r=>r.id===v.me.id);
 const header=`<p class="eyebrow">На глаз! · Раунд ${g.round}/${g.totalRounds}</p><p class="phone-score">Ваш счёт: <b>${fmt(g.score)}</b>${g.multiplier===2?' · двойные очки':''}</p>`;
 if(g.phase==='prompt')return header+`<h1>${h(g.question?.text)}</h1><p class="countdown" data-deadline="${g.deadlineAt}"></p>${g.submitted?`<div class="receipt"><b>Ответ принят</b><strong>${fmt(g.guess)} ${h(g.question?.unit||'')}</strong><p>Ждём остальных.</p></div>`:`<form id="guess-form"><label>Ваш ответ · ${h(g.question?.unit||'')}<input id="guess" inputmode="numeric" autocomplete="off" maxlength="11" pattern="-?[0-9]{1,10}" required value="${h(draft)}"></label><div class="keypad" aria-label="Цифровая клавиатура">${['1','2','3','4','5','6','7','8','9','−','0','⌫'].map(k=>`<button type="button" data-key="${k}" aria-label="${k==='⌫'?'Удалить цифру':k==='−'?'Знак минус':k}">${k}</button>`).join('')}</div><button id="submit-guess" ${disabled?'disabled':''}>Отправить ответ</button></form>`}`;
 if(g.phase==='final'){const rank=g.ranks?.find(r=>r.id===v.me.id);return header+`<h1>Партия завершена</h1><div class="receipt"><b>${rank?.rank??'—'} место</b><strong>${fmt(g.score)} очков</strong></div><p>Ждём решения ведущего.</p>`}
 return header+`<h1>${g.phase==='reveal'?'Правильный ответ':'Результат раунда'}</h1><div class="receipt"><strong>${fmt(g.result?.answer)} ${h(g.question?.unit||'')}</strong><p>Ваш ответ: ${fmt(row?.guess)}</p><p>Разница: ${fmt(row?.distance)}</p><b>+${row?.points??0} очков</b></div><p>${h(g.result?.explanation||'')}</p>`;
}
export function wireGuess(root:HTMLElement,v:PlayerView,submit:(n:number)=>void){
 const form=root.querySelector<HTMLFormElement>('#guess-form'),field=root.querySelector<HTMLInputElement>('#guess');if(!form||!field)return;
 const store=()=>sessionStorage.setItem(key(v),field.value);
 field.addEventListener('input',store);
 root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button=>button.addEventListener('click',()=>{const k=button.dataset.key!;if(k==='⌫')field.value=field.value.slice(0,-1);else if(k==='−')field.value=field.value.startsWith('-')?field.value.slice(1):'-'+field.value;else if(field.value.length<11)field.value+=k;store()}));
 form.addEventListener('submit',e=>{e.preventDefault();if(!/^-?\d{1,10}$/.test(field.value)||!Number.isSafeInteger(Number(field.value))||Math.abs(Number(field.value))>1e9){field.setCustomValidity('Введите целое число от −1 000 000 000 до 1 000 000 000');field.reportValidity();field.setCustomValidity('');return}submit(Number(field.value))});
}
