/** Reusable 2D rig math for the next artwork. Pure functions; no DOM and no fixed Bayun artwork. */
const DEG=Math.PI/180;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const length=a=>Math.hypot(a[0],a[1]);
const polar=(l,deg)=>[l*Math.cos(deg*DEG),l*Math.sin(deg*DEG)];
const angle=v=>Math.atan2(v[1],v[0])/DEG;
export function solveArm({shoulder,upperLength,foreLength,shoulderAngle,elbowFlex,wristFlex,bendSign=1,limits={elbow:[15,110],wrist:[-30,30]}}){
 if(!(upperLength>0&&foreLength>0)||![...shoulder,shoulderAngle,elbowFlex,wristFlex].every(Number.isFinite)||![1,-1].includes(bendSign))throw Error("Invalid rig bone");
 const elbow=clamp(elbowFlex,...limits.elbow),wrist=clamp(wristFlex,...limits.wrist),a=shoulderAngle,b=a+elbow*bendSign,c=b+wrist;
 const e=add(shoulder,polar(upperLength,a)),w=add(e,polar(foreLength,b));return {shoulder:[...shoulder],elbow:e,wrist:w,angles:{upper:a,forearm:b,palm:c},relative:{elbow,wrist},lengths:{upper:upperLength,forearm:foreLength}};
}
export function textureRotation(boneDegrees,pivot,end,width,height){const bind=[(end[0]-pivot[0])*width,(end[1]-pivot[1])*height];if(length(bind)<1e-8)throw Error("Coincident bind points");return boneDegrees-angle(bind);}
export function skinSleeve({shoulder,elbow,wrist},spec={width:550,height:184,shoulder:.09,elbow:.51,wrist:.91,centerY:.53,blend:42,thickness:1.08,columns:22,rows:4}){
 const d1=sub(elbow,shoulder),d2=sub(wrist,elbow),L1=length(d1),L2=length(d2);if(L1===0||L2===0)throw Error("Zero-length bone");
 const n1=[-d1[1]/L1,d1[0]/L1],n2=[-d2[1]/L2,d2[0]/L2],xS=spec.shoulder*(spec.width-1),xE=spec.elbow*(spec.width-1),xW=spec.wrist*(spec.width-1),cy=spec.centerY*(spec.height-1),hs=(L1+L2)/(xW-xS)*spec.thickness;
 const deform=(x,y)=>{const a=(x-xS)/(xE-xS),b=(x-xE)/(xW-xE),offset=(y-cy)*hs,p1=[shoulder[0]+d1[0]*a+n1[0]*offset,shoulder[1]+d1[1]*a+n1[1]*offset],p2=[elbow[0]+d2[0]*b+n2[0]*offset,elbow[1]+d2[1]*b+n2[1]*offset],k=ease((x-(xE-spec.blend))/(2*spec.blend));return {point:[p1[0]*(1-k)+p2[0]*k,p1[1]*(1-k)+p2[1]*k],weights:[1-k,k]};};
 const uv=Array.from({length:spec.rows+1},(_,j)=>Array.from({length:spec.columns+1},(_,i)=>[i*(spec.width-1)/spec.columns,j*(spec.height-1)/spec.rows])),dst=uv.map(row=>row.map(([x,y])=>deform(x,y))),triangles=[];
 for(let j=0;j<spec.rows;j++)for(let i=0;i<spec.columns;i++)for(const ix of [[[j,i],[j,i+1],[j+1,i+1]],[[j,i],[j+1,i+1],[j+1,i]]])triangles.push({src:ix.map(([y,x])=>uv[y][x]),dst:ix.map(([y,x])=>dst[y][x].point)});
 return {uv,dst,triangles,deform};
}
/** Corrective skin for wide cloth at a sharp elbow.
 * A smooth quadratic centreline rounds the bend, inner fibres compress according
 * to local curvature, outer fibres stay full-width. The real bones remain fixed.
 * Unlike a raw two-bone weight blend, this avoids folded triangles on the tested
 * anatomical range. The artist still approves appearance and overlap in the final pose.
 */
