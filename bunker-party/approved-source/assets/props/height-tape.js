function heightTape(x,y,s=1){
 const tape=box(47,22,90,248,'border:8px solid var(--i);background:#ffc134;border-radius:10px;box-shadow:inset -15px 0 #db8627;',
   many(10,i=>box(4,9+i*23,i%2?34:54,5,bg(I)))+
   box(57,18,14,216,bg('#ffe08c')+'border-radius:4px;'))+
 box(35,12,111,42,bk+bg('#486c7a')+'border-radius:10px;')+box(29,252,117,30,bk+bg('#486c7a')+'border-radius:10px;');
 const pointer=box(137,91,112,42,bk+bg(R)+'border-radius:9px;animation:height-pointer 3s ease-in-out infinite;',
  box(5,3,51,24,bg(P)+'clip-path:polygon(0 50%,100% 0,100% 100%);'))+
  star(240,58,60,78,Y,8,.5,5,'in');
 return place(art('height-tape',290,305,tape+pointer),x,y,290,305,.87*s,-10)
}
