import './ability-tv.css';

/** Only the server's explicitly public played-ability log belongs here. Never pass a private hand or peek. */
export interface PublicAbilityEvent {
 id:string; playerId:string; kind:string; title:string; text:string;
 targetId?:string; categoryId?:string; categoryTitle?:string; round:number;
}
type PlayerIdentity={id:string;name:string};
const node=(tag:string,cls?:string,text?:string)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function card(event:PublicAbilityEvent,users:PlayerIdentity[]){const names=new Map(users.map(p=>[p.id,p.name]));const c=node('article','bkr-ability-card');c.dataset.eventId=event.id;c.append(node('header','bkr-ability-eyebrow','ОСОБОЕ УСЛОВИЕ'));const art=document.createElement('img');art.src='/bunker-art/ability.webp';art.alt='';art.draggable=false;art.className='bkr-ability-art';c.append(art,node('h2','bkr-ability-title',event.title),node('p','bkr-ability-effect',event.text));const foot=node('footer','bkr-ability-meta');foot.append(node('strong','bkr-ability-player',names.get(event.playerId)??'Участник'));if(event.targetId&&event.targetId!==event.playerId)foot.append(node('span','bkr-ability-target','Цель: '+(names.get(event.targetId)??'Участник')));if(event.categoryTitle)foot.append(node('span','bkr-ability-target',event.categoryTitle));foot.append(node('span','bkr-ability-round','Раунд '+event.round));c.append(foot);return c}
function button(text:string,fn:()=>void,cls=''){const b=node('button','bkr-control '+cls,text) as HTMLButtonElement;b.type='button';b.onclick=fn;return b}
export function createBunkerAbilityTV(root:HTMLElement){
 let queued:Array<{event:PublicAbilityEvent;users:PlayerIdentity[]}>=[];
 let gameId='',seen=new Set<string>(),auto:HTMLElement|null=null,closeTimer:number|undefined,history:HTMLDialogElement|null=null,initialized=false,phase='';
 function clearAuto(){if(closeTimer!==undefined){clearTimeout(closeTimer);closeTimer=undefined}auto?.remove();auto=null}
 function clearPending(){queued=[];clearAuto()}
 function advanceAuto(){clearAuto();const next=queued.shift();if(next)show(next.event,next.users)}
 function stopHistory(){history?.close();history?.remove();history=null}
 function show(event:PublicAbilityEvent,users:PlayerIdentity[]){clearAuto();const overlay=node('div','bkr-ability-auto');overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');overlay.append(card(event,users),button('×',advanceAuto,'bkr-ability-dismiss'));overlay.querySelector('button')!.setAttribute('aria-label','Закрыть спецусловие');root.append(overlay);auto=overlay;closeTimer=window.setTimeout(advanceAuto,Math.min(8500,Math.max(5000,3500+event.text.length*25)))}
 function open(events:PublicAbilityEvent[],users:PlayerIdentity[]){clearPending();stopHistory();if(!events.length)return;const d=node('dialog','bkr-fact-modal bkr-ability-dialog') as HTMLDialogElement;const heading=node('h2','bkr-modal-title','Разыгранные особые условия');const area=node('div','bkr-ability-history-body');const list=node('nav','bkr-ability-history-list');list.setAttribute('aria-label','Разыгранные карты');const selected=node('div','bkr-ability-selected');const choose=(e:PublicAbilityEvent,b:HTMLButtonElement)=>{for(const x of list.querySelectorAll('button'))x.removeAttribute('aria-current');b.setAttribute('aria-current','true');selected.replaceChildren(card(e,users))};for(const event of [...events].reverse()){const name=users.find(p=>p.id===event.playerId)?.name??'Участник';const b=button('',()=>choose(event,b),'bkr-ability-log-item');b.append(node('strong','',event.title),node('span','',name+' · Раунд '+event.round));list.append(b);if(!selected.firstChild)choose(event,b)}area.append(list,selected);d.append(heading,area,button('Закрыть',()=>d.close(),'bkr-primary'));d.addEventListener('close',()=>{d.remove();if(history===d)history=null},{once:true});d.addEventListener('click',e=>{if(e.target===d)d.close()});root.append(d);history=d;d.showModal()}
 return {
  update(nextGame:string,events:PublicAbilityEvent[],nextPhase:string,users:PlayerIdentity[]){
   if(!initialized||gameId!==nextGame){clearPending();stopHistory();seen=new Set(events.map(e=>e.id));gameId=nextGame;phase=nextPhase;initialized=true;return}
   if(nextPhase!==phase){clearPending();phase=nextPhase}
   const fresh=events.filter(e=>!seen.has(e.id));for(const e of fresh)seen.add(e.id);
   if(nextPhase==='discussion'&&fresh.length){queued.push(...fresh.map(event=>({event,users:[...users]})));if(!auto)advanceAuto()}
  },
  historyButton(events:PublicAbilityEvent[],users:PlayerIdentity[]){if(!events.length)return null;const b=button('Особые · '+events.length,()=>open(events,users),'bkr-detail-button bkr-ability-history-button');b.setAttribute('aria-label','Разыгранные особые условия: '+events.length);return b},
  dispose(){clearPending();stopHistory();seen.clear()}
 }
}

