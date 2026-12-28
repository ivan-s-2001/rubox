import {io,type Socket} from 'socket.io-client';
import type {Ack,Command,Credential,Snapshot} from './protocol';
import './style.css';
const app=document.querySelector<HTMLElement>('#app')!;
const query=new URLSearchParams(location.search);
const phone=query.has('join')||query.get('mode')==='phone';
const key=phone?'rubox-fresh-player':'rubox-fresh-host';
let credential:Credential|null=null,view:Snapshot|null=null,socket:Socket|null=null,connected=false,error='',pending=false,requesting=false;
const uuid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const escape=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
let stage: {dispose():void}|undefined;
function clear(){socket?.disconnect();socket=null;view=null;credential=null;sessionStorage.removeItem(key);connected=false;pending=false;}
async function request(path:string,data:unknown){const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Error(result.error||'Ошибка');return result as Credential}
function attach(c:Credential){credential=c;sessionStorage.setItem(key,JSON.stringify(c));socket?.disconnect();socket=io({auth:{code:c.code,token:c.token},reconnection:true});socket.on('connect',()=>{connected=true;error='';render()});socket.on('disconnect',()=>{connected=false;pending=false;render()});socket.on('connect_error',(e)=>{connected=false;if((e as Error & {data?:{code?:string}}).data?.code==='INVALID_CREDENTIAL')clear();error=e.message;render()});socket.on('snapshot',(v:Snapshot)=>{if(view&&v.revision<view.revision)return;view=v;render()});socket.on('closed',()=>{clear();error='Комната закрыта';render()});render()}
function command(type:'ready'|'start'|'close', ready?:boolean){if(!socket?.connected||!view||pending)return;const cmd={id:uuid(),revision:view.revision,type,...(type==='ready'?{ready}:{})} as Command;pending=true;error='';render();const send=(retry:boolean)=>socket?.timeout(3000).emit('command',cmd,(err:Error|null,ack:Ack)=>{if(err&&retry&&socket?.connected){send(false);return}pending=false;if(err)error='Нет подтверждения. Проверьте подключение.';else if(!ack.ok)error=ack.error||'Действие отклонено';render()});send(true)}
function showStage(){if(phone||stage)return;void import('./stage').then(({mountStage})=>{if(!phone&&!stage)stage=mountStage(document.querySelector<HTMLElement>('#world')!)}).catch(()=>{})}
function render(){
 const old=document.querySelector<HTMLInputElement>('#name')?.value;const oldCode=document.querySelector<HTMLInputElement>('input[name=code]')?.value;
 const root=document.createElement('div');root.className=phone?'phone':'tv';
 let inner='';
 if(!credential)inner=phone?`<p class="eyebrow">RU BOX</p><h1>Войти в комнату</h1><form id="join"><label>Код комнаты<input name="code" maxlength="6" required value="${escape(oldCode||query.get('join')||'')}" autocomplete="off"></label><label>Ваше имя<input id="name" name="name" maxlength="24" required value="${escape(old||'')}" autocomplete="nickname"></label><button ${requesting?'disabled':''}>Подключиться</button></form>`:`<p class="eyebrow">RU BOX</p><h1>Начнём?</h1><p>Телефоны и телевизор должны быть в одной сети Wi-Fi.</p><button id="create" ${requesting?'disabled':''}>Создать комнату</button>`;
 else if(!view)inner=`<h1>Подключение…</h1><p>Комната ${escape(credential.code)}</p><button id="forget">Вернуться</button>`;
 else {
 const v=view,ready=v.players.filter(p=>p.ready&&p.online).length;
 const roster=`<ul class="roster">${v.players.map((p,i)=>`<li><b>${i+1}</b><span>${escape(p.name)}</span><small>${p.online?(p.ready?'Готов':'В комнате'):'Не в сети'}</small></li>`).join('')}</ul>`;
 if(v.role==='host')inner=`<p class="eyebrow">Комната ${escape(v.code)}</p><h1>${v.phase==='lobby'?'Подключайтесь':'Сессия открыта'}</h1>${v.phase==='lobby'?`<div class="lobby"><div class="join-card">${v.joinUrls.length?`<img class="qr" src="/api/qr?code=${v.code}&index=0" alt="QR-код комнаты"><p class="address">${escape(v.joinUrls[0])}</p>`:'<p>Нет доступного локального адреса. Подключите ПК к Wi-Fi.</p>'}<strong class="code">${v.code}</strong></div><div><h2>Игроки · ${ready}/${v.players.length}</h2>${roster}<p>Нужно не менее ${v.minimum} готовых игроков.</p></div></div><button id="start" ${pending||!connected||v.players.length<v.minimum||ready!==v.players.length?'disabled':''}>Открыть сессию</button>`:`<p>Сетевое подключение проверено. Игра пока не добавлена.</p>${roster}`}<button class="secondary" id="close" ${pending||!connected?'disabled':''}>Закрыть комнату</button>`;
 else inner=`<p class="eyebrow">Комната ${escape(v.code)}</p><h1>${v.phase==='lobby'?'Вы в комнате':'Сессия открыта'}</h1><p class="identity">${escape(v.players.find(p=>p.id===v.me.id)?.name||'')}</p>${v.phase==='lobby'?`<p>Готовы: ${ready} из ${v.players.length}</p><button id="ready" ${pending||!connected?'disabled':''}>${v.me.ready?'Отменить готовность':'Я готов'}</button>`:'<p>Ждём игру на общем экране.</p>'}`;
 }
 root.innerHTML=`${inner}<p class="status" role="status">${escape(error||(!connected&&credential?'Связь восстанавливается…':''))}</p>`;
 let content=document.querySelector('#content');
 if(!content){app.innerHTML='<div id="world" aria-hidden="true"></div><div id="content"></div>';content=document.querySelector('#content')}
 content!.replaceChildren(root);showStage();
 root.querySelector('#create')?.addEventListener('click',async()=>{if(requesting)return;requesting=true;error='';render();try{attach(await request('/api/create',{}))}catch(e){error=String((e as Error).message)}finally{requesting=false;render()}});
 root.querySelector<HTMLFormElement>('#join')?.addEventListener('submit',async e=>{e.preventDefault();if(requesting)return;const fd=new FormData(e.currentTarget as HTMLFormElement);requesting=true;error='';render();try{attach(await request('/api/join',{code:fd.get('code'),name:fd.get('name')}))}catch(e){error=String((e as Error).message)}finally{requesting=false;render()}});
 root.querySelector('#forget')?.addEventListener('click',()=>{clear();error='';render()});
 root.querySelector('#start')?.addEventListener('click',()=>command('start'));root.querySelector('#close')?.addEventListener('click',()=>{if(confirm('Закрыть комнату для всех?'))command('close')});root.querySelector('#ready')?.addEventListener('click',()=>command('ready',view?.role==='player'?!view.me.ready:false));
}
try{const saved=JSON.parse(sessionStorage.getItem(key)||'null') as Credential|null;if(saved&&(!query.get('join')||saved.code===query.get('join')?.toUpperCase()))attach(saved);else render()}catch{render()}
window.addEventListener('pagehide',()=>stage?.dispose());
