function approvedStoryTunnel(stair=false){
 const arch=box(26,12,198,130,'border:10px solid var(--i);border-radius:78px 78px 7px 7px;background:#4f626d;box-shadow:inset 0 0 0 5px #8e9ba1;',box(17,13,144,106,'border:8px solid var(--i);background:#19232e;border-radius:56px 56px 1px 1px;')+many(3,i=>disc(13+i*74,14,12,12,Y,bk)));
 const route=stair?many(4,i=>box(58+i*18,106-i*13,91,16,bk+bg('#8f978c')+'border-radius:3px;')):
 box(56,102,137,24,'background:#93876c;border:5px solid var(--i);transform:perspective(130px) rotateX(38deg);');
 return arch+route+box(20,132,211,12,bk+bg('#58636d')+'border-radius:5px;')
}
