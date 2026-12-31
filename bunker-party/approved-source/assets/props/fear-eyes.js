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
