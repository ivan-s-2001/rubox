// A TV-only ambient and foley mixer. Phase keys prevent poll/reconnect replays.
export const soundFor=phase=>({briefing:['office','arrival'],roundIntro:['office','page'],warmup:['office'],composeIntro:['compose','page'],compose:['compose'],voteIntro:['vote','page'],letter:['vote','letter'],vote:['vote'],duelReveal:['vote','stamp'],reveal:['office','page'],complete:['final','arrival'],final:['final','arrival']}[phase]||[]);
export class WordRemixSound{
 constructor({audio=()=>new Audio(),clock=()=>performance.now()}={}){this.audio=audio;this.clock=clock;this.path='/assets/word-remix/sound/';this.enabled=false;this.volume=.7;this.tracks=[];this.fx=null;this.phase=null;this.desired=null;this.bed=null;this.frame=null;this.last=null;this.speaking=false;}
 setEnabled(v){this.enabled=!!v;if(!v){this.stop();return;}if(this.desired)this.switchBed(this.desired);}
 setVolume(v){this.volume=Math.max(0,Math.min(1,Number(v)||0));}
 setSpeaking(v){this.speaking=!!v;}
 transition(s){const key=s?.game?.id==='word-remix'?s.phaseId:null;if(key===this.phase)return;const was=this.phase;this.phase=key;const [bed,fx]=key?soundFor(s.wordRemix?.phase||s.phase):[];this.desired=bed||null;if(!key){this.fadeOut();return;}if(this.enabled){this.switchBed(bed);if(fx&&was)this.oneShot(fx);}}
 make(file,loop){const a=this.audio();a.src=this.path+file+'.ogg';a.loop=loop;a.volume=0;try{a.play()?.catch(()=>{})}catch{}return a;}
 switchBed(bed){if(!bed||this.bed===bed)return;this.bed=bed;for(const t of this.tracks)t.target=0;this.tracks.push({a:this.make('bed-'+bed,true),gain:0,target:1});this.start();}
 fadeOut(){this.bed=null;for(const t of this.tracks)t.target=0;this.start();}
 oneShot(name){if(this.fx){this.fx.pause();this.fx=null;}this.fx=this.make('fx-'+name,false);this.fx.volume=this.volume*.36;}
 start(){if(this.frame!=null)return;const loop=now=>{this.frame=null;const dt=Math.min(.1,(now-(this.last??now))/1000);this.last=now;for(const t of this.tracks){const step=dt/0.8;t.gain=t.target>t.gain?Math.min(t.target,t.gain+step):Math.max(t.target,t.gain-step);t.a.volume=Math.max(0,Math.min(1,t.gain*this.volume*.23*(this.speaking?.35:1)));}this.tracks=this.tracks.filter(t=>{if(!t.target&&!t.gain){t.a.pause();return false;}return true;});if(this.tracks.length)this.frame=requestAnimationFrame(loop);else this.last=null;};this.frame=requestAnimationFrame(loop);}
 stop(){if(this.frame!=null)cancelAnimationFrame(this.frame);this.frame=null;for(const t of this.tracks)t.a.pause();this.tracks=[];this.fx?.pause();this.fx=null;this.bed=null;this.last=null;}
}
