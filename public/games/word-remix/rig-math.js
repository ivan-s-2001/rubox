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
