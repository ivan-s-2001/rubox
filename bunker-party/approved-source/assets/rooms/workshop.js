function approvedStoryWorkshop(){
 const peg=box(19,12,212,80,bk+bg('#8f7a58')+'border-radius:8px;box-shadow:inset -10px -8px #5c5145;','', 'shade');
 const hammer=box(55,21,15,51,bk+bg('#c77535')+rot(-28)+'border-radius:5px;')+box(46,15,43,23,bk+bg('#8fa3a5')+rot(-28)+'border-radius:5px;');
 const spanner=box(111,19,17,52,bk+bg('#80999c')+rot(26)+'border-radius:5px;')+disc(132,19,29,25,'#80999c',bk,disc(9,8,12,11,I));
 const saw=box(161,20,28,47,bk+bg('#a5b0aa')+rot(30)+'clip-path:polygon(0 0,100% 0,100% 100%,69% 86%,37% 100%,0 86%);')+box(178,13,28,22,bk+bg(R)+rot(30)+'border-radius:5px;');
 return peg+hammer+spanner+saw+
 box(13,88,225,19,bk+bg('#c77535')+'border-radius:5px;')+
 box(27,102,72,37,bk+bg('#486c7a')+'border-radius:4px;',box(17,9,24,7,bg(Y)+'border-radius:3px;'))+
 box(163,102,65,37,bk+bg('#486c7a')+'border-radius:4px;',box(14,9,22,7,bg(Y)+'border-radius:3px;'))+
 box(111,100,14,39,bg(I))+box(35,103,10,37,bg(I));
}
