import {BAYUN_LAYOUT} from "./rig-layout.js";
/** Original Bayun rig. All coordinates derive from the approved articulated preview.
 * Transparent Canvas2D, independently transformed bones and a deforming tail.
 * No global sprite translation masquerading as a skeletal animation.
 */
const PATH="/assets/word-remix/rig/",NAMES=["head","torso","tail","left_arm","upper","forearm","paw","foot_l","foot_r","sleeve-mesh"];
const DEG=Math.PI/180;
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);},lerp=(a,b,t)=>a+(b-a)*t;
function key(t,keys){if(t<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++){const [a,v]=keys[i-1],[b,w]=keys[i];if(t<=b)return lerp(v,w,ease((t-a)/(b-a)));}return keys.at(-1)[1];}
function pt(anchor,[x,y],angle){const c=Math.cos(angle*DEG),s=Math.sin(angle*DEG);return [anchor[0]+x*c-y*s,anchor[1]+x*s+y*c];}
function loadImage(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});}
const animated={
 lean:[[0,-1],[1,-1],[1.8,-8],[2.5,5],[3.3,2],[3.7,-5],[4.35,7],[5,-2],[6.3,0],[8,0]],
 bounce:[[0,0],[1.6,1],[2.2,8],[2.6,-3],[3.3,0],[3.7,6],[4.2,-8],[4.65,3],[5.2,0],[8,0]],
 tail:[[0,-6],[1.8,-15],[2.6,7],[3.8,-12],[4.5,12],[5.6,-4],[8,-6]],
 left:[[0,-6],[1.8,3],[2.8,12],[3.7,5],[4.3,-18],[5.3,-2],[8,-6]],
 upper:[[0,13],[1,13],[1.8,52],[2.25,39],[2.65,-36],[3.1,-20],[3.65,40],[4.15,-61],[4.55,-35],[5,3],[5.55,12],[8,13]],
 fore:[[0,-32],[1.2,-32],[1.8,-60],[2.3,-45],[2.65,-17],[3.1,-25],[3.65,-68],[4.15,-12],[4.55,-20],[5.2,-32],[8,-32]],
 hand:[[0,5],[1.7,23],[2.3,-5],[2.7,4],[3.7,35],[4.15,-10],[4.55,3],[5.5,5],[8,5]],
 head:[[0,0],[1.1,0],[1.8,9],[2.65,-6],[3.1,2],[3.7,10],[4.15,-8],[4.8,-3],[5.5,0],[8,0]],
 flare:[[0,0],[1.8,0],[2.4,.05],[2.65,.85],[3.35,.2],[3.7,.05],[4.1,1],[4.4,.8],[5.1,0],[8,0]]
};
function idle(t,talk=false){const breath=Math.sin(t*2.7),g=talk?Math.sin(t*5.2):0;return{lean:-1+1.8*breath+g*.8,bounce:1.6*breath,tail:-6+5*Math.sin(t*1.35),left:-6+3*Math.sin(t*1.6)+g*5,upper:13+4*Math.sin(t*2)+g*8,fore:-32+3*Math.sin(t*2.3)-g*6,hand:5+3*Math.sin(t*2.4)+g*5,head:2.1*Math.sin(t*1.9)+g*2,flare:0};}
function motion(state,t){if(state==="idle"||state==="talk")return idle(t,state==="talk");
 const time=state==="cast"?Math.min(5.8,t+1.05):Math.min(5.9,t+3.1);
 if((state==="cast"&&t>4.8)||(state==="react"&&t>2.8))return idle(t);
 return Object.fromEntries(Object.entries(animated).map(([k,v])=>[k,key(time,v)]));}
