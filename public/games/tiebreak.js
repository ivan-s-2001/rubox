import {esc,timer,submit} from "./common.js";
import {identity} from "./chrome.js";
export function tieTV(s){
 const t=s.tie;
 if(s.phase==="tie-answer")return `<section class="scene tie-stage"><p class="eyebrow">${identity(s).tie} · Попытка ${t.attempt}/3</p><h1>${esc(t.prompt.title)}</h1>${timer(s)}<p>Побеждает ближайший к верному числу. Остальные смотрят.</p><div class="tie-names">${s.players.filter(p=>t.contenders.includes(p.id)).map(p=>`<span>${esc(p.name)}</span>`).join("")}</div></section>`;
 return `<section class="scene tie-stage"><p class="eyebrow">Верное число</p><h1>${t.result.correct}</h1><div class="year-points">${t.result.rows.map(r=>`<div><b>${esc(r.name)}</b><strong>${r.answer??"Нет ответа"}</strong><small>${r.error===null?"Без ответа":"Отклонение: "+r.error}</small></div>`).join("")}</div><p>${t.result.contenders.length===1?"Победитель определён!":t.attempt<3?"Снова ничья. Следующая попытка.":"Ничья после трёх попыток. Победит заранее зафиксированный случайный жребий."}</p></section>`;
}
export function tiePhone(s){
 const t=s.tie;
 if(s.phase==="tie-reveal")return `<h1>Верное число: ${t.result.correct}</h1><p>${t.result.contenders.length===1?"Тай-брейк завершён.":"Пока ничья."}</p>`;
 if(!t.eligible)return '<h1>Тай-брейк</h1><p>Лидеры отвечают. Смотрим на телевизор.</p>';
 return `<h1>${esc(t.prompt.title)}</h1><p>Чем ближе число к верному ответу, тем лучше.</p>${timer(s)}${t.done?'<p class="sent">Ответ принят.</p>':`<form data-act="submit"><label>Число<input type="number" inputmode="numeric" name="value" min="0" max="100000" required></label>${submit("Зафиксировать ответ")}</form>`}`;
}
