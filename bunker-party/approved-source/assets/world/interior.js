
function motes(n=29,lively=12){return many(n,i=>disc(i*97%1600,140+i*241%934,3+i%5,3+i%5,'#ffecb3',i<lively?anim(`drift ${4+(i%6)}s linear -${i*.47}s infinite`):'opacity:.35;','',i<6?'ambient-mote':'ambient-mote ambient-extra'))}
// These four drawings depend only on the palette. They never hold a session,
// a portrait, a caption or any other live state.
const roomDrawings=new Map();
function room(color='blue'){
if(!roomDrawings.has(color))roomDrawings.set(color,drawRoom(color));
return roomDrawings.get(color)}
function drawRoom(color){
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
box(195,-8,1210,942,'transform-origin:50% 0;animation:rays 4.1s alternate ease-in-out infinite;',all('',`background:linear-gradient(${hi}40,${hi}09 85%,transparent);clip-path:polygon(45% 0,55% 0,100% 100%,0 100%);`),'approved-room-rays')+
box(694,-46,212,90,'border-radius:0 0 18px 18px;background:#151520;'+bk,disc(101,85,195,27,P,'box-shadow:0 12px 88px 23px '+hi+'55;'))
return div('full approved-room-backdrop',fullArt('wall-'+color,wall)+fullArt('pipes',pipes)+fullArt('beam',light)+motes(),bg(deep),'data-approved-room="'+esc(color)+'"')}
