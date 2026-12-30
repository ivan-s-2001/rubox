
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join(''), esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const I='var(--i)',Y='var(--y)',P='var(--p)',R='var(--a)',M='var(--m)',round='border-radius:50%;',bk='border:6px solid var(--i);',sh='box-shadow:0 7px 0 var(--i);'
const div=(cl,c='',s='',attr='')=>`<div class="${cl}" style="${s}" ${attr}>${c}</div>`,
all=(c='',s='',cl='')=>div('full '+cl,c,s),
box=(x,y,w,h,style='',c='',cl='',attr='')=>div('abs '+cl,c,`left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}`,attr),
center=(x,y,w,h,...a)=>box(x-w/2,y-h/2,w,h,...a),
disc=(x,y,w,h,bg,st='',c='',cl='')=>center(x,y,w,h,round+`background:${bg};`+st,c,cl),
rot=r=>`transform:rotate(${r}deg);`,bg=c=>`background:${c};`,dly=t=>`--d:${t}s;`,anim=s=>`animation:${s};`,
fullArt=(id,c,s='')=>div('pic',c,s,`data-art="${id}"`),
art=(id,w,h,c)=>box(0,0,w,h,'',fullArt(id,c)),
place=(c,x,y,w,h,scale=1,r=0,cl='',d=0,style='')=>center(x,y,w,h,`transform:rotate(${r}deg) scale(${scale});`+dly(d)+style,c,cl),
txt=(s,x,y,sz,color=P,r=0,cl='in',t=0,w=1500,style='')=>center(x,y,w,sz*1.35,`font-size:${sz}px;color:${color};`+rot(r)+dly(t)+style,s,'title text '+cl),
copy=(s,x,y,w,h,sz,style='',cl='fade',t=0)=>center(x,y,w,h,`font-size:${sz}px;line-height:1.21;`+style+dly(t),'<span>'+s+'</span>','text '+cl),
hand=(s,x,y,sz=49,r=-4,t=0,w=800,col=Y)=>copy(s,x,y,w,sz*1.6,sz,rot(r)+`color:${col};line-height:1;`,'inkmark in',t),
tag=(s,x,y,sz=34,col=Y,r=-3,t=0,w=0,cl='in')=>center(x,y,w||Math.max(58,s.replace(/<.*?>/g,'').length*sz*.56+46),sz*1.63,rot(r)+`font-size:${sz}px;`+bg(col)+`color:${col==I||col==R?P:I};`+dly(t),s,'tape label '+cl),
rivet=(x,y,d=20)=>disc(x,y,d,d,'#626069',`border:${Math.max(2,d/6)}px solid ${I};box-shadow:inset 1px 3px #ffffff42,0 3px #0006;`+rot(35),center(d*.36,d*.36,d*.6,3,bg(I))),
star=(x,y,w,h,col=Y,n=14,k=.68,r=0,cl='',d=0)=>center(x,y,w,h,bg(col)+rot(r)+dly(d)+`clip-path:polygon(${Array.from({length:n*2},(_,i)=>[50+50*Math.cos(i*Math.PI/n)*(i%2?k:1)+'%',50+50*Math.sin(i*Math.PI/n)*(i%2?k:1)+'%'].join(' ')).join(',')});`,'',cl),
zig=(x,y,w,h,r=0,col=Y,cl='in',t=.1)=>center(x,y,w,h,rot(r)+bg(col)+dly(t)+'clip-path:polygon(40% 0,100% 0,57% 42%,87% 38%,12% 100%,36% 54%,4% 60%)','',cl),
check=(x,y,s=1,on=true,t=.1,instant=false)=>place(fullArt(on?'ok':'wait',disc(30,30,60,60,on?M:Y,'border:5px solid var(--i);box-shadow:2px 3px 0 var(--i);',on?box(9,8,33,22,'border:solid var(--i);border-width:0 0 9px 9px;transform:rotate(-47deg)'):many(3,j=>disc(13+12*j,25,9,9,I)))),x,y,60,60,s,on?-5:6,instant?'':'in',t),
pin=(x,y)=>disc(x,y,33,33,R,bk+'box-shadow:1px 6px var(--i),inset 3px 4px #ff956b;'),
ring=(r,n,c)=>many(n,i=>center(0,0,0,0,rot(i*360/n),c(r,i)))
const ppl=[]
const tones=['#ff8427','#40d4bd','#ffc43d','#fc8099','#adb1ff','#adcd52','#f75932','#ffe6a5','#89c7ff','#ea622c','#66ddb4','#ca95d5','#b6c761','#e89d54','#e2777d','#6bc6e8']
let avatars=[...ppl.keys()]
function face(idx,view='main'){
let i=avatars[idx];
if(i>=16){const custom=approvedCustomAvatar(i+1,view);if(custom)return custom;i=i%16;}
let t=tones[i],j=i%8,m=j%2==0?1:-1,simp=view=='mini',tall=j==3,glass=j==1||j==4,angry=j==2||j==6
let ear=(x,r,h=54)=>center(x,57,51,h,bg(t)+bk+rot(r)+'border-radius:65% 35% 45% 28%;box-shadow:inset 0 0 0 9px '+t+',inset 0 0 0 30px #4c263a;')
let hat=[
box(53,26,93,30,bg('#493c39')+bk+'border-radius:18px;',many(2,k=>disc(15+52*k,10,49,42,'linear-gradient(130deg,#99fff3 26%,#263138 27% 64%,#6e938c 65%)',bk+'box-shadow:inset 0 0 0 4px #efb339;'))),
box(79,20,45,38,bg(P)+bk+'border-radius:12px;',box(12,2,9,22,bg(R))+box(5,9,23,9,bg(R))),
box(19,24,160,50,bg(t)+bk+'border-radius:80px 80px 7px 6px;box-shadow:inset 0 7px #ffec91;',box(50,-19,44,55,bg(t)+bk+'border-radius:10px;border-bottom:0')+box(-14,38,177,20,bg(t)+bk+'border-radius:17px;')),
box(75,35,59,15,bg('#b91e46')+bk+'border-radius:9px;'),
box(39,7,118,53,bg('#47376f')+bk+rot(-6)+'border-radius:4px 4px 14px 14px;box-shadow:inset 0 -12px #fb846f;',box(-28,39,164,18,bg('#47376f')+bk+'border-radius:50%')),
star(101,33,145,60,t,8,.52),
center(103,46,149,49,bg('#263237')+bk+rot(7)+'border-radius:62% 40% 20% 20%',disc(74,17,28,28,P,bk)),
disc(60,40,49,46,t,bk)+disc(98,25,61,49,t,bk)+disc(139,42,52,48,t,bk)
][j]
let ears=j==0||j==1?ear(48,-23,76)+ear(149,24,76):j==3?ear(66,-17,105)+ear(130,24,105):j==2||j==5?disc(43,54,55,53,t,bk)+disc(155,54,55,53,t,bk):j==4?ear(37,-34)+ear(164,29):''
let pupil=(x,k)=>disc(x,97,glass?65:60,glass?62:54,P,'border:7px solid '+I+';'+rot((k?-1:1)*(angry?13:-5))+(glass?'box-shadow:0 0 0 4px #f4a731;':''),disc(23+m*6,20,18,j==4?15:25,I,simp?'':'animation:gaze 5.2s ease-in-out '+(-i*.3)+'s infinite;',disc(6,7,6,6,'white')))
let faceC=ears+box(18,33,164,140,bg(t)+'border:8px solid '+I+';border-radius:48% 49% 38% 40%;box-shadow:inset -12px -13px #3216284a,inset 8px 8px #fff4;',many(2,k=>disc(12+k*122,86,32,31,'#ffb07288')),'shade')+
many(2,k=>box(7+k*160,82,28,56,bg('#474669')+bk+'border-radius:11px;'))+
(j==4?disc(100,99,157,72,I):'')+
all(pupil(67,0)+pupil(131,1),simp?'':`animation:blink ${3.4+i*.18}s ${-i*.45}s infinite;`)+
(angry||j==0?many(2,k=>center(67+k*65,74,55,10,bg(I)+'border-radius:10px;'+rot((k?-1:1)*(angry?15:4)))):'')+
hat+
(i>=8?center(91,41,108,23,bg(R)+bk+rot(-6),'')+star(95,40,33,33,Y,5,.5):'')+
(j==3||j==1?
disc(99,133,25,18,I)+box(95,136,7,16,bg(I))+disc(99,151,35,19,I,'overflow:hidden;',disc(17,18,24,18,'#ff6e64'))+many(2,k=>center(25+k*150,145,41,5,bg(I)+rot(k?13:-13)))
:j==4?disc(100,131,39,24,I)+box(74,143,54,22,bk+bg('repeating-linear-gradient(90deg,ivory 0 9px,#37232e 9px 12px)')+'border-radius:0 0 19px 18px;'+rot(-4)):
disc(100,142,77,69,'#343343',bk,disc(32,28,46,45,'repeating-linear-gradient(0deg,#96959c 0 4px,#26202d 5px 10px)',bk))+many(2,k=>disc(49+k*102,146,40,39,t,bk,disc(14,14,16,16,I))))
return all(fullArt('head-'+String(i+1).padStart(2,'0')+(simp?'-mini':''),faceC),simp?'':`animation:headbob ${.81+i*.039}s ease-in-out ${-i*.29}s alternate infinite;`)
}
function head(i,x,y,s=1,r=0,cl='up',d=.2,v='main',st=''){
return place(face(i,v),x,y,200,184,s,r,cl,d,st)}
function nam(i,x,y,sz=35,r=0,t=.25,col=P,w=0,cl='in'){
let n=String(ppl[i]??'Участник'),lim=w||Math.max(135,n.length*sz*.59+32)
const shortSize=Math.min(sz,(lim-14)/Math.max(1,n.length*.67))
if(shortSize>=Math.max(19,sz*.72))return tag(esc(n),x,y,shortSize,col,r,t,lim,cl)
const f=Math.max(15,Math.min(sz,Math.floor((lim-16)/(Math.min(n.length,Math.ceil(n.length/2)+3)*.52))))
return center(x,y,lim,Math.max(51,f*2.35),rot(r)+dly(t)+'font-size:'+f+'px;'+bg(col)+'color:'+(col==I||col==R?P:I)+';border:4px solid var(--i);box-shadow:0 6px var(--i);padding:3px 6px;', '<span title="'+esc(n)+'" class="approved-name-text">'+esc(n)+'</span>', 'approved-name text '+cl)
}
function talent(i,x,y,s=1,r=-4,t=.15,ready=null,move='up'){
return head(i,x,y,s,r,move,t)+nam(i,x,y+87*s,37*s,-r*.63,t+.21,P,Math.max(150,ppl[i].length*23+22)*s)+
(ready==null?'':i==0?div('full mineReady',check(x+78*s,y+46*s,s*.88,ready,t+.3)):check(x+78*s,y+46*s,s*.88,ready,t+.3))}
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
function mic(x,y,s,r,pass=false,t=.2){
return place(art('microphone',130,232,box(57,130,17,97,bg(I))+box(4,67,122,108,'border:13px solid var(--i);border-top:none;border-radius:0 0 44% 44%;')+box(18,0,94,149,'border:9px solid var(--i);border-radius:54px;background:repeating-linear-gradient(0deg,#f3d9a3 0 9px,#272938 10px 18px);overflow:hidden;',box(28,0,15,144,bg('#ffde93'))+disc(38,70,43,43,Y,bk))),x,y,130,232,s,r,pass?'':'woosh',t,pass?anim('micpass .66s ease both'):anim('arc .58s var(--e) .24s both'))}

