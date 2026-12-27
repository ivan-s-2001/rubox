// The collection has its own original music; game soundtracks stay independent.
export class MenuSound {
 constructor({audio=()=>new Audio()}={}){this.audio=audio;this.enabled=false;this.active=false;this.count=null;this.volume=.7;this.duck=1;this.speaking=false;this.gain=0;this.bed=null;this.fx=null;this.frame=null;this.last=null;}
 setEnabled(v){this.enabled=!!v;if(!this.enabled){this.stop();return;}this.ensure();}
 setVolume(v){this.volume=Math.max(0,Math.min(1,Number(v)||0));}
 setSpeaking(v){this.speaking=!!v;}
 transition(state){const isMenu=state?.phase==='lobby';const next=isMenu?state.players.length:null;if(isMenu&&this.active&&this.count!==null&&next>this.count&&this.enabled)this.join();this.active=isMenu;this.count=next;this.ensure();}
 make(name,loop=false){const a=this.audio();a.src='/assets/menu/'+name+'.ogg';a.loop=loop;a.volume=0;try{a.play()?.catch(()=>{})}catch{}return a;}
 join(){this.fx?.pause();this.fx=this.make('fx-join');this.fx.volume=this.volume*.36;}
 ensure(){if(!this.enabled)return;if(this.active&&!this.bed){this.bed=this.make('bed-menu',true);this.gain=0;}if((this.bed||this.active)&&this.frame===null)this.frame=requestAnimationFrame(t=>this.tick(t));}
 tick(t){this.frame=null;const dt=Math.min(.09,(t-(this.last??t))/1000);this.last=t;const target=this.active&&this.enabled?1:0;this.gain=target>this.gain?Math.min(target,this.gain+dt/.36):Math.max(target,this.gain-dt/.35);const duck=this.speaking?.35:1;this.duck+=(duck-this.duck)*Math.min(1,dt/(this.speaking?.14:.44));if(this.bed){this.bed.volume=this.gain*this.duck*this.volume*.50;if(!this.gain&&!target){this.bed.pause();this.bed=null;}}
  if(this.bed||target)this.frame=requestAnimationFrame(t=>this.tick(t));else this.last=null;
 }
 stop(){if(this.frame!==null)cancelAnimationFrame(this.frame);this.frame=null;this.bed?.pause();this.fx?.pause();this.bed=null;this.fx=null;this.gain=0;this.last=null;}
}
