function skillTools(x,y,s=1){
 const hammer=box(64,84,38,190,'border:7px solid var(--i);border-radius:14px;background:#c77535;box-shadow:inset 8px 0 #ffda7f;')+
 box(13,35,143,69,'border:8px solid var(--i);border-radius:11px;background:#7d97a0;box-shadow:inset -17px -9px #465469;',box(20,10,56,8,bg('#bbcac7')+'border-radius:4px;'))+
 box(145,42,31,55,bk+bg('#485a65')+'border-radius:7px;');
 const screw=box(66,7,23,139,'border:6px solid var(--i);background:#a6b0a9;border-radius:7px;')+
 box(67,3,20,21,bk+bg('#536977')+'border-radius:4px;')+
 box(44,119,67,133,'border:8px solid var(--i);border-radius:33px 33px 25px 25px;background:#f64a28;box-shadow:inset -16px -10px #a33925;',many(3,i=>box(9+i*14,24,6,65,bg('#ff9464')+'border-radius:3px;')))+
 box(44,130,67,27,bk+bg('#486c7a')+'border-radius:7px;');
 return place(art('prop-skill',315,305,
 box(23,5,180,285,rot(-30)+anim('tool-knock 2.3s ease-in-out infinite;'),hammer)+
 box(136,26,155,255,rot(29)+anim('tool-knock 2.3s .25s ease-in-out infinite reverse;'),screw)+
 star(246,57,54,66,Y,5,.45,10,'in')),x,y,315,305,.84*s,-6)
}
