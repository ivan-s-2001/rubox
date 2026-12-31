function bodyScale(x,y,s=1){
 const scale=box(16,54,258,229,'border:9px solid var(--i);border-radius:39px;background:#486c7a;box-shadow:inset -23px -14px #2b4350,0 8px var(--i);',
  box(13,15,212,68,bk+bg('#ffdf9a')+'border-radius:23px 23px 8px 8px;',
   many(7,i=>box(13+i*26,7,5,i%3===0?22:14,bg(I)))+
   box(84,17,9,38,bg(R)+'border-radius:4px;transform-origin:50% 100%;animation:needle-sway 2.8s ease-in-out infinite;'))+
  box(17,100,207,96,bk+bg('#39495a')+'border-radius:14px;',many(5,i=>box(16,9+i*14,163,6,bg('#718994')+'border-radius:3px;')))+
  many(2,i=>box(23+i*182,192,24,7,bg(P)+'border-radius:3px;')));
 const tape=box(174,184,100,62,'border:7px solid var(--i);border-radius:50%;background:#df872a;box-shadow:inset -10px -8px #9f4528;',disc(43,23,57,38,Y,bk,disc(22,14,20,13,I)))+
  box(168,222,140,38,'border:7px solid var(--i);background:#ffc134;border-radius:4px;transform-origin:90% 50%;animation:tape-wig 2.7s ease-in-out infinite;',many(6,i=>box(9+i*19,1,4,13+i%2*4,bg(I))));
 return place(art('prop-body',315,312,scale+tape),x,y,315,312,.83*s,-9)
}
