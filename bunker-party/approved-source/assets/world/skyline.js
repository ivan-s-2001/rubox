function skyline(){
let sky=all('',`background:linear-gradient(#632038 0%,#e8492d 35%,#ff9434 59%,#fed568 84%)`)+all('','opacity:.18;mask-image:linear-gradient(black,transparent 60%);','dot')+
many(11,j=>box((189*j)%1689-90,75+97*j%443,180+j*17,9+j%3*4,'background:#ffe19d30;transform:skewX(-46deg);'))
let sun=disc(1180,319,438,438,'#fff0a5','box-shadow:0 0 15px 10px #ffdc65,0 0 86px 35px #ffa72b,0 0 1px 52px #ffc94945,0 0 0 114px #ffbf4950;')+
/* All stage corners are within the original radius. Crop the static rays
   to visible bounds without moving the gradient centre. */
box(0,0,1600,900,'background:repeating-conic-gradient(at 1180px 319px,transparent 0deg 4deg,#ffde7b30 5deg 10deg);')
let city=(layer,col)=>many(15,j=>{
let h=layer==0?130+(j*97)%230:190+(j*193)%364,y=(layer?855:739)-h,r=j*123-64
return box(r,y,112+j%3*12,h,bg(col)+`box-shadow:inset -13px 0 #06051036;`,box(15,-19,42,19,bg(col))+box(35,-32-j%4*11,5,39+j%4*11,bg(col))+box(13,16,85,h-40,'background:repeating-linear-gradient(0deg,transparent 0 14px,'+col+' 14px 28px),repeating-linear-gradient(90deg,#ff953955 0 9px,transparent 9px 22px);'+(layer?anim('haze 5s infinite'):'')  )+
(j%4==0?box(27,-118,6,104,bg(col),box(-13,15,32,5,bg(col))+disc(3,0,12,12,Y,anim('lamp .9s infinite'))):''))})
let bridge=box(-40,739,1710,178,bg(I)+rot(-2),many(21,j=>box(j*82,-53,7,54,bg(I)))+box(0,-53,1700,8,bg(I))+
box(0,-25,1700,4,bg(I))+box(0,23,1700,42,"opacity:.36",'','haz'))+
many(2,i=>disc(1420+i*315,63,1032,845,'none','border:9px solid var(--i);'+rot(19)))+box(1429,187,27,625,bg(I)+rot(6),box(-86,36,199,17,bg(I))+box(-48,96,124,11,bg(I)))
return all(fullArt('sky',sky)+fullArt('sun',sun)+fullArt('town',city(0,'#a64432')+city(1,'#402538'))+fullArt('bridge',bridge)+
all('','background:linear-gradient(90deg,#1d0f24e3,transparent 70%),linear-gradient(0deg,#110c19a6,transparent 55%);')+motes(38,12),'')}
