function deco(x,y,s=1,type='bunk'){
let c=type=='bunk'?many(2,j=>box(21+j*318,17,29,364,bg('#5d7180')+bk+'border-radius:13px;'))+many(2,j=>box(10,110+j*160,371,60,bk+bg('#486c7a')+'border-radius:11px;',box(13,-52,326,59,bk+bg('#ffdf9a')+'border-radius:23px;')+box(21,-78,91,36,bk+bg(P)+'border-radius:22px;')+box(180,-55,138,88,bk+bg('#e95c2b')+'border-radius:19px 15px 8px 8px;box-shadow:inset -18px -8px #a33925;'))):
type=='food'?many(3,j=>box([15,204,107][j],[194,194,9][j],161,172,bg('#bac3af')+bk+'border-radius:19px;',box(0,19,149,123,bg([R,M,Y][j])+'border-top:6px solid var(--i);border-bottom:6px solid var(--i);',star(75,55,94,94,I,5,.44))+disc(75,1,153,28,'#838f92',bk))):
box(11,120,377,230,bk+bg(R)+'border-radius:19px;',box(88,-79,181,79,'border:24px solid var(--i);border-bottom:0;border-radius:28px 28px 0 0;')+box(0,70,363,17,bg(I))+disc(180,111,147,147,P,bk,box(49,17,37,97,bg(R))+box(19,47,97,37,bg(R))))
return place(art('prop-'+type,400,400,c),x,y,400,400,s,-5,'woosh',.27)}
