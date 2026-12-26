import {esc,title,status,submit,timer} from "./common.js";
export const theme="wave";
export function tv(s){
 if(s.phase==="reveal")return `<section class="scene wave-stage"><h1>Совпали!</h1><div class="word-cloud">${s.result.groups.sort((a,b)=>b.names.length-a.names.length).map(g=>`<div class="word ${g.names.length>1?"match":""}"><b>${esc(g.word)}</b><small>${esc(g.names.join(" · "))}</small></div>`).join("")||"Нет ответов."}</div><p>Каждое совпадение даёт всем участникам +100 за каждого соавтора.</p></section>`;
 return `<section class="scene wave-stage"><div class="eyebrow">Радио Волна и Шорох</div><div class="wave-symbol" aria-hidden="true">≈</div>${title(s)}<p>${esc(s.prompt.instruction)} Совпадите с друзьями.</p>${timer(s)}</section>`;
}
export function phone(s){
 if(s.phase==="instructions")return '<h1>На одной волне</h1><p>Напишите до трёх коротких ассоциаций. Слово, совпавшее с ответом друга, приносит вам обоим 100 очков. Если совпали втроём, каждому +200.</p>';
 if(s.phase==="answer")return `${title(s)}${timer(s)}${s.done?status(s):`<form data-act="words"><label>Первая ассоциация<input name="word" maxlength="35" placeholder="Слово" required></label><label>Вторая<input name="word" maxlength="35" placeholder="Необязательно"></label><label>Третья<input name="word" maxlength="35" placeholder="Необязательно"></label>${submit("Отправить слова")}</form>`}`;
 return `<h1>Результат</h1><p>За раунд +${s.result.rows.find(r=>r.id===s.me.id)?.points??0} оч.</p><div class="word-cloud">${s.result.groups.filter(g=>g.ids.includes(s.me.id)).map(g=>`<div class="word"><b>${esc(g.word)}</b><small>${g.names.length>1?"Совпало: "+esc(g.names.join(", ")):"Только у тебя"}</small></div>`).join("")}</div>`;
}
