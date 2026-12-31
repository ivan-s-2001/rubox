function radio(wave=true){
let handC=disc(55,56,85,81,P,bk+'box-shadow:inset -5px -5px #edba88;')+many(3,i=>center(18+i*30,29-Math.sin(i*1.5)*15,36,72,bg(P)+bk+'border-radius:22px;border-bottom-color:'+P+';'+rot(-22+i*23)))+disc(90,60,43,58,P,bk+rot(39))+
box(18,81,73,28,bk+bg(P)+'border-radius:14px;')
let lens=(x,j)=>disc(x,68,84,98,P,'border:8px solid var(--i);',disc(35,47,25,43,I,anim('gaze 4.1s infinite'),disc(10,9,8,9,'white')))
let chassis=box(0,0,337,241,'border:10px solid var(--i);border-radius:36px 29px 42px 33px;background:#ffa71a;box-shadow:inset 7px 9px #ffe38b,inset -15px -15px #cb5324,5px 8px var(--i);',
box(17,22,279,179,bg('#242438')+bk+'border-radius:30px 26px 43px 32px;box-shadow:0 5px #ffd457,inset 5px 8px #161622;')+
many(2,j=>disc(24+268*j,207,13,13,I)),'shade')
return box(85,77,337,241,'',fullArt('dj-body',chassis))+
box(284,7,100,103,'transform-origin:20% 90%;animation:wig 1.53s infinite;',fullArt('dj-antenna',box(33,-1,13,93,bg(I)+rot(25))+disc(61,1,37,37,'#ee5037',bk+'box-shadow:0 0 31px #ff6033;',disc(9,8,10,10,P))))+
box(63,36,376,235,'',fullArt('dj-phones',box(0,0,376,205,'border:26px solid var(--i);border-bottom:0;border-radius:134px 134px 0 0;box-shadow:inset 0 9px #4c5063;')+many(2,k=>box(-24+349*k,103,71,120,bg('#4d546e')+'border:9px solid var(--i);border-radius:28px;box-shadow:inset 10px 0 #737b89,inset -12px -6px #28293b;',box(13,20,25,60,bk+bg(R)+'border-radius:20px;')))))+
box(121,107,261,175,'',fullArt('dj-face',box(17,0,220,123,anim('blink 3.5s infinite'),lens(68,0)+lens(149,1))+many(2,k=>center(80+91*k,23,92,21,bg(I)+'border-radius:39% 48% 15% 23%;'+rot(k?-10:11)+anim('bob 1.35s ease '+k*.23+'s infinite')))+
box(51,114,158,51,bg(I)+'border-radius:4px 4px 84px 79px;overflow:hidden;'+rot(-3)+anim(wave?'mouth .46s 9 ease-in-out':'rock 2s infinite'),box(10,4,135,18,bg('repeating-linear-gradient(90deg,#ffedcc 0 22px,#604d42 23px 26px)'))+disc(70,50,80,40,'#ed5e4d'))))+
box(12,220,132,161,'transform-origin:90% 44%;'+anim(wave?'wave .8s ease-in-out infinite':'wig 2.8s infinite'),fullArt('dj-glove',box(34,30,90,88,'border:22px solid var(--i);border-radius:41% 20%;border-top:0;')+box(-28,-28,109,108,rot(-17),handC)))+
box(320,218,156,136,'transform-origin:90% 10%;'+anim('rock 1.5s infinite'),fullArt('dj-mic',box(13,14,123,94,'border:16px solid var(--i);border-top:0;border-radius:0 0 90% 65%;')+disc(22,18,64,52,'repeating-linear-gradient(0deg,#bab69f 0 5px,#3c4151 5px 9px)',bk+rot(37))))
}
const dj=(x,y,s=1,r=-9,c='up',d=.2,w=true)=>place(all(radio(w),anim("bob 2.1s infinite")),x,y,500,390,s,r,c,d)
