/* User-approved category CSS props. Original primitive palette and animation. */
const approvedCategoryProp=(key,x,y,s=1)=>({
  body:()=>bodyScale(x,y,s),
  phobia:()=>fearEyes(x,y,s),
  personality:()=>temperMasks(x,y,s),
  skill:()=>skillTools(x,y,s),
  'height-tape':()=>heightTape(x,y,s),
  'spider-fear':()=>spiderFear(x,y,s),
  welding:()=>weldingMask(x,y,s)
}[key]?.()||folder(x,y,.76*s,-7,'',0));

// Body mass: mechanical platform, weighted needle and rolled tailor's measure.
function bodyScale(x,y,s=1){
 const scale=box(16,54,258,229,'border:9px solid var(--i);border-radius:39px;background:#486c7a;box-shadow:inset -23px -14px #2b4350,0 8px var(--i);',
  box(13,15,212,68,bk+bg('#ffdf9a')+'border-radius:23px 23px 8px 8px;',
   many(7,i=>box(13+i*26,7,5,i%3===0?22:14,bg(I)))+
   box(84,17,9,38,bg(R)+'border-radius:4px;transform-origin:50% 100%;animation:needle-sway 2.8s ease-in-out infinite;'))+
  box(17,100,207,96,bk+bg('#39495a')+'border-radius:14px;',many(5,i=>box(16,9+i*14,163,6,bg('#718994')+'border-radius:3px;')))+
  many(2,i=>box(23+i*182,192,24,7,bg(P)+'border-radius:3px;')));
 const tape=box(174,184,100,62,'border:7px solid var(--i);border-radius:50%;background:#df872a;box-shadow:inset -10px -8px #9f4528;',disc(43,23,57,38,Y,bk,disc(22,14,20,13,I)))+
  box(168,222,140,38,'border:7px solid var(--i);background:#ffc134;border-radius:4px;transform-origin:90% 50%;animation:tape-wig 2.7s ease-in-out infinite;',many(6,i=>box(9+i*19,1,4,13+i%2*4,bg(I))));
 return place(art('prop-body',315,312,scale+tape),x,y,315,312,.83*s,-9)
}
function fearEyes(x,y,s=1){
 const glare=box(18,122,268,114,bg('#47376f')+'border:8px solid var(--i);border-radius:90px 90px 30px 30px;box-shadow:inset -17px -14px #2d254d;',disc(62,55,34,13,'#c67a88',rot(-9))+disc(190,55,34,13,'#c67a88',rot(9)))+
  all(''+
    many(2,i=>disc(85+133*i,133,126,133,P,'border:9px solid var(--i);'+rot(i?10:-10),disc(54+(i?-5:5),64,35,48,I,'animation:fear-glance 3.4s ease-in-out infinite;',disc(12,9,10,10,'white')))),
    'animation:blink 4.5s -1.2s infinite;')+
  many(2,i=>center(84+134*i,57,106,17,bg(I)+'border-radius:40%;'+rot(i?12:-12)+anim('bob 1.1s alternate infinite')))+
  disc(151,213,40,31,I,'border:5px solid var(--i);',disc(16,20,22,12,'#fc8099'))+
  box(278,65,21,48,bk+bg('#66edce')+'border-radius:70% 20% 60% 70%;'+rot(29)+anim('bob 1.8s ease-in-out infinite'))+
  many(2,i=>zig(25+i*258,20,27,51,i?-19:20,R,''));
 return place(art('prop-phobia',315,263,glare),x,y,315,263,.87*s,5)
}
function temperMasks(x,y,s=1){
 const mask=(col,shadow,happy)=>box(0,0,158,181,'border:9px solid var(--i);background:'+col+';border-radius:58px 58px 80px 80px;box-shadow:inset -20px -10px '+shadow+',0 7px var(--i);',
   many(2,i=>disc(35+70*i,54,43,35,P,bk+rot((i?1:-1)*(happy?8:-15)),disc(17,12,12,14,I)))+
   many(2,i=>center(35+70*i,31,42,10,bg(I)+'border-radius:10px;'+rot((i?1:-1)*(happy?-6:18))))+
   (happy?disc(72,113,89,63,I,'overflow:hidden;',disc(37,54,55,28,R)+box(12,5,64,16,bg(P)+'border-radius:3px;')):
      box(39,112,64,32,'border:11px solid var(--i);border-bottom:0;border-radius:50px 50px 0 0;'))+
  disc(28,92,18,14,'#ffb07288')+disc(116,92,18,14,'#ffb07288'));
 const negative=box(151,37,158,181,rot(17)+anim('mask-sway 2.7s ease-in-out infinite'),mask('#adb1ff','#5b5485',false))+
  box(228,202,13,62,bk+bg('#c77535')+'border-radius:8px;'+rot(17));
 const positive=box(18,88,158,181,rot(-18)+anim('mask-sway 2.7s .3s ease-in-out infinite reverse'),mask('#ff8427','#b44e29',true))+
  box(100,246,13,57,bk+bg('#c77535')+'border-radius:8px;'+rot(-18));
 return place(art('prop-personality',320,314,negative+positive),x,y,320,314,.81*s,-6)
}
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
function heightTape(x,y,s=1){
 const tape=box(47,22,90,248,'border:8px solid var(--i);background:#ffc134;border-radius:10px;box-shadow:inset -15px 0 #db8627;',
   many(10,i=>box(4,9+i*23,i%2?34:54,5,bg(I)))+
   box(57,18,14,216,bg('#ffe08c')+'border-radius:4px;'))+
 box(35,12,111,42,bk+bg('#486c7a')+'border-radius:10px;')+box(29,252,117,30,bk+bg('#486c7a')+'border-radius:10px;');
 const pointer=box(137,91,112,42,bk+bg(R)+'border-radius:9px;animation:height-pointer 3s ease-in-out infinite;',
  box(5,3,51,24,bg(P)+'clip-path:polygon(0 50%,100% 0,100% 100%);'))+
  star(240,58,60,78,Y,8,.5,5,'in');
 return place(art('height-tape',290,305,tape+pointer),x,y,290,305,.87*s,-10)
}
function spiderFear(x,y,s=1){
 const legs=many(4,i=>many(2,j=>box(j?139:7,72+24*i,125,17,bg(I)+'border-radius:11px;'+rot((j?1:-1)*(-43+i*27))+'transform-origin:'+(j?'10%':'90%')+' 50%;animation:spider-leg .65s '+i*.07+'s ease-in-out infinite alternate;')));
 const spider=legs+disc(145,172,137,119,'#47376f','border:9px solid var(--i);box-shadow:inset -19px -10px #2b2744;',disc(53,49,53,35,R,rot(14)))+
   disc(145,105,109,91,'#343343',bk, many(2,i=>disc(28+i*40,32,31,36,P,bk,disc(11,13,10,12,I))))+
   many(2,i=>box(103+i*56,110,12,32,bg(P)+'border:4px solid var(--i);border-radius:0 0 9px 9px;'+rot(i?-18:18)));
 return place(art('prop-spider',280,250,spider+zig(248,34,41,68,-7,R,'')),x,y,280,250,.91*s,9)
}
function weldingMask(x,y,s=1){
 const body=box(38,33,202,225,'border:9px solid var(--i);border-radius:27px 27px 67px 67px;background:#536977;box-shadow:inset -25px -13px #273342,0 8px var(--i);',
  box(12,21,160,79,bk+bg('#1b2b35')+'border-radius:8px;',box(8,9,131,45,bg('#66edce')+'border-radius:4px;',box(16,4,29,39,bg('#9affdc')+rot(23))+box(68,4,14,38,bg('#9affdc')+rot(23))))+
  box(33,128,134,40,bk+bg('#405264')+'border-radius:8px;',many(3,i=>box(7,4+i*8,104,4,bg(I))))+
  many(2,i=>disc(22+i*142,106,12,12,I)));
 const sparks=box(226,8,79,111,anim('weld-flash 1.9s ease infinite;'),star(39,49,81,91,Y,7,.38)+star(40,49,55,56,P,7,.39))+zig(272,141,32,56,20,R,'');
 return place(art('prop-welder',310,300,body+sparks),x,y,310,300,.83*s,10)
}
