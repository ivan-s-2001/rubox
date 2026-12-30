function head(i,x,y,s=1,r=0,cl='up',d=.2,v='main',st=''){
return place(face(i,v),x,y,200,184,s,r,cl,d,st)}
function nam(i,x,y,sz=35,r=0,t=.25,col=P,w=0,cl='in'){
let n=String(ppl[i]??'Участник'),lim=w||Math.max(135,n.length*sz*.59+32)
const shortSize=Math.min(sz,(lim-14)/Math.max(1,n.length*.67))
if(shortSize>=Math.max(19,sz*.72))return tag(esc(n),x,y,shortSize,col,r,t,lim,cl)
const f=Math.max(15,Math.min(sz,Math.floor((lim-16)/(Math.min(n.length,Math.ceil(n.length/2)+3)*.52))))
return center(x,y,lim,Math.max(51,f*2.35),rot(r)+dly(t)+'font-size:'+f+'px;'+bg(col)+'color:'+(col==I||col==R?P:I)+';border:4px solid var(--i);box-shadow:0 6px var(--i);padding:3px 6px;', '<span title="'+esc(n)+'" class="approved-name-text">'+esc(n)+'</span>', 'approved-name text '+cl)
}
function talent(i,x,y,s=1,r=-4,t=.15,ready=null,move='up'){
return head(i,x,y,s,r,move,t)+nam(i,x,y+87*s,37*s,-r*.63,t+.21,P,Math.max(150,ppl[i].length*23+22)*s)+
(ready==null?'':i==0?div('full mineReady',check(x+78*s,y+46*s,s*.88,ready,t+.3)):check(x+78*s,y+46*s,s*.88,ready,t+.3))}
