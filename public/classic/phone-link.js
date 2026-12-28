/** Scoped classic TV client. Private pack and answers never leave this client
 * before their actual reveal. Polling is serialized with cumulative ack. */
export class ClassicRoomLink{
 constructor({onState=()=>{},onAction=()=>{},onIdle=()=>{},snapshot=()=>{},onError=()=>{}}={}){Object.assign(this,{onState,onAction,onIdle,snapshot,onError});this.code="";this.token="";this.ackThrough=0;this.state=null;this.timer=null;this.generation=0;this.dirty=true;this.network=null}
 async request(path,body=null){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);const opts={cache:"no-store",headers:{},signal:controller.signal};if(this.token)opts.headers.Authorization="Bearer "+this.token;if(body){opts.method="POST";opts.headers["Content-Type"]="application/json";opts.body=JSON.stringify(body)}try{const r=await fetch(path,opts),v=await r.json();if(!r.ok)throw Error(v.error||v.message||"Нет связи с комнатой");return v}finally{clearTimeout(timer)}}
 async create(kind){this.stop();const gen=this.generation;this.token="";this.code="";this.ackThrough=0;const r=await this.request("/api/classic/action",{action:"create",kind});if(gen!==this.generation)return;this.code=r.code;this.token=r.token;this.joinUrl=r.joinUrl;this.network=r.network;this.state=r.state;this.onState(this.state);try{const n=await this.request("/api/classic/network?room="+encodeURIComponent(this.code));if(gen===this.generation){this.network=n;this.onState(this.state)}}catch{}if(gen!==this.generation)return;this.dirty=true;this.poll(gen)}
 async refreshNetwork(){const gen=this.generation;if(!this.code)return;try{const n=await this.request("/api/classic/network?room="+encodeURIComponent(this.code));if(gen===this.generation){this.network=n;this.onState(this.state)}}catch(e){if(gen===this.generation)this.onError(e.message)}}
 restore(saved){this.stop();this.code=saved.code;this.token=saved.token;this.ackThrough=saved.ackThrough||0;this.joinUrl=saved.joinUrl;this.state=saved.state;this.network=saved.network;this.dirty=true;this.poll(this.generation)}
 save(){return {code:this.code,token:this.token,ackThrough:this.ackThrough,joinUrl:this.joinUrl,network:this.network}}
 changed(){this.dirty=true}
 stop(){this.generation++;clearTimeout(this.timer);this.timer=null}
 async poll(gen){if(gen!==this.generation||!this.code)return;try{
   const r=await this.request("/api/classic/state?room="+encodeURIComponent(this.code));if(gen!==this.generation)return;this.state=r.state||r;this.onState(this.state);
   for(const a of this.state.actions||[]){if(gen!==this.generation)return;if(a.seq<=this.ackThrough)continue;await this.onAction(a);if(gen!==this.generation)return;this.ackThrough=a.seq;this.dirty=true}
   await this.onIdle(this.state.serverNow||Date.now());if(gen!==this.generation)return;
   if(this.dirty){this.dirty=false;const snapshot=this.snapshot();if(snapshot){try{const out=await this.request("/api/classic/action",{action:"publish",code:this.code,snapshot,ackThrough:this.ackThrough});if(gen!==this.generation)return;this.state=out.state||out;this.onState(this.state)}catch(e){this.dirty=true;throw e}}}
 }catch(e){if(gen===this.generation)this.onError(e.message)}finally{if(gen===this.generation)this.timer=setTimeout(()=>this.poll(gen),300)}}
}
