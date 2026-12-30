function vault(x,y,s,open=false){
let base=disc(450,450,879,879,'#252432','border:17px solid #0e0e17;box-shadow:inset 7px 5px #484452,inset 0 -12px #161620,0 9px #08081188;')+
center(450,450,0,0,'',ring(401,30,r=>rivet(r,0,26)))+
disc(450,450,754,754,'repeating-conic-gradient(from 6deg,#11121e 0deg 7.5deg,#ee9427 7.5deg 15deg)','border:12px solid #0e0e17;')+
disc(450,450,651,651,'radial-gradient(circle at 42% 34%,#59606b,#31374b 52%,#222334)','border:20px solid #131322;box-shadow:0 0 0 6px #ffac2b,0 0 32px 9px #fb67268a,inset 0 22px 18px #13141f;')+
box(442,145,16,610,bg(I))+
center(450,450,0,0,'',ring(240,8,r=>box(118,-37,161,74,bk+'background:#272938;border-radius:19px;box-shadow:inset 0 7px #54566a;',rivet(120,30,31))))+
disc(450,450,420,420,'#3f4353','border:12px solid #171525;box-shadow:inset 0 0 0 12px #292939,0 8px #11111c;')+
many(2,i=>box(96+i*592,316,110,270,bk+'background:#202030;border-radius:22px;',many(3,k=>box(6,5+k*83,87,72,bk+'background:linear-gradient(#2b2c3c,#555569,#1b1b2b);border-radius:13px;'))))
return place(fullArt('vault',base)+valve(450,450,.93)+box(403,-13,82,83,'',alarm()),x,y,900,900,s,0,'',0,open?anim('breathe 7s alternate infinite'):'')}


