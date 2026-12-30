const ppl=[]
const approvedAvatarSlots=[approvedAvatar01,approvedAvatar02,approvedAvatar03,approvedAvatar04,approvedAvatar05,approvedAvatar06,approvedAvatar07,approvedAvatar08,approvedAvatar09,approvedAvatar10,approvedAvatar11,approvedAvatar12,approvedAvatar13,approvedAvatar14,approvedAvatar15,approvedAvatar16]
let avatars=[...ppl.keys()]
function face(idx,view='main'){
let i=avatars[idx];
if(i>=16){const custom=approvedCustomAvatar(i+1,view);if(custom)return custom;i=i%16;}
let variant=approvedAvatarSlots[i],t=variant.tone,j=variant.family,m=j%2==0?1:-1,simp=view=='mini',tall=j==3,glass=j==1||j==4,angry=j==2||j==6
let ear=(x,r,h=54)=>center(x,57,51,h,bg(t)+bk+rot(r)+'border-radius:65% 35% 45% 28%;box-shadow:inset 0 0 0 9px '+t+',inset 0 0 0 30px #4c263a;')
let hat=variant.hat(t)
let ears=j==0||j==1?ear(48,-23,76)+ear(149,24,76):j==3?ear(66,-17,105)+ear(130,24,105):j==2||j==5?disc(43,54,55,53,t,bk)+disc(155,54,55,53,t,bk):j==4?ear(37,-34)+ear(164,29):''
let pupil=(x,k)=>disc(x,97,glass?65:60,glass?62:54,P,'border:7px solid '+I+';'+rot((k?-1:1)*(angry?13:-5))+(glass?'box-shadow:0 0 0 4px #f4a731;':''),disc(23+m*6,20,18,j==4?15:25,I,simp?'':'animation:gaze 5.2s ease-in-out '+(-i*.3)+'s infinite;',disc(6,7,6,6,'white')))
let faceC=ears+box(18,33,164,140,bg(t)+'border:8px solid '+I+';border-radius:48% 49% 38% 40%;box-shadow:inset -12px -13px #3216284a,inset 8px 8px #fff4;',many(2,k=>disc(12+k*122,86,32,31,'#ffb07288')),'shade')+
many(2,k=>box(7+k*160,82,28,56,bg('#474669')+bk+'border-radius:11px;'))+
(j==4?disc(100,99,157,72,I):'')+
all(pupil(67,0)+pupil(131,1),simp?'':`animation:blink ${3.4+i*.18}s ${-i*.45}s infinite;`)+
(angry||j==0?many(2,k=>center(67+k*65,74,55,10,bg(I)+'border-radius:10px;'+rot((k?-1:1)*(angry?15:4)))):'')+
hat+
(variant.star?center(91,41,108,23,bg(R)+bk+rot(-6),'')+star(95,40,33,33,Y,5,.5):'')+
(j==3||j==1?
disc(99,133,25,18,I)+box(95,136,7,16,bg(I))+disc(99,151,35,19,I,'overflow:hidden;',disc(17,18,24,18,'#ff6e64'))+many(2,k=>center(25+k*150,145,41,5,bg(I)+rot(k?13:-13)))
:j==4?disc(100,131,39,24,I)+box(74,143,54,22,bk+bg('repeating-linear-gradient(90deg,ivory 0 9px,#37232e 9px 12px)')+'border-radius:0 0 19px 18px;'+rot(-4)):
disc(100,142,77,69,'#343343',bk,disc(32,28,46,45,'repeating-linear-gradient(0deg,#96959c 0 4px,#26202d 5px 10px)',bk))+many(2,k=>disc(49+k*102,146,40,39,t,bk,disc(14,14,16,16,I))))
return all(fullArt('head-'+String(i+1).padStart(2,'0')+(simp?'-mini':''),faceC),simp?'':`animation:headbob ${.81+i*.039}s ease-in-out ${-i*.29}s alternate infinite;`)
}