export class BayunRig{
 constructor(canvas,layout=BAYUN_LAYOUT){this.layout=layout;this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:true});this.parts={};this.state="idle";this.phaseId=null;this.started=performance.now();this.last=0;this.closed=false;this.speech=null;this.ready=false;this.reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;this.fps=24;this.frame=0;this.headAtlas=null;
 this.resize=new ResizeObserver(()=>this.fit());this.resize.observe(canvas);this.fit();
 Promise.all(NAMES.map(async n=>[n,await loadImage(PATH+n+".webp")])).then(pairs=>{if(this.closed)return;this.parts=Object.fromEntries(pairs);loadImage(PATH+"head-atlas.webp").then(atlas=>{this.setHeadAtlas(atlas);if(this.closed)return;this.ready=true;this.loop(performance.now());}).catch(()=>{if(this.closed)return;this.ready=true;this.loop(performance.now());});}).catch(()=>{this.canvas.dataset.failed="true";});
 }
 setHeadAtlas(image){if(image?.naturalWidth&&image.naturalWidth%3===0&&image.naturalHeight%2===0&&image.naturalWidth/3===image.naturalHeight/2){this.headAtlas=image;this.canvas.dataset.headAtlas="true";}}
 fit(){const r=this.canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}}
 setPhase(phase,id){if(id===this.phaseId)return;this.phaseId=id;this.speech=null;this.frame=0;this.state=phase==="compose"||phase==="complete"?"cast":phase==="duelReveal"?"react":"idle";this.started=performance.now();}
 setVoice(audio,cues=[]){this.speech={audio,cues:Array.isArray(cues)?cues:[]};}
 voiceFrame(){if(!this.speech)return null;const {audio,cues}=this.speech;if(audio.ended){this.speech=null;return null;}if(audio.paused)return null;const t=audio.currentTime,hit=cues.find(c=>t>=c.start&&t<c.end);return hit&&Number.isInteger(hit.frame)&&hit.frame>=0&&hit.frame<=4?hit.frame:0;}
 bone(name,anchor,scale,angle,pivot,end=null,tailWarp=0){
 const ctx=this.ctx,img=this.parts[name],w=img.naturalWidth*scale,h=img.naturalHeight*scale,ax=pivot[0]*w,ay=pivot[1]*h;
 ctx.save();ctx.translate(...anchor);ctx.rotate(angle*DEG);
 if(name==="tail"){
  // Local linear skinning segments: the lower root does not move, each strip is weighted by distance to root.
  const sh=img.naturalHeight,strip=sh/18,dx=y=>tailWarp*Math.pow(1-y/sh,1.6);
  for(let i=0;i<18;i++){const y0=i*strip,y1=Math.min(sh,(i+1)*strip),destY=y0*scale-ay,dh=(y1-y0)*scale,offset=dx(y0),slope=(dx(y1)-offset)/dh;
   ctx.save();ctx.beginPath();ctx.rect(-ax-60,destY-.2,w+120,dh+.4);ctx.clip();ctx.transform(1,0,slope,1,offset-slope*destY,0);ctx.drawImage(img,0,y0,img.naturalWidth,y1-y0,-ax,destY,w,dh+.2);ctx.restore();
  }
 }else if(name==="head"&&this.headAtlas){const cell=this.headAtlas.naturalWidth/3,x=(this.frame%3)*cell,y=Math.floor(this.frame/3)*cell,[cx,cy,cw,ch]=this.layout.head.atlasCrop;ctx.drawImage(this.headAtlas,x+cx,y+cy,cw,ch,-ax,-ay,w,h);}
 else ctx.drawImage(img,-ax,-ay,w,h);
 ctx.restore();return end?pt(anchor,[end[0]*w-ax,end[1]*h-ay],angle):anchor;
 }
 endpoint(name,anchor,scale,angle,pivot,end){const img=this.parts[name],w=img.naturalWidth*scale,h=img.naturalHeight*scale;return pt(anchor,[(end[0]-pivot[0])*w,(end[1]-pivot[1])*h],angle);}
 triangle(texture,src,dst){
 const [p0,p1,p2]=src,[q0,q1,q2]=dst,x1=p1[0]-p0[0],y1=p1[1]-p0[1],x2=p2[0]-p0[0],y2=p2[1]-p0[1],det=x1*y2-x2*y1;if(Math.abs(det)<1e-8)return;
 const u1=q1[0]-q0[0],v1=q1[1]-q0[1],u2=q2[0]-q0[0],v2=q2[1]-q0[1],a=(u1*y2-u2*y1)/det,c=(-u1*x2+u2*x1)/det,b=(v1*y2-v2*y1)/det,d=(-v1*x2+v2*x1)/det,e=q0[0]-a*p0[0]-c*p0[1],f=q0[1]-b*p0[0]-d*p0[1],ctx=this.ctx;
 // Slight expansion closes raster antialias seams without changing the continuous skin geometry.
 const cx=(q0[0]+q1[0]+q2[0])/3,cy=(q0[1]+q1[1]+q2[1])/3,expanded=dst.map(([x,y])=>{const dx=x-cx,dy=y-cy,L=Math.hypot(dx,dy)||1;return[x+dx/L*.3,y+dy/L*.3];});
 ctx.save();ctx.beginPath();ctx.moveTo(...expanded[0]);ctx.lineTo(...expanded[1]);ctx.lineTo(...expanded[2]);ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(texture,0,0,550,184);ctx.restore();
 }
 sleeve(shoulder,elbow,wrist){
 const d1=[elbow[0]-shoulder[0],elbow[1]-shoulder[1]],d2=[wrist[0]-elbow[0],wrist[1]-elbow[1]],L1=Math.hypot(...d1),L2=Math.hypot(...d2),n1=[-d1[1]/L1,d1[0]/L1],n2=[-d2[1]/L2,d2[0]/L2],xS=.09*549,xE=.51*549,xW=.91*549,cy=.53*183,hs=(L1+L2)/(xW-xS)*1.08;
 const deform=(x,y)=>{const t1=(x-xS)/(xE-xS),t2=(x-xE)/(xW-xE),off=(y-cy)*hs,p1=[shoulder[0]+d1[0]*t1+n1[0]*off,shoulder[1]+d1[1]*t1+n1[1]*off],p2=[elbow[0]+d2[0]*t2+n2[0]*off,elbow[1]+d2[1]*t2+n2[1]*off],k=ease((x-(xE-42))/84);return[lerp(p1[0],p2[0],k),lerp(p1[1],p2[1],k)];};
 const uv=Array.from({length:5},(_,j)=>Array.from({length:23},(_,i)=>[i*549/22,j*183/4])),dst=uv.map(row=>row.map(([x,y])=>deform(x,y))),tex=this.parts["sleeve-mesh"];
 for(let j=0;j<4;j++)for(let i=0;i<22;i++)for(const ix of [[[j,i],[j,i+1],[j+1,i+1]],[[j,i],[j+1,i+1],[j+1,i]]])this.triangle(tex,ix.map(([y,x])=>uv[y][x]),ix.map(([y,x])=>dst[y][x]));
 this.canvas.dataset.mesh="22x4";
 }
 glow(tip,amount,t){if(amount<=0)return;const ctx=this.ctx,[x,y]=tip,r=30+20*amount,g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"rgba(255,235,135,"+.65*amount+")");g.addColorStop(.4,"rgba(255,170,55,"+.45*amount+")");g.addColorStop(1,"rgba(255,150,30,0)");ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);for(let i=0;i<14;i++){const f=(t*1.3+i/14)%1,a=i*2.39996+t*2,d=(8+f*58)*amount;ctx.beginPath();ctx.fillStyle="#ffdb83";ctx.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,1+1.5*Math.sin(f*Math.PI),0,Math.PI*2);ctx.fill();}}
 draw(now){const c=this.canvas,ctx=this.ctx,w=c.width,h=c.height;if(!w||!h)return;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);const {width:lw,height:lh,offset}=this.layout.logical,ratio=Math.min(w/lw,h/lh);ctx.translate((w-lw*ratio)/2,(h-lh*ratio)/2);ctx.scale(ratio,ratio);ctx.translate(...offset);
 const actual=this.voiceFrame(),t=(now-this.started)/1000,tm=this.reduced?0:t;this.frame=actual??((!this.reduced&&Math.floor(tm/4.5)%2===1&&tm%4.5<.13)?5:0);const performing=this.state==="cast"&&tm<=4.8||this.state==="react"&&tm<=2.8,layer=performing?this.state:actual!==null?"talk":"idle",pose=motion(layer,tm);
 const layout=this.layout,lean=pose.lean,bounce=pose.bounce+Math.sin(tm*3)*1.1,hip=[layout.hip[0],layout.hip[1]+bounce],torso=layout.torso,tex=this.parts[torso.part],tw=tex.naturalWidth*torso.scale,th=tex.naturalHeight*torso.scale;
 const joint=([nx,ny])=>pt(hip,[(nx-torso.pivot[0])*tw,(ny-torso.pivot[1])*th],lean),neck=joint(layout.joints.neck),shL=joint(layout.joints.left),shR=joint(layout.joints.right),tail=joint(layout.joints.tail);
 const arm=layout.arms.right,upper=lean+pose.upper,elbow=this.endpoint(arm.upper.part,shR,arm.upper.scale,upper,arm.upper.pivot,arm.upper.end),fore=upper+pose.fore,wrist=this.endpoint(arm.forearm.part,elbow,arm.forearm.scale,fore,arm.forearm.pivot,arm.forearm.end),hand=fore+pose.hand,tip=this.endpoint(arm.palm.part,wrist,arm.palm.scale,hand,arm.palm.pivot,arm.palm.end);
 // Painter order: hide shoulder root behind torso and put fabric over palm root.
 this.bone(layout.tail.part,tail,layout.tail.scale,pose.tail,layout.tail.pivot,null,this.reduced?0:18*Math.sin(tm*3)+16*Math.sin(tm*1.3));
 for(const f of layout.feet)this.bone(f.part,f.anchor,f.scale,f.angle,f.pivot);
 this.bone(arm.palm.part,wrist,arm.palm.scale,hand,arm.palm.pivot);this.sleeve(shR,elbow,wrist);
 this.bone(torso.part,hip,torso.scale,lean,torso.pivot);
 const l=layout.arms.left.legacy;this.bone(l.part,shL,l.scale,lean+pose.left,l.pivot);
 this.bone(layout.head.part,neck,layout.head.scale,lean*.65+pose.head,layout.head.pivot);this.glow([tip[0]+10,tip[1]-7],pose.flare,tm);
 this.joints={hip,neck,shL,shR,elbow,wrist,tip};
 c.dataset.rigState=actual!==null?"talk":layer;c.dataset.animationLayer=layer;c.dataset.frame=String(this.frame);c.dataset.rigReady="true";
 }
 loop(now){if(this.closed)return;if(now-this.last>=1000/this.fps){this.last=now;this.draw(now);}this.raf=requestAnimationFrame(t=>this.loop(t));}
 destroy(){this.closed=true;cancelAnimationFrame(this.raf);this.resize.disconnect();this.speech=null;}
}
