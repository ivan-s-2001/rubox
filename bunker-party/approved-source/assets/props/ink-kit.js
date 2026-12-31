/* The prop stage is 200 × 200 with a 10 px bleed. Layers are placed at their
   centres. Only the moving detail gets an animation, never a polling loop. */
const inkKit=(()=>{
 const steel='#7f9aa3',dark='#444761',wood='#c77435',leaf='#92cb66',blue='#6dcaf1',pink='#f88793';
 const block=(x,y,w,h,c,r=0,corner=9,edge=7)=>{
   const shade=c===I||c==='transparent'||!edge?'':'box-shadow:inset -5px -5px #230e2936,inset 4px 4px #fff3;';
   return center(x,y,w,h,bg(c)+rot(r)+'border:'+edge+'px solid var(--i);border-radius:'+corner+'px;'+shade)
 };
 const oval=(x,y,w,h,c,r=0,b=7)=>center(x,y,w,h,bg(c)+rot(r)+'border-radius:50%;border:'+b+'px solid var(--i);');
 const hub=(x,y,d,c,b=7)=>oval(x,y,d,d,c,0,b);
 const line=(x,y,w,h,r=0,c=I)=>block(x,y,w,h,c,r,Math.min(w,h)/2,0);
 const cut=(x,y,w,h,c,path,r=0,ratio=.8)=>{
   const mask='clip-path:polygon('+path+');';
   return center(x,y,w,h,mask+rot(r)+bg(I),all('',bg(c)+mask+'transform:scale('+ratio+');'));
 };
 const join=(x,y,r,pieces,cl='')=>all(pieces,rot(r)+'transform-origin:'+x+'px '+y+'px;',cl);
 const part=(type,x,y,pieces)=>join(x,y,0,pieces,'ink-'+type);
 const loop=(x,y,w,h,c,r=0)=>oval(x,y,w,h,'transparent',r,14)+center(x,y,w-9,h-9,'border-radius:50%;border:5px solid '+c+';'+rot(r));
 const lens=(x,y,d)=>hub(x,y,d,P)+hub(x,y,d*.69,dark,5)+hub(x-d*.13,y-d*.12,d*.20,M,0)+hub(x+d*.12,y+d*.12,d*.09,P,0);
 const bolt=(x,y,w=54,h=89,c=Y)=>cut(x,y,w,h,c,'38% 0,98% 0,61% 40%,94% 40%,12% 100%,36% 57%,3% 57%',0,.66);
 const cross=(x,y,w,c=R)=>line(x,y,w,w*.31,0,c)+line(x,y,w*.31,w,0,c);
 const vent=(x,y,n,gap,w,c=I)=>many(n,k=>line(x,y+k*gap,w,6,0,c));
 const gleam=(x,y,d=42)=>part('glint',x,y,star(x,y,d,d,I,4,.34)+star(x,y,d*.62,d*.62,P,4,.3));
 const steam=(x=100,y=44)=>part('steam',x,y,many(3,i=>line(x-27+i*27,y-i%2*8,9,26,10,P)));
 const sprout=(x,y)=>line(x,y+21,9,66)+oval(x-20,y,53,31,leaf,36)+oval(x+21,y-9,59,32,M,-40);
 const grip=(x,y,w,h,c)=>block(x,y,w,h,c,0,13)+vent(x,y-h*.21,3,h*.20,w*.54);
 return {steel,dark,wood,leaf,blue,pink,block,oval,hub,line,cut,join,part,loop,lens,bolt,cross,vent,gleam,steam,sprout,grip};
})();
