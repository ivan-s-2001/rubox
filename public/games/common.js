export const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const title=s=>`<h1>${esc(s.prompt.title)}</h1>`;
export const status=s=>s.done?'<p class="sent">Готово. Ждём других игроков.</p>':"";
export const submit=(label="Отправить")=>`<button class="primary" type="submit">${label}</button>`;
export const timer=s=>s.deadline?'<time id="countdown" aria-label="Осталось времени">…</time>':"";
export const scores=s=>'<div class="players">'+s.players.map(p=>`<span class="player ${p.answered?"done":""}"><b>${esc(p.name)}</b><small>${p.score} оч.</small>${p.answered?"<i>готово</i>":""}</span>`).join("")+'</div>';
