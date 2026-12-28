import type {HostView,PlayerView} from '../../protocol';
const h=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const fmt=(n:number|null|undefined)=>n==null?'—':new Intl.NumberFormat('ru-RU').format(n);
export type GuessValue=number|{lower:number;upper:number}|{direction:'left'|'right'|'equal';gap:number};
const modeTitle={single:'Оценка',range:'Интервал',recheck:'Второй шанс',difference:'Сравнение'} as const;
const directionTitle={left:'Первый',right:'Второй',equal:'Поровну'};
function question(g:NonNullable<HostView['game']>|NonNullable<PlayerView['game']>){
 const q=g.question;if(!q)return '';
 return `<h1>${h(q.text)}</h1>${q.comparison?`<details class="compare-details" ${matchMedia('(max-width:430px) and (max-height:700px)').matches?'':'open'}><summary>Посмотреть обе величины</summary><div class="compare-pair"><p><b>1</b> ${h(q.comparison.leftText)}</p><p><b>2</b> ${h(q.comparison.rightText)}</p></div></details>`:''}`;
}
function phaseHint(g:NonNullable<HostView['game']>|NonNullable<PlayerView['game']>){
 if(!g.hint)return '';return g.hint.median==null?`<p>Нет оценок для подсказки</p>`:`<div class="receipt hint-card"><b>Медиана · ${g.hint.count} участников</b><strong>${fmt(g.hint.median)} ${h(g.question?.unit||'')}</strong></div>`;
}
export function hostGameHTML(v:HostView,disabled:boolean){
 const g=v.game!;const ranks=g.ranks.map(r=>`<li><b>${r.rank}.</b> ${h(v.players.find(p=>p.id===r.id)?.name)} <strong>${fmt(r.score)}</strong></li>`).join('');
 const rows=(g.result?.rows||[]).map(r=>`<li>${h(v.players.find(p=>p.id===r.id)?.name)} <b>${r.range?`${fmt(r.range.lower)} – ${fmt(r.range.upper)}`:fmt(r.guess)}${r.direction?' · '+directionTitle[r.direction]:''}</b> <span>+${r.points}</span></li>`).join('');
 return `<section class="game-readout" data-phase="${g.phase}"><p class="eyebrow">На глаз! · ${g.round}/${g.totalRounds} · ${modeTitle[g.roundKind]}${g.multiplier===2?' · двойные очки':''}</p>${g.question?question(g): '<h1>Итоги партии</h1>'}<div class="game-compact">${g.phase==='prompt'||g.phase==='revise'? `<p>Ответили ${g.players.filter(p=>p.submitted).length} из ${g.players.length} · <span data-deadline="${g.deadlineAt}"></span></p>${g.phase==='revise'?phaseHint(g):''}`:g.phase==='hint'?phaseHint(g):g.result?`<h2>${fmt(g.result.answer)} ${h(g.question?.unit||'')}</h2><p>${h(g.result.explanation)}</p>`:''}</div><div class="fallback-details">${g.phase==='reveal'? `<ul>${rows}</ul>`:g.phase==='score'||g.phase==='final'?`<ul>${ranks}</ul>`:''}</div></section><nav class="game-actions">${g.phase==='reveal'||g.phase==='score'?`<button id="advance" ${disabled?'disabled':''}>Дальше</button>`:''}${g.phase==='final'?`<button id="return" ${disabled?'disabled':''}>Сыграть снова</button>`:''}<button class="secondary" id="close" ${disabled?'disabled':''}>Закрыть комнату</button></nav>`;
}
const key=(v:PlayerView)=>'rubox-na-glaz-draft:'+v.code+':'+v.me.id+':'+v.gameEpoch+':'+v.game?.phaseId;
type Draft={guess?:string;lower?:string;upper?:string;direction?:'left'|'right'|'equal'};
function draftFor(v:PlayerView):Draft{try{const d=JSON.parse(sessionStorage.getItem(key(v))||'{}');return d&&typeof d==='object'?d:{}}catch{return {}}}
const keypad=()=>`<div class="keypad" aria-label="Цифровая клавиатура">${['1','2','3','4','5','6','7','8','9','−','0','⌫'].map(k=>`<button type="button" data-key="${k}" aria-label="${k==='⌫'?'Удалить цифру':k==='−'?'Знак минус':k}">${k}</button>`).join('')}</div>`;
function input(id:string,value:string,label:string){return `<label>${h(label)}<input id="${id}" inputmode="numeric" autocomplete="off" maxlength="11" pattern="-?[0-9]{1,10}" required value="${h(value)}"></label>`}
function form(v:PlayerView,d:Draft,disabled:boolean){
 const g=v.game!;const range=g.roundKind==='range',diff=g.roundKind==='difference',revision=g.phase==='revise';
 return `<form id="guess-form">${range?`<div class="range-inputs">${input('lower',d.lower||'','От')}${input('upper',d.upper||'','До')}</div><small>Укажите интервал. Чем уже попадание, тем больше очков.</small>`:diff?`<fieldset class="direction"><legend>У кого значение больше?</legend>${(['left','right','equal'] as const).map(x=>`<label><input type="radio" name="direction" value="${x}" ${d.direction===x?'checked':''} required><span>${directionTitle[x]}</span></label>`).join('')}</fieldset>${input('guess',d.guess||'','На сколько · '+(g.question?.unit||''))}`:input('guess',d.guess??(revision&&g.firstGuess!=null?String(g.firstGuess):''),'Ваш ответ · '+(g.question?.unit||''))}${keypad()}<div class="answer-actions ${revision?'two':''}"><button id="submit-guess" ${disabled?'disabled':''}>${revision?'Изменить':'Отправить ответ'}</button>${revision?`<button type="button" id="keep-guess" class="secondary" ${disabled?'disabled':''}>Оставить ответ</button>`:''}</div></form>`;
}
export function playerGameHTML(v:PlayerView,disabled:boolean){
 const g=v.game!;const prefix='rubox-na-glaz-draft:'+v.code+':'+v.me.id+':';for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith(prefix)&&(k!==key(v)||g.submitted||!['prompt','revise'].includes(g.phase)))sessionStorage.removeItem(k)}const d=draftFor(v);
 const row=g.result?.rows.find(r=>r.id===v.me.id);
 const header=`<p class="eyebrow">На глаз! · ${modeTitle[g.roundKind]} · ${g.round}/${g.totalRounds}</p><p class="phone-score">Ваш счёт: <b>${fmt(g.score)}</b>${g.multiplier===2?' · двойные очки':''}</p>`;
 if(g.phase==='hint')return header+question(g)+phaseHint(g)+`<p class="countdown" data-deadline="${g.deadlineAt}"></p><p>После подсказки можно один раз изменить ответ.</p>`;
 if(g.phase==='prompt'||g.phase==='revise'){
 const receipt=g.range?`${fmt(g.range.lower)} – ${fmt(g.range.upper)}`:fmt(g.guess);
 return header+question(g)+`<p class="countdown" data-deadline="${g.deadlineAt}"></p>${g.phase==='revise'?phaseHint(g):''}${g.submitted?`<div class="receipt"><b>Ответ принят</b><strong>${receipt} ${h(g.question?.unit||'')}</strong>${g.direction?`<p>${directionTitle[g.direction]}</p>`:''}<p>Ждём остальных.</p></div>`:g.canSubmit?form(v,d,disabled):'<div class="receipt"><b>Вы пропустили первую оценку</b><p>Ждём раскрытия ответа.</p></div>'}`;
 }
 if(g.phase==='final'){const rank=g.ranks?.find(r=>r.id===v.me.id);return header+`<h1>Партия завершена</h1><div class="receipt"><b>${rank?.rank??'—'} место</b><strong>${fmt(g.score)} очков</strong></div><p>Ждём решения ведущего.</p>`}
 const personal=row?.range?`${fmt(row.range.lower)} – ${fmt(row.range.upper)} · ${row.range.hit?'попадание':'мимо'}`:fmt(row?.guess);
 return header+`<h1>${g.phase==='reveal'?'Правильный ответ':'Результат раунда'}</h1><div class="receipt"><strong>${fmt(g.result?.answer)} ${h(g.question?.unit||'')}</strong>${g.result?.comparison?`<p>Первый: ${fmt(g.result.comparison.left.answer)} · Второй: ${fmt(g.result.comparison.right.answer)}</p>`:''}<p>Ваш ответ: ${personal}</p>${row?.direction?`<p>Сравнение: ${directionTitle[row.direction]} · ${row.directionCorrect?'верно':'неверно'}</p>`:''}${row?.range?`<p>Ширина: ${fmt(row.range.width)}</p>`:`<p>Разница: ${fmt(row?.distance)}</p>`}<b>+${row?.points??0} очков</b></div><p>${h(g.result?.explanation||'')}</p>`;
}
export function wireGuess(root:HTMLElement,v:PlayerView,submit:(n:GuessValue)=>void,keep:()=>void){
 const form=root.querySelector<HTMLFormElement>('#guess-form');if(!form)return;const fields=[...form.querySelectorAll<HTMLInputElement>('input[inputmode=numeric]')];let field=fields[0];if(!field)return;
 const direction=()=>form.querySelector<HTMLInputElement>('input[name=direction]:checked')?.value as Draft['direction']|undefined;
 const store=()=>{const d:Draft={};for(const input of fields)d[input.id as 'guess'|'lower'|'upper']=input.value;if(direction())d.direction=direction();sessionStorage.setItem(key(v),JSON.stringify(d))};
 for(const f of fields){f.addEventListener('focus',()=>field=f);f.addEventListener('input',store)}form.querySelectorAll('input[name=direction]').forEach(x=>x.addEventListener('change',store));
 root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button=>button.addEventListener('click',()=>{const k=button.dataset.key!;if(k==='⌫')field.value=field.value.slice(0,-1);else if(k==='−')field.value=field.value.startsWith('-')?field.value.slice(1):'-'+field.value;else if(field.value.length<11)field.value+=k;store()}));
 form.querySelector('#keep-guess')?.addEventListener('click',keep);
 form.addEventListener('submit',e=>{e.preventDefault();const valid=(f:HTMLInputElement)=>/^-?\d{1,10}$/.test(f.value)&&Number.isSafeInteger(Number(f.value))&&Math.abs(Number(f.value))<=1e9;const fail=(f:HTMLInputElement,msg:string)=>{f.setCustomValidity(msg);f.reportValidity();f.setCustomValidity('')};
 const bad=fields.find(f=>!valid(f));if(bad){fail(bad,'Введите целое число от −1 000 000 000 до 1 000 000 000');return}if(v.game?.roundKind==='range'){const lower=Number(fields[0].value),upper=Number(fields[1].value);if(lower>upper){fail(fields[1],'Верхняя граница не может быть меньше нижней');return}submit({lower,upper})}else if(v.game?.roundKind==='difference'){const dir=direction(),gap=Number(field.value);if(!dir||gap<0){fail(field,'Выберите сторону и введите неотрицательную разницу');return}submit({direction:dir,gap})}else submit(Number(field.value))});
}
