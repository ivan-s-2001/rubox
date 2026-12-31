function approvedStoryBeacon(){
 return box(27,10,191,126,'border:8px solid var(--i);background:#6e8d92;border-radius:11px;box-shadow:inset -10px -8px #465469;',
 box(10,9,156,80,bk+bg('#172a38')+'border-radius:4px;',
 box(0,39,144,8,bg('#38636e'))+disc(111,16,26,26,Y)+many(3,i=>box(4+i*48,41-i%2*13,30,27+i%2*13,bg('#364f5a')+'border:4px solid var(--i);')))+
 box(84,11,7,75,bg(I)))+
 box(50,101,154,20,bk+bg('#c77535')+'border-radius:5px;')+
 many(2,i=>disc(98+i*51,96,44,32,'#486c7a',bk+rot(-8),disc(14,10,16,14,M)));
}
