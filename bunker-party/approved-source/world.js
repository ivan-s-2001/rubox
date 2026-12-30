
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

