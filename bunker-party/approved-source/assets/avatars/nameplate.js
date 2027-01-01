function head(i,x,y,s=1,r=0,cl='up',d=.2,v='main',st=''){
return place(face(i,v==='main'&&s<=.75?'compact':v),x,y,200,184,s,r,cl,d,st)}
function nam(i,x,y,sz=35,r=0,t=.25,col=P,w=0,cl='in'){
const value=String(ppl[i]??'Участник'),width=w||Math.max(135,value.length*sz*.59+32)
const one=approvedTypeSize(value,width-22,sz*1.4,sz,1,1)
if(one>=Math.max(16,sz*.69))return tag(esc(value),x,y,one,col,r,t,width,cl)
const f=approvedTypeSize(value,width-23,sz*2,sz*.86,2,14)
const height=Math.max(43,Math.ceil(f*2.15+11))
return center(x,y,width,height,rot(r)+dly(t)+'font-size:'+f+'px;'+bg(col)+'color:'+(col==I||col==R?P:I)+';border:4px solid var(--i);box-shadow:0 6px var(--i);padding:1px 5px;',
 '<span title="'+esc(value)+'" class="approved-name-text"'+(f===14?' data-tight':'')+'>'+esc(value)+'</span>', 'approved-name text '+cl)
}
function talent(i,x,y,s=1,r=-4,t=.15,ready=null,move='up'){
return head(i,x,y,s,r,move,t)+nam(i,x,y+87*s,37*s,-r*.63,t+.21,P,Math.max(150,ppl[i].length*23+22)*s)+
(ready==null?'':i==0?div('full mineReady',check(x+78*s,y+46*s,s*.88,ready,t+.3)):check(x+78*s,y+46*s,s*.88,ready,t+.3))}
