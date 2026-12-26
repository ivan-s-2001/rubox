// Native vector character layers, rasterized only by the browser's transparent canvas.
// Independent shoulder anchors + stable head silhouette; actual voice drives viseme overlays.
const PATH='/assets/word-remix/cartoon/';
const NAMES=['host-body','host-head','host-head-blink','host-head-sly','host-head-grumpy','host-head-excited','host-upper-arm','host-forearm',...Array.from({length:5},(_,i)=>'host-mouth-'+i)];
const image=name=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve([name,img]);img.onerror=reject;img.src=PATH+name+'.svg'});
const deg=Math.PI/180;
export class CartoonHost{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:true});this.rig=canvas.closest('#bayun-rig');this.parts={};this.phase='briefing';this.phaseId=null;this.started=performance.now();this.last=0;this.closed=false;this.speech=null;this.frame=0;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(canvas);this.fit();Promise.all(NAMES.map(image)).then(parts=>{if(this.closed)return;this.parts=Object.fromEntries(parts);canvas.dataset.headAtlas='true';canvas.dataset.rigVersion='cartoon-vector';canvas.dataset.rigReady='true';canvas.dataset.layers='body-head-mouth-eyes-upper-forearms';this.loop(performance.now())}).catch(()=>{canvas.dataset.failed='true'});}
 fit(){const b=this.canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(b.width*d)),h=Math.max(1,Math.round(b.height*d));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}}
 setPhase(phase,id){if(id===this.phaseId)return;this.phaseId=id;this.phase=phase;this.started=performance.now();this.speech=null;this.frame=0;if(this.rig)this.rig.dataset.speaking='false';}
 setVoice(audio,cues=[]){this.speech={audio,cues:Array.isArray(cues)?cues:[]};}
 voiceFrame(){if(!this.speech)return null;const{audio,cues}=this.speech;if(audio.ended){this.speech=null;return null;}if(audio.paused)return null;const t=audio.currentTime,c=cues.find(x=>t>=x.start&&t<x.end);return c&&Number.isInteger(c.frame)&&c.frame>=0&&c.frame<=4?c.frame:0;}
 draw(now){const c=this.canvas,x=this.ctx,w=c.width,h=c.height;if(!w||!h)return;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);const ratio=Math.min(w/850,h/715);x.translate((w-850*ratio)/2,(h-715*ratio)/2);x.scale(ratio,ratio);
  const t=this.reduced?0:(now-this.started)/1000,voice=this.voiceFrame(),talking=voice!==null,react=this.phase==='duelReveal'||this.phase==='complete',cast=this.phase==='composeIntro'||this.phase==='letter';this.frame=voice??0;const nod=this.reduced?0:Math.sin(t*2.7)*(talking?1.8:1.0),breath=this.reduced?0:Math.sin(t*2.2)*2.1,gesture=this.reduced?0:talking?Math.sin(t*2.5)*7:(cast||react)?Math.sin(t*1.9)*4:Math.sin(t*1.3)*1.5;
  // Torso remains grounded; shoulder roots are constant and hidden behind the seam.
  const scale=1.27,len=100*scale,limb=(name,anchor,angle)=>{const a=this.parts[name];x.save();x.translate(...anchor);x.rotate(angle*deg);x.drawImage(a,-35*scale,-55*scale,a.naturalWidth*scale,a.naturalHeight*scale);x.restore();return [anchor[0]+Math.cos(angle*deg)*len,anchor[1]+Math.sin(angle*deg)*len];};
  // Fixed shoulder anchors, measured 100-unit bones. The upper segment draws under
  // the torso, forearm overlaps the elbow and contains its cuff/paw at the wrist.
  const leftUpper=137-gesture*.55,rightUpper=(talking||cast||react?28:43)+gesture*.5,leftFore=57+gesture*.45,rightFore=(talking||cast||react?-48:126)+gesture*.8;
  const eL=limb('host-upper-arm',[290,354],leftUpper),eR=limb('host-upper-arm',[560,354],rightUpper);
  x.drawImage(this.parts['host-body'],155,326,540,360);
  limb('host-forearm',eL,leftFore);limb('host-forearm',eR,rightFore);
  c.dataset.bones='shoulder-elbow-wrist';
  x.save();x.translate(425,365+breath);x.rotate(nod*deg);const size=435,py=-365,px=-size/2;
  const blink=!talking&&!this.reduced&&t%4.5>4.36;if(blink)x.drawImage(this.parts['host-head-blink'],px,py,size,size);else{const expression=react?'host-head-excited':this.phase==='letter'?'host-head-grumpy':this.phase==='briefing'?'host-head-sly':'host-head';x.drawImage(this.parts[expression],px,py,size,size);x.drawImage(this.parts['host-mouth-'+this.frame],px,py,size,size);}x.restore();
  c.dataset.rigState=talking?'talk':react?'react':cast?'cast':'idle';c.dataset.frame=String(this.frame);c.dataset.rigReady='true';c.dataset.rigVersion='cartoon-vector';if(this.rig)this.rig.dataset.speaking=String(talking);
 }
 loop(now){if(this.closed)return;if(now-this.last>=1000/24){this.last=now;this.draw(now);}this.raf=requestAnimationFrame(t=>this.loop(t));}
 destroy(){this.closed=true;cancelAnimationFrame(this.raf);this.resize.disconnect();this.speech=null;if(this.rig)this.rig.dataset.speaking='false';}
}
