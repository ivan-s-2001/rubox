/* Approved original CSS art; real public game view only. */
(()=>{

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



function motes(n=29){return many(n,i=>disc(i*97%1600,140+i*241%934,3+i%5,3+i%5,'#ffecb3',anim(`drift ${4+(i%6)}s linear -${i*.47}s infinite`)))}
function room(color='blue'){
let red=color=='red',teal=color=='green',gol=color=='gold'
let hi=red?'#ff4331':teal?'#5affc2':gol?'#ffba43':'#85e7f7',low=red?'#671626':teal?'#123e3c':gol?'#743922':'#213950',deep=red?'#230f1b':'#101320'
let wall=all('',`background:radial-gradient(ellipse at 50% 30%,${low},${deep} 79%);`)+
many(9,i=>box(202*i-10,0,200,880,'border:3px solid #06081736;border-top:0;box-shadow:inset 4px 0 #ffffff06;',many(4,k=>rivet(12+168*(k%2),85+Math.floor(k/2)*612,11))))+
all('','opacity:.24;mask-image:radial-gradient(transparent 8%,black 78%);','dot')+
box(-160,747,1920,296,'background:repeating-linear-gradient(0deg,#0f101a 0 7px,transparent 9px 83px),repeating-linear-gradient(90deg,transparent 0 149px,#0f101a 150px 157px),linear-gradient('+low+',#15131f 70%);transform:perspective(220px) rotateX(48deg);transform-origin:top;')
let pipes=many(2,k=>box(k?1600:0,0,255,900,k?'transform:scaleX(-1);transform-origin:0 0':'',
disc(66,-105,696,449,'none','border:19px solid #0e0e17;'+rot(-15))+
disc(-15,-145,702,535,'none','border:8px solid #11121c;'+rot(-27))+
many(3,j=>box(-100,31+j*85,180+j*43,970-j*144,'border-radius:0 106px 0 0;border-style:solid;border-color:#0f0f1b;border-width:41px 39px 0 0;box-shadow:6px -5px #ffffff12,inset -4px 5px #060711;'))+
box(12,75,56,781,'background:linear-gradient(90deg,#090b12,#343043 48%,#151826 70%);'+bk,many(5,j=>box(-14,j*186,73,28,bk+bg('#343747'))))+
box(-124,520,287,389,'transform:skewY(9deg);border:10px solid #0a0a13;background:#151725;border-radius:20px;',many(5,j=>box(130,24+j*39,115,22,'background:#0b0c13;',many(4,k=>disc(13+k*26,11,11,11,j+k==3?hi:'#454352')))))+
box(102,131,84,55,'',alarm(hi)) ))
let light=all('',`background:radial-gradient(ellipse at 50% 0%,${hi}29,transparent 68%);`)+
box(195,-8,1210,942,'transform-origin:50% 0;animation:rays 4.1s alternate ease-in-out infinite;',all('',`background:linear-gradient(${hi}40,${hi}09 85%,transparent);clip-path:polygon(45% 0,55% 0,100% 100%,0 100%);`))+
box(694,-46,212,90,'border-radius:0 0 18px 18px;background:#151520;'+bk,disc(101,85,195,27,P,'box-shadow:0 12px 88px 23px '+hi+'55;'))
return all(fullArt('wall-'+color,wall)+fullArt('pipes',pipes)+fullArt('beam',light)+motes(),bg(deep))}
function alarm(hi=R){
return box(0,0,84,52,bk+'border-radius:39px 39px 4px 4px;background:linear-gradient(85deg,#c0321e,#ff8055 52%,#e03a1c);',
box(11,7,17,26,'background:#ffe5a9;border-radius:43%;')+box(-14,38,100,21,bk+bg('#575264'))+disc(38,23,58,51,hi,'box-shadow:0 0 45px 19px '+hi+';'+anim('lamp .72s infinite')))}
function valve(x=0,y=0,s=1){
return place(art('wheel',350,350,disc(175,175,338,338,'transparent','border:32px solid #ec4424;outline:10px solid var(--i);box-shadow:inset 0 0 0 10px var(--i),inset 0 12px #08071870,0 18px var(--i);')+
center(175,175,0,0,'',ring(151,6,r=>center(r/2,0,r,33,bg('#e94524')+'border-top:7px solid #1b1120;border-bottom:7px solid #1b1120;box-shadow:inset 0 6px #ff8752;')))+disc(175,175,99,99,'#fc612c','border:10px solid var(--i);',rivet(40,40,52))),
x,y,350,350,s,4,'',0,anim('turn .97s var(--e) .24s both'))}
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


function skyline(){
let sky=all('',`background:linear-gradient(#632038 0%,#e8492d 35%,#ff9434 59%,#fed568 84%)`)+all('','opacity:.18;mask-image:linear-gradient(black,transparent 60%);','dot')+
many(11,j=>box((189*j)%1689-90,75+97*j%443,180+j*17,9+j%3*4,'background:#ffe19d30;transform:skewX(-46deg);'))
let sun=disc(1180,319,438,438,'#fff0a5','box-shadow:0 0 15px 10px #ffdc65,0 0 86px 35px #ffa72b,0 0 1px 52px #ffc94945,0 0 0 114px #ffbf4950;')+
disc(1180,319,2900,2900,'repeating-conic-gradient(transparent 0deg 4deg,#ffde7b30 5deg 10deg)',anim('fan 132s linear infinite'))
let city=(layer,col)=>many(15,j=>{
let h=layer==0?130+(j*97)%230:190+(j*193)%364,y=(layer?855:739)-h,r=j*123-64
return box(r,y,112+j%3*12,h,bg(col)+`box-shadow:inset -13px 0 #06051036;`,box(15,-19,42,19,bg(col))+box(35,-32-j%4*11,5,39+j%4*11,bg(col))+box(13,16,85,h-40,'background:repeating-linear-gradient(0deg,transparent 0 14px,'+col+' 14px 28px),repeating-linear-gradient(90deg,#ff953955 0 9px,transparent 9px 22px);'+(layer?anim('haze 5s infinite'):'')  )+
(j%4==0?box(27,-118,6,104,bg(col),box(-13,15,32,5,bg(col))+disc(3,0,12,12,Y,anim('lamp .9s infinite'))):''))})
let bridge=box(-40,739,1710,178,bg(I)+rot(-2),many(21,j=>box(j*82,-53,7,54,bg(I)))+box(0,-53,1700,8,bg(I))+
box(0,-25,1700,4,bg(I))+box(0,23,1700,42,"opacity:.36",'','haz'))+
many(2,i=>disc(1420+i*315,63,1032,845,'none','border:9px solid var(--i);'+rot(19)))+box(1429,187,27,625,bg(I)+rot(6),box(-86,36,199,17,bg(I))+box(-48,96,124,11,bg(I)))
return all(fullArt('sky',sky)+fullArt('sun',sun)+fullArt('town',city(0,'#a64432')+city(1,'#402538'))+fullArt('bridge',bridge)+
all('','background:linear-gradient(90deg,#1d0f24e3,transparent 70%),linear-gradient(0deg,#110c19a6,transparent 55%);')+motes(38),anim('breathe 6s ease infinite alternate'))}
function fan(s=1){
return place(art('fan-frame',400,400,disc(200,200,385,385,'#12202d','border:18px solid var(--i);box-shadow:0 0 0 12px #657380,0 0 0 21px var(--i);'))+box(0,0,400,400,anim('fan 2.2s linear infinite'),fullArt('rotor',center(200,200,0,0,'',ring(170,5,r=>box(8,-48,r-22,87,bk+'border-radius:94% 24% 58% 24%;background:#7dcdc3;box-shadow:inset -14px -10px #377990;')))+disc(200,200,113,113,Y,bk,rivet(50,50,53)))),0,0,400,400,s)}
function spray(x,y,s=1){
const c=box(12,6,137,264,bk+'border-radius:38px;background:linear-gradient(90deg,#252437,#728390,#404a64);',many(2,j=>box(-14,26+149*j,153,42,bk+bg('#41465d'))))+box(64,105,152,93,bk+bg('#596077')+'border-radius:22px;')+disc(207,151,66,119,'#232338',bk)
const jet=many(6,j=>box(186+j*23,140+j*12,60,186-j*15,'background:#77f3dd;border:6px solid #10142a;border-radius:44%;'+rot(-48+j*1.5)+anim('bob .4s ease-in-out -'+j*.09+'s infinite')))+many(9,j=>disc(173+j*29,296+j*102%89,19+j,31,M,bk+rot(-28)+anim('bob .38s ease-in -'+j*.06+'s infinite')))
return place(art('leak',420,395,c)+box(0,0,420,395,'transform-origin:49% 38%;animation:fire .75s infinite;',fullArt('jet',jet)),x,y,420,395,s,-6)}
function deco(x,y,s=1,type='bunk'){
let c=type=='bunk'?many(2,j=>box(21+j*318,17,29,364,bg('#5d7180')+bk+'border-radius:13px;'))+many(2,j=>box(10,110+j*160,371,60,bk+bg('#486c7a')+'border-radius:11px;',box(13,-52,326,59,bk+bg('#ffdf9a')+'border-radius:23px;')+box(21,-78,91,36,bk+bg(P)+'border-radius:22px;')+box(180,-55,138,88,bk+bg('#e95c2b')+'border-radius:19px 15px 8px 8px;box-shadow:inset -18px -8px #a33925;'))):
type=='food'?many(3,j=>box([15,204,107][j],[194,194,9][j],161,172,bg('#bac3af')+bk+'border-radius:19px;',box(0,19,149,123,bg([R,M,Y][j])+'border-top:6px solid var(--i);border-bottom:6px solid var(--i);',star(75,55,94,94,I,5,.44))+disc(75,1,153,28,'#838f92',bk))):
box(11,120,377,230,bk+bg(R)+'border-radius:19px;',box(88,-79,181,79,'border:24px solid var(--i);border-bottom:0;border-radius:28px 28px 0 0;')+box(0,70,363,17,bg(I))+disc(180,111,147,147,P,bk,box(49,17,37,97,bg(R))+box(19,47,97,37,bg(R))))
return place(art('prop-'+type,400,400,c),x,y,400,400,s,-5,'woosh',.27)}
function plunger(x,y,s=1,r=26){
return place(art('plunger',300,398,box(129,6,43,290,'border:8px solid var(--i);border-radius:19px;background:#c77535;box-shadow:inset 9px 0 #ffda7f;')+box(98,228,104,75,bk+bg('#c4372d')+'border-radius:20px;')+box(29,249,242,119,'border:9px solid var(--i);border-radius:133px 133px 12px 12px;background:#fa5026;box-shadow:inset -32px -10px #b51c2d;',disc(76,38,53,22,'#ffac72',rot(-34)))+box(7,343,287,48,'border:8px solid var(--i);background:#ff4624;border-radius:22px;box-shadow:inset 1px 7px #ff9566;')),x,y,300,398,s,r,'',0,anim('rock 2.2s infinite'))}
function folder(x,y,s=1,r=-7,c='in',t=.1){
return place(art('folder',320,264,box(5,2,310,256,bk+bg('#db8627')+'border-radius:16px;box-shadow:6px 6px var(--i);',box(12,7,274,209,bk+bg(P)+rot(5))+box(-8,34,322,211,bk+bg(Y)+'border-radius:14px;transform:skewX(-5deg);box-shadow:inset 1px 8px #ffe08c;',box(0,139,308,32,'','','haz')+disc(153,63,86,86,I,'',zig(44,45,49,60)),'shade'))),x,y,320,264,s,r,c,t)}
function cardBack(){
return fullArt('card-back',all('','border-radius:25px;border:9px solid var(--i);background:#ffbf36;box-shadow:inset 0 0 0 8px #ffe294,9px 12px var(--i);',
'shade')+box(14,32,332,38,'','','haz')+box(14,423,332,38,'','','haz')+disc(180,244,238,238,I,'',disc(119,119,189,189,Y,'',zig(96,102,130,148,5,I)))+many(4,i=>rivet(36+i%2*287,93+Math.floor(i/2)*306,20)))}


/* Declarative artwork from a locally validated content catalogue.
 * Only finite geometry, the original palette, known CSS shapes and named
 * original keyframes are accepted. No raw HTML, CSS, URLs or JavaScript. */
let authoredArt=Object.create(null),authoredScenes=Object.create(null),authoredAvatars=Object.create(null),authoredAvatarStates=Object.create(null);
const authoredColors=Object.freeze({ink:'#100f18',cream:'#ffefca',yellow:'#ffc134',coral:'#f64a28',mint:'#66edce',violet:'#47376f',orange:'#ff8427',teal:'#40d4bd',pink:'#fc8099',lavender:'#adb1ff',paper:'#ffefca',none:'transparent'});
const authoredAnimations=new Set(['headbob','blink','pop','land','punch','up','zip','woosh','flip','stamp','fly','bubble']);
const authoredShapes=new Set(['rect','ellipse','ring','burst','tape']);
const iNum=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max?x:null;
function approvedSetContentArt(registry,scenarios,avatarsRegistry,players){
 authoredArt=Object.create(null);authoredScenes=Object.create(null);authoredAvatars=Object.create(null);authoredAvatarStates=Object.create(null);
 const entries=Array.isArray(registry)?registry.map(s=>[s?.id,s]):Object.entries(registry||{});
 for(const [id,s] of entries.slice(0,512))if(s&&typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)&&s.style==='approved-ink-css')authoredArt[id]=s;
 for(const [id,s] of Object.entries(scenarios||{}))if(s&&typeof(s.art??s.scene)==='string')authoredScenes[id]=s.art??s.scene;
 for(const [slot,a] of Object.entries(avatarsRegistry||{}))if(iNum(Number(slot),17,32)!==null&&a&&a.states)authoredAvatars[slot]=a.states;
 for(const p of (players||[]))if(p&&Number.isInteger(p.avatar))authoredAvatarStates[p.avatar]=p.alive===false?'eliminated':p.ready?'ready':'idle';
}
function approvedAuthoredArt(id,targetW,targetH,kinds){
 const s=authoredArt[id];if(!s||!kinds.includes(s.kind)||!iNum(s.width,1,1600)||!iNum(s.height,1,900)||!Array.isArray(s.layers)||s.layers.length<1||s.layers.length>120)return '';
 const layers=[];
 for(const a of s.layers){
  if(!a||!authoredShapes.has(a.shape)||!Object.hasOwn(authoredColors,a.fill))return '';
  const x=iNum(a.x,-300,1600),y=iNum(a.y,-300,900),w=iNum(a.w,1,1700),h=iNum(a.h,1,1000),stroke=iNum(a.stroke,0,16),r=iNum(a.rotation,-180,180),radius=iNum(a.radius??0,0,180);
  if([x,y,w,h,stroke,r,radius].includes(null))return '';
  let style='box-sizing:border-box;'+bg(authoredColors[a.fill])+'border:'+stroke+'px solid var(--i);'+rot(r);
  if(a.shape==='ellipse'||a.shape==='ring')style+='border-radius:50%;';
  else if(radius)style+='border-radius:'+radius+'px;';
  if(a.shadow==='ink-offset')style+='box-shadow:4px 7px var(--i);';
  else if(a.shadow==='two-tone')style+='box-shadow:inset -7px -8px #3216284a,inset 5px 5px #fff3,3px 5px var(--i);';
  if(a.shape==='ring')style+='background:transparent;border:'+Math.max(3,stroke)+'px solid '+authoredColors[a.fill]+';outline:2px solid var(--i);';
  if(a.shape==='tape')style+='background:repeating-linear-gradient(120deg,var(--i) 0 20px,'+authoredColors[a.fill]+' 21px 40px);';
  const timing=iNum(a.durationMs,0,10000),delay=iNum(a.delayMs,0,4000);
  if(authoredAnimations.has(a.animation)&&timing>0&&delay!==null){
   style+='animation:'+a.animation+' '+timing+'ms '+(a.animation==='headbob'?'ease-in-out':'var(--e)')+' '+delay+'ms '+(['headbob','blink'].includes(a.animation)?'infinite alternate':'both')+';';
  }
  if(a.shape==='burst'){
   const points=Array.from({length:26},(_,j)=>{const d=j%2?.63:1;return(50+50*Math.cos(j*Math.PI/13)*d)+'% '+(50+50*Math.sin(j*Math.PI/13)*d)+'%'}).join(',');
   style+='clip-path:polygon('+points+');border:0;';
  }
  layers.push(box(x,y,w,h,style,'',a.texture==='halftone'?'shade':''));
 }
 const scale=Math.min(targetW/s.width,targetH/s.height);
 return center(targetW/2,targetH/2,s.width,s.height,'transform:scale('+scale+');',layers.join(''),'authored-css-art','aria-hidden="true" data-authored-art="'+esc(id)+'"');
}
function approvedCustomCard(card,w=200,h=200){
 // Biology must keep exactly the familiar M/F icon; text provides details.
 if(card?.categoryId==='biology')return '';
 return approvedAuthoredArt(card?.illustration,w,h,['prop','symbol']);
}
function approvedCustomScene(s){
 return approvedAuthoredArt(authoredScenes[s?.id]??s?.scene,1600,900,['scene']);
}

function approvedCustomAvatar(slot,view){
 const states=authoredAvatars[slot];if(!states)return '';
 const state=(view==='mini'?states.mini:states[authoredAvatarStates[slot]||'idle'])||states.idle;
 if(!state)return '';
 const markup=approvedAuthoredArt(state.art,200,184,['portrait']);if(!markup)return '';
 const motion=view==='mini'||!authoredAnimations.has(state.animation)?'':anim(state.animation+' '+(['blink','headbob'].includes(state.animation)?'2.4s ease-in-out infinite alternate':'0.5s var(--e) both'));
 return all(markup,motion,'authored-portrait');
}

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

/* Small marks are composed from the approved prototype, not a synthetic atlas.
   Unknown old atlas IDs are neutral dossiers; labels remain in the calling UI.
   Only status/interaction marks are represented by new simple ink strokes. */
function approvedIconDrawing(key){
  const k=String(key??'').replace(/^.*\//,'').replace(/\.(?:png|webp|svg|jpe?g)$/i,'');
  const ready=()=>check(100,100,2.38,true,0,true), wait=()=>check(100,100,2.38,false,0,true);
  const mark=(s,col=Y)=>star(100,100,186,165,I,13,.70)+star(100,100,166,146,col,13,.68)+txt(s,100,101,64,col===R?P:I,-3,'',0,160,'-webkit-text-stroke:0;text-shadow:none;');
  const cross=()=>disc(100,100,145,145,R,'border:10px solid var(--i);box-shadow:4px 6px var(--i);',
      center(62,62,90,18,bg(I)+rot(45)+'border-radius:8px;')+center(62,62,90,18,bg(I)+rot(-45)+'border-radius:8px;'));
  const lock=(open=false)=>box(58,30,83,81,'border:15px solid var(--i);border-bottom:0;border-radius:48px 48px 0 0;'+(open?'transform-origin:20% 100%;transform:rotate(-30deg);':''))+
      box(42,91,117,86,bk+bg(Y)+'border-radius:13px;box-shadow:inset -12px -8px #db8627;',disc(52,30,24,24,I)+box(47,29,10,26,bg(I)));
  const clock=()=>disc(100,100,151,151,P,'border:9px solid var(--i);box-shadow:4px 6px var(--i);',
      many(4,i=>center(66,66,0,0,rot(i*90),box(-5,-52,10,14,bg(I))))+
      center(66,43,9,47,bg(I)+rot(-16)+'border-radius:5px;')+center(83,69,40,8,bg(I)+rot(15)+'border-radius:5px;')+disc(66,66,15,15,R));
  const dossier=()=>folder(100,100,.51,-7,'',0);
  const rx=['Браво!','Против','?','!','Ого!','Ха-ха!','Огонь!','Мрак','Люблю','Идея!','Хм…','Слово!'];
  let draw,kind;
  const rxMatch=/^rx(\d{2})$/.exec(k);
  if(rxMatch&&rx[+rxMatch[1]-1]){
    let i=+rxMatch[1]-1, color=[Y,M,R,P][i%4];
    draw=star(100,100,194,163,I,13,.70)+star(100,100,177,147,color,13,.68)+txt(rx[i],99,100,i===2||i===3?81:33,i%4===2?P:I,-3,'',0,180,'-webkit-text-stroke:0;text-shadow:none;');kind='reaction';
  } else if(/^(?:ok|ready|check|w02|sys15)$/.test(k)){draw=ready();kind='ready'}
  else if(/^(?:wait|pending)$/.test(k)){draw=wait();kind='wait'}
  else if(/^(?:cross|w03|sys16)$/.test(k)){draw=cross();kind='cross'}
  else if(/^(?:prop05|lock)$/.test(k)){draw=lock();kind='lock'}
  else if(/^(?:prop06|unlock|ability[-_]?reveal.*)$/.test(k)){draw=lock(true);kind='unlock'}
  else if(/^(?:r04|prop-bunk)$/.test(k)){draw=deco(100,100,.43,'bunk');kind='prop-bunk'}
  else if(/^(?:stamp02|stamp05)$/.test(k)){draw=ready();kind='ready'}
  else if(/^stamp01$/.test(k)){draw=cross();kind='cross'}
  else if(/^stamp04$/.test(k)){draw=lock();kind='lock'}
  else if(/^(?:w06|w07|w08|sys12|sys13)$/.test(k)){draw=mark(k==='sys12'?'↔':k==='w07'||k==='sys13'?'←':'→');kind='arrow'}
  else if(/^(?:clock|timer|sys07|w05)$/.test(k)){draw=clock();kind='clock'}
  else if(/^(?:sys03|microphone|mic)$/.test(k)){draw=mic(100,100,.66,13,false,0);kind='microphone'}
  else if(/^(?:health|prop-med|medkit|badge03|r09|p01)$/.test(k)){draw=deco(100,100,.43,'med');kind='prop-med'}
  else if(/^(?:prop-food|food|b09)$/.test(k)){draw=deco(100,100,.43,'food');kind='prop-food'}
  else if(/^(?:plunger)$/.test(k)){draw=plunger(100,100,.4);kind='plunger'}
  else if(/^(?:biology-f|female|gender[-_]?f)$/.test(k)){draw=approvedSexSymbol(true);kind='biology-f'}
  else if(/^(?:biology-m|male|gender[-_]?m)$/.test(k)){draw=approvedSexSymbol(false);kind='biology-m'}
  else if(/^sys01$|^audio$|^sound$/.test(k)){draw=mark('♪',M);kind='sound'}
  else if(/^sys02$|^mute$/.test(k)){draw=mark('×',R);kind='mute'}
  else if(/^host$|^badge01$|^sys11$/.test(k)){draw=star(100,100,182,182,I,5,.44)+star(100,100,154,154,Y,5,.44);kind='star'}
  else if(/^arrow$|^w08$|^w07$/.test(k)){draw=mark(k==='w07'?'←':'→');kind='arrow'}
  else {draw=dossier();kind='dossier'}
  return '<span class="approved-icon-drawing" aria-hidden="true" data-css-icon="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':'')+'style="display:block;position:relative;width:200px;height:200px;isolation:isolate;">'+draw+'</span>';
}

/*
 * Only drawings from the approved original CSS prototype.
 * An unillustrated card gets a neutral dossier, never a misleading unique prop.
 * Shared identifier means shared artwork; the actual text and card ID are untouched.
 */
function approvedCardKind(card={}){
  const value=String(card.text||'').trim().toLowerCase().replace(/ё/g,'е');
  const category=String(card.categoryId||card.category||card.id?.split(':').at(-1)?.split('-')[0]||'');
  if(category==='profession'){
    if(/^сантехник(?:\s|$|-)/.test(value))return 'plunger';
    if(/^(?:фельдшер|врач|медсестра|медбрат|медик)(?:\s|$|-)/.test(value))return 'prop-med';
  }
  if(category==='inventory'&&/^аптечк/.test(value))return 'prop-med';
  if(category==='inventory'&&/^(?:консерв|банки консерв)/.test(value))return 'prop-food';
  if(category==='body')return /^рост 152 см, вес 48 кг/i.test(value)?'height-tape':'body';
  if(category==='phobia')return /паук|пауков|пауки/.test(value)?'spider-fear':'phobia';
  if(category==='personality')return 'personality';
  if(category==='skill')return /сварк|сварив/.test(value)?'welding':'skill';
  if(category==='biology'){
    if(/^(?:женщина|ж)(?:\b|[ ,.]|$)/u.test(value))return 'biology-f';
    if(/^(?:мужчина|м)(?:\b|[ ,.]|$)/u.test(value))return 'biology-m';
  }
  return 'dossier';
}
function approvedSexSymbol(female,x=100,y=100,s=1){
  const c=female?R:M;
  // Only the two sex symbols; the original card text contains the other attributes.
  return place(disc(female?80:60,female?60:92,81,81,I,'',disc(40,40,47,47,c,'',disc(23.5,23.5,31,31,'var(--p)'))) +
    (female?box(72,93,16,67,bg(I))+box(47,113,66,16,bg(I)):
      box(94,23,17,67,bg(I)+rot(46))+box(103,21,49,17,bg(I))+box(135,21,17,49,bg(I))) ,
    x,y,160,160,s);
}
function approvedOriginalCardProp(kind,x,y,s=1){
  switch(kind){
    case 'plunger':return plunger(x,y,.64*s);
    case 'prop-med':return deco(x,y,.57*s,'med');
    case 'prop-food':return deco(x,y,.57*s,'food');
    case 'biology-f':return approvedSexSymbol(true,x,y,1.43*s);
    case 'biology-m':return approvedSexSymbol(false,x,y,1.43*s);
    case 'height-tape':case 'body':case 'phobia':case 'spider-fear':case 'personality':case 'skill':case 'welding':return approvedCategoryProp(kind,x,y,s);
    default:return folder(x,y,.76*s,-7,'',0);
  }
}
function approvedCardDrawing(card={}){
  const custom=approvedCustomCard(card);
  if(custom)return div("approved-card-drawing",custom,"position:absolute;inset:0;width:200px;height:200px;","data-css-drawing=\"authored\" aria-hidden=\"true\"");
  const kind=approvedCardKind(card);
  return div('approved-card-drawing',approvedOriginalCardProp(kind,100,100,.66),
    'position:absolute;inset:0;width:200px;height:200px;',
    'data-css-drawing="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':'')+'aria-hidden="true"');
}

