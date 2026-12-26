import {esc,title,status,submit,timer} from "./common.js";
export const theme="spoil";
export function tv(s){
 if(s.phase==="instructions")return `<section class="scene spoil-stage"><div class="eyebrow">Надя Негодяева представляет</div>${title(s)}<p>${esc(s.prompt.instruction)}</p><p class="scene-note">Сочините по одной смешной фразе. Затем каждый голосует за чужую.</p></section>`;
 if(s.phase==="answer")return `<section class="scene spoil-stage"><div class="paper">${title(s)}<p>${esc(s.prompt.instruction)}</p></div>${timer(s)}<p class="scene-note">Печатные машинки работают…</p></section>`;
 if(s.phase==="vote")return `<section class="scene spoil-stage"><h1>Испортилось блестяще!</h1>${timer(s)}<div class="quotes">${s.options.map((o,i)=>`<div class="quote"><span>${i+1}.</span> ${esc(o.text)}</div>`).join("")}</div></section>`;
 return `<section class="scene spoil-stage"><h1>Подводим итоги</h1><div class="quotes">${s.result.rows.map(r=>`<div class="quote"><strong>+${r.points}</strong> ${esc(r.text)} <small>${esc(r.name)}</small></div>`).join("")||"Никто не успел написать."}</div></section>`;
}
export function phone(s){
 if(s.phase==="instructions")return `<h1>Ложка дёгтя</h1><p>Продолжи фразу самым неожиданным и смешным образом. За каждую поддержку +100 очков.</p>`;
 if(s.phase==="answer")return `${title(s)}<p>${esc(s.prompt.instruction)}</p>${timer(s)}${s.done?status(s):'<form data-act="submit"><label>Твоя фраза<textarea name="value" maxlength="160" required rows="4" placeholder="А оказалось, что…"></textarea></label>'+submit()+'</form>'}`;
 if(s.phase==="vote")return `<h1>Что смешнее?</h1>${timer(s)}${s.done?status(s):s.options.map(o=>`<button class="vote" data-vote="${esc(o.key)}" ${o.self?"disabled":""}>${esc(o.text)}${o.self?"<small>Твой ответ</small>":""}</button>`).join("")}`;
 return `<h1>Раунд окончен</h1><p>Твои очки: ${s.players.find(p=>p.id===s.me.id)?.score??0}</p>`;
}
