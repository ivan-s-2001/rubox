// Original hand-inked sprite poses. Actual voice cue selects the mouth frame;
// letter poses share the same body, so the envelope never flickers with speech.
const PATH='/assets/word-remix/cartoon/';
const NAMES=['idle','talk','letter','letter-talk','react'];
const image=name=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve([name,img]);img.onerror=reject;img.src=PATH+'host-story-'+name+'.svg'});
export class CartoonHost{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.rig=canvas.closest('#bayun-rig');this.parts={};this.phase='briefing';this.phaseId=null;this.started=performance.now();this.last=0;this.closed=false;this.speech=null;this.frame=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(canvas);this.fit();Promise.all(NAMES.map(image)).then(parts=>{if(this.closed)return;this.parts=Object.fromEntries(parts);canvas.dataset.rigVersion='cartoon-sprite-v2';canvas.dataset.rigReady='true';canvas.dataset.layers='illustrated-pose-mouth-frames';canvas.dataset.frameCount='5';this.loop(performance.now())}).catch(()=>{canvas.dataset.failed='true'});}
 fit(){const b=this.canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(b.width*d)),h=Math.max(1,Math.round(b.height*d));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;
 // A backing-store resize clears all pixels. Repaint in this same observer
 // callback so a CSS camera/phase resize cannot show an empty portrait.
 if(!this.closed&&this.parts.idle)this.draw(performance.now());}}
 setPhase(phase,id){if(id===this.phaseId)return;this.phaseId=id;this.phase=phase;this.started=performance.now();this.speech=null;this.frame=0;if(this.rig)this.rig.dataset.speaking='false';}
 setVoice(audio,cues=[]){this.speech={audio,cues:Array.isArray(cues)?cues:[]};}
 voiceFrame(){if(!this.speech)return null;const{audio,cues}=this.speech;if(audio.ended){this.speech=null;return null;}if(audio.paused)return null;const t=audio.currentTime,c=cues.find(x=>t>=x.start&&t<x.end);return c&&Number.isInteger(c.frame)&&c.frame>=0&&c.frame<=4?c.frame:0;}
 draw(now){const c=this.canvas,x=this.ctx,w=c.width,h=c.height;if(!w||!h)return;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);const voice=this.voiceFrame(),talking=voice!==null,t=(now-this.started)/1000,react=this.phase==='duelReveal'||this.phase==='complete';this.frame=voice??0;
  // Two mouth drawings per scene; a third illustrated gesture for the reaction.
  const sprite=(this.phase==='letter'||this.phase==='roundIntro')?(talking&&this.frame>0?'letter-talk':'letter'):(talking?(this.frame>0?'talk':'idle'):(react?'react':'idle'));
  const img=this.parts[sprite];if(!img)return;const ratio=Math.min(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio;
  const step=this.reduced||talking?0:Math.floor(t/.38)%3,offset=[0,1.4,0][step]*ratio;
  x.drawImage(img,(w-iw)/2,h-ih+offset,iw,ih);
  c.dataset.rigState=talking?'talk':react?'react':'idle';c.dataset.frame=String(this.frame);c.dataset.sprite=sprite;c.dataset.idleStep=String(step);c.dataset.rigReady='true';c.dataset.rigVersion='cartoon-sprite-v2';if(this.rig)this.rig.dataset.speaking=String(talking);
 }
 loop(now){if(this.closed)return;if(now-this.last>=1000/24){this.last=now;this.draw(now);}this.raf=requestAnimationFrame(t=>this.loop(t));}
 destroy(){this.closed=true;cancelAnimationFrame(this.raf);this.resize.disconnect();this.speech=null;}
}