/* Opening direction, adapted from the approved CSS storyboard.
   Called inside the art/world closure. The server owns every game fact. */
/* Reuse the illustrated city geometry, but direct its lighting and weather by
   the actual catastrophe, rather than replaying the sample solar event. */
function approvedCatastropheSky(s,cfg){
  const custom=approvedCustomScene(s);if(custom)return custom+all('','background:linear-gradient(90deg,#100f18a0,transparent 71%),linear-gradient(0deg,#100f18a8,transparent 43%);');
  const id=String(s?.id||''), cold=id==='05';
  const sea=id==='13', strange=id==='26', bio=id==='23', blackout=id==='28';
  const filter=cold?'hue-rotate(170deg) saturate(.76) brightness(.77)':sea?'hue-rotate(157deg) saturate(.77) brightness(.85)':strange?'hue-rotate(242deg) saturate(.78) brightness(.75)':bio?'hue-rotate(47deg) saturate(.65) brightness(.75)':blackout?'saturate(.6) brightness(.53)':'';
  let sky=all(skyline(),filter?'filter:'+filter+';':'','approved-catastrophe-backdrop');
  if(cold)sky+=all(many(10,i=>disc(1020+i*55,126+i*53,7+i%4*3,7+i%4*3,'#ecfbff',anim('drift '+(4+i%4)+'s linear -'+i*.3+'s infinite'))),'opacity:.67;');
  else if(sea)sky+=all(many(4,i=>box(940,500+i*41,720,5,bg('#87e7ed')+'border-radius:50%;opacity:.23;'+anim('bob '+(2+i*.3)+'s ease-in-out infinite'))),'opacity:.72');
  else if(strange)sky+=center(1260,350,490,490,'border:10px dashed #e2c6ff55;border-radius:50%;'+rot(-18)+anim('fan 136s linear infinite'),disc(245,245,325,325,'transparent','border:5px solid #e8dcff42;'));
  else if(bio)sky+=all(many(12,i=>disc(1000+i*54%550,155+i*83%580,9+i%3*3,9+i%3*3,'#d7f0a744',anim('drift '+(3+i%5)+'s linear -'+i*.43+'s infinite'))),'opacity:.8');
  return sky+all('','background:linear-gradient(90deg,#100f1830,transparent 71%),linear-gradient(0deg,#100f18a8,transparent 43%);');
}
function approvedOpening(v,ctx) {
  const phase=v.phase, roster=ctx.players||v.players||v.roster||[];
  const s=v.scenario||{}, config=v.config||{}, n=roster.length;
  const text=x=>esc(x==null?'':String(x));
  const size=(x,max,cols,min=24)=>Math.max(min,Math.min(max,Math.floor(cols/Math.max(1,String(x||'').length))));
  const pad=x=>String(x).padStart(2,'0');
  const actor=(p,i,x,y,scale,compact=false)=>{
    const a=ctx.index(p.id), r=[-6,5,-4,4,-6,4][i%6];
    const maxW=compact?164:Math.min(236,Math.floor(1420/Math.max(1,n))-12);
    const raw=String(p.name||'Участник'), w=Math.min(maxW,Math.max(98,raw.length*(compact?13:19)+24));
    return head(a,x,y,scale,r,'up',.3+i*.062)+nam(a,x,y+87*scale,compact?23:35,-r*.63,.49+i*.05,P,w)+
      (p.online===false?tag('×',x+71*scale,y+45*scale,compact?23:31,R,4,.65,compact?34:48):
      p.ready!=null?check(x+78*scale,y+46*scale,scale*.88,!!p.ready,.45+i*.07):'');
  };
  const group=(list,lobby=true)=>{
    const len=list.length, cols=Math.min(8,len), rows=Math.ceil(len/8), spacing=Math.min(282,1400/Math.max(1,cols));
    const scale=rows>1?.59:Math.min(1.16,spacing/230);
    return list.map((p,i)=>{
      const row=Math.floor(i/8), count=Math.min(8,len-row*8), x=800+(i%8-(count-1)/2)*spacing;
      const y=rows>1?(lobby?660:556)+row*134:lobby?710:640;
      return actor(p,i,x,y+(i%2?7:-4),scale,rows>1)+(!lobby&&rows===1?folder(x+72,y+55,.29,12,'woosh',.5+i*.1):'');
    }).join('');
  };
  if(phase==='lobby'){
    const url=(ctx.urls||v.urls||[])[0]||'';
    const display=String(url).replace(/^https?:\/\//i,'').replace(/\/$/,'');
    const ticket=place(fullArt('invite',all('',bg(P)+bk+sh,'shade')+box(5,359,325,41,'','','haz')+pin(162,-3))+
      center(166,49,310,47,'color:var(--i);font-size:36px','Камеру сюда!','label text')+
      box(61,89,210,210,'background:white;display:grid;place-items:center;',ctx.qr||'')+
      copy(display?text(display):'Адрес подключения',167,326,325,55,size(display,30,820,18),'color:var(--i);font-family:approved-bold;overflow-wrap:anywhere;',''),
      1346,311,334,409,1,5,'land',.55);
    const logo=all(star(511,293,912,460,'#15141c',18,.76,-5)+star(527,275,870,440,'#ea4724',18,.74,-5)+star(530,266,844,433,'#131420',18,.68,-6)+
      box(194,145,681,260,rot(-7)+anim('rock 4s infinite'),many(4,i=>{
        const x=[87,260,465,623][i];
        return txt('ШЛЮЗ'[i],x,118,[233,228,249,233][i],Y,[-5,4,-2,7][i],'punch',.1+i*.086,240,`letter-spacing:-.03em;transform:rotate(${[-5,4,-2,7][i]}deg) scaleX(1.11);-webkit-text-stroke:25px var(--i);text-shadow:0 12px #ec5026,0 23px #110f16,8px 26px #0e0e15;`);
      }))+zig(151,213,62,107,-53,Y,'in',.4)+zig(908,114,64,96,39,Y,'in',.48),dly(.05),'in');
    return room('blue')+vault(730,421,1.32,true)+all('','background:linear-gradient(0deg,#12111e 0%,#11121d99 34%,#13121c84 75%,#10111a61);')+
      logo+tag('Останутся не все',535,432,45,P,-4,.59,470,'punch')+dj(1024,322,.81,12,'woosh',.42)+ticket+
      box(0,565,1600,345,'background:linear-gradient(#171625bb,#11111a);border-top:7px solid var(--i);',box(0,0,1600,20,'opacity:.9','','haz'))+
      tag(config.audience==='adult'?'Игра 18+':'Семейная игра',270,564,33,I,-3,.72,307)+
      tag('Прибыли  '+n+' / 16',800,569,39,Y,1,.75,391)+tag('Готовы  '+roster.filter(p=>p.ready&&p.online!==false).length+' / '+n,1320,565,34,M,3,.8,259)+
      (n?group(roster):copy('Подключитесь с телефона. Для старта нужно минимум четыре игрока.',800,730,1250,98,40,'','fade',.3));
  }
  if(phase==='rules'){
    const g=ctx.rules||v.rulesGuide||{},page=Math.max(1,Number(g.page||v.rulesGuide?.page)||1),total=v.rulesGuide?.total||4;
    const i=page-1, title=g.title||'',lead=g.lead||'',items=g.items||[];
    const capacity=v.capacity??Math.floor(n/2);
    const art=[()=>txt(text(capacity),1082,415,291,Y,-8,'land',.2)+txt('из',1240,472,78,P,-9,'in',.36)+txt(text(n),1395,392,238,P,7,'land',.36),
      ()=>many(3,k=>place(cardBack(),1136+k*84,433-k*21,360,496,.78,-21+20*k,'woosh',.13*k)),
      ()=>n?head(0,1219,397,1.91,7)+mic(1092,547,1,-17):mic(1219,397,1.4,-17),
      ()=>n>1?box(994,196,482,450,'',many(2,k=>head(k,118+k*236,233,1.19,k?6:-4,'up',.17+k*.14)+check(192+k*236,277,.8,k===1,.3))+
        tag(config.anonymousVote===false?'Открыто':'Тайно',233,400,34,Y,-4,.71)):folder(1219,397,1.8)
    ][i]||(()=>folder(1219,397,1.8));
    return room('green')+tag('Как играть   '+page+' / '+total,332,184,39,Y,-5,.08,374)+
      txt(text(title),538,308,size(title,99,2200,54),P,-4,'zip',.12,999)+
      copy(text(lead),536,425,905,105,size(lead,38,4800,25),rot(-2),'fade',.32)+
      star(1234,415,645,622,'#11212c',13,.79,-4,'in',.1)+art()+
      items.map((item,k)=>copy('<b>'+text(item.title)+'</b> · '+text(item.text),532,525+k*91,914,85,size(item.text,28,4000,21),'justify-content:flex-start;text-align:left;','fade',.58+k*.14)).join('')+
      dj(247,810,.61,8,'up',.2)+hand('Далее или пропуск — с телефона ведущего',865,820,42,-3,.43,1060);
  }
  if(phase==='intro'&&v.introBeat==='catastrophe'){
    const title=String(s.title||'Катастрофа'), desc=String(s.description||'');
    // Keep the large split headline without inserting hard-coded disaster text.
    const words=title.split(/\s+/), split=words.length>1?Math.max(1,Math.ceil(words.length/2)):1;
    const a=words.slice(0,split).join(' '), b=words.slice(split).join(' ');
    return approvedCatastropheSky(s,config)+tag('Экстренный выпуск',361,155,36,Y,-4,.45,408,'zip')+
      txt(text(a),583,b?302:380,size(a,145,1550,44),P,-5,'zip',.41,1080)+
      (b?txt(text(b),575,465,size(b,169,1520,44),Y,-5,'punch',.68,1080):'')+
      copy(text(desc),640,675,1100,205,size(desc,41,11300,23),'text-shadow:1px 3px 4px #0c0b10;','fade',1.1)+
      box(90,803,73,8,bg(R)+anim('lamp .79s infinite'))+copy('Сводка с поверхности',547,803,740,52,32,'color:#ffb16d;text-align:left;justify-content:flex-start;','fade',1.6);
  }
  if(phase==='intro'&&v.introBeat==='shelter'){
    const id=String(s.id||'').replace(/^ny(?=\d)/,'');
    const metricList=(ctx.metrics||[]).filter(m=>m&&m.value!=null&&m.value!=='').slice(0,4);
    const desc=s.shelterDescription||(!metricList.length?s.shelter:'')||'';
    return room('gold')+vault(1172,452,.89)+tag('Ваше убежище',334,164,37,Y,-4,.43,332)+
      txt('Бункер'+(id?' № '+text(id):''),465,305,118,P,-4,'zip',.46,900)+
      metricList.map((m,j)=>{const x=291+j%2*330,y=482+Math.floor(j/2)*180;
        return txt(text(m.value),x,y,size(m.value,87,580,35),j===3?'#ff8752':Y,[2,-3,-5,2][j],'land',.5+j*.17,388)+
          copy(text(m.label),x,y+73,310,55,31,'','fade',.81+j*.17);
      }).join('')+(desc?copy(text(desc),1115,820,800,102,size(desc,29,5000,18),'text-shadow:0 2px #100f18;','fade',1.55):'');
  }
  if(phase==='intro'&&v.introBeat==='briefing'){
    return room('blue')+tag('Личные дела',801,142,36,Y,-4,.13,315)+txt('Убедите остальных',799,285,126,P,-3,'punch',.25)+
      hand('Мест: '+text(v.capacity)+'. Желающих: '+n+'.',799,417,62,-4,.47,1010)+group(roster.map(p=>({...p,ready:null})),false)+
      copy('Загляните в свои карты на телефоне',800,829,1200,55,36,'','fade',1.24);
  }
  if(phase==='round'){
    const r=Number(v.round)||1, discovery=String(ctx.currentDiscovery||''), desc=String(ctx.discoveryDescription||'');
    const secret=/секрет/i.test(discovery);
    const obj=/койк|жил|спальн/i.test(discovery)?deco(1210,422,1.11):
      /вентиля|генератор|электр|фильтр/i.test(discovery)?center(1200,425,0,0,'',fan(1.15),'in'):
      /затоп|протеч|потоп/i.test(discovery)?spray(1227,443,1.07):
      /мед|аптеч|лечени/i.test(discovery)?deco(1205,407,1.17,'med'):
      /продовольств|кухн|еда|пищ/i.test(discovery)?deco(1207,422,1.16,'food'):folder(1203,431,1.6,-7,'woosh',.27);
    const scheduled=Number(v.schedule?.[r-1]||0);
    const title=discovery||'Новый раунд';
    return room(['blue','green','red','blue','gold'][(r-1)%5])+star(1203,431,680,654,'#110f1b9c',12,.76,-9,'in',.33)+
      tag('Раунд '+pad(r)+' / '+pad(v.rounds||5),344,205,45,Y,-6,.29,372,'land')+
      txt(text(title),515,377,size(title,112,1500,37),P,-4,'zip',.31,968)+
      (desc?copy(text(desc),512,538,947,162,size(desc,39,9000,23),rot(-3),'fade',.65):'')+obj+
      tag(v.hasVote?'На поверхность: '+scheduled:'Без изгнания',472,696,39,v.hasVote?R:M,-4,.77,470,'punch')+
      copy(r===1?'Откройте профессию на телефоне':'Откройте ещё одну закрытую карту',800,826,1220,49,35,'','fade',1.18);
  }
  return null;
}

/* Approved stage compositions, driven exclusively by the public game view. */
function approvedPlay(v,ctx){
  const ps=ctx.players||v.players||[], find=id=>ps.find(p=>p.id===id), ix=id=>ctx.index(id), nm=id=>ctx.name(id), valid=id=>!!find(id)&&ix(id)>=0,
    label=(s)=>esc(String(s??'')), count=(value)=>Math.max(0,Number(value)||0), size=(s,max,min,w)=>Math.max(min,Math.min(max,w/(Math.max(1,String(s||'').length)*.56))),
    publicCards=p=>(p?.revealed||[]).filter(c=>c.revealed===true), alive=ps.filter(p=>p.alive), tally=v.result||{}, ability=ctx.ability;
  const h=(id,...args)=>valid(id)?head(ix(id),...args):'', n=(id,...args)=>valid(id)?nam(ix(id),...args):'';
  const compactStatus=(p,x,y,s,state)=>state==='submitted'||state==='ready'?check(x,y,s,true,0,true):
      state==='ineligible'||p.online===false?disc(x,y,49*s,49*s,'#95939b',bk,txt('×',24*s,24*s,35*s,I,0,'',0,50*s,'-webkit-text-stroke:0;text-shadow:none;')):check(x,y,s,false,0,true);
  // Complete roster grid: two stable, balanced rows when necessary. All captions fit fixed cells.
  function grid(entries,top=360,spacing=235,maxWidth=1450){
    const rows=Math.ceil(entries.length/8), per=Math.ceil(entries.length/Math.max(1,rows));
    return entries.map((p,i)=>{
      const row=Math.floor(i/per), col=i%per, len=Math.min(per,entries.length-row*per),
      step=Math.min(282,maxWidth/Math.max(1,len)), x=800+(col-(len-1)/2)*step,
      y=top+row*spacing, scale=Math.min(1.2,step/226,rows===2?.75:1.2);
      return {p,x,y,scale,step,row};
    });
  }
  function cardFace(card){
    const title=String(card?.title||'Карта'), value=String(card?.text||'');
    const custom=approvedCustomCard(card,260,220);const kind=custom?"authored":approvedCardKind(card);
    // Exact original card layout for short titles. Long values get a deliberate
    // lower text area, not clipped or shrunken to the point of illegibility.
    const short=value.length<=13;
    return fullArt('card-face',all('',bk+bg(P)+'border-radius:24px;box-shadow:8px 11px var(--i);','shade'))+
      star(180,short?198:172,short?311:285,short?280:238,Y,13,.72,5)+
      div('full',custom?center(180,short?190:166,260,220,'',custom):approvedOriginalCardProp(kind,180,short?190:166,short?1:.79),'',
        'data-css-drawing="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':''))+
      tag(label(title),180,51,size(title,28,17,300),I,1,0,Math.min(320,Math.max(216,title.length*18+28)),'')+
      box(5,short?350:284,350,45,'','','haz')+
      (short?txt(label(value),180,391,size(value,54,30,385),P,-5,'',0,385):
        copy(label(value),180,401,316,140,size(value,40,19,1000),'font-family:approved-head;color:var(--i);text-transform:uppercase;overflow-wrap:anywhere;line-height:1.03;',''));
  }
  function footer(text,order=[],active=null){
    const ids=order.filter(valid), shown=ids.slice(0,16), cells=Math.max(1,shown.length), step=Math.min(125,790/cells);
    return box(0,704,1600,200,bg('#11101bdd')+'border-top:6px solid var(--i);',
      copy(label(text),372,90,660,125,33,'color:#ffebc4;','fade',.48)+
      shown.map((id,i)=>{const x=785+step*(i+.5);return h(id,x,86,Math.min(.62,step/188),i%2?7:-7,'in',.24+i*.03,'mini')+(active===id?box(x-step*.36,149,step*.72,9,bg(Y)):'');}).join(''));
  }
  const abilityCaption=e=>{
    if(!e)return '';
    const cards=e.effectKind==='reveal'?(e.revealed||[]).filter(x=>x.card?.revealed===true):[];
    if(cards.length)return cards.slice(0,2).map(x=>nm(x.playerId)+' · '+label(x.card.title)+': '+label(x.card.text)).join('<br>')+(cards.length>2?'<br>И ещё '+(cards.length-2)+' — на телефоне':'');
    return label(e.text||'Эффект применён');
  };
  // The engine projects effectKind and public text, never inspected or reserve values.
  // Illustrations use the prototype's CSS primitives and existing animation vocabulary.
  const powerVisual={
    reveal:{lead:'Открытие',color:Y,motion:'pop .45s .54s both'},
    reroll:{lead:'Замена',color:R,motion:'clack .55s .52s both'},
    swap:{lead:'Обмен',color:M,motion:'spring .72s .48s both'},
    peek:{lead:'Личный просмотр',color:M,motion:'breathe 1.1s .48s both'},
    reserve:{lead:'Личный резерв',color:P,motion:'takeup .75s .42s both'},
    voteBoost:{lead:'Двойной вес',color:Y,motion:'thump .62s .5s both'},
    voteShield:{lead:'Защита',color:M,motion:'land .65s .45s both'},
    voteDeflect:{lead:'Снятие голоса',color:R,motion:'tilt .74s .5s both'},
    voteCancelBoost:{lead:'Усиление снято',color:R,motion:'stamp .4s .58s both'},
    voteBanBoost:{lead:'Запрет усиления',color:R,motion:'punch .5s .55s both'},
    discover:{lead:'Новый отчёт',color:Y,motion:'spread .6s .45s both'}
  };
  function abilityEmblem(kind,x,y,scale=1,compact=false){
    const spec=powerVisual[kind]; if(!spec)return '';
    const paper=(xp,yp,w=94,hgt=132,r=0,col=P)=>center(xp,yp,w,hgt,bg(col)+bk+sh+rot(r)+'border-radius:8px;',box(12,21,w-36,10,bg(I))+box(12,43,w-36,8,bg(I))+box(12,62,w-48,8,bg(I)));
    const closed=(xp,yp,r=0)=>center(xp,yp,82,120,bg(Y)+bk+sh+rot(r)+'border-radius:8px;',disc(35,51,43,43,I,'',zig(22,22,25,32,5,Y))+box(5,6,60,8,'','','haz'));
    const arrow=(xp,yp,r=0,col=M)=>center(xp,yp,98,37,rot(r)+bg(col)+'clip-path:polygon(0 25%,62% 25%,62% 0,100% 50%,62% 100%,62% 75%,0 75%)');
    const glyph=(t,xp,yp,siz,col=I,w=160)=>copy(t,xp,yp,w,siz*1.35,siz,'font-family:approved-head;color:'+col+';','');
    const eye=()=>center(120,105,154,90,bg(P)+bk+'border-radius:75% 15% 75% 15%;transform:rotate(28deg);',disc(73,40,58,58,M,bk,disc(27,27,25,25,I)));
    const shield=()=>center(120,113,132,147,bg(M)+bk+'clip-path:polygon(0 0,100% 0,91% 67%,50% 100%,9% 67%);',glyph('✓',60,60,78,I,114));
    const prohib=()=>disc(120,109,153,153,'transparent','border:13px solid '+R+';',center(64,64,146,17,bg(R)+rot(-45)));
    const ticket=()=>paper(120,107,117,151,-7);
    let visual='';
    switch(kind){
      case 'reveal': visual=closed(54,130,-12)+paper(150,103,103,139,8)+star(167,43,61,60,M,7,.6,3,'punch',.65);break;
      case 'reroll': visual=closed(62,115,-13)+closed(177,115,13)+disc(120,114,104,104,I,'',glyph('↻',49,50,80,Y,96));break;
      case 'swap': visual=closed(50,111,-11)+closed(190,111,11)+arrow(120,62,0)+arrow(120,160,180,Y);break;
      case 'peek': visual=closed(120,106,5)+eye()+disc(120,172,54,47,I,'',glyph('•',25,20,36,Y,49));break;
      case 'reserve': visual=folder(120,112,.53,-5,'',0)+closed(76,84,-10)+closed(146,69,9)+center(120,153,114,43,bg(I)+bk+rot(-5),glyph('ЛИЧНО',51,18,22,P,105));break;
      case 'voteBoost': visual=ticket()+disc(143,115,100,100,Y,bk,glyph('×2',45,43,59,I,92));break;
      case 'voteShield': visual=ticket()+shield();break;
      case 'voteDeflect': visual=ticket()+disc(141,103,95,95,R,bk,glyph('−1',42,42,55,I,91))+arrow(168,175,35,Y);break;
      case 'voteCancelBoost': visual=ticket()+disc(66,70,76,76,Y,bk,glyph('×2',34,33,38,I,69))+center(67,70,84,11,bg(R)+rot(-40))+arrow(123,125,35,M)+disc(173,164,78,78,M,bk,glyph('×1',34,35,39,I,69));break;
      case 'voteBanBoost': visual=ticket()+disc(120,110,93,93,Y,bk,glyph('×2',40,42,52,I,85))+prohib();break;
      case 'discover': visual=star(120,99,215,203,Y,11,.7,-6,'punch',.7)+paper(123,100,115,149,5)+star(139,42,75,73,M,8,.61,6,'pop',.72);break;
    }
    const body=all(disc(120,109,220,210,'#211b29','border:5px solid var(--i);')+star(120,109,204,194,spec.color,13,.83,-8)+visual);
    return place(body,x,y,240,218,scale,compact?0:-4,'',0,(compact?'':anim(spec.motion))+'pointer-events:none;');
  }
  function abilityCompact(e,x,y,w=500){
    const kind=e.effectKind, known=Object.hasOwn(powerVisual,kind), title=String(e.title||'Спецкарта');
    return (known?abilityEmblem(kind,x-w*.44,y,.24,true):'')+
      tag('Спецкарта · '+label(title),x+(known?28:0),y,size(title,24,16,w-65),M,-2,0,w-(known?58:0),'');
  }
  if(ability&&!['reveal','defense','vote','runoff'].includes(v.phase)){
    const actor=ability.playerId,title=String(ability.title||'Спецкарта'),kind=ability.effectKind,
      spec=Object.hasOwn(powerVisual,kind)?powerVisual[kind]:null,
      privacy=kind==='peek'||kind==='reserve';
    const footerText=privacy?'Сведения доступны только тому, кто сыграл карту':'Карты и условия игры обновлены';
    return room('red')+all('','background:#0b0a15e3;','fade')+star(789,457,1488,888,'#ed4826',16,.66,-5,'punch',.24)+star(797,452,1364,816,'#171423',16,.67,-5,'punch',.32)+
      h(actor,434,456,1.76,-12,'woosh',.27)+n(actor,435,613,48,3,.56,P,310)+tag('Спецкарта',864,234,44,M,-5,.35,320,'land')+
      txt(label(title),951,365,size(title,83,38,820),Y,-5,'punch',.52,850)+
      (spec?div('full approved-ability-emblem',abilityEmblem(kind,754,574,.96)+tag(spec.lead,754,710,size(spec.lead,24,18,245),spec.color,3,.8,245,'in'),'','data-effect-kind="'+label(kind)+'"'): '')+
      copy(abilityCaption(ability),spec?1070:994,590,spec?530:810,290,38,'overflow-wrap:anywhere;','fade',.76)+
      copy(footerText,800,824,1250,65,35,'','fade',1.31);
  }
  switch(v.phase){
    case 'reveal':{
      const id=v.activeId, choose=v.speakerStage==='choose', read=v.speakerStage==='announcing',
        last=v.lastRevealed, card=!choose&&last?.playerId===id&&last.card?.revealed?last.card:null,
        blank=!choose&&!card, order=(v.order||alive.map(p=>p.id)).filter(valid), pos=order.indexOf(id);
      const top=tag('Ход '+(pos>=0?pos+1:'—')+' / '+order.length,254,106,38,M,-5,.11,218)+
        txt(choose?'Выбирает карту':read?'Карта открыта':blank?'Все карты открыты':'Слово игроку',911,128,85,P,-3,read?'punch':'zip',read?.55:.13,1160);
      const hero=all('','background:radial-gradient(ellipse at 447px 420px,#ffca4c33,transparent 37%)')+
        disc(447,567,540,95,'#17202a99')+h(id,447,381,2.1,-5,choose?'up':'',.19)+n(id,447,576,58,3,choose?.5:0,Y,460,choose?'punch':'');
      const front=card?cardFace(card):folder(180,249,.95), panel=choose?cardBack():blank?front:read?all(all(cardBack(),'transform:rotateY(180deg);backface-visibility:hidden;')+all(front,'backface-visibility:hidden;'),'transform-style:preserve-3d;animation:flip .83s cubic-bezier(.44,.03,.35,1) .13s both;'):front;
      const mid=place(all(panel,choose?anim('wig 1.87s ease-in-out infinite'):''),1045,440,360,496,.96,8,choose?'woosh':'',.27);
      const beat=choose?dj(1399,583,.66,-15,'zip right',.65,false)+hand('Ну, смелее!',1369,384,52,5,.88,356):
        read?dj(1381,600,.73,-11,'up',.76):mic(655,521,1.03,20,false);
      return room('blue')+hero+top+mid+beat+
        '<div id="emoji" class="scene-reactions" role="status" aria-label="Реакции игроков"></div>'+
        footer(choose?(v.round===1?'Открой профессию на телефоне':'Открой одну карту на телефоне'):read?'Дежурный у микрофона':blank?'Объясни, чем пригодишься':'Слушайте и реагируйте на телефонах',order,id)+
        (ability?abilityCompact(ability,800,683,650):'');
    }
    case 'discussion':{
      const list=ps.filter(p=>p.alive||(v.campVotes&&v.hasVote)), dense=list.length>8;
      return room('green')+tag('Раунд '+String(v.round).padStart(2,'0')+' / '+(v.hasVote?'голосование':'без изгнания'),800,85,35,Y,-3,.12,620)+
        txt('Кого оставим?',800,200,112,P,-3,'zip',.12)+
        grid(list,dense?330:390,dense?240:260).map(({p,x,y,scale,step})=>{
          const cards=publicCards(p), current=new Set((v.roundCards||[]).filter(x=>x.playerId===p.id).map(x=>x.card?.id)), profession=cards.find(c=>c.categoryId==='profession'), latest=cards.filter(c=>current.has(c.id)).at(-1)||cards.at(-1), w=step*.93;
          const shown=[...(list.length<=6&&profession&&latest?.id!==profession.id?[profession]:[]),...(latest?[latest]:[])];
          const other=cards.length-shown.length;
          const contents=shown.length?shown.map((c,k)=>{
            const value=String(c.text||''),lineH=(shown.length>1?37:80)*scale,ty=(shown.length>1?38+k*46:64)*scale;
            return center(w/2,ty,w-14,lineH,'color:var(--i);font-family:approved-head;font-size:'+size(value,shown.length>1?25*scale:30*scale,16,600*scale)+'px;line-height:1.04;','<span class="approved-dossier-text" title="'+label(value)+'">'+label(value)+'</span>','approved-open text','data-card="'+label(c.id)+'" data-current="'+current.has(c.id)+'" data-title="'+label(c.title)+'"');
          }).join(''):copy('Нет открытых карт',w/2,64*scale,w-14,58*scale,22*scale,'color:var(--i);','');
          const body=center(x,y+94*scale,w,125*scale,rot(p.seat%2?4:-4)+bg(P)+bk+sh,
            contents+(other?tag('+'+other,w-28*scale,110*scale,18*scale,I,-2,0,45*scale):''),'up shade')+
            h(p.id,x,y,scale,p.seat%2?5:-5,'up',.25)+n(p.id,x,y+55*scale,35*scale,p.seat%2?-4:3,.38,Y,w-6)+
            compactStatus(p,x+step*.32,y+24*scale,.75*scale,p.ready?'ready':'pending');
          return div('full approved-dossier',body,'','data-player="'+label(p.id)+'" data-more="'+other+'"');
        }).join('')+
        hand(v.round===1?'Первое впечатление — на телефоне':'Карты участников — на телефоне',570,795,47,-3,.85,1000)+tag('Готовы '+count(v.submitted)+' / '+count(v.eligible),1266,786,38,M,3,.94,315);
    }
    case 'vote':case 'runoff':{
      const ids=new Set(v.candidates||[]), open=v.anonymousVote===false, dense=ps.length>8;
      return room('red')+all('','background:linear-gradient(90deg,#ff4b331f,transparent 28% 72%,#fc42352b);'+anim('lamp .84s infinite'))+
        tag((v.phase==='runoff'?'Повторное / ':'')+(open?'Открытое':'Тайное')+' голосование',ability?650:800,dense?58:92,34,Y,-3,.09,680)+
        txt('Выберите, кто покинет убежище',800,dense?146:211,dense?71:85,P,-3,'punch',.17,1510)+
        grid(ps,dense?285:401,dense?264:235).map(({p,x,y,scale,step})=>{
          const candidate=ids.has(p.id), voters=open&&candidate?ps.filter(a=>a.ballotState==='submitted'&&a.ballotTargetId===p.id):[];
          const shape=all(h(p.id,x,y,scale,p.seat%2?6:-6,'up',.2)+n(p.id,x,y+80*scale,38*scale,p.seat%2?-4:3,.38,candidate?P:'#aaa5ab',step*.9),candidate?'':'opacity:.42;');
          const cell=step/8;
          return shape+compactStatus(p,x+step*.3,y+42*scale,.8*scale,p.ballotState||'pending')+
            (candidate&&open?voters.map((a,j)=>{const row=Math.floor(j/8),len=Math.min(8,voters.length-row*8),xx=x+(j%8-(len-1)/2)*cell;return h(a.id,xx,y+115*scale+22+row*28,.15,a.seat%2?5:-5,'in',.2+j*.02,'mini');}).join('')+
            (voters.length?copy(String(voters.length),x,y+115*scale+22+Math.ceil(voters.length/8)*28+10,step,25,24,'font-family:approved-head;color:'+Y,''): ''):'');
        }).join('')+
        txt('<span id="timer" aria-label="Время голосования">'+(v.paused?'Пауза':'')+'</span>',800,788,v.paused?80:133,Y,-3,'land',.21,492)+
        copy('Бюллетени '+count(v.submitted)+' / '+count(v.eligible),339,793,540,54,33,'','fade',.52)+
        copy(open?'Ваш выбор виден всем':'Ваш выбор скрыт',1245,793,540,72,33,'','fade',.52)+
        (ctx.voteConstraintText?copy(label(ctx.voteConstraintText),800,690,1200,36,26,'',''):'')+
        (ability?abilityCompact(ability,1295,dense?58:92,480):'');
    }
    case 'defense':{
      const candidates=(tally.tiedIds||[]).filter(valid), list=candidates.map(find);
      return room('red')+tag('Голоса разделились',800,116,38,Y,-4,.21,450)+txt('Последнее слово',800,221,108,P,-4,'punch',.28)+
        (list.length===2?list.map((p,i)=>{const x=i?1150:450;return h(p.id,x,496,1.91,i?8:-9,'up',.24)+n(p.id,x,666,55,i?-4:4,.42,Y,364)+copy(String(count(tally.counts?.[p.id]))+' гол.',x,728,320,45,33,'','fade',.5);}).join('')+mic(800,545,1.15,-7,true):
          grid(list,370,214).map(({p,x,y,scale,step})=>h(p.id,x,y,scale,0,'up',.24)+n(p.id,x,y+79*scale,33*scale,2,.42,Y,step*.92)+copy(String(count(tally.counts?.[p.id]))+' гол.',x,y+126*scale,step,35,25,'','fade',.5)).join(''))+
        hand('Защищайтесь. У вас ещё есть шанс!',800,820,49,-4,.91,1123)+(ability?abilityCompact(ability,1300,91,460):'');
    }
    case 'elimination':{
      const id=tally.eliminatedId, pairs=Object.entries(tally.counts||{}).filter(([id])=>valid(id)).sort((a,b)=>b[1]-a[1]), max=Math.max(1,...pairs.map(p=>count(p[1]))), step=Math.min(95,419/Math.max(1,pairs.length));
      return skyline()+all('','background:#16121c76;')+tag(tally.method==='draw'?'Решил жребий':'Решение группы',462,132,42,Y,-5,.27,444)+star(444,421,716,560,I,13,.71,0,'in',.19)+
        h(id,430,395,2.34,8,'up',.12)+n(id,438,586,61,-4,.58,P,480)+
        center(458,707,622,114,rot(-9)+bg(R)+bk+'box-shadow:inset 0 0 0 6px var(--a),inset 0 0 0 10px var(--i);font-size:64px;color:var(--i);animation:stamp .34s cubic-bezier(.2,.8,.2,1) 1.1s both;','На поверхность','text label')+
        box(840,132,650,630,rot(2)+bg(P)+bk+sh+dly(.4),tag('Итоги голосования',315,30,38,Y,-5,.51,450)+
          pairs.map(([pid,c],j)=>{let y=106+j*step,s=Math.min(.48,step/180);return h(pid,45,y,s,-4,'in',.6)+copy(nm(pid),180,y,220,step,Math.min(32,step*.7),'justify-content:flex-start;font-family:approved-head;color:var(--i);overflow-wrap:anywhere;','')+box(295,y-step*.2,Math.max(5,235*count(c)/max),Math.max(7,step*.32),bg(pid===id?R:'#45847b')+'border:2px solid var(--i);','')+copy(String(c),575,y,65,step,Math.min(40,step*.7),'color:var(--i);font-family:approved-head;','');}).join('')+
          copy('Бюллетени: '+count(tally.ballots)+' · учтено: '+pairs.reduce((a,[,c])=>a+count(c),0),315,575,580,55,33,'color:var(--i);','fade',.9),'zip right shade');
    }
    case 'threat':{
      const question=String(v.scenario?.finalChallenge||v.scenario?.threat||'');
      return room('red')+star(1240,425,570,495,I,13,.7,-5,'punch',.25)+dj(1235,392,1.08,-7,'up',.65)+
        tag('Последний совет',360,174,42,Y,-5,.16,397)+txt('План спасения',510,323,115,P,-4,'punch',.32)+
        copy(label(question),527,530,964,280,size(question,43,27,10500),rot(-3)+'overflow-wrap:anywhere;','fade',.62)+
        tag('Напишите план на телефоне',551,752,42,I,-4,.79,675)+txt(count(v.submitted)+' / '+count(v.eligible),1231,763,99,Y,-3,'punch',1.22,390);
    }
    case 'final':{
      const inside=ps.filter(p=>p.alive), outside=ps.filter(p=>!p.alive), plan=v.plans, goals=v.goalResults||[];
      if(ctx.finalBeat==='goals'&&goals.length){
        const gpage=Math.max(0,Number(ctx.finalPage)||0), pageSize=8, page=goals.slice(gpage*pageSize,(gpage+1)*pageSize);
        const cols=page.length>4?4:2, w=cols===4?337:640, hgt=cols===4?230:280, rows=Math.ceil(page.length/cols);
        return room('blue')+txt('Личные цели',804,130,110,Y,-4,'land',.18)+
          page.map((g,i)=>{const row=Math.floor(i/cols),col=i%cols,len=Math.min(cols,page.length-row*cols),x=800+(col-(len-1)/2)*(w+30),y=rows>1?330+row*(hgt+24):460;
            const cond=({together:'Оба в убежище',outlast:'Владелец в убежище, цель снаружи',sponsor:'Цель в убежище'})[g.kind]||'';
            return center(x,y,w,hgt,bg(P)+bk+sh+rot(i%2?3:-4)+dly(.26+i*.04),
              pin(w/2,9)+h(g.playerId,53,70,.49,-6,'in',.4)+copy(nm(g.playerId)+' · '+label(g.title),w*.58,70,w*.68,62,cols===4?22:30,'font-family:approved-head;color:var(--i);overflow-wrap:anywhere;','')+
              copy(label(cond)+'<br>'+nm(g.targetId),w/2,hgt*.55,w-23,75,cols===4?23:33,'color:var(--i);','')+
              tag(g.achieved?'Выполнено':'Не выполнено',w/2,hgt*.87,cols===4?25:38,g.achieved?M:R,i%2?-4:4,.65,w*.82,'punch'),'up shade');
          }).join('')+copy('Личные цели · '+(gpage+1)+' / '+Math.ceil(goals.length/pageSize),800,831,1100,60,35,'','');
      }
      if(ctx.finalBeat==='honours'){
        const data=(v.highlights||[]).filter(g=>valid(g.playerId));
        const specs=[['firstPicks','Первое впечатление','Голосов доверия',M],['applause','Овации','Аплодисментов',Y],['votesAgainst','Спорная личность','Голосов против',R]];
        const awards=specs.map(([key,title,unit,color])=>{const max=Math.max(0,...data.map(g=>count(g[key])));return {title,unit,color,max,winners:max?data.filter(g=>count(g[key])===max):[]};}).filter(x=>x.winners.length);
        if(awards.length){
          const step=Math.min(485,1400/awards.length),w=step-30;
          return room('gold')+tag('Итоги партии',800,86,37,Y,-4,.15,375)+txt('Герои этой истории',800,209,111,P,-3,'punch',.32,1430)+
            awards.map((a,i)=>{const x=800+(i-(awards.length-1)/2)*step,y=495,show=a.winners.slice(0,3),hs=.77;
              return center(x,y,w,432,bg(P)+bk+sh+rot(i%2?3:-3)+dly(.25+i*.12),
                pin(w/2,10)+tag(label(a.title),w/2,52,29,a.color,-2,.38,w-28,'punch')+
                show.map((g,j)=>h(g.playerId,w/2+(j-(show.length-1)/2)*Math.min(126,(w-40)/show.length),174,show.length===1?.96:hs,0,'up',.43+j*.08)).join('')+
                copy(show.map(g=>nm(g.playerId)).join(' · ')+(a.winners.length>3?' · ещё '+(a.winners.length-3):''),w/2,278,w-30,106,26,'font-family:approved-head;color:var(--i);overflow-wrap:anywhere;line-height:1.04;','fade',.62)+
                tag(a.max+' · '+a.unit,w/2,389,28,a.color,2,.8,w-44,'land'),'up shade');
            }).join('')+hand('Вот это была партия!',800,820,49,-3,1.1,900);
        }
      }
      if(ctx.finalBeat==='plan'&&plan?.closed){
        const winners=(plan.leaders||[]).filter(valid);
        return room('gold')+vault(800,500,1.19)+all('','background:#130e1a95;')+
          tag('Шлюз закрыт',810,122,37,Y,-4,.17,315)+
          txt(winners.length?'Лучший план':'Нет голосов за планы',805,274,112,P,-5,'punch',.38,1430)+
          grid(winners.map(find),440,170,1230).map(({p,x,y,scale,step})=>star(x,y,step*.95,step*.85,I,14,.67,-4,'in',.5)+h(p.id,x,y,Math.min(1.7,scale*1.32),-7,'woosh',.64)+n(p.id,x,y+100*scale,35*scale,-4,.8,P,step*.93)+tag(count(plan.counts?.[p.id])+' голосов',x,y+145*scale,26,M,-3,1,step*.85,'punch')).join('')+
          dj(1420,740,.54,8,'zip right',.9)+copy('В бункере: '+inside.length+' · Снаружи: '+outside.length,803,815,1130,57,38,'','fade',1.2);
      }
      const group=(arr,centerX)=>{
        const per=Math.min(4,Math.max(1,arr.length)), rows=Math.ceil(arr.length/per), s=Math.min(1.13,3/per,rows>1?.65:1.13);
        return arr.map((p,i)=>{let row=Math.floor(i/per),len=Math.min(per,arr.length-row*per),x=centerX+(i%per-(len-1)/2)*185,y=rows>1?475+row*147:544;return h(p.id,x,y,s,i%2?7:-5,'up',.5+i*.035)+n(p.id,x,y+75*s,35*s,i%2?-4:3,.6,P,170);}).join('');
      };
      return skyline()+box(0,0,814,900,'overflow:hidden',room('green'))+box(791,0,33,900,'border-left:6px solid var(--i);border-right:6px solid var(--i);','','haz')+all('','background:#070c1e54;')+
        vault(805,242,.5)+txt('Шлюз закрыт',789,205,127,Y,-4,'punch',.5)+
        tag('В бункере • '+inside.length,406,357,40,M,-3,.65,334)+tag('Снаружи • '+outside.length,1194,357,40,P,4,.72,326)+group(inside,406)+group(outside,1194)+
        tag(plan&&plan.total>=2?(plan.closed?(plan.leaders.length?'Лучший план: '+plan.leaders.map(nm).join(' / '):'Голосов за планы нет'):'Выберите чужой план на телефоне · '+count(plan.submitted)+' / '+plan.total):'Партия завершена',800,803,36,I,-2,1.05,1250)+
        (goals.length?copy('Личные цели: '+goals.filter(g=>g.achieved).length+' / '+goals.length+' выполнено · итоги на телефоне',800,858,1300,45,28,'',''):'');
    }
    default:return null;
  }
}

