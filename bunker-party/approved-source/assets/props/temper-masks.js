function temperMasks(x,y,s=1){
 const mask=(col,shadow,happy)=>box(0,0,158,181,'border:9px solid var(--i);background:'+col+';border-radius:58px 58px 80px 80px;box-shadow:inset -20px -10px '+shadow+',0 7px var(--i);',
   many(2,i=>disc(35+70*i,54,43,35,P,bk+rot((i?1:-1)*(happy?8:-15)),disc(17,12,12,14,I)))+
   many(2,i=>center(35+70*i,31,42,10,bg(I)+'border-radius:10px;'+rot((i?1:-1)*(happy?-6:18))))+
   (happy?disc(72,113,89,63,I,'overflow:hidden;',disc(37,54,55,28,R)+box(12,5,64,16,bg(P)+'border-radius:3px;')):
      box(39,112,64,32,'border:11px solid var(--i);border-bottom:0;border-radius:50px 50px 0 0;'))+
  disc(28,92,18,14,'#ffb07288')+disc(116,92,18,14,'#ffb07288'));
 const negative=box(151,37,158,181,rot(17)+anim('mask-sway 2.7s ease-in-out infinite'),mask('#adb1ff','#5b5485',false))+
  box(228,202,13,62,bk+bg('#c77535')+'border-radius:8px;'+rot(17));
 const positive=box(18,88,158,181,rot(-18)+anim('mask-sway 2.7s .3s ease-in-out infinite reverse'),mask('#ff8427','#b44e29',true))+
  box(100,246,13,57,bk+bg('#c77535')+'border-radius:8px;'+rot(-18));
 return place(art('prop-personality',320,314,negative+positive),x,y,320,314,.81*s,-6)
}
