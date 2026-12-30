function approvedStoryStore(seeds=false){
 const jar=(x,y,j)=>box(x,y,37,44,bk+bg([R,Y,M][j%3])+'border-radius:6px;box-shadow:inset -6px -4px #3216284a;',box(0,8,25,15,bg(P)+'border-top:3px solid var(--i);border-bottom:3px solid var(--i);')+box(-4,-5,33,10,bk+bg('#8f9b9b')+'border-radius:4px;'));
 return box(35,12,174,128,bk+bg('#566a77')+'border-radius:5px;box-shadow:inset -8px -6px #27313f;',many(2,i=>box(7,51+i*56,148,8,bg(I)))+many(2,i=>many(3,j=>seeds?jar(12+46*j,6+55*i,j+i):box(7+52*j,12+56*i,48,33,bk+bg('#c77535')+'border-radius:5px;'))))+box(27,128,191,10,bk+bg('#8e8d7b')+'border-radius:4px;')
}
