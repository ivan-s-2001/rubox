import type {HostView} from '../../protocol';
type Status='thinking'|'accepted'|'skipped'|'offline'|'done';
const labels:Record<Status,string>={thinking:'Думает',accepted:'Ответ принят',skipped:'Пропуск',offline:'Нет связи',done:'Партия завершена'};
const escape=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const icons:Record<Status,string>={
 thinking:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
 accepted:'<path d="m5 12 4 4 10-10"/>',
 skipped:'<path d="m6 6 12 12M18 6 6 18"/>',
 offline:'<path d="M5 10c4-4 10-4 14 0M8 13c2-2 6-2 8 0M11 16h2M4 4l16 16"/>',
 done:'<path d="M5 12l4 4L19 6M5 20h14"/>'
};
export interface StatusSeat {id:string;seat:number;name:string;status:Status;score:number;portrait:string}
export function statusSeats(view:HostView):StatusSeat[]{
 const game=view.game;if(!game)return [];
 return game.players.map((p,i)=>{
  const roomPlayer=view.players.find(q=>q.id===p.id);
  const state=p.status;
  const row=game.result?.rows.find(r=>r.id===p.id);
  let status:Status=state??(game.phase==='final'?'done':game.phase==='reveal'||game.phase==='score'?row&&(row.guess!==null||row.range)?'accepted':'skipped':game.phase==='hint'&&!p.submitted?'skipped':p.submitted?'accepted':'thinking');
  if(roomPlayer&&!roomPlayer.online)status='offline';
  const seat=Number.isInteger(p.seat)&&p.seat>=0?p.seat:i;
  return {id:p.id,seat,name:p.name,status,score:p.score,portrait:'/lab-portraits/'+String(seat+1).padStart(2,'0')+'.webp'};
 }).sort((a,b)=>a.seat-b.seat);
}
export function statusRail(view:HostView):string{
 const players=statusSeats(view);if(!players.length)return '';
 return `<aside class="status-rail" data-dense="${players.length>6}" aria-label="Состояние участников"><ul data-count="${players.length}">${players.map(p=>`<li class="status-seat" data-status="${p.status}" data-seat="${p.seat+1}" data-player="${escape(p.id)}" aria-label="${escape(p.name)}: ${labels[p.status]}"><div class="status-portrait"><img src="${p.portrait}" alt="" decoding="async" loading="eager"><span class="status-number" aria-hidden="true">${p.seat+1}</span><span class="status-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${icons[p.status]}</svg></span></div><div class="status-copy"><strong class="status-name" title="${escape(p.name)}">${escape(p.name)}</strong><small class="status-label">${labels[p.status]}</small></div></li>`).join('')}</ul></aside>`;
}

/** Reparent existing portrait nodes across envelopes so accepted-state updates do not re-decode portraits. */
export function reconcileStatusRail(root:HTMLElement,oldRail:HTMLElement|null){
 const next=root.querySelector<HTMLElement>('.status-rail');if(!oldRail||!next)return;
 const oldSeats=[...oldRail.querySelectorAll<HTMLElement>('.status-seat')],newSeats=[...next.querySelectorAll<HTMLElement>('.status-seat')];
 if(oldSeats.length!==newSeats.length||oldSeats.some((s,i)=>s.dataset.player!==newSeats[i].dataset.player))return;
 for(let i=0;i<oldSeats.length;i++){const a=oldSeats[i],b=newSeats[i];if(a.dataset.status!==b.dataset.status){a.dataset.status=b.dataset.status;a.setAttribute('aria-label',b.getAttribute('aria-label')||'');const icon=a.querySelector('.status-icon'),nextIcon=b.querySelector('.status-icon');if(icon&&nextIcon)icon.replaceChildren(...nextIcon.childNodes);const label=a.querySelector('.status-label');if(label)label.textContent=b.querySelector('.status-label')?.textContent||''}
  const name=a.querySelector<HTMLElement>('.status-name'),nextName=b.querySelector<HTMLElement>('.status-name');if(name&&nextName&&name.textContent!==nextName.textContent){name.textContent=nextName.textContent;name.title=nextName.title;a.setAttribute('aria-label',b.getAttribute('aria-label')||'')}
 }
 next.replaceWith(oldRail);
}
