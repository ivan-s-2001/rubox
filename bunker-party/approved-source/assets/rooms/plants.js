function approvedStoryPlant(x,y,s=.8){
 const stem=box(37,34,8,66,bg(I)+'border-radius:8px;')+
 center(25,49,39,20,bk+bg(M)+'border-radius:85% 20% 85% 20%;'+rot(38)+anim('bob 2.4s ease-in-out infinite'))+
 center(55,30,39,26,bk+bg('#adcd52')+'border-radius:85% 20% 85% 20%;'+rot(-52)+anim('bob 2.4s -.4s infinite'));
 return place(stem,x,y,83,100,s,0)
}
function approvedStoryPlants(){
 const bed=(y,x)=>box(x,y,92,32,bk+bg('#c77535')+'border-radius:7px;box-shadow:inset -13px -7px #7f4a32;',
 box(2,0,76,15,bg('#382c35')+'border-bottom:5px solid var(--i);')+approvedStoryPlant(22,0,.50)+approvedStoryPlant(63,0,.55));
 return box(13,11,220,123,bk+bg('#233d46')+'border-radius:35px 35px 5px 5px;',box(6,5,196,105,'border:7px solid #728d8a;border-radius:22px 22px 3px 3px;')+
 many(3,i=>box(14+i*81,24,7,67,bg(I)))+bed(71,12)+bed(71,105))+box(9,124,230,13,bk+bg('#445764')+'border-radius:4px;')
}
