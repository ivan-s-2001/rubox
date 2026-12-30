function approvedStoryArchive(herbarium=false){
 const book=(x,y,j)=>box(x,y,28,55,bk+bg([R,Y,M,'#778a9a'][j%4])+'border-radius:4px;',box(3,10,10,24,bg(P)+'border-radius:2px;'));
 const shelf=box(15,9,135,130,bk+bg('#54636c')+'border-radius:5px;',many(2,i=>box(4,58+i*54,114,7,bg(I)))+many(2,i=>many(4,j=>book(5+27*j,2+54*i,j+i))));
 const paper=box(132,28,91,103,bk+bg(P)+rot(8)+'border-radius:5px;box-shadow:4px 5px var(--i);',herbarium?approvedStoryPlant(37,54,.73,'#adcd52'):many(4,i=>box(10,12+i*16,60-i*6,5,bg('#536977')+'border-radius:2px;'))+box(62,81,16,7,bg(R)));
 return shelf+paper;
}