function shutters(){
return many(2,i=>box(i?798:-34,-12,837,934,`--off:${i?1:-1}00%;animation:door .82s cubic-bezier(.36,0,.24,1) both;`,fullArt(i?'shutter-r':'shutter-l',all('','background:repeating-linear-gradient(90deg,#181925 0 15px,#383b51 15px 122px,#494b59 122px 128px);border:16px solid #10101b;')+box(i?10:750,0,63,940,'','','haz')+
many(2,j=>box(0,113+616*j,855,86,bg('#313545')+bk,many(8,k=>rivet(k*100+57,37,32))))+
box(i?15:657,388,154,128,bg('#525365')+bk+'border-radius:11px;',rivet(75,58,77)))))}
function switcher(kind){
if(['shutter','seal'].includes(kind))return shutters()
if(['light','bang','slam','finish'].includes(kind))return all('',bg(kind=='light'?'#ffde84':'#ffaf55')+anim(`flashout ${kind=='light'?.77:.29}s ease-out both`))
if(kind=='alarm')return all('',bg('#f34c24')+anim('flashout .59s ease-out both'))
if(kind=='cut')return box(0,-110,244,1179,'transform:skew(-20deg);animation:shaft .38s ease-in-out both;','','haz')
return ''}
function entrance(kind){
return ({light:'snap .4s linear',push:'push .38s ease-out',pull:'closer .41s ease-out',shutter:'snap .83s linear',seal:'snap .83s linear',down:'slideup .6s cubic-bezier(.63,0,.24,1)',cut:'wipe .33s ease-out',finish:'spread .47s ease-out',alarm:'fade .25s ease',bang:'fade .2s ease',pass:'fade .22s ease',slam:'fade .21s ease'})[kind]||''}


