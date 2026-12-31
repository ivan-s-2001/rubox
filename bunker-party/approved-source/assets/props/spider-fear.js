function spiderFear(x,y,s=1){
 const legs=many(4,i=>many(2,j=>box(j?139:7,72+24*i,125,17,bg(I)+'border-radius:11px;'+rot((j?1:-1)*(-43+i*27))+'transform-origin:'+(j?'10%':'90%')+' 50%;animation:spider-leg .65s '+i*.07+'s ease-in-out infinite alternate;')));
 const spider=legs+disc(145,172,137,119,'#47376f','border:9px solid var(--i);box-shadow:inset -19px -10px #2b2744;',disc(53,49,53,35,R,rot(14)))+
   disc(145,105,109,91,'#343343',bk, many(2,i=>disc(28+i*40,32,31,36,P,bk,disc(11,13,10,12,I))))+
   many(2,i=>box(103+i*56,110,12,32,bg(P)+'border:4px solid var(--i);border-radius:0 0 9px 9px;'+rot(i?-18:18)));
 return place(art('prop-spider',280,250,spider+zig(248,34,41,68,-7,R,'')),x,y,280,250,.91*s,9)
}
