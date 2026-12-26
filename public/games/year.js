import {esc,title,status,submit,timer} from "./common.js";
export const theme="year";
export function tv(s){
 if(s.phase==="reveal")return `<section class="scene year-stage"><div class="year-result">${s.result.correct}</div><p>${esc(s.result.fact)}</p><div class="year-points">${s.result.rows.map(r=>`<div><b>${esc(r.name)}</b><strong>${r.answer??"Нет ответа"}</strong><small>+${r.points}</small></div>`).join("")}</div></section>`;
 return `<section class="scene year-stage"><div class="eyebrow">Архив Семёна Хронографа</div>${title(s)}<div class="timeline"><span>${s.prompt.min}</span><b>?</b><span>${s.prompt.max}</span></div>${timer(s)}<p>Чем ближе к правильному году, тем больше очков.</p></section>`;
}
export function phone(s){
 if(s.phase==="instructions")return '<h1>Это когда было?</h1><p>Укажи год события. Точное попадание даёт 1000 очков; за год ошибки вычитается 25, минимум 0.</p>';
 if(s.phase==="answer")return `${title(s)}${timer(s)}${s.done?status(s):`<form data-act="submit"><label>Год<input name="value" type="number" inputmode="numeric" min="${s.prompt.min}" max="${s.prompt.max}" step="1" required placeholder="Например, 1999"></label>${submit("Зафиксировать год")}</form>`}`;
 return `<h1>${s.result.correct}</h1><p>${esc(s.result.fact)}</p><b>+${s.result.rows.find(r=>r.id===s.me.id)?.points??0} оч.</b>`;
}
