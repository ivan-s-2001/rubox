function approvedStoryFilter(){
 return box(16,18,218,117,bk+bg('#344f60')+'border-radius:11px;',
  box(9,8,186,19,bk+bg('#90a1a1')+'border-radius:8px;')+
  many(3,i=>box(15+i*58,24,52,77,bk+bg('#70959d')+'border-radius:17px 17px 8px 8px;',box(5,25,30,31,bk+bg('#66edce')+'border-radius:8px;',many(3,k=>box(3,3+k*6,13,3,bg('#3a5660'))))+box(12,-5,14,16,bk+bg('#8f9b9b')+'border-radius:3px;')))+
  disc(180,19,31,31,P,bk,box(8,3,5,14,bg(R)+rot(-27))))+box(8,128,234,13,bk+bg('#53606b')+'border-radius:5px;')
}