export function correctiveSleeve({shoulder,elbow,wrist},spec={width:550,height:184,shoulder:.09,elbow:.51,wrist:.91,centerY:.53,blend:42,thickness:1.08,columns:22,rows:4}){
 const d1=sub(elbow,shoulder),d2=sub(wrist,elbow),L1=length(d1),L2=length(d2);if(!(L1>0&&L2>0))throw Error("Zero-length bone");
 const U=[d1[0]/L1,d1[1]/L1],V=[d2[0]/L2,d2[1]/L2],xS=spec.shoulder*(spec.width-1),xE=spec.elbow*(spec.width-1),xW=spec.wrist*(spec.width-1),cy=spec.centerY*(spec.height-1),hs=(L1+L2)/(xW-xS)*spec.thickness;
 const flex=Math.acos(clamp(U[0]*V[0]+U[1]*V[1],-1,1))/DEG,span=Math.min((xE-xS)*.44,(xW-xE)*.44,spec.blend*(1+flex/100)),fade=Math.max(8,span*.7),lo=xE-span,hi=xE+span;
 const p0=[elbow[0]-d1[0]*span/(xE-xS),elbow[1]-d1[1]*span/(xE-xS)],p1=elbow,p2=[elbow[0]+d2[0]*span/(xW-xE),elbow[1]+d2[1]*span/(xW-xE)],dd=[2*(p2[0]-2*p1[0]+p0[0]),2*(p2[1]-2*p1[1]+p0[1])];
 function curve(t){const q=1-t,P=[q*q*p0[0]+2*q*t*p1[0]+t*t*p2[0],q*q*p0[1]+2*q*t*p1[1]+t*t*p2[1]],D=[2*(q*(p1[0]-p0[0])+t*(p2[0]-p1[0])),2*(q*(p1[1]-p0[1])+t*(p2[1]-p1[1]))],L=length(D),T=[D[0]/L,D[1]/L],curvature=(D[0]*dd[1]-D[1]*dd[0])/(L*L*L);return{P,T,curvature};}
 function deform(x,y){
  const t=clamp((x-lo)/(hi-lo),0,1),c=curve(t);let P=c.P,T=c.T,fadeWeight=1;
  if(x<lo){const a=(x-xS)/(xE-xS);P=[shoulder[0]+d1[0]*a,shoulder[1]+d1[1]*a];T=U;fadeWeight=ease((x-(lo-fade))/fade);}
  else if(x>hi){const b=(x-xE)/(xW-xE);P=[elbow[0]+d2[0]*b,elbow[1]+d2[1]*b];T=V;fadeWeight=ease(((hi+fade)-x)/fade);}
  const raw=(y-cy)*hs;let off=raw;
  if(raw*c.curvature>0&&Math.abs(c.curvature)>1e-7){
   // Inner fibres shorten without reversing order. Saturation is smooth (not a hard clamp).
   const limit=.62/Math.abs(c.curvature),compressed=Math.sign(raw)*limit*Math.tanh(Math.abs(raw)/limit);
   off=raw+(compressed-raw)*fadeWeight;
  }
  const weights=[1-ease(t),ease(t)],point=[P[0]-T[1]*off,P[1]+T[0]*off];
  return {point,weights,curvature:c.curvature,innerCompressed:off!==raw};
 }
 const uv=Array.from({length:spec.rows+1},(_,j)=>Array.from({length:spec.columns+1},(_,i)=>[i*(spec.width-1)/spec.columns,j*(spec.height-1)/spec.rows])),dst=uv.map(row=>row.map(([x,y])=>deform(x,y))),triangles=[];
 for(let j=0;j<spec.rows;j++)for(let i=0;i<spec.columns;i++)for(const ix of [[[j,i],[j,i+1],[j+1,i+1]],[[j,i],[j+1,i+1],[j+1,i]]])triangles.push({src:ix.map(([y,x])=>uv[y][x]),dst:ix.map(([y,x])=>dst[y][x].point)});
 return {uv,dst,triangles,deform};
}
/** Build independent painter slots for a calibrated arm atlas.
 * Required textures: full sleeve, cuff inner/back, hand or grip, cuff front.
 * Each cuff uses the same solved wrist and forearm orientation; the hand uses its
 * own limited relative wrist angle. The shoulder section is drawn before torso.
 */
export function prepareArm(spec,pose){
 const joint=solveArm({shoulder:pose.shoulder,upperLength:spec.upperLength,foreLength:spec.foreLength,shoulderAngle:pose.shoulderAngle,elbowFlex:pose.elbowFlex,wristFlex:pose.wristFlex,bendSign:spec.bendSign,limits:spec.limits});
 const mesh=correctiveSleeve(joint,spec.fabric),cut=(spec.shoulderColumns??4)*(spec.fabric.width-1)/spec.fabric.columns;
 const split=tri=>Math.max(...tri.src.map(p=>p[0]))<=cut+1e-8,back=mesh.triangles.filter(split),front=mesh.triangles.filter(t=>!split(t));
 const attach=(slot,config,degrees)=>config?{slot,part:config.part,anchor:[...joint.wrist],scale:config.scale,pivot:config.pivot,angle:degrees-(config.bindAngle??0)}:null;
 return {joint,slots:[{slot:"shoulder-back",part:spec.fabric.part,triangles:back}, {slot:"sleeve-front",part:spec.fabric.part,triangles:front},attach("cuff-inner",spec.cuffBack,joint.angles.forearm),attach("palm",spec.palm,joint.angles.palm),attach("cuff-front",spec.cuffFront,joint.angles.forearm)].filter(Boolean)};
}