function approvedRender(v,ctx={}){
  if(!v||!v.tv)return null;
  approvedSetContentArt(v.contentArt,v.scenarioCatalog,v.contentAvatars,v.players||v.roster);
  const roster=Array.isArray(v.roster)?v.roster:[];
  const rosterBy=new Map(roster.map(p=>[p.id,p]));
  const players=(ctx.players||v.players||roster).map(p=>({...rosterBy.get(p.id),...p}));
  ppl.splice(0,ppl.length,...players.map(p=>String(p.name??'Участник')));
  avatars=players.map((p,i)=>Number.isInteger(p.avatar)&&p.avatar>=1&&p.avatar<=32?p.avatar-1:i%16);
  const c={...ctx,players,index:id=>players.findIndex(p=>p.id===id),name:id=>esc(players.find(p=>p.id===id)?.name??'Участник')};
  let html=c.ability&&!["reveal","defense","vote","runoff","lobby","rules"].includes(v.phase)?approvedPlay(v,c):null;
  if(html==null)html=approvedOpening(v,c);
  if(html==null)html=approvedPlay(v,c);
  if(html==null)return null;
  // Match the exact public cue to the visible effect. The global audio mixer remains the sole owner of audio.
  if(c.ability&&html.includes('Спецкарта'))html+='<span class="broadcast-ability approved-effect-marker" aria-hidden="true" data-ability-id="'+esc(c.ability.id)+'"></span>';
  return html;
}
function approvedGraphic(raw,size=48,cls="glyph",alt=""){
  const n=Math.max(16,Math.min(256,Number(size)||48));
  return '<span class="approved-icon '+esc(cls)+'" style="--approved-icon-scale:'+n/200+';width:'+n+'px;height:'+n+'px" '+(alt?'role="img" aria-label="'+esc(alt)+'"':'aria-hidden="true"')+'><span class="approved-icon-inner">'+raw+'</span></span>';
}
function approvedIcon(key,size=48,cls="glyph",alt=""){
  return approvedGraphic(approvedIconDrawing(String(key??"")),size,cls,alt);
}
function approvedCard(card,size=112,cls="ico atlas-illustration"){
  return approvedGraphic(approvedCardDrawing(card||{}),size,cls,"");
}
function approvedScenario(s,size=300,cls=""){
  const w=Math.min(520,Math.max(180,Number(size)||300));
  return '<span class="approved-scenario '+esc(cls)+'" style="width:'+w+'px;--approved-scenario-scale:'+w/1600+'" aria-hidden="true"><span class="approved-scenario-inner">'+approvedCatastropheSky(s||{}, {})+'</span></span>';
}
function approvedPortrait(avatar,size=72){
  const n=Number(avatar);if(!Number.isInteger(n)||n<1||n>32||(n>16&&!authoredAvatars[n]))return '';
  size=Math.min(300,Math.max(20,Number(size)||72));
  const old=avatars;avatars=[n-1];
  try{return '<span class="approved-portrait" style="width:'+size+'px;height:'+size+'px;--approved-portrait-scale:'+size/200+'" aria-hidden="true"><span class="approved-portrait-inner">'+face(0,'mini')+'</span></span>';}finally{avatars=old;}
}
window.ShlyuzApproved=Object.freeze({render:approvedRender,portrait:approvedPortrait,icon:approvedIcon,card:approvedCard,scenario:approvedScenario,setContentArt:approvedSetContentArt,transition:(kind)=>({overlay:switcher(kind),entrance:entrance(kind)})});

})();
