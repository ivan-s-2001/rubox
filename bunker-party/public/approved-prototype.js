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

// A fixed rack of lamps. Slots are counts, never voter identities.
function lampRack(x,y,width,submitted,eligible,active=false){
  const n=Math.min(16,Math.max(0,Number(eligible)||0)),lit=Math.min(n,Math.max(0,Number(submitted)||0));
  return center(x,y,width,39,'',rivet(12,15,14)+rivet(width-21,15,14)+
    div('lamp-slots',many(n||4,i=>div('lamp-cell'+(i<lit?' is-lit':'')))),
    'approved-lamp-rack'+(active?' is-locked':''),'aria-hidden="true" data-lit="'+lit+'"');
}
const approvedAvatarHat1=t=>box(53,26,93,30,bg('#493c39')+bk+'border-radius:18px;',many(2,k=>disc(15+52*k,10,49,42,'linear-gradient(130deg,#99fff3 26%,#263138 27% 64%,#6e938c 65%)',bk+'box-shadow:inset 0 0 0 4px #efb339;')));
const approvedAvatarHat2=t=>box(79,20,45,38,bg(P)+bk+'border-radius:12px;',box(12,2,9,22,bg(R))+box(5,9,23,9,bg(R)));
const approvedAvatarHat3=t=>box(19,24,160,50,bg(t)+bk+'border-radius:80px 80px 7px 6px;box-shadow:inset 0 7px #ffec91;',box(50,-19,44,55,bg(t)+bk+'border-radius:10px;border-bottom:0')+box(-14,38,177,20,bg(t)+bk+'border-radius:17px;'));
const approvedAvatarHat4=t=>box(75,35,59,15,bg('#b91e46')+bk+'border-radius:9px;');
const approvedAvatarHat5=t=>box(39,7,118,53,bg('#47376f')+bk+rot(-6)+'border-radius:4px 4px 14px 14px;box-shadow:inset 0 -12px #fb846f;',box(-28,39,164,18,bg('#47376f')+bk+'border-radius:50%'));
const approvedAvatarHat6=t=>star(101,33,145,60,t,8,.52);
const approvedAvatarHat7=t=>center(103,46,149,49,bg('#263237')+bk+rot(7)+'border-radius:62% 40% 20% 20%',disc(74,17,28,28,P,bk));
const approvedAvatarHat8=t=>disc(60,40,49,46,t,bk)+disc(98,25,61,49,t,bk)+disc(139,42,52,48,t,bk);
const approvedAvatar01=Object.freeze({tone:'#ff8427',family:0,hat:approvedAvatarHat1,star:false});
const approvedAvatar02=Object.freeze({tone:'#40d4bd',family:1,hat:approvedAvatarHat2,star:false});
const approvedAvatar03=Object.freeze({tone:'#ffc43d',family:2,hat:approvedAvatarHat3,star:false});
const approvedAvatar04=Object.freeze({tone:'#fc8099',family:3,hat:approvedAvatarHat4,star:false});
const approvedAvatar05=Object.freeze({tone:'#adb1ff',family:4,hat:approvedAvatarHat5,star:false});
const approvedAvatar06=Object.freeze({tone:'#adcd52',family:5,hat:approvedAvatarHat6,star:false});
const approvedAvatar07=Object.freeze({tone:'#f75932',family:6,hat:approvedAvatarHat7,star:false});
const approvedAvatar08=Object.freeze({tone:'#ffe6a5',family:7,hat:approvedAvatarHat8,star:false});
const approvedAvatar09=Object.freeze({tone:'#89c7ff',family:0,hat:approvedAvatarHat1,star:true});
const approvedAvatar10=Object.freeze({tone:'#ea622c',family:1,hat:approvedAvatarHat2,star:true});
const approvedAvatar11=Object.freeze({tone:'#66ddb4',family:2,hat:approvedAvatarHat3,star:true});
const approvedAvatar12=Object.freeze({tone:'#ca95d5',family:3,hat:approvedAvatarHat4,star:true});
const approvedAvatar13=Object.freeze({tone:'#b6c761',family:4,hat:approvedAvatarHat5,star:true});
const approvedAvatar14=Object.freeze({tone:'#e89d54',family:5,hat:approvedAvatarHat6,star:true});
const approvedAvatar15=Object.freeze({tone:'#e2777d',family:6,hat:approvedAvatarHat7,star:true});
const approvedAvatar16=Object.freeze({tone:'#6bc6e8',family:7,hat:approvedAvatarHat8,star:true});

const ppl=[]
const approvedAvatarSlots=[approvedAvatar01,approvedAvatar02,approvedAvatar03,approvedAvatar04,approvedAvatar05,approvedAvatar06,approvedAvatar07,approvedAvatar08,approvedAvatar09,approvedAvatar10,approvedAvatar11,approvedAvatar12,approvedAvatar13,approvedAvatar14,approvedAvatar15,approvedAvatar16]
let avatars=[],approvedMoods=[]
// Only publicly visible facts. A ballot target or a player's hand can never
// affect the expression. The mini portrait has no continuously animated rig.
function approvedMood(v,p){
 if(p.online===false)return 'offline'
 if(p.alive===false)return 'eliminated'
 if(v.phase==='final')return 'survived'
 if(p.id===v.activeId&&v.phase==='reveal')return v.speakerStage==='speaking'?'speaking':v.speakerStage==='announcing'?'surprised':'thinking'
 if(v.phase==='defense'&&v.result?.tiedIds?.includes(p.id))return 'speaking'
 if(v.phase==='vote'||v.phase==='runoff')return p.ballotState==='submitted'?'voted':'thinking'
 return p.ready?'ready':'idle'
}
function face(idx,view='main',mood=approvedMoods[idx]||'idle'){
 let i=avatars[idx]
 if(i>=16){const custom=approvedCustomAvatar(i+1,view);if(custom)return custom;i=i%16}
 const variant=approvedAvatarSlots[i],t=variant.tone,j=variant.family,m=j%2==0?1:-1,simp=view==='mini',glass=j===1||j===4,angry=j===2||j===6
 const pair=fn=>many(2,k=>fn(k?1:-1,k))
 const motion=sequence=>simp||view==='compact'?'':anim(sequence)
 const beat=(name,c,x=100,y=92)=>all(c,`transform-origin:${x}px ${y}px;`+
   (name==='blink'&&mood!=='offline'&&mood!=='surprised'?motion('blink var(--sl-blink) var(--sl-delay) infinite'):''),'sl-'+name)
 const ear=(x,r,h=54,w=51,y=57)=>center(x,y,w,h,bg(t)+bk+rot(r)+'border-radius:65% 35% 45% 28%;box-shadow:inset 0 0 0 9px '+t+',inset 0 0 0 30px #4c263a;')
 const ears=pair((s,k)=>{
   const piece=()=>{
    switch(i){
     case 8:return ear(100+76*s,-19*s,104,42,81)+disc(100+85*s,111,30,31,'#64688a',bk,rivet(9,9,13))
     case 9:return center(100+54*s,42,69,76,bg(I)+rot(s*24)+'clip-path:polygon(5% 100%,50% 0,95% 100%);',center(34,54,39,58,bg(P)+'clip-path:polygon(0 100%,50% 0,100% 100%);'))
     case 11:return ear(100+47*s,32*s,k?81:111,47,k?52:47)
     case 13:return disc(100+52*s,60,62,54,t,bk)
     case 14:return ear(100+67*s,33*s,101,58,66)
     case 15:return ear(100+53*s,12*s,74,40,44)
    }
    return j===0||j===1?ear(48+101*k,k?24:-23,76):j===3?ear(66+64*k,k?24:-17,105):j===2||j===5?disc(43+112*k,54,55,53,t,bk):j===4?ear(37+127*k,k?29:-34):''
   }
   const shape=piece()
   return shape?beat('ear-'+k,shape,100+52*s,72):''
 })
 const shell=i===10?'18% 18% 23% 23%':i===12?'53% 53% 22% 22%':i===14?'40% 40% 60% 60%':i===8?'42% 42% 52% 52%':'48% 49% 38% 40%'
 const cheeks=box(18,33,164,140,bg(t)+'border:8px solid '+I+';border-radius:'+shell+';box-shadow:inset -12px -13px #3216284a,inset 8px 8px #fff4;',many(2,k=>disc(12+k*122,86,32,31,'#ffb07288')),'shade')
 const phones=pair((s,k)=>box(7+k*160,82,28,56,bg('#474669')+bk+'border-radius:11px;',i===15?many(3,h=>box(1,9+h*10,14,5,bg(P))):i===10?disc(8,21,12,30,k?R:Y):''))
 const band=j===4||i===6?disc(100,99,157,72,I):i===10?center(100,102,136,84,bg('#272639')+bk+'border-radius:22px;'):i===5?disc(100,91,119,107,'#49455b',bk):''
 const pupil=(x,k)=>{
   const single=i===5,w=single?92:glass?65:60,h=single?82:glass?62:54
   return disc(x,single?91:97,w,h,P,'border:7px solid '+I+';'+rot((k?-1:1)*(angry?13:-5))+(glass||single?'box-shadow:0 0 0 4px #f4a731;':''),
     disc(single?41:23+m*6,single?33:20,single?30:18,single?39:j===4?15:25,I,motion('gaze 5.2s ease-in-out var(--sl-gaze) infinite'),disc(single?9:6,single?10:7,single?9:6,single?9:6,'white'),'sl-pupil'))
 }
 const eyes=beat('blink',i===5?pupil(100,0):pupil(67,0)+pupil(131,1),100,97)
 const brows=angry||j===0||i===9?pair((s,k)=>beat('brow-'+k,center(67+k*65,74,55,10,bg(I)+'border-radius:10px;'+rot(-s*(angry?15:4))),67+k*65,74)):''
 const badge=variant.star?center(100,49,111,17,bg(R)+bk+rot(-6),'')+star(139,44,37,37,I,5,.5)+star(139,44,27,27,Y,5,.5):''
 const petal=(x,y)=>many(6,k=>center(x,y,0,0,rot(k*60),disc(0,-14,21,21,k%2?P:Y,'border:4px solid var(--i);')))+disc(x,y,19,19,R,'border:4px solid var(--i);')
 let prop=''
 if(i===10)prop=box(147,10,7,30,bg(I)+rot(17))+disc(155,11,21,21,Y,bk,'','sl-beacon')
 if(i===11)prop=beat('flower',petal(148,41),148,41)
 if(i===13)prop=pair(s=>disc(100+s*16,24,44,26,s===1?'#96c65b':'#70ad83',bk+rot(-s*38)))
 if(i===15)prop=center(100,25,114,50,bg(I)+'clip-path:polygon(0 100%,8% 0,30% 59%,50% 0,70% 59%,92% 0,100% 100%)',
  center(57,31,96,39,bg(t)+'clip-path:polygon(0 100%,8% 0,30% 59%,50% 0,70% 59%,92% 0,100% 100%)'))
 const hat=beat('gear',variant.hat(t)+badge+prop,100,54)
 const mouth=j===3||j===1?
  disc(99,133,25,18,I)+box(95,136,7,16,bg(I))+beat('mouth',disc(99,151,35,19,I,'overflow:hidden;',disc(17,18,24,18,'#ff6e64')),99,143)+
  pair((s,k)=>center(25+k*150,145,41,5,bg(I)+rot(s*13))):
  j===4?disc(100,131,39,24,I)+beat('mouth',box(74,143,54,22,bk+bg('repeating-linear-gradient(90deg,ivory 0 9px,#37232e 9px 12px)')+'border-radius:0 0 19px 18px;'+rot(-4)),100,143):
  beat('respirator',disc(100,142,77,69,'#343343',bk,disc(32,28,46,45,'repeating-linear-gradient(0deg,#96959c 0 4px,#26202d 5px 10px)',bk,'','sl-grill'))+many(2,k=>disc(49+k*102,146,40,39,t,bk,disc(14,14,16,16,I))),100,142)
 const mask=beat('expression',ears+cheeks+phones+band+eyes+brows+hat+mouth,100,141)
 const key='head-'+String(i+1).padStart(2,'0')+(simp?'-mini':'')
 return div('full sl-actor'+(simp?' sl-mini':view==='compact'?' sl-compact':''),fullArt(key,mask),
  motion('headbob var(--sl-bob) ease-in-out var(--sl-delay) infinite alternate')+`--sl-delay:${-i*.29}s;--sl-gaze:${-i*.3}s;--sl-blink:${3.4+i*.18}s;--sl-bob:${.81+i*.039}s;--sl-pace:${2.78+(i*7%13)*.11}s;`,
  'data-actor="'+(i+1)+'" data-mood="'+(simp?'mini':esc(mood))+'"')
}
function head(i,x,y,s=1,r=0,cl='up',d=.2,v='main',st=''){
return place(face(i,v==='main'&&s<=.75?'compact':v),x,y,200,184,s,r,cl,d,st)}
function nam(i,x,y,sz=35,r=0,t=.25,col=P,w=0,cl='in'){
const value=String(ppl[i]??'Участник'),width=w||Math.max(135,value.length*sz*.59+32)
const one=approvedTypeSize(value,width-22,sz*1.4,sz,1,1)
if(one>=Math.max(16,sz*.69))return tag(esc(value),x,y,one,col,r,t,width,cl)
const f=approvedTypeSize(value,width-23,sz*2,sz*.86,2,14)
const height=Math.max(43,Math.ceil(f*2.15+11))
return center(x,y,width,height,rot(r)+dly(t)+'font-size:'+f+'px;'+bg(col)+'color:'+(col==I||col==R?P:I)+';border:4px solid var(--i);box-shadow:0 6px var(--i);padding:1px 5px;',
 '<span title="'+esc(value)+'" class="approved-name-text"'+(f===14?' data-tight':'')+'>'+esc(value)+'</span>', 'approved-name text '+cl)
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

/* The prop stage is 200 × 200 with a 10 px bleed. Layers are placed at their
   centres. Only the moving detail gets an animation, never a polling loop. */
const inkKit=(()=>{
 const steel='#7f9aa3',dark='#444761',wood='#c77435',leaf='#92cb66',blue='#6dcaf1',pink='#f88793';
 const block=(x,y,w,h,c,r=0,corner=9,edge=7)=>{
   const shade=c===I||c==='transparent'||!edge?'':'box-shadow:inset -5px -5px #230e2936,inset 4px 4px #fff3;';
   return center(x,y,w,h,bg(c)+rot(r)+'border:'+edge+'px solid var(--i);border-radius:'+corner+'px;'+shade)
 };
 const oval=(x,y,w,h,c,r=0,b=7)=>center(x,y,w,h,bg(c)+rot(r)+'border-radius:50%;border:'+b+'px solid var(--i);');
 const hub=(x,y,d,c,b=7)=>oval(x,y,d,d,c,0,b);
 const line=(x,y,w,h,r=0,c=I)=>block(x,y,w,h,c,r,Math.min(w,h)/2,0);
 const cut=(x,y,w,h,c,path,r=0,ratio=.8)=>{
   const mask='clip-path:polygon('+path+');';
   return center(x,y,w,h,mask+rot(r)+bg(I),all('',bg(c)+mask+'transform:scale('+ratio+');'));
 };
 const join=(x,y,r,pieces,cl='')=>all(pieces,rot(r)+'transform-origin:'+x+'px '+y+'px;',cl);
 const part=(type,x,y,pieces)=>join(x,y,0,pieces,'ink-'+type);
 const loop=(x,y,w,h,c,r=0)=>oval(x,y,w,h,'transparent',r,14)+center(x,y,w-9,h-9,'border-radius:50%;border:5px solid '+c+';'+rot(r));
 const lens=(x,y,d)=>hub(x,y,d,P)+hub(x,y,d*.69,dark,5)+hub(x-d*.13,y-d*.12,d*.20,M,0)+hub(x+d*.12,y+d*.12,d*.09,P,0);
 const bolt=(x,y,w=54,h=89,c=Y)=>cut(x,y,w,h,c,'38% 0,98% 0,61% 40%,94% 40%,12% 100%,36% 57%,3% 57%',0,.66);
 const cross=(x,y,w,c=R)=>line(x,y,w,w*.31,0,c)+line(x,y,w*.31,w,0,c);
 const vent=(x,y,n,gap,w,c=I)=>many(n,k=>line(x,y+k*gap,w,6,0,c));
 const gleam=(x,y,d=42)=>part('glint',x,y,star(x,y,d,d,I,4,.34)+star(x,y,d*.62,d*.62,P,4,.3));
 const steam=(x=100,y=44)=>part('steam',x,y,many(3,i=>line(x-27+i*27,y-i%2*8,9,26,10,P)));
 const sprout=(x,y)=>line(x,y+21,9,66)+oval(x-20,y,53,31,leaf,36)+oval(x+21,y-9,59,32,M,-40);
 const grip=(x,y,w,h,c)=>block(x,y,w,h,c,0,13)+vent(x,y-h*.21,3,h*.20,w*.54);
 return {steel,dark,wood,leaf,blue,pink,block,oval,hub,line,cut,join,part,loop,lens,bolt,cross,vent,gleam,steam,sprout,grip};
})();
const inkField=(()=>{
 const {steel,dark,wood,leaf,blue,block:b,oval:o,hub:d,line:l,cut,join,part,loop,lens,bolt,vent,gleam,sprout,grip}=inkKit;
 const needle=(x,y)=>part('swing',x,y,join(x,y,31,
  cut(x,y-20,44,74,R,'50% 0,100% 100%,0 100%',0,.69)+cut(x,y+24,44,65,P,'0 0,100% 0,50% 100%',0,.65)+d(x,y,19,Y,5)));
 const bars=(x,y)=>many(3,k=>l(x+14*k,y-5*k,8,11+10*k,0,M));
 const sling=(x,y,c)=>b(x,y,19,128,c,0,6,6)+b(x,y,24,24,Y,0,5,5);
 const bottle=c=>b(100,50,59,61,steel)+b(100,33,66,34,dark)+b(100,119,108,129,c,0,27)+l(68,111,10,75,0,P);
 return {
  compass:()=>loop(100,34,41,47,Y)+d(100,111,157,Y)+d(100,111,127,dark)+many(12,k=>join(100,111,k*30,l(100,60,6,k%3?7:13,0,P)))+needle(100,111),
  map:()=>many(3,i=>b(47+53*i,99,61,137,[P,'#ecc183',P][i],i%2?7:-6,4))+
    many(6,i=>l(42+i*16,122-Math.sin(i*.65)*32,10,6,-27))+d(46,125,17,M,5)+part('pulse',145,73,l(145,73,55,14,44,R)+l(145,73,55,14,-44,R)),
  binoculars:()=>b(100,91,117,43,steel)+d(100,89,31,Y,6)+many(2,k=>join(60+k*80,101,k?10:-10,b(60+80*k,49,56,41,Y)+b(60+80*k,94,69,106,dark,0,22)+lens(60+80*k,136,83)))+gleam(160,115,31),
  torch:()=>join(94,107,34,grip(95,124,56,123,Y)+b(95,64,100,67,dark,0,22)+o(95,42,99,43,P)+l(96,42,55,10,0,Y)+d(95,111,23,R,5))+gleam(151,36,52),
  receiver:()=>l(107,52,10,129,54)+d(157,14,16,Y,4)+b(99,116,174,121,Y,0,21)+b(99,88,137,32,dark,0,5)+l(73,88,61,5,0,P)+part('swing',84,97,l(84,88,7,18,0,R))+vent(69,118,4,12,65)+d(142,137,42,R)+l(142,137,7,25,24),
  radio:()=>b(62,60,17,101,dark)+b(127,57,33,38,Y)+b(99,116,118,143,steel,0,18)+b(100,86,87,46,dark)+bars(75,93)+vent(98,125,4,11,69)+b(39,118,17,42,R,0,7,5)+part('pulse',135,31,many(3,i=>l(117+i*18,21+i*4,7,23,i*23,Y))),
  rope:()=>many(4,i=>loop(90+i*4,90+i*5,141-i*13,127-i*13,i%2?P:Y,-33))+b(55,49,40,58,R,44,6)+l(157,137,21,79,-19)+l(157,137,10,76,-19,Y)+d(169,171,24,P,5),
  battery:()=>b(100,39,50,36,steel)+b(100,110,115,151,dark,0,16)+b(100,62,107,42,M,0,6,5)+part('pulse',100,125,bolt(100,122,68,84)),
  solarPanel:()=>d(148,39,61,Y)+b(98,143,29,79,steel)+b(98,177,114,19,steel)+join(98,98,-9,b(98,97,163,111,dark)+many(4,k=>l(50+32*k,97,4,94,0,M))+many(2,k=>l(98,80+34*k,150,4,0,M)))+gleam(141,77),
  can:()=>b(121,48,81,57,Y,0,13)+b(121,51,51,28,I)+b(58,54,49,33,dark,-19)+b(100,116,136,136,Y,0,20)+l(100,116,119,15,45)+l(100,116,119,15,-45)+d(100,116,34,R),
  flask:()=>bottle(leaf)+l(103,117,108,28,0,wood)+b(103,116,38,34,Y,0,7,5),
  thermos:()=>loop(145,104,72,97,steel)+b(89,109,91,151,M,0,20)+b(89,42,91,55,dark,0,14)+b(89,76,92,18,P,0,6,5)+l(68,125,11,60,0,P)+d(92,127,33,Y,6),
  pack:()=>loop(102,52,72,75,Y)+b(45,133,61,79,wood)+b(161,133,54,76,wood)+b(102,108,126,150,leaf,0,24)+b(102,80,138,84,Y,0,24)+b(102,144,82,52,M)+sling(67,107,wood)+sling(134,107,wood),
  sleepingBag:()=>join(100,100,16,b(100,100,95,178,leaf,0,46)+o(100,52,68,59,dark)+many(4,i=>l(100,89+i*22,77,6))+l(126,122,7,74,0,Y)),
  blanket:()=>b(116,98,118,122,blue,10,20)+o(62,95,91,125,P,9)+o(62,96,59,89,M,9)+o(62,97,24,47,dark,10)+b(128,101,21,136,wood,10,6,5)+b(122,128,26,27,Y,10,7,5),
  axe:()=>join(93,100,29,b(93,107,27,163,wood)+cut(106,53,117,86,steel,'3% 23%,46% 23%,90% 4%,100% 96%,42% 72%,3% 72%')+l(149,51,8,49,-7,P)+d(83,51,18,Y,4)),
  knife:()=>join(96,99,38,cut(94,66,58,115,steel,'5% 0,76% 32%,98% 56%,98% 100%,4% 100%')+b(94,150,45,77,wood)+b(94,116,73,19,Y,0,5,5)+d(94,156,15,P,4)),
  matches:()=>join(89,109,-10,b(85,101,102,132,P)+b(85,125,113,102,R)+star(85,126,65,57,Y,8,.6))+join(147,114,16,b(147,121,15,127,wood,0,6,4)+o(147,61,31,43,R,0,6))+gleam(162,32,39),
  seeds:()=>join(95,101,-8,b(93,102,125,156,P)+b(93,42,128,34,Y,0,5)+vent(94,156,1,7,66)+part('swing',92,131,sprout(93,92)))+many(3,i=>o(139+i*17,158-i%2*13,19,30,wood,32-26*i,5)),
  tent:()=>cut(101,107,186,139,leaf,'1% 99%,33% 0,72% 5%,100% 97%',0,.88)+cut(78,116,110,120,Y,'50% 0,100% 100%,0 100%')+cut(79,142,54,69,dark,'50% 0,100% 100%,0 100%',0,.68)+l(75,34,10,44,35)+l(84,33,10,44,-35),
  shovel:()=>join(100,97,28,loop(100,39,57,44,Y)+b(100,95,22,97,wood,0,5,6)+cut(100,151,87,78,steel,'0 0,100% 0,89% 75%,50% 100%,11% 75%')+l(100,141,7,38)),
  plant:()=>part('swing',100,110,join(100,94,8,sprout(105,50))+o(67,85,64,31,M,29)+o(129,82,55,30,leaf,-27))+b(99,142,98,78,wood,0,23)+b(99,113,128,31,R)+l(97,151,52,9,0,Y),
  watering:()=>loop(145,93,76,81,Y)+b(59,107,30,109,M,-38)+b(32,75,56,27,steel,-40)+b(108,124,103,103,M,0,16)+b(107,78,112,23,Y)+l(92,131,12,51,0,P),
  globe:()=>b(102,146,17,74,steel)+b(98,176,112,22,Y)+d(100,84,144,blue)+part('swing',100,87,o(80,67,86,45,leaf,-24,5)+o(87,104,40,70,leaf,10,5)+o(145,107,39,54,leaf,32,5))+l(100,83,170,7,25)
 };
})();
const inkCare=(()=>{
 const {steel,dark,blue,pink,block:b,oval:o,hub:d,line:l,cut,join,part,loop,lens,bolt,cross,vent,gleam}=inkKit;
 const pane=(x,y)=>b(x,y,71,66,M,0,24)+l(x-10,y-4,28,8,-52,P);
 const card=()=>b(100,109,132,147,P)+b(100,40,73,34,steel);
 const wave=(x,y)=>l(x,y,32,8,0,P)+l(x+21,y-8,8,30,27,P)+l(x+40,y+1,8,53,-24,P)+l(x+59,y+9,8,33,33,P)+l(x+80,y-2,35,8,0,P);
 const branch=()=>b(87,46,16,44,P,-42,7,4)+b(113,46,16,44,P,42,7,4);
 return {
  pulse:()=>part('pulse',99,99,cut(100,103,174,151,R,'0 21%,13% 3%,32% 1%,50% 18%,67% 1%,86% 3%,100% 20%,98% 46%,50% 99%,4% 50%',0,.87)+wave(60,87)),
  rxBottle:()=>b(99,113,116,140,Y,0,29)+b(99,41,108,39,P)+many(6,k=>l(66+13*k,43,5,20))+b(99,115,113,73,P,0,5,6)+cross(99,115,47),
  chart:()=>card()+cross(76,84,38)+vent(131,76,2,14,32)+vent(100,123,3,14,91),
  clear:()=>d(100,100,150,M)+part('pulse',101,113,l(74,114,52,21,44)+l(119,96,98,21,-48))+gleam(160,48),
  glasses:()=>join(97,97,-7,l(100,93,168,13)+l(32,82,12,59,25)+l(160,78,12,65,-28)+pane(59,109)+pane(141,109))+gleam(148,68,33),
  eye:()=>o(99,102,179,114,P)+part('swing',100,152,d(99,101,90,blue)+lens(99,101,59))+many(3,k=>l(67+32*k,38,10,26,(k-1)*32)),
  hearing:()=>o(95,89,101,135,pink,17)+o(82,138,63,74,pink)+l(76,125,49,26,24,pink)+loop(96,83,52,66,P,15)+d(80,113,29,dark)+part('pulse',156,91,many(3,i=>l(166,60+i*31,31,9,-26+26*i,Y))),
  inhaler:()=>join(101,108,13,b(83,57,71,70,steel)+b(83,114,88,103,blue)+b(104,145,131,56,blue)+b(153,144,36,65,P)+l(83,132,60,31,0,blue)+d(82,99,23,M,5))+part('steam',155,104,d(164,78,13,M,3)+d(143,62,18,P,4)),
  allergy:()=>b(80,116,78,119,P,0,17)+b(80,96,32,56,M)+b(80,65,58,27,steel)+l(79,142,35,9,0,R)+part('pulse',139,64,star(133,63,111,113,I,11,.74)+star(133,63,91,92,Y,11,.7)+l(133,53,14,33)+d(133,82,14,I,0)),
  bandage:()=>join(97,98,-42,b(98,98,183,76,'#ffc397',0,36)+b(98,98,69,69,P,0,14,5)+many(2,i=>many(3,k=>d(40+i*116,81+k*17,8,I,0)))+cross(98,98,41)),
  migraine:()=>d(92,88,112,P)+b(80,128,73,83,P,0,23)+l(87,106,65,45,0,P)+d(111,98,14,I,0)+l(111,84,29,8,17)+part('pulse',122,62,bolt(127,56,73,99,R))+l(34,35,10,38,-42,Y),
  blood:()=>cut(99,102,130,174,R,'50% 0,94% 52%,100% 72%,82% 94%,50% 100%,18% 94%,0 72%,6% 52%',0,.87)+l(72,113,13,38,18,P)+gleam(127,66),
  thermometer:()=>join(97,98,29,b(98,80,48,140,P,0,25)+d(98,149,72,P)+d(98,149,42,R,0)+l(98,110,15,80,0,R)+many(5,i=>l(112,38+14*i,19,6))),
  tooth:()=>cut(99,101,142,163,P,'4% 12%,17% 2%,38% 2%,51% 10%,71% 1%,95% 11%,99% 32%,86% 59%,82% 86%,66% 100%,56% 65%,44% 64%,31% 100%,15% 87%,12% 58%,0 30%',0,.86)+gleam(144,56,54),
  sleep:()=>d(91,107,146,Y)+d(124,76,126,dark)+star(133,70,71,69,Y,5,.45,-14)+gleam(144,133)+gleam(78,33,37),
  pills:()=>many(2,k=>join(61+80*k,101,k?-24:24,b(61+80*k,101,61,138,P,0,32)+b(61+80*k,74,60,85,k?M:R,0,30)+l(61+80*k,105,51,7))),
  stethoscope:()=>loop(110,125,88,95,M)+loop(74,74,92,98,steel)+l(74,25,55,26,0,Y)+many(2,k=>d(44+61*k,35,23,P,5))+d(149,103,61,dark)+d(149,103,38,P,4)+cross(149,103,22),
  brain:()=>part('pulse',99,100,many(6,k=>o(59+k%2*81,60+Math.floor(k/2)*44,74,62,pink))+many(2,k=>b(79+42*k,105,49,146,pink,0,27,6)+l(63+k*75,96,32,77,0,pink))+l(100,99,8,122))+gleam(148,42,38),
  paw:()=>o(102,131,105,81,Y)+o(77,139,84,62,Y,14)+o(128,139,81,62,Y,-14)+l(101,131,91,44,0,Y)+many(4,i=>o([36,79,123,165][i],[85,54,54,85][i],39,55,P,13*i-19)),
  mask:()=>o(99,94,137,154,dark)+many(2,i=>lens(66+i*69,81,64)+b(37+126*i,145,42,59,Y,23-46*i))+d(100,138,77,steel)+vent(100,123,4,10,46),
  snow:()=>part('swing',100,100,many(3,k=>join(100,100,k*60,b(100,100,24,181,blue,0,11,5)+many(2,j=>join(100,100,j*180,branch())))))+d(100,100,36,M,5),
  lungs:()=>b(100,70,24,103,steel)+many(2,k=>o(62+k*76,111,77,126,pink,18-36*k)+l(78+44*k,90,57,11,143-106*k)+l(66+69*k,117,6,40,k?-13:13))+part('bob',100,80,d(100,77,22,P,4)),
  drops:()=>many(3,i=>cut(47+53*i,i===1?73:119,71,106,i===1?M:blue,'50% 0,96% 58%,97% 80%,76% 97%,26% 97%,3% 82%,3% 58%',0,.78))+gleam(106,98,30)
 };
})();
const inkWork=(()=>{
 const {steel,dark,wood,leaf,blue,pink,block:b,oval:o,hub:d,line:l,cut,join,part,loop,lens,bolt,cross,vent,gleam,steam,grip}=inkKit;
 const foot=(x,y)=>b(x,y-20,28,47,steel)+b(x,y,105,22,dark);
 const wheel=(x,y,w)=>d(x,y,w,dark)+d(x,y,w*.67,steel,5)+part('turn',x,y,many(5,k=>join(x,y,k*72,l(x,y-w*.15,8,w*.3))))+d(x,y,w*.22,Y,4);
 const book=(x,y,w,c)=>b(x,y,w,42,c)+b(x+8,y,w-24,28,P,0,4,4)+l(x+8,y,w-45,4);
 const sun=(x,y)=>part('turn',x,y,many(8,k=>join(x,y,k*45,l(x,y-39,9,23,0,Y)))+d(x,y,62,Y));
 const dial=(x,y)=>d(x,y,44,P,6)+part('swing',x,y,l(x+4,y-6,7,23,32));
 const tile=(x,y,c)=>b(x,y,80,74,c,0,15)+many(4,i=>d(x-18+i%2*36,y-17+Math.floor(i/2)*34,13,I,0));
 return {
  house:()=>b(100,117,129,109,P)+b(125,133,44,74,wood)+b(69,118,36,36,blue)+d(117,138,10,Y,2)+cut(100,50,175,81,R,'50% 1%,100% 86%,98% 99%,2% 99%,0 86%',0,.77),
  clockCard:()=>join(91,104,-7,b(91,99,124,159,P)+b(91,48,121,54,Y)+vent(91,101,3,18,79))+d(138,138,83,M)+part('swing',138,138,l(138,125,8,36)+l(148,145,29,8,37)),
  boot:()=>b(81,87,83,119,wood,0,13)+b(104,135,138,59,wood,0,24)+l(87,111,55,33,0,wood)+b(100,163,152,24,dark,0,7,5)+many(4,i=>l(107,52+i*15,42,7,0,P)),
  board:()=>b(99,99,166,135,wood)+b(99,99,144,114,'#28515b',0,4,5)+vent(82,73,3,17,75,P)+b(136,141,42,15,Y,0,4,3)+l(131,105,14,7,41,M)+l(148,99,28,8,-51,M),
  sign:()=>b(92,105,25,154,wood)+cut(99,60,172,78,Y,'0 20%,66% 20%,66% 0,100% 50%,66% 100%,66% 80%,0 80%',-4)+cut(99,120,164,77,M,'100% 20%,34% 20%,34% 0,0 50%,34% 100%,34% 80%,100% 80%',7),
  shoeprint:()=>many(2,i=>join(62+i*75,94,i?19:-19,o(63+i*74,64+i*19,61,87,steel)+b(62+i*74,131+i*21,51,38,Y,0,13)+vent(63+i*74,52+i*19,3,13,35))),
  bags:()=>b(102,110,147,120,Y,0,21)+b(101,112,140,58,M)+b(99,112,53,43,P)+l(99,114,27,6)+many(2,i=>d(43+i*117,169,25,dark,5))+loop(99,38,53,34,wood),
  wrench:()=>join(95,102,39,b(96,114,36,137,steel)+d(96,165,18,P,5)+cut(96,52,92,87,steel,'3% 29%,28% 0,28% 44%,66% 44%,66% 0%,97% 23%,97% 70%,62% 100%,38% 100%,6% 71%'))+gleam(159,72),
  hardhat:()=>b(99,101,142,117,Y,0,58)+b(99,79,43,91,Y,0,18)+b(101,133,178,38,Y,0,18)+l(101,132,107,9,0,R)+l(54,91,9,33,22,P),
  fire:()=>cut(99,101,153,178,R,'3% 72%,14% 29%,29% 42%,55% 0,74% 42%,88% 26%,99% 73%,79% 96%,51% 100%,19% 93%',0,.87)+part('pulse',99,145,cut(98,132,83,98,Y,'0 64%,28% 30%,36% 54%,66% 0,100% 66%,81% 94%,36% 100%,10% 85%',0,.79)),
  electric:()=>join(114,113,22,grip(131,120,67,86,R)+b(131,76,88,26,steel)+many(2,i=>b(111+i*39,50,16,43,P,0,5,5))+l(131,175,15,34))+part('pulse',61,99,bolt(59,95,85,129)),
  saw:()=>join(97,100,-36,b(58,94,83,94,Y,0,23)+b(53,94,35,46,dark)+b(130,100,111,54,steel,0,5)+many(6,k=>cut(86+17*k,129,23,24,steel,'0 0,100% 0,52% 100%',0,.44)))+gleam(145,55,34),
  lab:()=>b(98,66,50,83,P,0,7)+b(98,35,77,26,blue)+cut(98,129,163,108,P,'35% 0,65% 0,100% 78%,92% 100%,9% 100%,0 79%',0,.86)+cut(98,143,130,60,M,'17% 0,83% 0,100% 83%,95% 100%,3% 100%,0 82%',0,.9)+part('bob',94,113,d(79,142,21,P,4)+d(108,115,17,P,4)+d(97,85,15,M,4)+d(144,31,20,M,4)),
  screws:()=>join(99,89,29,b(104,67,92,68,dark)+grip(104,130,46,99,wood)+b(72,57,72,37,steel)+b(147,57,57,41,steel))+join(93,92,-34,b(91,69,18,119,steel)+grip(91,139,49,81,R)),
  gear:()=>part('turn',100,100,many(6,k=>join(100,100,k*30,b(100,100,35,173,steel,0,6)))+d(100,100,136,steel)+d(100,100,92,Y)+d(100,100,48,dark)),
  steering:()=>d(100,101,166,dark)+d(100,101,131,steel,6)+part('swing',100,101,many(3,i=>join(100,101,i*120,b(100,139,26,69,dark)))+d(100,101,56,Y)+d(100,101,23,R,4)),
  pc:()=>foot(100,174)+b(100,86,174,128,steel,0,17)+b(100,83,143,92,dark)+l(64,73,36,9,36,M)+l(64,93,36,9,-36,M)+part('glint',111,103,l(112,103,43,9,0,Y))+d(157,137,10,R,0),
  lens:()=>join(98,93,-41,b(97,141,37,108,wood)+b(97,135,44,24,Y)+d(97,72,126,steel)+d(97,72,98,blue,6)+l(78,55,40,12,-30,P))+gleam(112,39),
  telescope:()=>l(72,144,14,92,29)+l(135,144,14,92,-31)+d(104,107,39,Y)+join(98,87,-26,b(51,87,64,35,dark)+b(102,87,102,57,steel)+b(141,87,65,75,P)+b(163,87,29,81,dark))+gleam(156,33),
  camera:()=>b(94,57,80,56,dark)+b(42,56,35,28,R)+b(100,109,178,116,Y,0,20)+b(100,121,172,52,dark,0,8,5)+lens(101,109,97)+b(161,78,27,19,P,0,6,4)+gleam(158,58,51),
  clapper:()=>b(100,121,155,113,dark)+vent(91,118,3,16,98,P)+l(143,134,6,48,0,P)+part('swing',29,80,join(30,76,-17,b(101,74,164,37,I)+many(5,i=>b(41+i*29,75,15,26,P,29,2,0))))+d(32,79,16,Y,4),
  book:()=>join(102,100,-4,book(98,146,153,R)+book(107,106,155,M)+book(92,66,149,Y))+b(130,81,20,45,R,7,2,4),
  ledger:()=>join(100,99,-8,b(100,99,128,164,Y)+b(109,99,105,149,P)+many(5,k=>l(42,41+29*k,30,9))+vent(107,58,5,19,70))+join(130,129,32,b(128,117,25,116,R)+cut(128,179,25,28,Y,'0 0,100% 0,50% 100%',0,.51)),
  abacus:()=>b(100,100,169,150,wood)+b(100,100,135,122,P)+many(3,k=>l(100,67+33*k,132,6)+many(4,i=>b(53+21*i+(i>k?37:0),67+33*k,20,29,i<2?R:M,0,10,4))),
  sewing:()=>join(94,110,-12,b(86,112,92,101,R)+vent(86,75,7,12,86,P)+b(86,60,117,28,wood)+b(86,159,117,28,wood))+join(123,94,29,l(124,101,10,151)+o(124,39,20,49,steel,0,5)+l(124,40,5,21))+gleam(157,48,33),
  scissors:()=>part('swing',99,106,join(99,106,26,b(98,78,22,112,steel)+loop(98,152,52,58,R)))+join(99,106,-26,b(98,78,22,112,steel)+loop(98,152,52,58,Y))+d(98,102,23,P,5),
  mail:()=>b(101,105,170,114,P)+l(63,119,94,8,-40)+l(139,119,94,8,40)+cut(101,85,166,75,Y,'0 0,100% 0,50% 100%',0,.85)+d(101,118,44,R,6)+star(101,118,23,22,P,5,.44),
  scales:()=>b(100,99,18,139,Y,0,6,5)+b(100,167,119,24,Y)+part('swing',100,53,l(100,53,154,10)+many(2,k=>l(30+109*k,85,8,72,16)+l(60+109*k,85,8,72,-16)+cut(45+109*k,130,77,38,Y,'0 0,100% 0,83% 78%,50% 100%,17% 78%')))+d(100,49,32,R),
  brush:()=>join(92,97,32,b(93,133,29,122,wood)+b(93,85,75,34,steel)+b(93,51,75,52,Y,0,7)+many(4,i=>l(69+i*16,44,12,32+i%2*16,0,M)))+o(153,144,27,44,M,18),
  palette:()=>o(93,97,157,126,wood,-27)+o(71,129,36,30,I,0,0)+many(5,k=>d([43,72,109,143,123][k],[91,62,54,84,119][k],28,[R,M,P,Y,pink][k],4))+join(138,121,31,b(139,114,20,131,steel,0,6,5)+o(139,49,35,49,M)),
  weather:()=>sun(130,65)+o(75,101,97,68,P)+o(120,98,112,77,P)+l(103,104,101,42,0,P)+part('bob',102,148,many(3,i=>l(58+i*41,151,12,32,28,blue))),
  flower:()=>l(103,123,12,115,-7)+o(128,146,62,31,leaf,-33)+o(74,132,54,32,leaf,30)+part('swing',98,104,many(6,i=>join(97,71,i*60,o(97,42,46,56,pink)))+d(97,71,56,Y)),
  roll:()=>b(100,110,151,110,wood,0,18)+b(100,105,153,25,Y)+b(97,104,36,33,steel)+b(100,55,154,23,wood)+d(39,146,15,I,0)+d(161,146,15,I,0),
  judge:()=>b(83,166,126,29,wood)+part('swing',147,131,join(103,98,31,b(130,101,132,25,wood)+b(70,101,71,101,wood)+b(70,101,29,95,Y)+many(2,k=>b(70,53+96*k,91,25,dark)))),
  broom:()=>join(100,100,30,b(100,62,22,105,wood)+cut(99,135,109,98,Y,'21% 0,79% 0,100% 100%,0 100%')+b(99,108,85,22,R,0,6,5)+many(4,k=>l(75+16*k,162,6,34,8-5*k))),
  hat:()=>b(96,108,124,99,Y,0,22)+b(96,100,131,33,R)+b(99,148,174,35,Y,0,17)+l(96,95,68,6,0,P)+gleam(154,58),
  car:()=>wheel(55,145,51)+wheel(149,145,51)+cut(101,84,144,87,blue,'0 100%,19% 5%,81% 5%,100% 100%')+l(100,80,8,60)+b(100,125,179,57,Y,0,16)+d(163,123,25,P,5)+d(36,123,25,P,5)+vent(99,119,2,13,64),
  cycle:()=>loop(53,127,81,81,steel)+loop(149,127,81,81,steel)+l(124,96,11,101,-28)+l(82,98,10,81,-28)+l(68,94,11,77,20)+l(92,84,68,11,-5)+l(96,105,73,10,-41)+l(65,126,35,10)+l(111,51,38,12)+l(76,60,39,10)+d(95,126,27,R,5),
  dice:()=>join(75,82,-17,tile(72,81,P))+join(129,122,13,tile(128,122,R)+d(128,123,12,I,0))
 };
})();
const inkLeisure=(()=>{
 const {steel,dark,wood,leaf,blue,pink,block:b,oval:o,hub:d,line:l,cut,join,part,loop,lens,bolt,vent,gleam,steam}=inkKit;
 const pawn=(x,y,c)=>b(x,y+22,32,63,c)+d(x,y-12,54,c)+b(x,y+54,62,23,c)+b(x,y+14,43,17,c,0,9,5);
 const button=(x,y,c)=>d(x,y,56,c)+many(4,i=>d(x-8+i%2*16,y-8+Math.floor(i/2)*16,8,I,0));
 const speaker=(x,y,w)=>d(x,y,w,steel)+d(x,y,w*.74,dark,4)+part('pulse',x,y,d(x,y,w*.43,Y,5));
 const dial=(x,y)=>d(x,y,104,P)+many(12,k=>join(x,y,k*30,l(x,y-39,5,k%3?6:11)))+part('swing',x,y,l(x+12,y-8,38,7,-31)+l(x,y-15,7,33)+d(x,y,15,R,4));
 return {
  kite:()=>l(111,143,7,71,-20)+many(3,k=>b(117+k*8,147+15*k,34,14,k%2?P:R,-26,5,4))+part('swing',96,139,cut(97,80,132,142,M,'50% 1%,100% 37%,50% 100%,0 37%',0,.83)+l(97,80,7,120)+l(97,64,111,8)),
  paperBird:()=>cut(99,103,179,146,P,'0 46%,98% 0,70% 100%,40% 66%,23% 60%',0,.85)+cut(108,96,115,117,blue,'0 59%,100% 0,20% 81%,0 100%',0,.65),
  tumbler:()=>o(99,127,116,117,R)+d(99,69,105,Y)+d(99,69,81,P,5)+d(84,69,12,I,0)+d(113,69,12,I,0)+o(99,86,24,12,R,0,0)+many(2,k=>d(46+106*k,125,41,P,5))+star(100,148,48,44,Y,5,.45),
  pot:()=>cut(100,113,139,140,wood,'26% 0,74% 0,70% 23%,99% 54%,81% 100%,19% 100%,1% 54%,30% 23%',0,.85)+o(100,44,97,35,Y)+o(100,44,59,16,dark,0,3)+l(100,123,101,15,0,M)+l(100,144,84,8,0,Y),
  houseTree:()=>many(2,k=>l(65+k*70,97,10,87,k?35:-35)+d(45+k*110,58,62,M)+d(45+k*110,51,20,dark,4)+l(45+k*110,73,27,13))+d(100,137,87,Y)+d(100,127,31,P,6)+l(100,154,46,16),
  alarmClock:()=>l(60,162,20,45,33)+l(140,162,20,45,-33)+part('swing',100,96,o(55,51,78,50,Y,-33)+o(145,51,78,50,Y,33))+d(100,109,135,R)+dial(100,109),
  watch:()=>b(100,100,64,179,wood)+b(156,100,28,30,Y)+d(100,100,120,steel)+dial(100,100),
  guitar:()=>join(99,97,32,o(99,149,106,82,wood)+o(99,105,79,64,wood)+l(99,123,54,23,0,wood)+d(99,125,40,dark)+b(99,69,26,89,Y)+b(99,28,41,38,wood)+l(99,161,53,8)+many(3,k=>l(92+k*7,93,3,128,0,P))),
  record:()=>d(100,100,166,dark)+many(3,k=>d(100,100,141-k*19,'transparent',4))+part('turn',100,100,d(100,100,75,R)+d(100,100,20,P,4)+l(109,79,25,6,25,Y)+l(55,66,8,36,39,P)),
  soundBox:()=>b(100,100,121,172,dark,0,19)+speaker(100,59,61)+speaker(100,132,88),
  headset:()=>loop(100,95,144,135,Y)+many(2,i=>b(31+i*138,120,40,65,Y,0,17)+b(48+i*104,121,39,89,dark,0,17))+l(130,168,67,9,-18)+b(99,176,47,24,M),
  pad:()=>join(98,99,-8,many(2,k=>b(52+96*k,109,72,113,steel,k?-16:16,33))+b(100,85,155,83,steel,0,32)+l(100,95,122,41,0,steel)+l(57,86,49,15)+l(57,86,15,49)+d(132,99,26,R,5)+part('pulse',157,76,d(156,76,26,Y,5))),
  cards:()=>many(3,k=>join(100,152,-22+22*k,b(101,96,98,133,k===1?M:P)+star(101,97,65,68,k?R:I,4,.4,0)+d(72,52,15,k?R:I,0))),
  chess:()=>pawn(57,102,dark)+pawn(139,101,P)+l(138,35,11,45)+l(138,31,42,10)+b(139,64,51,18,Y,0,7,4),
  puzzle:()=>b(101,101,156,156,P)+many(25,i=>b(43+i%5*29,43+Math.floor(i/5)*29,31,31,(i%7===0||i===4||i===16||i===10)?dark:i%5===3?Y:P,0,0,2)),
  bee:()=>part('bob',99,98,o(68,72,64,75,P,-32)+o(124,67,57,79,P,24)+o(99,115,137,94,Y)+l(69,114,15,74)+l(99,114,14,81)+d(139,104,19,I,0)+l(134,126,22,6,-11)),
  fish:()=>part('bob',100,98,cut(148,103,71,103,M,'0 50%,100% 0,100% 100%')+o(82,103,134,91,blue)+d(53,99,33,P,5)+d(48,100,12,I,0)+cut(109,122,51,44,Y,'0 0,100% 50%,0 100%',19,.6))+d(33,42,24,P,5)+d(60,25,16,M,4),
  ball:()=>part('swing',100,98,d(100,100,156,R)+o(100,100,73,145,'transparent',20)+l(99,99,145,9,18)+l(98,98,8,144,20)),
  hatTrick:()=>b(88,121,114,118,dark,0,22)+b(88,102,111,35,R)+o(88,71,150,46,dark)+o(88,69,120,19,I)+part('swing',113,135,join(115,119,29,b(116,83,22,148,I)+b(116,35,21,45,P,0,3,4)))+gleam(151,29),
  yarn:()=>b(92,88,17,178,wood,36)+b(107,88,17,178,wood,-36)+d(100,112,139,pink)+many(4,i=>l(59+i*20,94+i*11,8,96+i%2*14,36))+l(124,96,9,101,-52)+l(134,80,7,77,-52),
  buttons:()=>join(102,104,24,button(64,56,M)+button(130,57,Y)+button(99,132,R)),
  candle:()=>b(100,129,75,103,P,0,17)+l(101,74,7,34)+part('swing',100,72,cut(100,42,56,70,Y,'38% 0,93% 39%,96% 72%,70% 100%,17% 95%,0 60%',0,.71))+l(86,108,14,43,0,Y)+b(100,175,131,22,steel),
  weights:()=>join(97,100,-24,b(100,100,170,24,steel)+many(2,k=>b(57+86*k,100,39,112,dark)+b(31+138*k,100,24,69,Y))),
  stool:()=>many(2,k=>b(55+90*k,127,23,107,wood,k?-8:8))+b(100,138,111,19,wood)+b(100,72,148,42,wood,0,13)+o(100,57,145,54,Y),
  mirror:()=>join(90,99,19,b(97,150,34,72,wood)+o(97,77,118,136,Y)+o(97,77,93,112,blue,0,5)+l(83,63,37,8,-51,P)+l(99,77,41,8,-51,P))+gleam(155,57),
  cushion:()=>join(101,102,9,b(101,101,159,118,P,0,31)+b(100,102,135,93,blue,0,23,5)+many(2,k=>l(45+k*110,100,24,7))),
  balloon:()=>l(104,145,7,76,-14)+part('swing',99,138,o(99,79,106,125,R)+cut(99,140,39,32,Y,'50% 0,100% 100%,0 100%')+l(71,61,11,34,25,P)),
  bathDuck:()=>o(99,132,143,84,Y)+o(78,79,89,87,Y)+o(106,122,76,53,Y,7,0)+o(43,88,58,25,R)+d(65,71,13,I,0)+o(118,129,64,39,'#ee9625',-19,5)+gleam(161,60),
  theatre:()=>many(2,i=>join(68+i*64,100,i?11:-12,b(68+i*64,95+i*15,90,120,i?Y:M,0,39)+many(2,k=>o(49+i*64+k*35,78+i*15,19,13,I,i?13:-12,0))+o(67+i*64,111+i*15,49,36,I,0,0)+l(67+i*64,98+i*42,52,26,0,i?Y:M))),
  trophy:()=>loop(100,83,157,94,Y)+b(100,135,33,57,Y)+b(100,84,110,110,Y,0,44)+b(100,41,128,25,Y)+b(100,164,119,32,wood)+star(100,86,70,69,R,5,.45)+gleam(162,44),
  cuff:()=>many(2,k=>loop(53+k*92,112-k*32,80,90,steel,30)+b(72+k*59,84+24*k,38,32,steel,30)+d(71+k*61,84+24*k,12,I,0))+l(102,97,38,9,20),
  coin:()=>many(4,k=>b(79,152-k*22,120,27,Y,0,8,6))+d(125,77,107,Y)+d(125,77,83,'transparent',5)+star(125,77,60,58,wood,5,.5)+gleam(151,48)
 };
})();
const inkShelter=(()=>{
 const {steel,dark,wood,leaf,blue,pink,block:b,oval:o,hub:d,line:l,cut,join,part,loop,lens,bolt,cross,vent,gleam,steam}=inkKit;
 const mug=(x,y,c)=>loop(x+45,y-12,65,58,P)+b(x,y,108,95,c,0,20)+o(x,y-38,107,32,P)+o(x,y-38,78,13,wood,0,0)+l(x-33,y+4,10,42,0,P);
 const flame=(x,y)=>part('pulse',x,y,cut(x,y,48,66,R,'41% 0,95% 51%,98% 73%,73% 100%,24% 100%,0 66%',0,.69));
 const fill=(x,y,c)=>b(x,y,101,135,c,0,22)+b(x,y-61,112,30,steel)+l(x-31,y,9,65,0,P);
 const wave=(x,y,w,c)=>many(3,k=>o(x+k*w*.66,y-k%2*14,w,37,c,0,5))+l(x+w*.66,y+8,w*2,16,0,c);
 const ticket=(c,r)=>join(100,109,r,b(100,105,107,134,c)+bolt(100,100,66,100,R));
 const dial=()=>d(99,98,118,steel)+part('swing',99,98,many(3,i=>join(99,98,i*60,b(99,98,16,97,R,0,6,4)))+d(99,98,34,Y,5));
 return {
  pipe:()=>b(97,102,142,58,steel)+many(2,k=>b(40+118*k,102,29,87,Y))+d(100,72,65,dark)+part('swing',100,72,l(100,72,48,11,45,R)+l(100,72,48,11,-45,R))+d(100,72,19,P,4)+part('bob',98,164,o(99,158,29,41,blue,0,5)),
  tape:()=>o(87,99,139,127,Y)+b(129,133,106,43,Y,-30,4)+o(79,94,83,83,P)+o(78,93,55,55,dark,0,4)+l(158,112,35,7,58),
  whisper:()=>b(79,81,138,104,P,0,33)+cut(57,135,49,44,P,'0 0,100% 0,10% 100%',0,.62)+vent(66,63,2,17,71)+b(131,128,112,79,M,0,28)+many(3,k=>d(105+k*25,128,12,I,0)),
  pass:()=>loop(99,47,63,76,R)+b(100,111,163,119,P,0,13)+b(100,58,56,24,steel,0,5,5)+b(68,118,67,81,M)+d(68,107,30,dark,5)+o(68,139,47,25,dark,0,4)+vent(132,103,3,14,39)+l(129,147,44,7,0,R),
  memo:()=>join(100,100,6,b(100,107,132,159,Y)+join(99,91,-12,b(97,100,136,154,P)+vent(98,89,4,19,88)+l(73,57,51,9,0,R)))+d(94,35,36,R,6)+d(89,29,10,P,0),
  medal:()=>many(2,k=>b(100+(k?22:-22),70,41,97,k?M:R,k?27:-27))+d(100,126,104,Y)+star(100,125,75,74,I,5,.49)+star(100,125,49,49,P,5,.46)+gleam(151,96),
  gloves:()=>many(2,k=>join(70+k*60,111,k?-22:22,b(55+k*82,101,28,63,Y,k?27:-27)+b(71+k*51,96,65,112,Y,0,29)+b(71+k*51,152,70,34,R))),
  soup:()=>loop(100,115,168,53,Y)+b(100,132,129,91,steel,0,21)+b(100,88,149,25,R)+b(100,68,42,23,Y)+steam(99,39)+l(63,132,12,39,0,P),
  coffee:()=>mug(82,125,Y)+steam(83,46),
  kettle:()=>loop(138,106,82,94,steel)+b(55,105,37,96,R,-42)+o(99,118,119,108,R)+b(100,68,95,24,Y)+d(100,49,26,dark)+steam(37,34)+l(80,113,10,42,20,P),
  grain:()=>o(99,124,141,112,'#d7ad71')+cut(100,56,92,73,wood,'0 0,100% 0,68% 100%,32% 100%')+b(99,75,79,21,R)+l(100,129,7,70)+many(6,k=>o(89+k%2*24,109+Math.floor(k/2)*17,27,15,Y,k%2?-40:40,4)),
  bread:()=>join(97,97,-33,b(97,104,176,99,wood,0,49)+many(4,i=>l(45+i*29,88,11,45,17,P))),
  jar:()=>fill(99,111,leaf)+o(100,117,68,60,P,0,5)+o(100,117,31,45,leaf,32,5),
  sauce:()=>b(99,64,43,72,R)+b(99,113,85,136,R,0,28)+b(99,34,52,29,Y)+b(99,119,85,62,P,0,7,6)+flame(99,117),
  tap:()=>b(100,73,25,63,steel)+b(56,102,83,49,steel)+b(100,103,127,51,steel,0,17)+b(146,118,39,57,steel)+l(146,106,23,29,0,steel)+b(93,39,99,26,R)+d(93,39,34,Y,6)+part('bob',145,161,o(146,167,24,33,blue,0,5)),
  shower:()=>b(44,118,25,130,steel)+b(91,58,115,27,steel)+l(45,69,11,25,0,steel)+o(134,78,106,58,Y)+b(134,96,108,20,steel,0,5,6)+part('bob',130,126,many(3,i=>l(99+i*33,137+10*(i%2),11,43,i*10-10,blue))),
  toilet:()=>b(60,79,60,101,P)+b(80,154,73,53,P)+o(105,119,127,76,P)+b(111,95,134,25,blue)+b(58,36,72,21,P)+l(62,60,24,7),
  soap:()=>join(99,115,-18,b(99,120,145,86,pink,0,28)+o(99,117,74,37,'#ffe0ab',0,5))+part('bob',111,52,d(70,49,41,blue,5)+d(113,64,33,M,5)+d(146,36,43,P,5)),
  paper:()=>b(96,100,122,128,P,0,17)+o(95,50,121,63,P)+o(95,50,56,29,wood,0,6)+b(132,133,66,98,P,6,4,6)+many(4,k=>l(111+k*13,145,8,5)),
  mould:()=>many(3,k=>join([97,62,143][k],118,k===1?-24:k===2?24:0,b([97,62,143][k],125,29,73,P)+o([97,62,143][k],83+k*12,74,67,k?Y:R)+d([89,54,135][k],73+k*12,16,P,3))),
  rat:()=>loop(140,113,73,60,pink)+o(96,117,118,88,steel)+d(60,78,55,steel)+d(60,78,30,pink,4)+o(63,122,85,58,steel,-14)+d(51,115,12,I,0)+d(26,130,19,pink,5)+l(73,154,32,12),
  freezer:()=>b(99,100,119,179,M,0,20)+l(99,78,109,8)+l(63,51,10,27)+l(63,111,10,39)+part('swing',113,125,many(3,k=>join(113,125,k*60,l(113,125,9,60,0,P))))+d(113,125,18,blue,4),
  cooker:()=>b(100,108,147,145,P,0,11)+many(2,i=>b(64+i*73,31,62,20,steel,0,5,5)+d(57+i*86,62,21,R,4))+b(100,120,112,69,dark)+l(101,102,81,8,0,Y)+l(96,131,49,8,-20,P),
  pump:()=>b(80,85,17,100,steel)+b(80,119,54,99,Y)+b(81,166,110,24,dark)+part('bob',81,47,b(81,43,106,27,R))+loop(137,127,54,83,steel)+d(152,103,28,Y,4),
  toolbox:()=>b(100,66,87,68,steel)+b(100,67,48,38,I)+b(99,117,161,110,R)+l(99,112,152,10)+many(2,k=>b(58+83*k,111,29,44,Y,0,7,5))+l(96,83,82,8,0,P),
  bag:()=>loop(98,58,85,79,steel)+b(99,120,158,111,wood,0,20)+many(2,k=>b(50+97*k,120,25,110,Y,0,4,6))+b(98,109,45,37,P,-9,3,5)+l(98,109,22,6,-13),
  carton:()=>b(98,111,138,129,wood)+b(98,87,157,49,Y)+b(100,115,42,115,P,0,4,5)+l(100,131,32,9)+l(100,144,31,7),
  basin:()=>cut(101,120,175,97,blue,'0 0,100% 0,88% 100%,12% 100%',0,.86)+o(101,77,175,79,P)+o(101,81,139,47,M,0,5)+d(68,53,32,P,5)+d(117,31,24,P,5),
  vaultDoor:()=>b(99,100,169,170,dark,0,27)+many(2,k=>b(22,61+76*k,28,47,Y))+dial(),
  seat:()=>b(101,83,108,104,M,0,25)+many(2,i=>b(60+80*i,155,25,55,steel)+b(42+116*i,105,35,65,dark))+b(98,131,134,40,Y),
  ruler:()=>join(99,107,43,b(98,102,62,177,Y,0,6)+many(9,i=>l(80+i%2*5,35+i*17,i%2?25:16,6)))+gleam(157,129),
  ballot:()=>join(102,79,21,b(100,72,89,101,P)+l(86,78,34,12,41)+l(113,67,49,12,-50))+b(100,136,157,85,Y)+b(100,109,173,29,steel)+l(100,109,104,8)+vent(98,142,2,12,66),
  special:()=>ticket(P,-17)+ticket(Y,14)+gleam(161,48),
  phone:()=>join(97,101,9,b(99,99,104,171,dark,0,20)+b(99,94,84,119,M)+d(98,167,13,P,0)+bolt(100,96,54,90,Y))+part('pulse',157,32,many(2,k=>l(159+k*15,39+k*20,24,9,k?-10:-40,Y))),
  target:()=>many(4,i=>d(98,103,157-i*37,i%2?P:R,6))+join(102,100,42,b(102,49,13,106,dark,0,4,4)+b(102,21,34,29,Y,0,4,4)),
  calendar:()=>b(100,109,155,139,P)+b(100,63,155,51,R)+many(2,i=>b(66+i*69,39,21,40,steel))+many(8,k=>b(55+k%4*30,111+27*Math.floor(k/4),20,19,k===5?M:Y,0,4,4)),
  hourglass:()=>b(100,100,112,161,dark)+cut(100,100,96,149,P,'0 0,100% 0,88% 33%,58% 50%,88% 67%,100% 100%,0 100%,12% 67%,42% 50%,12% 33%',0,.85)+cut(100,136,66,53,Y,'50% 0,100% 100%,0 100%')+many(2,k=>b(100,26+147*k,143,25,wood)),
  wave:()=>part('bob',94,109,wave(46,111,80,M)+wave(46,134,80,blue))+d(101,55,25,P,5)+d(57,42,19,blue,4),
  oil:()=>fill(97,107,dark)+b(97,155,113,22,steel)+cut(99,100,61,72,Y,'50% 0,100% 72%,72% 100%,26% 100%,0 76%'),
  solar:()=>d(95,100,116,R)+part('turn',95,100,many(12,i=>join(95,100,i*30,b(95,28,18,28,Y,0,6,4))))+bolt(99,103,62,92,P),
  signal:()=>b(57,114,48,49,Y)+cut(95,115,65,111,P,'0 27%,100% 0,100% 100%,0 71%')+part('pulse',131,110,many(3,i=>l(148,78+37*i,36,10,i*30-30,M))),
  muteBox:()=>b(51,104,43,48,Y)+cut(87,104,59,107,P,'0 27%,100% 0,100% 100%,0 71%')+l(149,99,71,16,45,R)+l(149,99,71,16,-45,R)
 };
})();
/* Public card and prop routing. Registered editor illustrations always win.
   Only the supplied words are inspected, never a hidden or opaque card ID. */
const inkProps=Object.freeze({...inkField,...inkWork,...inkCare,...inkLeisure,...inkShelter});
function inkDrawing(key,x,y,s=1){
 return place(fullArt('prop-'+key,inkProps[key]()),x,y,200,200,s,-4);
}
const inkOccupation=[
 [/театральных кукол/,'tumbler'],[/мотеля/,'house'],[/инкассатор/,'coin'],[/патологоанатом/,'stethoscope'],[/мясник/,'knife'],
 [/цирковых крыс/,'rat'],[/костюмер/,'sewing'],[/канализации/,'pipe'],[/выведению пятен/,'soap'],[/клоун/,'balloon'],
 [/дегустатор крепких напитков/,'flask'],[/дрессировщик/,'paw'],[/колбасного цеха/,'soup'],[/критик фильмов/,'clapper'],
 [/сборщик реквизита/,'roll'],[/писатель/,'book'],[/мастер памятников/,'skill'],[/в театре/,'theatre'],
 [/риелтор/,'house'],[/продавец обуви/,'boot'],[/модель/,'camera'],[/учитель/,'board'],[/сурдопереводчик/,'whisper'],[/стример/,'pad'],
 [/ветеринар/, 'paw'],[/фельдшер|терапевт|хирург|медик|санитар морга/,'stethoscope'],[/фармацевт/,'rxBottle'],
 [/пожарн/,'fire'],[/сварщик/,'welding'],[/водитель/,'steering'],[/автомеханик|механик|мастер по ремонту/,'wrench'],
 [/электрик/,'electric'],[/инженер очистных/,'tap'],[/инженер(?:[ ·]|$)|токарь/,'gear'],[/строител/,'hardhat'],[/столяр/,'saw'],
 [/ученый|биолог|лаборант/,'lab'],[/пекарь/,'bread'],[/повар|пищевого|критик ресторан/,'soup'],[/бариста/,'coffee'],
 [/фермер/,'seeds'],[/садовник/,'plant'],[/флорист/,'flower'],[/рыбак/,'fish'],[/программист/,'pc'],[/студент|библиотекарь/,'book'],
 [/картог|экскурсовод/,'map'],[/переводчик/,'globe'],[/геолог/,'compass'],[/бухгалтер/,'abacus'],[/кассир/,'coin'],
 [/психолог/,'brain'],[/швея|портной/,'sewing'],[/парикмахер/,'scissors'],[/дворник/,'broom'],[/тренер/,'weights'],
 [/фотограф|блогер/,'camera'],[/юрист|адвокат/,'judge'],[/комик|тамада|ведущий|певец|стендап/,'microphone'],
 [/кладовщик|инвентаризатор|реквизитор|оценщик вторсырья/,'roll'],[/актер|гример|сценограф/,'theatre'],[/режиссер/,'clapper'],
 [/фокусник/,'hatTrick'],[/диджей/,'record'],[/художник/,'palette'],[/метеоролог/,'weather'],
 [/котельной/,'thermometer'],[/почтальон/,'mail'],[/детектив/,'lens'],[/охранник/,'torch'],[/ассенизатор/,'plunger'],
 [/дезинфектор|инспектор санитар/,'mask'],[/буфетчик|бармен/,'coffee'],[/корректор|составитель|редактор/,'ledger']
];
const inkHealth=[
 [/полностью здоров/,'clear'],[/зуб/,'tooth'],[/астм/,'inhaler'],[/сниж.*слух|слухо|ушах|гиперакуз/,'hearing'],
 [/очк[иа]|близорук|дальнозор|миопи/,'glasses'],[/зрени|амблиоп|глаз/,'eye'],[/серд|давлен|гипертен|гипертон/,'pulse'],
 [/мигрен|головн.*бол/,'migraine'],[/аллерг|непереносимость/,'allergy'],[/легк[иое]х|трахеит|бронхит/,'lungs'],
 [/анеми|кровотеч|диабет/,'blood'],[/бессон|апноэ|нарушени.*сна/,'sleep'],[/травм|растяжен|перелом|повязк/,'bandage'],
 [/эпилеп|паническ|тревожн/,'brain'],[/терапи|таблет|назначенн.*препарат/,'pills'],[/температур/,'thermometer'],
 [/морская болезнь|укачиван/,'wave']
];
const inkInventory=[
 [/армированного скотч/,'tape'],[/^кукла /,'tumbler'],[/наждачн/,'toolbox'],[/доска и маркер/,'board'],[/рулон.*бумаг/,'paper'],
 [/спальн.*мешок/,'sleepingBag'],[/фонар/,'torch'],[/бинокл/,'binoculars'],[/кистей/,'brush'],[/компас/,'compass'],
 [/радиоприемник/,'receiver'],[/(?:^| )раци[ияю]/,'radio'],[/солнечн.*панел/,'solarPanel'],[/^аккумулят/,'battery'],[/термос/,'thermos'],
 [/верев|шпагат/,'rope'],[/канистр/,'can'],[/насос/,'pump'],[/топор/,'axe'],[/спичк/,'matches'],[/^нож/,'knife'],[/фляг/,'flask'],
 [/гаечных|отверток|пассатиж/,'toolbox'],[/паяльник/,'electric'],[/книг/,'book'],[/атлас|карта мест/,'map'],[/будильник/,'alarmClock'],
 [/семена/,'seeds'],[/риса|гороха|дрожжей|специй|сухарик/,'grain'],[/иголок|швейн/,'sewing'],[/кофе|кружек|стаканчик/,'coffee'],
 [/упаков.*огурц|банок/,'jar'],[/посуд|мясорубк|кухонных форм/,'soup'],[/кухонные весы/,'body'],[/колонк/,'soundBox'],
 [/термометр/,'thermometer'],[/туалетн.*бумаг/,'paper'],[/мыла|мыло/,'soap'],[/ткани|одеял|мешковин|коврик/,'blanket'],
 [/лейк/,'watering'],[/пластинк/,'record'],[/театральн|карнавал/,'theatre'],[/игральн/,'cards'],[/головолом/,'puzzle'],
 [/гитар/,'guitar'],[/зеркал/,'mirror'],[/мелков/,'palette'],[/табурет/,'stool'],[/складной таз/,'basin'],[/пуговиц/,'buttons'],
 [/тетрад|блокнот|бумаги|документ/,'ledger'],[/холодильн/,'bag'],[/контейнер|коробк|ящик|упаковок бумаг/,'carton'],[/резиновая утка/,'bathDuck'],
 [/наручник/,'cuff'],[/копилк/,'coin'],[/соус/,'sauce'],[/чемодан/,'bag'],[/зубных протез/,'tooth'],[/деда мороза/,'snow'],
 [/аптечн|анализов/,'prop-med'],[/перчаток/,'gloves']
];
const inkLeisureWords=[
 [/первую помощ|аптечк|санитаром/,'prop-med'],[/повязк/,'bandage'],[/пазл|квесте/,'puzzle'],[/кровь/,'blood'],
 [/сигналы для связи|(?:^| )раци[юя]|радиосвяз/,'radio'],[/карту местности|заблудил|схему маршрут/,'map'],[/обратный путь|знакомой улице/,'compass'],
 [/сигнал.*фонар/,'torch'],[/указател/,'sign'],[/проводов/,'electric'],[/аналогов.*час/,'watch'],[/коробк|упаковывает|упаковку/,'carton'],
 [/продукт.*хранени|признаки порчи/,'jar'],[/план.*помещ|план.*местнос/,'map'],[/печет хлеб|выпечка хлеб/,'bread'],
 [/блюд|кафе/,'soup'],[/стулья|мебель/,'stool'],[/одежд|швы|молнию на/,'sewing'],[/картон|вырезает/,'scissors'],
 [/запас[ыо]|расходник|учет вещей/,'roll'],[/часы|сменами|график дежур/,'clockCard'],[/поездк.*налегке/,'pack'],[/глухому|слышит|на слух/,'hearing'],
 [/переговор|собеседник|уладить|разговар|бытовые споры|молчани/,'whisper'],[/стирал|выводить стойкие/,'soap'],[/мелоди/,'headset'],
 [/табличк|обучает|объясняет правила/,'board'],[/суммы|устному счету/,'abacus'],[/рассортировать мелк|сортирует мелк/,'screws'],
 [/сводк|письма|сообщени|жалобу/,'mail'],[/список|договор|инструкци[юи]|книгу расход/,'ledger'],[/выиграл конкурс|победил в конкурсе/,'trophy'],
 [/ночью|не спал|ночные смены/,'sleep'],[/праздник|корпоративе/,'balloon'],[/съемк/,'clapper'],[/горячей лини/,'headset'],
 [/резьба по дерев/,'knife'],[/воздушных зме/,'kite'],[/оригами/,'paperBird'],[/йога/,'cushion'],[/из глины/,'pot'],
 [/генеалоги/,'houseTree'],[/игрушек/,'tumbler'],[/коллекционирование марок/,'mail'],[/коллекционирование (?!марок)/,'roll'],[/моделей|гравировк/,'screws'],[/гербар/,'plant'],
 [/видеоигр|игровых автомат/,'pad'],[/фокус.*карт|покер/,'cards'],[/настольн.*игр|настольн.*головолом/,'dice'],[/шахмат/,'chess'],
 [/кроссворд|викторин/,'puzzle'],[/велосипед|велоспорт/,'cycle'],[/фотограф/,'camera'],[/гитар/,'guitar'],[/караоке|пение|стендап/,'microphone'],
 [/астроном/,'telescope'],[/рыбал|рыболов|аквариум/,'fish'],[/плавани/,'wave'],
 [/вязание|вяжет|плетени/,'yarn'],[/вышив|рукодел|зашив|ниток|швейн|шов/,'sewing'],[/ремонт электрон|электриче/,'electric'],
 [/театр|спектакл|пантомим/,'theatre'],[/садовод|рассад|растени|зелень|теплиц/,'plant'],[/пчел/,'bee'],
 [/собак/,'paw'],[/путеводител|схему маршрут/,'map'],[/туризм|лагере|похода/,'tent'],[/прогулк|путешеств/,'pack'],[/ориентирован/,'compass'],
 [/танц|музыкальн/,'record'],[/каллиграфи|открыток|записок|дневник|журнал|завещани/,'ledger'],[/полк[ауи]|реставрация мебели/,'saw'],
 [/рисован|живопис/,'palette'],[/кулинар|столово|ужин|кухн/,'soup'],[/хранени.*продукт|варень/,'jar'],[/пивовар/,'coffee'],
 [/история|реставрация книг|сказок|чтение/,'book'],[/психологи/,'brain'],[/изучение языков/,'globe'],[/наблюдение за птицами/,'binoculars'],
 [/будильник/,'alarmClock'],[/часов/,'watch'],[/свечей/,'candle'],[/скакалк|узлы/,'rope'],[/погоды|метеоролог/,'weather'],[/соуса/,'sauce'],
 [/зубов/,'tooth'],[/наручник/,'cuff'],[/первой помощи/,'prop-med'],[/бюджет|расходов|деньг/,'coin'],[/выступал|выступление/,'microphone'],
 [/паводк|затоплен/,'wave'],[/переезд|переезж/,'bag'],[/голосован/,'ballot'],[/телефон/,'phone'],[/спорт|мяча/,'ball'],[/автомобил/,'car'],
 [/термометр/,'thermometer'],[/ножниц/,'scissors'],[/заклинивший кран/,'tap'],[/конденсат|техническую воду/,'drops'],[/фильтра для воды/,'room-tank'],
 [/пуговиц/,'buttons'],[/схему дежурств|расписани/,'calendar'],[/заряд|батаре/,'battery'],[/измеря.*детал/,'ruler'],[/радиолюбит/,'radio']
];
const inkFears=[
 [/пауков/,'spider-fear'],[/мышей|крыс/,'rat'],[/крови/,'blood'],[/глубокой воды|плавани/,'wave'],[/пчел/,'bee'],
 [/собак/,'paw'],[/зеркал/,'mirror'],[/стоматолог/,'tooth'],[/сирен/,'alarm'],[/грозы/,'weather'],[/шариков/,'balloon'],[/повязк/,'bandage']
];
function approvedCardSubject(card){
 const base=approvedCardKind(card);
 if(card.illustration||!['skill','phobia','dossier'].includes(base))return base;
 const id=card.categoryId||card.category, value=String(card.text||'').trim().toLowerCase().replace(/ё/g,'е');
 if(!value)return base;
 const list=id==='profession'?inkOccupation:id==='health'?inkHealth:id==='inventory'?inkInventory:id==='phobia'?inkFears:
   ['fact','skill','hobby'].includes(id)?inkLeisureWords:null;
 const found=list?.find(([regex])=>regex.test(value));
 if(found)return found[1];
 // A medical record, a bag and a notebook are category marks, never an
 // invented symptom or item. Custom or empty fields retain the neutral dossier.
 if(id==='health')return 'chart';
 if(id==='inventory')return 'bags';
 if(id==='hobby')return 'medal';
 if(id==='profession'&&value.includes('стаж'))return 'pass';
 if(id==='fact'&&value.length>19&&!/^(?:неизвестн|нет сведений)/.test(value))return 'memo';
 return base;
}

/* Legacy UI keys are translated once. The same silhouette works in room
   reports, the phone controller and the TV close-up. */
const inkGlyphs=Object.freeze({
 ...Object.fromEntries(['toilet','shower','cooker','prop-bunk','fan','generator','plant','lock','prop-med','rat','mould','pipe','toolbox','mask','pc','fire','freezer','kettle','pump','blanket','seeds','receiver','battery','flask','map','torch'].map((k,i)=>['r'+String(i+1).padStart(2,'0'),k])),
 ...Object.fromEntries(['axe','torch','radio','binoculars','compass','matches','sleepingBag','knife','prop-food','can','flask','seeds','chart','map','rope','battery'].map((k,i)=>['b'+String(i+1).padStart(2,'0'),k])),
 ...Object.fromEntries(['pulse','inhaler','glasses','migraine','bandage','thermometer','allergy','tooth','bandage','pills','eye','hearing','spider-fear','vaultDoor','sleep','blood'].map((k,i)=>['h'+String(i+1).padStart(2,'0'),k])),
 ...Object.fromEntries(['prop-med','wrench','welding','plant','soup','electric','rxBottle','radio','book','hardhat','fire','lab','compass','steering','brain','mask'].map((k,i)=>['p'+String(i+1).padStart(2,'0'),k])),
 cat05: 'weather',cat04:'wave',cat16:'plant',cat12:'solar',cat15:'oil',
 sys01:'signal',sys02:'muteBox',sys05:'book',sys10:'lock',sys04:'phone',
 prop04:'memo',prop07:'target',prop09:'target',badge07:'special',badge10:'scales',badge11:'map',badge12:'trophy',
 w01:'ballot',c07:'special',c08:'seat',c11:'prop-food',c12:'calendar',c13:'ruler',c14:'vaultDoor',c16:'alarm',
 stamp06:'wrench',bulb_off:'wait'
});
function inkGlyph(raw){
 const key=Object.hasOwn(inkGlyphs,raw)?inkGlyphs[raw]:raw;
 if(Object.hasOwn(inkProps,key))return {key,html:inkDrawing(key,100,100,.95)};
 if(key==='generator')return {key,html:place(approvedStoryGenerator(),100,100,250,156,.78)};
 if(raw!==key&&approvedStaticCardKinds.has(key))return {key,html:approvedOriginalCardProp(key,100,100,.71)};
 return null;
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
  let draw,kind;
  const rxMatch=/^rx(\d{2})$/.exec(k);
  const glyph=inkGlyph(k);
  if(glyph){draw=glyph.html;kind=glyph.key}
  else if(rxMatch&&Number(rxMatch[1])>=1&&Number(rxMatch[1])<=14){
    draw=approvedReactionInk(Number(rxMatch[1])-1);kind='reaction';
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
  else if(/^(?:sys14|bulb_red)$/.test(k)){draw=cross();kind='cross'}
  else if(k==='bulb_green'){draw=ready();kind='ready'}
  else if(/^cat\d+$/.test(k)||k==='alarm_siren_red_caged'){draw=place(alarm(),100,117,84,66,1.8);kind='alarm'}
  else if(k==='sys06'){draw=many(2,k=>disc(66+k*72,69,67,67,k?M:Y,bk)+center(66+k*72,132,88,68,bg(k?M:Y)+bk+'border-radius:36px 36px 9px 9px;'));kind='people'}
  else if(k==='sys08'){draw=many(3,j=>center(100,54+j*47,147,16,bg(P)+bk)+disc(65+j%2*72,54+j*47,42,42,Y,bk));kind='settings'}
  else {draw=dossier();kind='dossier'}
  return '<span class="approved-icon-drawing" aria-hidden="true" data-css-icon="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':'')+'style="display:block;position:relative;width:200px;height:200px;isolation:isolate;">'+draw+'</span>';
}

/* Separate silhouettes remain readable at 40px on the controller. An emoji is
   only the wire key. Neither the device emoji font nor an image atlas is used. */
function approvedReactionInk(id){
 const bar=(x,y,w,h,t,r=0,b=0)=>center(x,y,w,h,bg(t)+rot(r)+'border-radius:'+Math.min(w,h)/2+'px;'+(b?'border:'+b+'px solid var(--i);':''));
 const eyes=(panic=false)=>many(2,k=>disc(68+63*k,84,54,panic?68:55,P,bk,disc(22,22,panic?13:19,panic?17:24,I)));
 const face=(c,inside)=>disc(100,103,166,166,c,'border:10px solid var(--i);box-shadow:0 6px var(--i),inset -6px -9px #48172433;',inside);
 const gem=(x,y,s)=>star(x,y,s,s,Y,4,.34,-4);
 const word=(v,col)=>star(100,100,196,184,I,11,.73)+star(100,100,171,159,col,11,.73)+txt(v,101,93,126,P,-5,'',0,160);
 const palm=(x,y,t,r)=>center(x,y,104,151,rot(r),many(3,k=>bar(25+k*25,58+(k%2?0:12),37,98,t,0,8))+disc(52,106,98,87,t,'border:9px solid var(--i)')+bar(90,95,36,71,t,25,8)+bar(53,92,68,31,t));
 const mouth=()=>diskMouth(100,134,69,46);
 function diskMouth(x,y,w,h){return disc(x,y,w,h,I,'overflow:hidden;',disc(w*.52,h*.97,w*.7,h*.77,R))}
 switch(id){
  case 0:return palm(126,104,Y,-4)+palm(70,116,P,-41)+gem(165,36,60);
  case 1:return center(99,99,150,159,rot(12),box(101,6,47,94,bg(P)+bk+'border-radius:8px;')+bar(75,109,42,105,R,-12,9)+many(3,j=>bar(54,27+j*28,111,42,R,0,8))+box(62,23,30,70,bg(R)));
  case 2:return word('?',M);
  case 3:return word('!',R);
  case 4:return face('#85c9f8','')+eyes(true)+diskMouth(100,145,54,49)+many(2,k=>bar(31+139*k,137,44,79,P,k?17:-17,8));
  case 5:return face(Y,'')+many(2,k=>bar(68+63*k,81,48,13,I,k?-23:23)+bar(68+63*k,96,48,13,I,k?23:-23)+disc(31+137*k,107,34,48,'#70ddff',bk+rot(k?-42:42)))+diskMouth(100,139,92,48);
  case 6:return [I,R,Y].map((c,k)=>center(100,96+k*k*10,[167,135,80][k],[185,153,83][k],bg(c)+'clip-path:polygon(51% 0,74% 40%,89% 19%,100% 72%,81% 94%,50% 100%,15% 92%,0 66%,12% 31%,29% 44%)')).join('');
  case 7:return box(52,109,96,73,bg(P)+bk+'border-radius:16px;')+disc(100,82,163,136,P,'border:10px solid var(--i);')+many(2,k=>disc(67+66*k,93,52,49,I))+many(2,k=>bar(85+30*k,161,10,38,I))+bar(100,125,14,20,I);
  case 8:return [I,'#ff4767'].map((c,j)=>center(100,102,192-26*j,166-25*j,bg(c)+rot(-7)+'clip-path:polygon(50% 100%,6% 52%,0 29%,7% 9%,25% 0,40% 4%,50% 16%,61% 4%,76% 0,94% 10%,100% 34%,91% 56%)')).join('')+bar(51,63,35,13,P,-38);
  case 9:return bar(100,155,65,57,'#68667a',0,9)+disc(100,86,118,123,Y,'border:9px solid var(--i);')+many(2,k=>bar(88+k*24,109,10,63,I,k?19:-19))+many(5,j=>center(100,86,0,0,rot((j-2)*56),bar(0,-77,14,28,P)));
  case 10:return face(Y,'')+eyes()+bar(67,51,60,15,I,16)+bar(131,44,60,15,I,-21)+bar(104,136,68,17,I,-12);
  case 11:return disc(100,83,182,133,P,'border:10px solid var(--i)')+box(30,124,75,64,bg(P)+'clip-path:polygon(24% 0,100% 0,0 100%)')+many(3,k=>disc(62+38*k,83,25,28,I));
  case 12:return many(2,k=>disc(28+144*k,90,54,96,R,bk))+face(P,'')+eyes()+bar(100,142,58,18,R)+disc(100,112,62,54,R,bk,disc(17,11,15,12,P));
  case 13:return face('#b4da67','')+many(2,k=>bar(69+62*k,77,47,15,I,k?18:-18))+mouth()+many(3,j=>bar(78+j*23,154,32,55+(j%2)*18,'#8dcc45',0,6));
  default:return '';
 }

}

/*
 * The editor catalogue keeps its stable illustration IDs. Additional native
 * subject drawings are selected at presentation time in ink-routes.js.
 * An unillustrated card gets a neutral dossier, never a misleading unique prop.
 * Shared identifier means shared artwork; the actual text and card ID are untouched.
 */
const approvedStaticCardKinds=new Set([
 'alarm','arrow','biology-f','biology-m','body','card-back','clock','cross','dispatcher','dossier','fan','height-tape','lock','microphone',
 'mute','personality','phobia','plunger','prop-bunk','prop-food','prop-med','reaction','ready','room-plants','room-power','room-radio',
 'room-seed-store','room-service','room-store','room-tank','room-terrarium','skill','sound','spider-fear','spray','star','unlock','valve','wait','welding'
]);
function approvedCardKind(card={}){
  const value=String(card.text||'').trim().toLowerCase().replace(/ё/g,'е');
  const category=String(card.categoryId||card.category||card.id?.split(':').at(-1)?.split('-')[0]||'');
  if(category!=='biology'&&approvedStaticCardKinds.has(card.illustration)&&!['biology-m','biology-f'].includes(card.illustration))return card.illustration;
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
  if(Object.hasOwn(inkProps,kind))return inkDrawing(kind,x,y,1.24*s);
  switch(kind){
    case 'alarm':return place(alarm(),x,y,84,66,2.1*s);
    case 'dispatcher':return dj(x,y,.47*s,0,'',0,false);
    case 'fan':return box(x,y,0,0,'',fan(.55*s));
    case 'valve':return valve(x,y,.61*s);
    case 'spray':return spray(x,y,.48*s);
    case 'card-back':return place(cardBack(),x,y,360,480,.46*s);
    case 'prop-bunk':return deco(x,y,.57*s,'bunk');
    case 'room-plants':case 'room-power':case 'room-radio':case 'room-seed-store':
    case 'room-service':case 'room-store':case 'room-tank':case 'room-terrarium':{
      const names={'room-plants':'теплица','room-power':'электрощит','room-radio':'радиорубка','room-seed-store':'банк семян','room-service':'вентиляция','room-store':'склад','room-tank':'резервуар','room-terrarium':'террариум'};
      return place(approvedStoryRoomArt({id:kind,title:names[kind],status:'available'}),x,y,250,156,.85*s);
    }
    case 'arrow':case 'clock':case 'cross':case 'lock':case 'microphone':case 'mute':
    case 'reaction':case 'ready':case 'sound':case 'star':case 'unlock':case 'wait':
      return place(approvedIconDrawing(kind==='reaction'?'rx01':kind==='star'?'host':kind),x,y,200,200,s);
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
  const kind=approvedCardSubject(card);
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
      (p.online===false?tag('×',x+78*scale,y+22*scale,compact?23:31,R,4,.65,compact?34:48):
      p.ready!=null?check(x+78*scale,y+24*scale,scale*.88,!!p.ready,.45+i*.07):'');
  };
  const group=(list,lobby=true)=>{
    const len=list.length, cols=Math.ceil(len/Math.max(1,Math.ceil(len/8))), rows=Math.ceil(len/8), spacing=Math.min(282,1400/Math.max(1,cols));
    const scale=rows>1?.54:Math.min(1.16,spacing/230);
    return list.map((p,i)=>{
      const row=Math.floor(i/cols), count=Math.min(cols,len-row*cols), x=800+(i%cols-(count-1)/2)*spacing;
      const y=rows>1?(lobby?651:545)+row*137:lobby?710:640;
      return actor(p,i,x,y+(i%2?4:-3),scale,rows>1)+(!lobby&&rows===1?folder(x+72*scale,y+6,.24*scale,12,'woosh',.5+i*.1):'');
    }).join('');
  };
  if(phase==='lobby'){
    const ready=roster.filter(p=>p.ready&&p.online!==false).length, launch=n>=4&&ready===n;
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
      tag('Прибыли  '+n+' / 16',654,569,37,Y,1,.75,339)+lampRack(1000,571,314,ready,n,launch)+
      tag(launch?'Все готовы!':'Готовы  '+ready+' / '+n,1320,565,34,launch?M:P,3,.8,265,launch?'approved-lock-label':'in')+
      (n?group(roster):copy('Подключитесь с телефона. Для старта нужно минимум четыре игрока.',800,730,1250,98,40,'','fade',.3));
  }
  if(phase==='rules'){
    const g=ctx.rules||v.rulesGuide||{},page=Math.max(1,Number(g.page||v.rulesGuide?.page)||1),total=v.rulesGuide?.total||4;
    const i=page-1, title=g.title||'',lead=g.lead||'',items=g.items||[];
    const capacity=v.capacity??Math.floor(n/2);
    const art=({survival:()=>txt(text(capacity),1082,415,291,Y,-8,'land',.2)+txt('из',1240,472,78,P,-9,'in',.36)+txt(text(n),1395,392,238,P,7,'land',.36),
      cards:()=>many(3,k=>place(cardBack(),1136+k*84,433-k*21,360,496,.78,-21+20*k,'woosh',.13*k)),
      shelter:()=>vault(1219,397,.76,true)+folder(1102,585,.55,-9,'woosh',.42)+tag('Схема меняется',1270,668,30,Y,-4,.56,410),
      discussion:()=>n?head(0,1219,397,1.91,7)+mic(1092,547,1,-17):mic(1219,397,1.4,-17),
      vote:()=>n>1?box(994,196,482,450,'',many(2,k=>head(k,118+k*236,233,1.19,k?6:-4,'up',.17+k*.14)+check(192+k*236,277,.8,k===1,.3))+
        tag(config.anonymousVote===false?'Открыто':'Тайно',233,400,34,Y,-4,.71)):folder(1219,397,1.8)
    })[g.key]||(()=>folder(1219,397,1.8));
    return room('green')+tag('Как играть   '+page+' / '+total,332,184,39,Y,-5,.08,374)+
      approvedHeadline(title,510,308,889,153,95,P,-4,'zip',.12)+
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
      approvedHeadline('Бункер'+(id?' № '+id:''),458,305,842,161,118,P,-4,'zip',.46)+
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
    // The public discovery can be a whole inventory. Only its room name is a title.
    const [sector,...inventory]=discovery.split(/\s+[—–-]\s+/u);
    const title=sector||'Новый раунд';
    const items=inventory.join(' — ');
    const detail=[items,desc].filter((a,i,r)=>a&&r.indexOf(a)===i).join(' · ');
    const artKey=approvedStoryRoomKind({id:'',title});
    const prop=artKey==='dossier'||artKey==='living'?obj:
      place(approvedStoryRoomArt({id:'',title,status:'available'}),1228,424,250,155,2.14,-6,'woosh',.27);
    const lines=detail.length>140?5:4;
    const descFont=Math.max(23,Math.min(41,Math.floor(166/lines),Math.floor(807*lines/(Math.max(1,detail.length)*.60))));
    return room(['blue','green','red','blue','gold'][(r-1)%5])+star(1203,431,680,654,'#110f1b9c',12,.76,-9,'in',.33)+
      tag('Раунд '+pad(r)+' / '+pad(v.rounds||5),344,205,45,Y,-6,.29,372,'land')+
      approvedHeadline(title,487,detail?342:410,852,176,112,P,-4,'zip',.31)+
      (detail?copy(text(detail),487,541,823,203,descFont,rot(-2)+'text-wrap:balance;overflow-wrap:anywhere;line-height:1.16;','fade',.62):'')+prop+
      tag(v.hasVote?'На поверхность: '+scheduled:'Без изгнания',472,696,39,v.hasVote?R:M,-4,.77,470,'punch')+
      copy(r===1?'Откройте профессию на телефоне':'Откройте ещё одну закрытую карту',800,826,1220,49,35,'','fade',1.18);
  }
  return null;
}

/* Approved stage compositions, driven exclusively by the public game view. */
function approvedTurnNotice(v){
  const f=v.speakerStage==='speaking'&&v.floor;
  if(f)return box(41,14,668,153,'',
    tag((f.locked?'Вопрос принят':'Вопрос из зала')+' · ×'+Number(f.support),325,25,26,f.locked?Y:M,-2,0,350,'')+
    copy(esc(f.text),333,99,648,96,34,'color:#ffefca;font-family:approved-body;line-height:1.13;text-wrap:balance;',''),
    'approved-air-question'+(f.locked?' is-locked':''),'data-question="'+Number(f.id)+'"');
  const text=v.speakerStage==='choose'?(v.round===1?'Открой профессию на телефоне':'Открой одну карту на телефоне'):
    v.speakerStage==='announcing'?'Дежурный у микрофона':
    v.lastRevealed?.playerId===v.activeId&&v.lastRevealed.card?.revealed?
      'Задайте вопрос или отправьте реакцию с телефона':'Объясни, чем пригодишься';
  return copy(text,372,90,660,125,33,'color:#ffebc4;','fade',.18);
}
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
    const custom=approvedCustomCard(card,260,220);const kind=custom?"authored":approvedCardSubject(card);
    // Exact original card layout for short titles. Long values get a deliberate
    // lower text area, not clipped or shrunken to the point of illegibility.
    const short=value.length<=13&&approvedTypeSize(value,338,78,54,1,1)>=32;
    return fullArt('card-face',all('',bk+bg(P)+'border-radius:24px;box-shadow:8px 11px var(--i);','shade'))+
      star(180,short?198:172,short?311:285,short?280:238,Y,13,.72,5)+
      div('full',custom?center(180,short?190:166,260,220,'',custom):approvedOriginalCardProp(kind,180,short?190:166,short?1:.79),'',
        'data-css-drawing="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':''))+
      tag(label(title),180,51,size(title,28,17,300),I,1,0,Math.min(320,Math.max(216,title.length*18+28)),'')+
      box(5,short?350:284,350,45,'','','haz')+
      (short?approvedHeadline(value,180,399,348,85,54,P,-5,'',0,1):
        copy(label(value),180,405,317,147,approvedTypeSize(value,310,145,39,6,16,true),'font-family:approved-head;color:var(--i);text-transform:uppercase;overflow-wrap:anywhere;text-wrap:balance;line-height:1.05;',''));
  }
  function footer(order,active){
    const shown=order.slice(0,16), step=Math.min(125,790/Math.max(1,shown.length));
    const pos=shown.indexOf(active);
    return box(0,704,1600,200,bg('#11101bdd')+'border-top:6px solid var(--i);',
      all(approvedTurnNotice(v),'','approved-turn-notice')+
      shown.map((id,i)=>h(id,785+step*(i+.5),86,Math.min(.62,step/188)*(id===active?1.09:.94),i%2?7:-7,
        'in approved-queue-seat'+(id===active?' is-current':''),.19+i*.024,'mini')).join('')+
      (pos<0?'':box(785+step*.14,149,step*.72,9,bg(Y)+'transform:translateX('+pos*step+'px);','','approved-queue-cursor')),
      'approved-turn-footer','data-queue="'+label(JSON.stringify([v.gameId,v.round,shown]))+'"');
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
    if(approvedIsNewSpecial(e))return approvedSpecialCompact(v,ctx,e,x,y,w);
    const kind=e.effectKind, known=Object.hasOwn(powerVisual,kind), title=String(e.title||'Спецкарта');
    return (known?abilityEmblem(kind,x-w*.44,y,.24,true):'')+
      tag('Спецкарта · '+label(title),x+(known?28:0),y,size(title,24,16,w-65),M,-2,0,w-(known?58:0),'');
  }
  if(ability&&!['reveal','defense','vote','runoff'].includes(v.phase)){
    if(approvedIsNewSpecial(ability))return approvedSpecialResult(v,ctx,ability);
    const actor=ability.playerId,title=String(ability.title||'Спецкарта'),kind=ability.effectKind,
      spec=Object.hasOwn(powerVisual,kind)?powerVisual[kind]:null,
      privacy=kind==='peek'||kind==='reserve';
    const footerText=privacy?'Сведения доступны только тому, кто сыграл карту':'Карты и условия игры обновлены';
    return room('red')+all('','background:#0b0a15e3;','fade')+star(789,457,1488,888,'#ed4826',16,.66,-5,'punch',.24)+star(797,452,1364,816,'#171423',16,.67,-5,'punch',.32)+
      h(actor,434,456,1.76,-12,'woosh',.27)+n(actor,435,613,48,3,.56,P,310)+tag('Спецкарта',864,234,44,M,-5,.35,320,'land')+
      approvedHeadline(title,990,366,820,171,83,Y,-5,'punch',.52)+
      (spec?div('full approved-ability-emblem',abilityEmblem(kind,754,574,.96)+tag(spec.lead,754,710,size(spec.lead,24,18,245),spec.color,3,.8,245,'in'),'','data-effect-kind="'+label(kind)+'"'): '')+
      copy(abilityCaption(ability),spec?1150:994,605,spec?570:810,282,Math.max(21,Math.min(37,Math.floor(2920/Math.max(1,abilityCaption(ability).length)))),'overflow-wrap:anywhere;','fade',.76)+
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
        disc(447,567,540,95,'#17202a99')+h(id,427,375,2.08,-5,choose?'up':'',.19)+n(id,425,583,57,3,choose?.5:0,Y,460,choose?'punch':'');
      // The reverse already exists during selection. The server alone can
      // supply a face. Both the announced and silent path use the same hinge.
      const panel=blank?folder(180,249,.95):all(
        all(cardBack(),'','approved-card-back')+(card?all(cardFace(card),'','approved-card-front'):''),
        '','approved-card-hinge'+(card?' is-open':''));
      const mid=place(all(panel,choose?anim('wig 1.87s ease-in-out infinite'):''),1045,440,360,496,.96,8,choose?'woosh':'',.27);
      const beat=choose?dj(1399,583,.66,-15,'zip right',.65,false)+hand('Ну, смелее!',1369,384,52,5,.88,356):
        read?dj(1381,600,.73,-11,'up',.76):mic(738,427,.83,19,true);
      const key=label(JSON.stringify([v.gameId,v.round,id]));
      return room('blue')+div('full approved-turn',hero+top+mid+all(beat)+
        '<div id="emoji" class="scene-reactions" role="status" aria-label="Реакции игроков"></div>',
        '','data-turn="'+key+'" data-step="'+label(v.speakerStage)+'"')+
        footer(order,id)+
        (ability?abilityCompact(ability,800,683,650):'');
    }
    case 'discussion':{
      const list=ps.filter(p=>p.alive||(v.campVotes&&v.hasVote)), dense=list.length>8;
      return room('green')+tag('Раунд '+String(v.round).padStart(2,'0')+' / '+(v.hasVote?'голосование':'без изгнания'),800,72,35,Y,-3,.12,620)+
        txt(v.hasVote?'Кого оставим?':'Обсудите карты',800,dense?169:202,dense?91:110,P,-3,'zip',.12)+
        grid(list,dense?298:386,248).map(({p,x,y,scale,step},i)=>{
          const cards=publicCards(p), current=new Set((v.roundCards||[]).filter(x=>x.playerId===p.id).map(x=>x.card?.id)), profession=cards.find(c=>c.categoryId==='profession'), latest=cards.filter(c=>current.has(c.id)).at(-1)||cards.at(-1);
          const shown=[...(list.length<=6&&profession&&latest?.id!==profession.id?[profession]:[]),...(latest?[latest]:[])];
          const other=cards.length-shown.length, w=step*.91, s=dense?.62:scale, plate=y+72*s;
          const rows=shown.length>1?2:1, rowH=dense?79:rows===1?111:91;
          const paperH=rowH*rows+(dense?49:55), dir=i%2?1:-1;
          const content=shown.map((c,k)=>{
            const value=String(c.text||''), f=approvedTypeSize(value,w-42,rowH-4,dense?22:rows===1?32:27,4,dense?16:18,true);
            return center((w-10)/2,35+rowH*(k+.5),w-24,rowH,
              'color:var(--i);font-family:approved-head;font-size:'+f+'px;line-height:1.04;',
              '<span class="approved-dossier-text" title="'+label(value)+'">'+label(value)+'</span>',
              'approved-open text','data-card="'+label(c.id)+'" data-current="'+current.has(c.id)+'" data-title="'+label(c.title)+'"');
          }).join('')||copy('Пока нет карт',w/2,32+rowH*.5,w-22,rowH,dense?18:24,'color:var(--i);','');
          const body=center(x,plate+paperH*.5-5,w,paperH,rot(dir*2)+bg(P)+'border:5px solid var(--i);'+sh+dly(.1+i*.016),
            content+(other?tag('+'+other,w-32,paperH+2,dense?17:20,I,-3,0,dense?43:48,''):''),'up shade')+
            h(p.id,x,y,s,dir*5,'up',.18+i*.016)+n(p.id,x,plate,dense?23:31,-dir*2,.31+i*.015,Y,w-6)+
            compactStatus(p,x+step*.31,y+8*s,.8*s,p.ready?'ready':'pending');
          return div('full approved-dossier',body,'','data-player="'+label(p.id)+'" data-more="'+other+'"');
        }).join('')+
        hand(v.hasVote&&alive.length<ps.length?'Лагерь, кто вылетит? Дайте прогноз!':v.round===1?'Первое впечатление — на телефоне':'Карты участников — на телефоне',570,808,47,-3,.67,1000)+tag('Готовы '+count(v.submitted)+' / '+count(v.eligible),1266,802,38,v.submitted>=v.eligible?M:P,3,.72,315);
    }
    case 'vote':case 'runoff':{
      const ids=new Set(v.candidates||[]), open=v.anonymousVote===false, dense=ps.length>8;
      const seats=grid(ps,dense?267:389,245);
      const positions=new Map(seats.map(a=>[a.p.id,a]));
      // Stable receiving containers are patched by voter ID. The private
      // branch never builds a path or a target-linked DOM attribute.
      function pile(p,x,y,step,s){
        const voters=ps.filter(a=>a.ballotState==='submitted'&&a.ballotTargetId===p.id);
        const cols=dense?Math.max(1,Math.min(voters.length,voters.length>12?8:6)):Math.min(8,Math.max(1,Math.min(voters.length,Math.floor(step/34))));
        const cell=Math.min(43,(step-7)/cols), rise=dense?Math.min(34,cell):Math.min(43,cell);
        const top=y+80*s+(dense?49:65);
        return div('full ballot-received-heads',voters.map((a,j)=>{
          const start=positions.get(a.id), row=Math.floor(j/cols), len=Math.min(cols,voters.length-row*cols);
          const xx=x+(j%cols-(len-1)/2)*cell, yy=top+row*rise;
          const size=Math.min(cell/192,.23);
          return center(xx,yy,200,184,`--from-x:${start.x-xx}px;--from-y:${start.y-yy}px;--land:${size};--tilt:${j%2?5:-5}deg;`,
            face(ix(a.id),'mini'),'approved-slip','data-voter="'+label(a.id)+'"');
        }).join(''),'','data-candidate="'+label(p.id)+'"');
      }
      return room('red')+all('','background:linear-gradient(90deg,#ff4b331f,transparent 28% 72%,#fc42352b);'+anim('lamp 1.65s infinite'))+
        tag((v.phase==='runoff'?'Повторное / ':'')+(open?'Открытое':'Тайное')+' голосование',ability?639:800,dense?54:89,dense?31:34,Y,-3,.09,680)+
        txt('Выберите, кто покинет убежище',800,dense?141:199,dense?72:85,P,-2.4,'punch',.17,1510)+
        seats.map(({p,x,y,scale,step},i)=>{
          const candidate=ids.has(p.id), s=dense?.64:scale;
          const shape=all(h(p.id,x,y,s,i%2?6:-6,'up',.15+i*.017)+n(p.id,x,y+80*s,dense?24:36,i%2?-3:2,.34+i*.017,candidate?P:'#aaa5ab',step*.9),candidate?'':'opacity:.42;');
          return shape+compactStatus(p,x+step*.31,y+22*s,.85*s,p.ballotState||'pending')+
            (candidate&&open?pile(p,x,y,step,s):'');
        }).join('')+
        txt('<span id="timer" aria-label="Время голосования">'+(v.paused?'Пауза':'')+'</span>',800,791,v.paused?80:133,Y,-3,'land',.21,492)+
        copy('Бюллетени '+count(v.submitted)+' / '+count(v.eligible),339,772,540,54,36,'','fade',.52)+lampRack(339,827,376,v.submitted,v.eligible)+
        copy(open?'Ваш выбор виден всем':'Ваш выбор скрыт',1245,793,540,72,33,'','fade',.52)+
        (ctx.voteConstraintText?copy(label(ctx.voteConstraintText),800,683,1340,50,24,'',''):'')+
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
      const id=tally.eliminatedId, pairs=Object.entries(tally.counts||{}).filter(([id])=>valid(id)).sort((a,b)=>b[1]-a[1]), max=Math.max(1,...pairs.map(p=>count(p[1])));
      // All candidates stay visible at 16 seats. Two balanced columns avoid
      // tiny 26-pixel rows; typeset each name inside its own reserved strip.
      const cols=pairs.length>8?2:1, rows=Math.ceil(pairs.length/cols), step=Math.min(80,442/Math.max(1,rows)), dense=cols===2;
      const panelW=720, cellW=dense?342:685, nameW=dense?185:255, listTop=113+Math.max(0,(442-rows*step)/2);
      const rowsArt=pairs.map(([pid,c],j)=>{
        const col=Math.floor(j/rows), row=j%rows, x=10+col*cellW, y=listTop+row*step;
        const raw=String(find(pid)?.name||'Участник'), nameX=x+(dense?140:200), avatarS=Math.min(dense?.40:.33,(step-7)/190);
        const font=approvedTypeSize(raw,nameW-8,step-8,dense?20:28,2,13), barX=x+(dense?239:340),barW=dense?68:235;
        return div('full approved-tally-row',
          h(pid,x+(dense?25:38),y,avatarS,-3,'in',.6)+
          center(nameX,y,nameW,step-4,'font-family:approved-head;font-size:'+font+'px;color:var(--i);line-height:1.04;justify-content:center;text-transform:uppercase;',
            '<span class="approved-tally-name" title="'+label(raw)+'">'+label(raw)+'</span>','text')+
          box(barX,y-Math.min(11,step*.17),barW,Math.min(22,step*.34),'',
            count(c)>0?div('approved-tally-fill'+(pid===id?' is-out':''),'',
              'width:'+100*count(c)/max+'%;--hit:'+(.52+row*.037)+'s;'):'','approved-tally-track')+
          copy(String(c),x+(dense?322:640),y,dense?36:68,step,Math.min(dense?27:40,step*.64),'color:var(--i);font-family:approved-head;',''),
          '', 'data-tally-player="'+label(pid)+'"');
      }).join('');
      return skyline()+all('','background:#16121c76;')+tag(tally.method==='draw'?'Решил жребий':'Решение группы',462,132,42,Y,-5,.27,444)+star(444,421,716,560,I,13,.71,0,'in',.19)+
        h(id,430,395,2.34,8,'up',.12)+n(id,438,586,61,-4,.58,P,480)+
        center(458,707,622,114,rot(-9)+bg(R)+bk+'box-shadow:inset 0 0 0 6px var(--a),inset 0 0 0 10px var(--i);font-size:64px;color:var(--i);animation:stamp .34s cubic-bezier(.2,.8,.2,1) 1.1s both;','На поверхность','text label')+
        box(809,132,panelW,630,rot(2)+bg(P)+bk+sh+dly(.4),tag('Итоги голосования',panelW/2-6,30,38,Y,-5,.51,450)+
          rowsArt+copy('Бюллетени: '+count(tally.ballots)+' · учтено: '+pairs.reduce((a,[,c])=>a+count(c),0),panelW/2-6,575,660,55,33,'color:var(--i);','fade',.9),'zip right shade')+
        copy(alive.length>v.capacity?'Лагерь на связи! Вопросы с двойным весом и личный прогноз на изгнание':'Последний совет дают все, даже из лагеря',800,841,1480,67,34,'color:#ffefca;font-family:approved-bold;','fade',1.45);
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
        const specs=[['firstPicks','Первое впечатление','Голосов доверия',M],['applause','Овации','Аплодисментов',Y],['votesAgainst','Спорная личность','Голосов против',R],['forecasts','Чутьё лагеря','Точных прогнозов',M]];
        const awards=specs.map(([key,title,unit,color])=>{const max=Math.max(0,...data.map(g=>count(g[key])));return {title,unit,color,max,winners:max?data.filter(g=>count(g[key])===max):[]};}).filter(x=>x.winners.length);
        if(awards.length){
          const step=Math.min(485,1400/awards.length),w=step-30;
          return room('gold')+tag('Итоги партии',800,86,37,Y,-4,.15,375)+txt('Герои этой истории',800,209,111,P,-3,'punch',.32,1430)+
            awards.map((a,i)=>{const x=800+(i-(awards.length-1)/2)*step,y=495,show=a.winners.slice(0,3),hs=Math.min(.77,(w-32)/(show.length*178));
              return center(x,y,w,432,bg(P)+bk+sh+rot(i%2?3:-3)+dly(.25+i*.12),
                pin(w/2,10)+tag(label(a.title),w/2,52,awards.length===4?24:29,a.color,-2,.38,w-28,'punch')+
                show.map((g,j)=>h(g.playerId,w/2+(j-(show.length-1)/2)*Math.min(126,(w-40)/show.length),174,show.length===1?.96:hs,0,'up',.43+j*.08)).join('')+
                copy(show.map(g=>nm(g.playerId)).join(' · ')+(a.winners.length>3?' · ещё '+(a.winners.length-3):''),w/2,278,w-30,106,awards.length===4?21:26,'font-family:approved-head;color:var(--i);overflow-wrap:anywhere;line-height:1.04;','fade',.62)+
                tag(a.max+' · '+a.unit,w/2,389,awards.length===4?23:28,a.color,2,.8,w-44,'land'),'up shade');
            }).join('')+hand('Вот это была партия!',800,820,49,-3,1.1,900);
        }
      }
      if(ctx.finalBeat==='plan'&&plan?.closed){
        const winners=(plan.leaders||[]).filter(valid);
        return room('gold')+vault(800,500,1.19)+all('','background:#130e1a95;')+
          tag('Шлюз закрыт',810,122,37,Y,-4,.17,315)+
          txt(winners.length?'Лучший план':'Нет голосов за планы',805,274,112,P,-5,'punch',.38,1430)+
          grid(winners.map(find),winners.length>8?426:462,190,1230).map(({p,x,y,scale,step})=>star(x,y,step*.95,step*.85,I,14,.67,-4,'in',.5)+h(p.id,x,y,winners.length>8?.57:Math.min(1.42,scale*1.17),-7,'woosh',.64)+n(p.id,x,y+(winners.length>8?43:91*scale),winners.length>8?22:34*scale,-4,.8,P,step*.93)+tag(approvedVoiceCount(count(plan.counts?.[p.id])),x,y+(winners.length>8?92:161*scale),winners.length>8?20:25,M,-3,1,step*.85,'punch')).join('')+
          dj(1420,740,.54,8,'zip right',.9)+copy('В бункере: '+inside.length+' · Снаружи: '+outside.length,803,815,1130,57,38,'','fade',1.2);
      }
      const group=(arr,centerX)=>{
        const per=Math.min(4,Math.max(1,arr.length)), rows=Math.ceil(arr.length/per), s=Math.min(1.13,3/per,rows>1?.65:1.13);
        return arr.map((p,i)=>{let row=Math.floor(i/per),len=Math.min(per,arr.length-row*per),x=centerX+(i%per-(len-1)/2)*(rows>1?185:Math.min(281,735/per)),y=rows>1?472+row*151:544;return h(p.id,x,y,s,i%2?7:-5,'up',.5+i*.035)+n(p.id,x,y+75*s,35*s,i%2?-4:3,.6,P,170);}).join('');
      };
      return skyline()+box(0,0,814,900,'overflow:hidden',room('green'))+box(791,0,33,900,'border-left:6px solid var(--i);border-right:6px solid var(--i);','','haz')+all('','background:#070c1e54;')+
        vault(805,242,.5)+txt('Шлюз закрыт',789,205,127,Y,-4,'punch',.5)+
        tag('В бункере • '+inside.length,406,357,40,M,-3,.65,334)+tag('Снаружи • '+outside.length,1194,357,40,P,4,.72,326)+group(inside,406)+group(outside,1194)+
        tag(plan&&plan.total>=2?(plan.closed?(plan.leaders.length?'Лучший план: '+(plan.leaders.length>3?'ничья, лидеров — '+plan.leaders.length:plan.leaders.map(nm).join(' / ')):'Голосов за планы нет'):'Выберите чужой план на телефоне · '+count(plan.submitted)+' / '+plan.total):'Партия завершена',800,795,plan?.closed&&plan.leaders?.length>1?24:35,I,-1,1.05,1390)+
        (goals.length?copy('Личные цели: '+goals.filter(g=>g.achieved).length+' / '+goals.length+' выполнено · итоги на телефоне',800,858,1300,45,28,'',''):'');
    }
    default:return null;
  }
}

function approvedVoiceCount(n){
 const ending=n%100>=11&&n%100<=14?'ов':n%10===1?'':n%10>=2&&n%10<=4?'а':'ов'
 return n+' голос'+ending
}

/*
 * Story field — approved original CSS visual language, backed only by public
 * story projection. No client-side decisions, fabricated paths or secret data.
 * This module owns only TV scenes; the game transport, clock and audio mixer
 * are owned by the real UI. Re-rendering a ballot preserves DOM order/identity.
 */
function approvedStoryWords(s){return esc(String(s??''))}
function approvedStoryStatus(r){
  if(r.status==='locked')return {key:'locked',label:'Закрыто',color:'#4f5269',ink:P,mark:'▣'};
  if(r.status==='disabled'||r.available===false)return {key:'disabled',label:'Недоступно',color:'#4f5269',ink:P,mark:'×'};
  if(r.status==='damaged'||r.status==='damage')return {key:'damaged',label:'Повреждено',color:Y,ink:I,mark:'!'};
  if(r.status==='discovered')return {key:'discovered',label:'Обнаружено',color:M,ink:I,mark:'✓'};
  return {key:'available',label:'Доступно',color:M,ink:I,mark:'✓'};
}
function approvedStoryWrap(s,x,y,w,h,sz,color=P,angle=0,style=''){
  return center(x,y,w,h,'display:grid;place-items:center;overflow:hidden;text-align:center;overflow-wrap:anywhere;white-space:normal;font-family:approved-head;font-size:'+sz+'px;line-height:1.04;text-transform:uppercase;color:'+color+';'+rot(angle)+style,
    '<span>'+approvedStoryWords(s)+'</span>');
}
function approvedStoryAuto(s,width,max,min=18){
  const words=String(s??'').split(/\s+/), longest=Math.max(1,...words.map(w=>w.length));return Math.max(min,Math.min(max,Math.floor(width/(longest*.53))));
}

/* Widths in em from the shipped Oswald Bold. Plan before fonts load, without
   DOM reads in the render loop. Leave tracking and stroke outside the budget. */
const approvedAdvances=Object.fromEntries(
 Array.from('АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:-/',(ch,i)=>[ch,
 [55,55,59,46,69,45,45,80,53,59,59,57,66,70,61,59,60,57,56,44,55,76,52,68,61,82,89,63,83,56,57,82,61,
 55,59,56,59,45,43,58,61,30,35,57,44,70,56,59,57,59,60,51,44,59,53,70,52,49,43,
 55,38,51,51,52,51,54,44,52,54,26,24,24,28,32,42][i]/100]))
function approvedTypeSize(value,w,h,max,lines=2,min=16,keepWords=false){
 const words=String(value).trim().toUpperCase().split(/\s+/).map(s=>Array.from(s,c=>approvedAdvances[c]??1))
 // Fit each word before wrapping the paragraph. Names may still use all
 // available lines, even for one unbroken nickname.
 if(keepWords)for(const word of words)max=Math.min(max,w/(word.reduce((a,b)=>a+b,0)+.12))
 for(let size=Math.floor(max);size>min;size--){
  let row=1,used=0;
  const limit=w/size-.12;
  for(const chars of words){
   const sum=chars.reduce((a,b)=>a+b,0);
   if(used&&used+.28+sum>limit){row++;used=0}
   if(used)used+=.28;
   for(const advance of chars){
    if(used+advance>limit){row++;used=0}
    used+=advance
   }
  }
  if(row<=lines&&row*1.1*size<=h)return size
 }
 return min
}
function approvedHeadline(value,x,y,w,h,max,color,angle,cl,delay,rows=2){
 const sz=approvedTypeSize(value,w-16,h,max,rows,22,true);
 return center(x,y,w,h,'font-size:'+sz+'px;color:'+color+';'+rot(angle)+dly(delay),
  '<span>'+esc(String(value))+'</span>','title text approved-type '+cl)
}
function approvedStoryPlant(x,y,s=.8){
 const stem=box(37,34,8,66,bg(I)+'border-radius:8px;')+
 center(25,49,39,20,bk+bg(M)+'border-radius:85% 20% 85% 20%;'+rot(38)+anim('bob 2.4s ease-in-out infinite'))+
 center(55,30,39,26,bk+bg('#adcd52')+'border-radius:85% 20% 85% 20%;'+rot(-52)+anim('bob 2.4s -.4s infinite'));
 return place(stem,x,y,83,100,s,0)
}
function approvedStoryPlants(){
 const bed=(y,x)=>box(x,y,92,32,bk+bg('#c77535')+'border-radius:7px;box-shadow:inset -13px -7px #7f4a32;',
 box(2,0,76,15,bg('#382c35')+'border-bottom:5px solid var(--i);')+approvedStoryPlant(22,0,.50)+approvedStoryPlant(63,0,.55));
 return box(13,11,220,123,bk+bg('#233d46')+'border-radius:35px 35px 5px 5px;',box(6,5,196,105,'border:7px solid #728d8a;border-radius:22px 22px 3px 3px;')+
 many(3,i=>box(14+i*81,24,7,67,bg(I)))+bed(71,12)+bed(71,105))+box(9,124,230,13,bk+bg('#445764')+'border-radius:4px;')
}
function approvedStoryStore(seeds=false){
 const jar=(x,y,j)=>box(x,y,37,44,bk+bg([R,Y,M][j%3])+'border-radius:6px;box-shadow:inset -6px -4px #3216284a;',box(0,8,25,15,bg(P)+'border-top:3px solid var(--i);border-bottom:3px solid var(--i);')+box(-4,-5,33,10,bk+bg('#8f9b9b')+'border-radius:4px;'));
 return box(35,12,174,128,bk+bg('#566a77')+'border-radius:5px;box-shadow:inset -8px -6px #27313f;',many(2,i=>box(7,51+i*56,148,8,bg(I)))+many(2,i=>many(3,j=>seeds?jar(12+46*j,6+55*i,j+i):box(7+52*j,12+56*i,48,33,bk+bg('#c77535')+'border-radius:5px;'))))+box(27,128,191,10,bk+bg('#8e8d7b')+'border-radius:4px;')
}
function approvedStoryService(){
 return box(7,16,230,123,bk+bg('#344452')+'border-radius:15px;box-shadow:inset 4px 5px #61757e;',box(7,12,203,19,bk+bg('#89999c')+'border-radius:7px;')+box(13,25,22,82,bk+bg('#89999c')+'border-radius:9px;')+box(180,27,22,80,bk+bg('#89999c')+'border-radius:9px;')+box(109,68,0,0,'',fan(.23))+box(161,47,38,44,bk+bg(Y)+'border-radius:5px;',zig(13,16,24,28,4,I,'')))
}
function approvedStoryTank(){
 return many(2,i=>box(37+i*93,24,83,110,bk+bg('#6b98a4')+'border-radius:38px 38px 13px 13px;box-shadow:inset -13px -9px #3d6270;',box(5,-9,59,12,bk+bg('#8fadaf')+'border-radius:7px;')+box(10,42,18,44,bg('#66edce')+'border-radius:6px;border:4px solid var(--i);')+disc(50,32,28,27,P,bk,box(6,0,5,10,bg(R)+rot(-27)))) )+box(19,128,213,10,bk+bg('#48475b')+'border-radius:7px;');
}
function approvedStoryPower(){
 return box(53,15,144,122,'border:7px solid var(--i);background:#486c7a;border-radius:14px;box-shadow:inset -14px -9px #2b4350;',
 box(18,16,93,30,bk+bg('#ffdf9a')+'border-radius:6px;',many(5,i=>box(7+i*14,4,4,12,bg(I))))+
 zig(68,78,50,62,-5,Y,'')+disc(109,98,15,15,M,bk+anim('lamp 1.8s infinite')))+box(46,125,158,13,bk+bg('#485a65')+'border-radius:6px;');
}
function approvedStoryRadio(){
 return box(25,45,200,89,'border:7px solid var(--i);background:#e95c2b;border-radius:13px;box-shadow:inset -15px -9px #a33925;',
 box(11,10,102,36,bk+bg('#ffdf9a')+'border-radius:4px;',many(6,i=>box(8+i*12,6,3,14,bg(I))))+
 box(12,48,98,18,bk+bg('#384a52')+'border-radius:4px;')+disc(150,44,55,55,Y,bk,box(21,5,5,18,bg(I)+rot(15))))+
 box(182,3,12,49,bk+bg('#7c8e8e')+'border-radius:6px;'+rot(16))+disc(195,8,17,17,R,bk+anim('lamp 2s infinite'));
}
function approvedStoryLock(){
 return box(91,24,67,70,'border:12px solid var(--i);border-bottom:0;border-radius:36px 36px 0 0;box-shadow:inset 0 6px #abb1b5;')+
 box(68,67,113,63,bk+bg(Y)+'border-radius:12px;box-shadow:inset -15px -9px #c78424;',disc(50,23,23,23,I)+box(46,27,9,17,bg(I)));
}
function approvedStoryWorkshop(){
 const peg=box(19,12,212,80,bk+bg('#8f7a58')+'border-radius:8px;box-shadow:inset -10px -8px #5c5145;','', 'shade');
 const hammer=box(55,21,15,51,bk+bg('#c77535')+rot(-28)+'border-radius:5px;')+box(46,15,43,23,bk+bg('#8fa3a5')+rot(-28)+'border-radius:5px;');
 const spanner=box(111,19,17,52,bk+bg('#80999c')+rot(26)+'border-radius:5px;')+disc(132,19,29,25,'#80999c',bk,disc(9,8,12,11,I));
 const saw=box(161,20,28,47,bk+bg('#a5b0aa')+rot(30)+'clip-path:polygon(0 0,100% 0,100% 100%,69% 86%,37% 100%,0 86%);')+box(178,13,28,22,bk+bg(R)+rot(30)+'border-radius:5px;');
 return peg+hammer+spanner+saw+
 box(13,88,225,19,bk+bg('#c77535')+'border-radius:5px;')+
 box(27,102,72,37,bk+bg('#486c7a')+'border-radius:4px;',box(17,9,24,7,bg(Y)+'border-radius:3px;'))+
 box(163,102,65,37,bk+bg('#486c7a')+'border-radius:4px;',box(14,9,22,7,bg(Y)+'border-radius:3px;'))+
 box(111,100,14,39,bg(I))+box(35,103,10,37,bg(I));
}
function approvedStoryTunnel(stair=false){
 const arch=box(26,12,198,130,'border:10px solid var(--i);border-radius:78px 78px 7px 7px;background:#4f626d;box-shadow:inset 0 0 0 5px #8e9ba1;',box(17,13,144,106,'border:8px solid var(--i);background:#19232e;border-radius:56px 56px 1px 1px;')+many(3,i=>disc(13+i*74,14,12,12,Y,bk)));
 const route=stair?many(4,i=>box(58+i*18,106-i*13,91,16,bk+bg('#8f978c')+'border-radius:3px;')):
 box(56,102,137,24,'background:#93876c;border:5px solid var(--i);transform:perspective(130px) rotateX(38deg);');
 return arch+route+box(20,132,211,12,bk+bg('#58636d')+'border-radius:5px;')
}
function approvedStoryTrolley(){
 return box(16,123,220,18,bk+bg('#94866b')+'border-radius:5px;',many(6,i=>box(8+i*34,3,7,9,bg(I))))+
 many(2,i=>disc(57+133*i,109,38,38,'#4c545f',bk,disc(12,12,13,13,Y)))+
 box(30,87,187,22,bk+bg('#6d8793')+'border-radius:6px;')+
 box(42,54,164,45,bk+bg('#f64a28')+'border-radius:10px;box-shadow:inset -18px -8px #a33925;',box(11,10,77,14,bg('#ff9064')+'border-radius:4px;'))+
 box(76,24,17,43,bk+bg('#889b9f')+rot(-22)+'border-radius:5px;')+
 box(65,19,57,15,bk+bg('#889b9f')+rot(-6)+'border-radius:5px;')+
 box(162,37,29,27,bk+bg(Y)+'border-radius:5px;');
}
function approvedStoryArchive(herbarium=false){
 const book=(x,y,j)=>box(x,y,28,55,bk+bg([R,Y,M,'#778a9a'][j%4])+'border-radius:4px;',box(3,10,10,24,bg(P)+'border-radius:2px;'));
 const shelf=box(15,9,135,130,bk+bg('#54636c')+'border-radius:5px;',many(2,i=>box(4,58+i*54,114,7,bg(I)))+many(2,i=>many(4,j=>book(5+27*j,2+54*i,j+i))));
 const paper=box(132,28,91,103,bk+bg(P)+rot(8)+'border-radius:5px;box-shadow:4px 5px var(--i);',herbarium?approvedStoryPlant(37,54,.73,'#adcd52'):many(4,i=>box(10,12+i*16,60-i*6,5,bg('#536977')+'border-radius:2px;'))+box(62,81,16,7,bg(R)));
 return shelf+paper;
}
function approvedStoryBeacon(){
 return box(27,10,191,126,'border:8px solid var(--i);background:#6e8d92;border-radius:11px;box-shadow:inset -10px -8px #465469;',
 box(10,9,156,80,bk+bg('#172a38')+'border-radius:4px;',
 box(0,39,144,8,bg('#38636e'))+disc(111,16,26,26,Y)+many(3,i=>box(4+i*48,41-i%2*13,30,27+i%2*13,bg('#364f5a')+'border:4px solid var(--i);')))+
 box(84,11,7,75,bg(I)))+
 box(50,101,154,20,bk+bg('#c77535')+'border-radius:5px;')+
 many(2,i=>disc(98+i*51,96,44,32,'#486c7a',bk+rot(-8),disc(14,10,16,14,M)));
}
function approvedStoryPump(){
 return box(19,15,209,121,bk+bg('#3e5969')+'border-radius:13px;',
 box(5,14,187,24,bk+bg('#889b9f')+'border-radius:13px;')+
 box(18,30,27,64,bk+bg('#889b9f')+'border-radius:8px;')+
 box(157,27,26,67,bk+bg('#889b9f')+'border-radius:8px;')+
 box(62,54,90,52,bk+bg('#adcd52')+'border-radius:22px;box-shadow:inset -14px -9px #617945;',many(4,i=>box(8+i*14,8,6,26,bg(I))))+
 disc(102,52,54,54,R,bk,disc(20,20,31,31,I,'',disc(10,10,18,18,R)))+
 disc(167,20,33,33,P,bk,box(9,3,5,14,bg(R)+rot(-27))))+
 box(8,128,231,13,bk+bg('#485a65')+'border-radius:5px;')
}
function approvedStoryFilter(){
 return box(16,18,218,117,bk+bg('#344f60')+'border-radius:11px;',
  box(9,8,186,19,bk+bg('#90a1a1')+'border-radius:8px;')+
  many(3,i=>box(15+i*58,24,52,77,bk+bg('#70959d')+'border-radius:17px 17px 8px 8px;',box(5,25,30,31,bk+bg('#66edce')+'border-radius:8px;',many(3,k=>box(3,3+k*6,13,3,bg('#3a5660'))))+box(12,-5,14,16,bk+bg('#8f9b9b')+'border-radius:3px;')))+
  disc(180,19,31,31,P,bk,box(8,3,5,14,bg(R)+rot(-27))))+box(8,128,234,13,bk+bg('#53606b')+'border-radius:5px;')
}
function approvedStoryBattery(){
 return many(2,i=>box(28+i*102,32,93,99,bk+bg('#486c7a')+'border-radius:12px;box-shadow:inset -12px -8px #2b4350;',
 box(12,-13,22,18,bk+bg('#aab7b4')+'border-radius:4px;')+box(53,-13,22,18,bk+bg('#aab7b4')+'border-radius:4px;')+
 box(12,22,57,24,bk+bg('#ffdf9a')+'border-radius:4px;',box(6,5,32,6,bg(M)))+zig(41,63,38,42,-5,Y,'')))+
 box(14,124,224,13,bk+bg('#89999c')+'border-radius:5px;');
}
function approvedStoryGenerator(){
 return box(23,38,207,96,bk+bg('#d9942d')+'border-radius:12px;box-shadow:inset -15px -9px #a85e24;',
 box(6,9,113,61,bk+bg('#3f505b')+'border-radius:8px;',many(6,i=>box(7+i*14,7,6,35,bg(I)+'border-radius:3px;')))+
 disc(157,41,57,57,'#74858c',bk,disc(22,22,27,27,I))+disc(157,41,12,12,Y))+
 box(31,23,26,26,bk+bg('#71878c')+'border-radius:5px;')+
 box(164,19,40,26,bk+bg('#627c83')+'border-radius:7px;')+
 box(12,126,230,13,bk+bg('#53606b')+'border-radius:5px;')
}
function approvedStoryLightRack(){
 return box(17,17,216,114,bk+bg('#486c7a')+'border-radius:8px;',
 many(3,i=>box(12+i*63,9,57,92,bk+bg('#526774')+'border-radius:8px;',
 disc(22,31,42,45,Y,bk+'box-shadow:inset -6px -5px #db8627;',disc(12,9,11,11,P))+box(13,47,19,28,bk+bg('#9da7a3')+'border-radius:4px;'))))+
 box(9,126,231,13,bk+bg('#7c8e8e')+'border-radius:5px;')
}
function approvedStoryPress(){
 return box(18,20,210,111,bk+bg('#506770')+'border-radius:9px;box-shadow:inset -12px -6px #344550;',
 box(8,10,180,22,bk+bg('#c77535')+'border-radius:5px;')+box(8,42,180,24,bk+bg('#8d9da1')+'border-radius:5px;')+
 box(27,33,139,58,bk+bg(P)+rot(-2),many(4,i=>box(9,13+i*10,102-i*8,4,bg(I))))+disc(158,12,22,22,Y,bk))+
 box(12,127,226,11,bk+bg('#778b95')+'border-radius:5px;')
}
function approvedStoryCold(){
 return box(48,9,156,126,'border:8px solid var(--i);background:#788b92;border-radius:12px;box-shadow:inset -15px -9px #475864;',
 box(9,12,123,49,bk+bg('#b1c9c4')+'border-radius:6px;',box(14,12,77,18,bg('#6c99a3')+'border-radius:6px;'))+
 box(9,63,123,39,bk+bg('#a0b7b4')+'border-radius:5px;',many(4,i=>box(12+i*23,8,13,6,bg(I))))+
 box(9,21,7,27,bg(I))+box(9,69,7,19,bg(I)))+
 many(3,i=>center(214,49,7,38,bg(M)+rot(i*60)+'border-radius:3px;'))
}
function approvedStoryCable(){
 return box(25,107,198,27,bk+bg('#486c7a')+'border-radius:8px;')+
 disc(97,67,113,106,'#47376f',bk,disc(49,50,78,73,'#788b92',bk,disc(32,32,25,25,I)))+
 many(3,i=>disc(97,67,88-i*17,83-i*15,'transparent','border:5px solid var(--i);'))+
 box(152,72,75,17,bk+bg('#c77535')+rot(22)+'border-radius:8px;')+
 box(200,88,22,22,bk+bg(Y)+rot(22)+'border-radius:4px;');
}
function approvedStoryRoomKind(r){
 if(r.status==='locked')return 'lock';
 const raw=String(r.id+' '+r.title).toLowerCase();
 if(/террариум|symbiont/.test(raw))return 'terrarium';
 if(/теплиц|оранжере|гидропони|greenhouse|grow-room|грибн.*ферм|mycelium/.test(raw))return 'plants';
 if(/семен|семян|seedbank|seed-bank/.test(raw))return 'seeds';
 if(/жил[аыо]|living/.test(raw))return 'living';
 if(/радиоруб|радиостанц|комната связи|radio-room|signal-room|radio_station|radio-mast|приёмник|радиоприёмник|receiver|radio-kit/.test(raw))return 'radio';
 if(/дрезин|rail-trolley/.test(raw))return 'trolley';
 if(/лестничн|stairwell/.test(raw))return 'stairs';
 if(/тоннел|коридор|верхний проход|service-tunnel|service_tunnel|dry-corridor|high-passage|loading-tunnel/.test(raw))return 'tunnel';
 if(/мастерск|ремонтн.*(стол|цех)|workshop|repair-bench|repair_bay|maintenance_bench|механик/.test(raw))return 'workshop';
 if(/насос|pump|компрессор/.test(raw))return 'pump';
 if(/фильтр|фильтрац|лаборатория воды|water-filter|desalination|очистки.*вод/.test(raw))return 'filter';
 if(/воздух|вентиля|service-duct|сервисная галерея|микроклимат/.test(raw))return 'service';
 if(/резервуар|водонакоп|цистерн|water-tanks|water_tank|скважин|водоснабжения/.test(raw))return 'tank';
 if(/аккумулятор|battery|зарядк|hand-charger/.test(raw))return 'battery';
 if(/генератор|generator/.test(raw))return 'generator';
 if(/электро|силовой шкаф|power-panel/.test(raw))return 'power';
 if(/склад ламп|grow-light/.test(raw))return 'lights';
 if(/холодильн|cold-store/.test(raw))return 'cold';
 if(/печатн|пресс|printing|hand-press/.test(raw))return 'press';
 if(/наблюдательн|lookout|обзорная|маяк|beacon/.test(raw))return 'beacon';
 if(/кабель|cable/.test(raw))return 'cable';
 if(/гербарий|herbarium/.test(raw))return 'herbarium';
 if(/архив|схем|журнал|карт|словар|библиотек|диспетчер|directory|notes|map/.test(raw))return 'archive';
 if(/подъёмник/.test(raw))return 'workshop';
 if(/склад|кладов|хранилищ|store|storage/.test(raw))return 'storage';
 return 'dossier';
}
function approvedStoryRoomArt(r){
 switch(approvedStoryRoomKind(r)){
 case 'lock':return approvedStoryLock();
 case 'terrarium':return box(40,18,168,113,bk+bg('#537d83')+'border-radius:67px 67px 8px 8px;box-shadow:inset -13px -8px #2b4350;',disc(78,75,84,47,M,bk,disc(36,7,31,23,Y))+box(65,13,9,62,bg(I))+disc(59,28,31,26,M,bk,disc(10,9,8,8,I))+disc(92,30,31,26,M,bk,disc(10,9,8,8,I))+zig(130,20,34,42,-5,Y,''))+box(28,123,192,21,bk+bg('#6b6a61')+'border-radius:4px;');
 case 'plants':return approvedStoryPlants();
 case 'seeds':return approvedStoryStore(true);
 case 'living':return deco(125,77,.31,'bunk');
 case 'radio':return approvedStoryRadio();
 case 'trolley':return approvedStoryTrolley();
 case 'stairs':return approvedStoryTunnel(true);
 case 'tunnel':return approvedStoryTunnel();
 case 'workshop':return approvedStoryWorkshop();
 case 'pump':return approvedStoryPump();
 case 'filter':return approvedStoryFilter();
 case 'service':return approvedStoryService();
 case 'tank':return approvedStoryTank();
 case 'battery':return approvedStoryBattery();
 case 'generator':return approvedStoryGenerator();
 case 'power':return approvedStoryPower();
 case 'lights':return approvedStoryLightRack();
 case 'cold':return approvedStoryCold();
 case 'press':return approvedStoryPress();
 case 'beacon':return approvedStoryBeacon();
 case 'cable':return approvedStoryCable();
 case 'herbarium':return approvedStoryArchive(true);
 case 'archive':return approvedStoryArchive();
 case 'storage':return approvedStoryStore();
 default:return folder(125,78,.43,-7,'',0);
 }
}

function approvedStoryLine(a,b,w,color,dependency=false,disabled=false){
 if(!a||!b)return '';
 const dx=b.cx-a.cx,dy=b.cy-a.cy,len=Math.hypot(dx,dy);if(!len)return '';
 const off=dependency?13:0,x=(a.cx+b.cx)/2-dy/len*off,y=(a.cy+b.cy)/2+dx/len*off;
 const angle=Math.atan2(dy,dx)*180/Math.PI;
 return center(x,y,len,w,(dependency?'border-top:5px dashed '+color+';opacity:.94;': 'border:5px solid var(--i);border-radius:5px;'+(disabled?'background:repeating-linear-gradient(120deg,var(--i) 0 14px,var(--y) 15px 28px);':'background:repeating-linear-gradient(90deg,#98876b 0 28px,#6d6554 29px 32px);box-shadow:inset 0 4px #b4a58c;'))+rot(angle),'','story-link','data-story-link="'+(dependency?'dependency':'passage')+'" data-from="'+esc(a.r.id)+'" data-to="'+esc(b.r.id)+'" data-available="'+(!disabled)+'"');
}
function approvedStoryMap(story,x,y,w,h,options={}){
 const rooms=(Array.isArray(story.rooms)?story.rooms:[]).filter(r=>r&&typeof r.id==='string'&&typeof r.title==='string');
 const regular=rooms.filter(r=>!Number.isInteger(r.slot)),secret=rooms.filter(r=>Number.isInteger(r.slot)).sort((a,b)=>a.slot-b.slot);
 const mapped=regular.length>0&&regular.every(r=>Number.isInteger(r.x)&&Number.isInteger(r.y)&&r.x>=0&&r.y>=0&&r.x<=20&&r.y<=20)&&story.topology;
 const cols=mapped?1+Math.max(...regular.map(r=>r.x)):Math.min(3,Math.max(1,regular.length));
 const rows=mapped?1+Math.max(...regular.map(r=>r.y)):Math.max(1,Math.ceil(regular.length/cols));
 const compact=h<520,margin=20,gap=18,bottom=secret.length?(compact?105:122):0;
 const knownHeight=h-2*margin-bottom-(secret.length?16:0);
 const rw=(w-2*margin-(cols-1)*gap)/cols,rh=(knownHeight-(rows-1)*gap)/rows;
 const position=new Map();let nodes=[];
 regular.forEach((r,i)=>{
  const col=mapped?r.x:i%cols,row=mapped?r.y:Math.floor(i/cols);
  const a={r,x:margin+col*(rw+gap),y:margin+row*(rh+gap),w:rw,h:rh};a.cx=a.x+a.w/2;a.cy=a.y+a.h/2;position.set(r.id,a);nodes.push(a);
 });
 secret.forEach((r,i)=>{
  const sw=Math.min(Math.max(180,(w-2*margin-28)/secret.length),w-2*margin),sx=(w-secret.length*sw-(secret.length-1)*18)/2+i*(sw+18);
  const a={r,x:sx,y:h-margin-bottom,w:sw,h:bottom};a.cx=a.x+a.w/2;a.cy=a.y+a.h/2;position.set(r.id,a);nodes.push(a);
 });
 const link=(l,dep=false)=>approvedStoryLine(position.get(l.from),position.get(l.to),dep?7:38,l.available===false?Y:M,dep,l.available===false);
 const paths=mapped?(story.topology.passages||[]).map(l=>link(l)).join(''):'';
 const dependencies=mapped?(story.topology.dependencies||[]).map(l=>link(l,true)).join(''):'';
 const changed=new Set(Array.isArray(options.changed)?options.changed:[]);
 const spotlight=options.spotlight||'';
 const markup=nodes.map(a=>{
    const r=a.r,status=approvedStoryStatus(r),locked=status.key==='locked';
    const title=locked?'Закрытый сектор '+(Number.isInteger(r.slot)?r.slot+1:''):r.title;
    const frame=locked?'border:6px dashed var(--i);':'border:6px solid var(--i);';
    // The condensed Cyrillic font still wraps long compound room names.
    // Allocate the second line from measured character budget, not raw title length.
    const maxRoomFont=compact?23:26, widthRoom=a.w-28;
    const titleFont=Math.max(15,Math.min(approvedStoryAuto(title,widthRoom,maxRoomFont,15),Math.floor(widthRoom*1.93/Math.max(1,title.length*.57))));
    const wraps=title.length*titleFont*.59>widthRoom;
    const labelH=wraps?Math.max(compact?42:48,Math.ceil(titleFont*2.08+8)):(compact?32:38),statusH=compact?28:31;
    const area=Math.max(24,a.h-labelH-statusH-14),artScale=Math.min((a.w-12)/250,area/129,.92);
    const art=place(approvedStoryRoomArt(r),a.w/2-6,labelH+area/2,250,155,artScale,0,'',0,status.key==='disabled'?'opacity:.23;filter:grayscale(.82);':'');
    const active=changed.has(r.id)||spotlight===r.id;
    return box(a.x,a.y,a.w,a.h,frame+'background:'+(locked?'repeating-linear-gradient(120deg,#45475a 0 16px,#353748 17px 32px)':status.key==='damaged'?'#765f39':'#426270')+';border-radius:13px;overflow:hidden;box-shadow:3px 5px var(--i),inset 0 0 0 5px #70838a;'+(active?'outline:5px solid var(--y);outline-offset:3px;'+anim('pop .55s .22s both'):''),
     box(0,labelH,a.w-12,area,'background:repeating-linear-gradient(90deg,transparent 0 65px,#182d39 66px 68px);border-bottom:4px solid #20303e;',many(4,k=>disc(9+(a.w-30)*(k%2),9+Math.max(0,area-22)*Math.floor(k/2),8,8,'#74868a','border:2px solid var(--i);')))+box(0,0,a.w-12,labelH,bg('#192934')+'border-bottom:4px solid var(--i);',
      approvedStoryWrap(title,(a.w-12)/2,labelH/2,a.w-20,labelH-5,titleFont,P),'story-room-title')+
     art+(status.key==='disabled'?box(0,labelH,a.w-12,area,'background:repeating-linear-gradient(0deg,transparent 0 17px,#100f18aa 18px 24px);'):'')+
     box(0,a.h-statusH-12,a.w-12,statusH,bg(status.color)+'border-top:4px solid var(--i);',
      approvedStoryWrap(status.mark+' '+status.label,(a.w-12)/2,statusH/2,a.w-17,statusH-6,approvedStoryAuto(status.label,a.w-38,compact?20:22,15),status.ink))+
     (mapped&&story.topology.entry===r.id?box(5,labelH+3,57,22,bg(Y)+'border:3px solid var(--i);',approvedStoryWrap('Вход',25,8,51,16,14,I)):''),'story-room-node',
     'data-story-room="'+esc(r.id)+'" data-story-status="'+status.key+'" data-story-art-kind="'+approvedStoryRoomKind(r)+'"'+(active?' data-story-changed="true"':''));
 }).join('');
 const panel=box(x,y,w,h,'background:repeating-linear-gradient(0deg,#172b3b 0 2px,transparent 3px 35px),repeating-linear-gradient(90deg,#172b3b 0 2px,transparent 3px 35px),#2c4655;border:9px solid var(--i);border-radius:26px;box-shadow:9px 10px var(--i),inset 0 0 0 6px #74868a;',
  box(8,8,w-34,h-34,'border:3px solid var(--i);border-radius:16px;pointer-events:none;')+paths+dependencies+markup,
  'story-field','data-story-field="true"');
 return panel;
}
function approvedStoryHeading(title,small,desc=''){
 const words=String(title||'').trim();
 return tag(small,800,48,28,M,-2,0,Math.min(660,Math.max(340,small.length*16+40)),'')+
  approvedStoryWrap(words,800,116,1460,97,Math.min(approvedStoryAuto(words,1390,75,37),Math.max(31,Math.floor(1390/Math.max(1,words.length*.54)))),P,-2,'-webkit-text-stroke:.08em var(--i);paint-order:stroke fill;text-shadow:4px 5px var(--i);')+
  (desc?copy(approvedStoryWords(desc),800,188,1390,65,Math.max(22,Math.min(32,Math.floor(2300/Math.max(1,desc.length)))),  'line-height:1.22;text-shadow:2px 3px var(--i);',''): '');
}
function approvedStoryRoster(v,ctx,ballot){
 const players=ctx.players||v.players||v.roster||[];
 const submitted=new Set(Array.isArray(ballot?.submittedIds)?ballot.submittedIds:[]);
 const eligibleIds=Array.isArray(ballot?.eligibleIds)?new Set(ballot.eligibleIds):null;
 const rows=Math.ceil(players.length/8),slots=Math.min(8,players.length)||1,step=Math.min(175,1440/slots);
 const headLine=box(0,703,1600,197,'background:#11101be8;border-top:6px solid var(--i);');
 const yBase=rows>1?764:794, rowGap=83, s=rows>1?.31:.56;
 return headLine+copy('Выбор тайный',800,716,380,26,21,'','')+
  players.map((p,i)=>{
    const row=Math.floor(i/8),len=Math.min(8,players.length-row*8),x=800+(i%8-(len-1)/2)*step,y=yBase+row*rowGap;
    const ix=ctx.index(p.id), done=submitted.has(p.id), off=p.online===false, no=eligibleIds&&!eligibleIds.has(p.id);
    // Always retain badge node count and position on polls.
    const color=done?M:off||no?'#4f5269':Y,mark=done?'✓':off||no?'×':'···';
    return box(x-76,y-36,152,80,'',
      head(ix,76,26,s,i%2?5:-5,'',0,'mini')+
      disc(111,38,30,30,color,'border:4px solid var(--i);box-shadow:2px 3px var(--i);',approvedStoryWrap(mark,11,11,25,23,18,done||!off&&!no?I:P))+
      approvedStoryWrap(p.name,76,64,152,22,approvedStoryAuto(p.name,125,20,13),P,0,'text-shadow:2px 2px var(--i);'),
      'story-voter','data-story-voter="'+esc(p.id)+'" data-submitted="'+(done?'true':'false')+'"');
  }).join('');
}
function approvedStoryOptions(options,x,y,w,h,ballotResult=null){
 const list=Array.isArray(options)?options:[];
 const compact=list.length>=3,step=h/Math.max(1,list.length);
 return list.map((o,i)=>{
   const active=o.enabled!==false, chosen=ballotResult&&ballotResult.optionId===o.id;
   const body=String(active?o.cost||'':'Недоступно. '+(o.reason||o.cost||'')), label=String(o.label||'Решение');
   const color=chosen?M:active?(i%2?Y:P):'#a0a1a1', count=ballotResult?.counts?.[o.id];
   const labelSize=approvedStoryAuto(label,w-38,compact?(label.length>36?22:26):(label.length>45?26:label.length>35?29:35),compact?18:23);
   const detailSize=Math.max(compact?14:20,Math.min(compact?19:24,Math.floor((compact?1850:1900)/Math.max(1,body.length))));
   return box(x,y+i*step,w,step-13,'border:7px solid var(--i);border-radius:12px;box-shadow:6px 7px var(--i);'+bg(color)+rot(i%2?1:-1)+
      'display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:'+(compact?5:12)+'px;padding:'+(compact?'5px 13px':'11px 16px')+';color:var(--i);',
      div('story-option-label',approvedStoryWords(label),'font-family:approved-head;text-transform:uppercase;font-size:'+labelSize+'px;line-height:1.04;overflow-wrap:anywhere;max-width:100%;')+
      (body?div('story-option-detail',approvedStoryWords(body),'font-size:'+detailSize+'px;line-height:1.05;max-width:100%;overflow-wrap:anywhere;'):'')+
      (Number.isFinite(count)?tag(String(count),w-70,step-50,30,I,3,0,75,''):''),
      'story-option','data-story-option="'+esc(o.id)+'"'+(!active?' data-disabled="true"':''));
 }).join('');
}
function approvedStory(v,ctx){
 const story=v.story;if(!story||!Array.isArray(story.rooms))return null;
 const intro=v.phase==='intro'&&v.introBeat==='shelter',vote=v.phase==='story-vote',prepare=v.phase==='story-prepare',result=v.phase==='story-result';
 if(!intro&&!vote&&!prepare&&!result)return null;
 const ballot=story.ballot||{},pending=story.pending||{},out=story.result||{},isSecret=(vote?ballot.kind:out.kind)==='secret';
 const roomTitle=String(story.shelterTitle||v.scenario?.shelterTitle||'Убежище');
 const base=room(vote||prepare?'blue':'green')+all('','background:#10182085;');
 if(intro){
  const desc=String(v.scenario?.shelterDescription||v.scenario?.shelter||'');
  return base+approvedStoryHeading(roomTitle,'Ваше убежище')+
   approvedStoryMap(story,74,181,1050,583)+
   tag('Мест в укрытии',1350,242,31,P,2,0,300,'')+
   txt(String(v.capacity??'—'),1350,385,176,Y,-6,'punch',.36,360)+
   copy(approvedStoryWords(desc),1350,575,361,240,Math.max(20,Math.min(29,Math.floor(2400/Math.max(1,desc.length)))),'line-height:1.2;','')+
   copy('Коридоры — проходы; пунктир — связь помещений.',800,813,1240,50,30,'','');
 }
 if(vote||prepare){
  const title=isSecret?'Какой сектор открыть?':String(pending.title||'Выберите решение');
  const desc=isSecret?'Содержимое двух секторов пока неизвестно. Обследовать можно только один.':String(pending.description||'');
  const opts=Array.isArray(ballot.options)?ballot.options:(pending.options||[]);
  return base+approvedStoryHeading(title,isSecret?'Разведка убежища':'Событие убежища',desc)+
   approvedStoryMap(story,42,227,920,459)+
   approvedStoryOptions(opts,1001,234,555,opts.length>=3?408:382)+
   (vote?tag('Голоса  '+(Number(ballot.submitted)||0)+' / '+(Array.isArray(ballot.eligible)?ballot.eligible.length:Number(ballot.eligible)||0),1139,opts.length>=3?667:653,29,Y,-2,0,244,'')+center(1440,opts.length>=3?662:640,170,61,'display:grid;place-items:center;font-family:approved-head;font-size:'+(opts.length>=3?43:49)+'px;line-height:1;color:var(--p);paint-order:stroke fill;-webkit-text-stroke:5px var(--i);text-shadow:4px 5px var(--i);','<span id="timer" aria-label="Время голосования"></span>')+approvedStoryRoster(v,ctx,ballot):
    box(0,703,1600,197,'background:#11101be8;border-top:6px solid var(--i);',
      pending.contribution?
      tag('Предложена открытая карта',390,55,33,M,-2,0,490,'')+
      copy(approvedStoryWords(pending.contribution.text),1080,99,890,136,35,'line-height:1.2;','')+
      copy('Вклад подтвердил '+approvedStoryWords((ctx.players||[]).find(p=>p.id===pending.contribution.playerId)?.name||'участник'),390,132,650,55,25,'',''):
      tag('Обсудите решение',800,61,38,Y,-2,0,440,'')+copy('Подходящие открытые карты можно предложить с телефона.',800,134,1420,62,32,'','')));
 }
 const title=String(out.label||'Результат решения'),consequence=String(out.consequence||'');
 const changed=story.rooms.filter(r=>(isSecret&&Number.isInteger(r.slot)&&r.status==='discovered')||r.status==='disabled'||r.status==='damaged').map(r=>r.id);
 const options=Array.isArray(out.options)?out.options:Array.isArray(ballot.options)?ballot.options:[];
 const summary=options.filter(o=>Number.isFinite(out.counts?.[o.id])).map(o=>String(o.label)+' — '+Number(out.counts[o.id]));
 return base+approvedStoryHeading(title,isSecret?'Сектор открыт':'Решение принято',consequence)+
  approvedStoryMap(story,42,240,1020,501,{changed})+
  star(1320,383,390,300,I,13,.72,4)+star(1320,383,358,267,M,13,.72,4)+
  txt(out.method==='tie'?'Жребий':out.method==='abstained'?'Без голосов':'Принято',1320,390,out.method==='abstained'?47:58,I,5,'punch',.3,380,'-webkit-text-stroke:0;text-shadow:none;')+
  (summary.length?summary.map((line,i)=>copy(approvedStoryWords(line),1320,(summary.length>=3?548:567)+i*53,446,50,Math.max(17,Math.min(summary.length>=3?22:25,Math.floor(460/Math.max(1,line.length*.52)))),'line-height:1.05;','')).join(''):'')+
  (out.rationale?copy(approvedStoryWords(out.rationale),1320,716,450,69,21,'line-height:1.2;',''):'')+
  tag('План обновлён',800,801,35,Y,-3,.3,420,'punch')+
  copy('Далее — следующий этап партии.',800,864,1410,35,29,'','');
}
/*
 * Special effect result direction (new generated mechanics only).
 * Uses only the public effect record and current public room/card projections.
 * Grant/cancel/private effects deliberately never draw a revealed value.
 */
const approvedNewSpecialKinds=Object.freeze({
 heal:{lead:'Лечение',tone:'good',motion:'thump .62s .36s both'},
 removePhobia:{lead:'Фобия снята',tone:'good',motion:'spring .72s .36s both'},
 stealInventory:{lead:'Передача предмета',tone:'neutral',motion:'takeup .75s .36s both'},
 voteBan:{lead:'Бюллетень отведён',tone:'bad',motion:'stamp .55s .52s both'},
 grantSpecial:{lead:'Новая спецкарта',tone:'good',motion:'spread .6s .45s both'},
 cancelSpecial:{lead:'Распоряжение отменено',tone:'bad',motion:'stamp .5s .55s both'},
 discoverSecret:{lead:'Сектор открыт',tone:'good',motion:'land .65s .45s both'},
 supplies:{lead:'Запас изменён',tone:'neutral',motion:'thump .62s .45s both'},
 roomRepair:{lead:'Оборудование восстановлено',tone:'good',motion:'spring .72s .42s both'},
 roomBreak:{lead:'Оборудование отключено',tone:'bad',motion:'clack .55s .46s both'},
 privateChange:{lead:'Досье изменено',tone:'neutral',motion:'clack .55s .46s both'}
});
const approvedIsNewSpecial=e=>!!e&&Object.hasOwn(approvedNewSpecialKinds,e.effectKind);
const approvedSpecialStory=e=>e&&e.storyEffect&&typeof e.storyEffect==='object'?e.storyEffect:null;
const approvedSpecialPublicCards=e=>(Array.isArray(e?.revealed)?e.revealed:[]).filter(r=>r?.card?.revealed===true&&typeof r.card.text==='string');
function approvedSpecialRoom(v,e){
 const effect=approvedSpecialStory(e),rooms=v.story?.rooms;
 if(!effect||!Array.isArray(rooms)||typeof effect.roomId!=='string')return null;
 return rooms.find(r=>r?.id===effect.roomId&&r.status!=='locked')||null;
}
function approvedSpecialSpec(e){
 const s=approvedNewSpecialKinds[e.effectKind];
 return e.effectKind==='supplies'&&Number(approvedSpecialStory(e)?.delta)<0?{...s,tone:'bad'}:e.effectKind==='supplies'&&Number(approvedSpecialStory(e)?.delta)>0?{...s,tone:'good'}:s;
}
function approvedSpecialPaper(x,y,w=100,h=139,r=0,closed=false){
 return center(x,y,w,h,bg(closed?Y:P)+bk+sh+rot(r)+'border-radius:8px;',
  closed?disc(w/2-6,h/2-6,w*.55,w*.55,I,'',zig(w*.25,w*.25,w*.30,w*.36,-3,Y,''))+box(2,7,w-16,9,'','','haz'):
  box(11,14,w-33,11,bg(I)+'border-radius:2px;')+many(3,i=>box(11,38+i*14,w-36-i*7,6,bg('#536977')+'border-radius:2px;'))+box(11,h-33,w-36,9,'','','haz'));
}
function approvedSpecialArrow(x,y,w=105,r=0,c=M){
 return center(x,y,w,43,bg(I)+rot(r)+'clip-path:polygon(0 22%,61% 22%,61% 0,100% 50%,61% 100%,61% 78%,0 78%);',
  box(6,7,w-12,29,bg(c)+'clip-path:polygon(0 22%,61% 22%,61% 0,100% 50%,61% 100%,61% 78%,0 78%);'));
}
function approvedSpecialMark(t,x,y,size,c=M){
 return disc(x,y,size,size,c,bk+sh,center(size/2-6,size/2-6,size-12,size-12,'display:grid;place-items:center;font-family:approved-head;font-size:'+Math.round(size*.63)+'px;line-height:1;color:'+I+';',esc(t)));
}
function approvedSpecialBoltCross(x,y,w=100){
 return center(x,y,w,w,'border:10px solid var(--i);border-radius:50%;background:#df4e36;box-shadow:4px 5px var(--i);',
 center(w/2-10,w/2-10,w-32,15,bg(I)+rot(46)+'border-radius:5px;')+center(w/2-10,w/2-10,w-32,15,bg(I)+rot(-46)+'border-radius:5px;'));
}
function approvedSpecialRoomSmall(v,e,x,y,s=1){
 const r=approvedSpecialRoom(v,e);
 return r?place(approvedStoryRoomArt(r),x,y,250,155,s,0):folder(x,y,.66*s,-7,'',0);
}
function approvedSpecialResourceArt(v,e,x,y,s=1){
 const id=String(approvedSpecialStory(e)?.resourceId||'');
 if(id==='food')return deco(x,y,.63*s,'food');
 if(id==='water')return place(approvedStoryTank(),x,y,250,155,s,0);
 if(id==='power')return place(approvedStoryBattery(),x,y,250,155,s,0);
 if(id==='communications')return place(approvedStoryRadio(),x,y,250,155,s,0);
 return folder(x,y,.67*s,-5,'',0);
}
function approvedNewSpecialEmblem(v,e,x,y,s=1,compact=false){
 if(!approvedIsNewSpecial(e))return '';
 const kind=e.effectKind,spec=approvedSpecialSpec(e),tone=spec.tone==='good'?M:spec.tone==='bad'?R:Y;
 const impact=compact?'':anim(spec.motion),effect=approvedSpecialStory(e);
 const positiveBadge=(x,y)=>approvedSpecialMark('✓',x,y,70,M);
 const negativeBadge=(x,y)=>approvedSpecialBoltCross(x,y,70);
 const burst=star(140,126,262,246,I,13,.72,-5)+star(140,126,240,224,tone,13,.72,5);
 let visual='';
 switch(kind){
 case 'heal':
  visual=deco(137,127,.56,'med')+positiveBadge(207,183);break;
 case 'removePhobia':
  visual=fearEyes(133,125,.68)+positiveBadge(210,179);break;
 case 'stealInventory':
  visual=approvedSpecialPaper(65,121,75,105,-10,true)+
   box(79,142,125,79,bk+bg('#c77535')+'border-radius:7px;box-shadow:inset -16px -10px #8f4e2d;',box(12,13,89,13,bg(P))+many(2,i=>box(23+i*51,6,9,56,bg('#723e2a'))))+
   approvedSpecialArrow(162,72,151,180,Y)+star(233,48,54,55,P,6,.45,9,'punch',.65);break;
 case 'voteBan':
  visual=approvedSpecialPaper(123,115,126,166,-9)+box(85,62,70,20,bg('#526774')+rot(-8)+'border-radius:4px;')+negativeBadge(181,169);break;
 case 'grantSpecial':
  visual=approvedSpecialPaper(88,132,90,134,-13,true)+approvedSpecialPaper(154,103,103,146,11,true)+approvedSpecialMark('+',218,169,72,M);break;
 case 'cancelSpecial':
  visual=approvedSpecialPaper(128,112,112,157,-9,true)+box(68,95,137,19,bg(I)+rot(-31)+'border-radius:8px;')+negativeBadge(180,175);break;
 case 'discoverSecret':
  visual=approvedSpecialRoomSmall(v,e,141,111,.8)+
   box(177,154,58,51,bk+bg(Y)+'border-radius:9px;',disc(23,18,18,18,I)+box(19,18,8,15,bg(I)))+
   box(184,112,42,49,'border:10px solid var(--i);border-bottom:0;border-radius:25px 25px 0 0;'+rot(-26))+
   positiveBadge(220,184);break;
 case 'supplies':
  visual=approvedSpecialResourceArt(v,e,136,119,.82)+(Number.isFinite(effect?.delta)?approvedSpecialMark(effect.delta>0?'+'+effect.delta:String(effect.delta),220,182,78,effect.delta>0?M:R):'');break;
 case 'roomRepair':
  visual=approvedSpecialRoomSmall(v,e,134,115,.78)+skillTools(209,171,.30)+positiveBadge(221,184);break;
 case 'roomBreak':
  visual=approvedSpecialRoomSmall(v,e,136,116,.80)+zig(128,119,63,131,-16,R,'')+negativeBadge(214,182);break;
 case 'privateChange':
  visual=folder(142,133,.69,-7,'',0)+approvedSpecialPaper(172,100,86,118,12,true);break;
 }
 return place(fullArt('special-'+kind,burst+visual),x,y,280,252,s,compact?0:-4,'',0,impact+'pointer-events:none;');
}
function approvedSpecialText(raw,x,y,w,h,max=44,min=22,color=P,angle=0,role='',extra=''){
 const words=String(raw??''),width=Math.max(1,w-18),longest=Math.max(1,...words.split(/\s+/).map(t=>t.length));
 const size=Math.max(min,Math.min(max,Math.floor(width/(longest*.53)),Math.floor(width*Math.max(1,Math.floor(h/(max*1.08)))/(Math.max(1,words.length)*.48))));
 return center(x,y,w,h,'display:grid;place-items:center;text-align:center;overflow-wrap:anywhere;white-space:normal;font-family:approved-head;font-size:'+size+'px;line-height:1.04;color:'+color+';'+rot(angle)+extra,
  '<span>'+esc(words)+'</span>',role);
}
function approvedSpecialActor(ctx,id,x,y,tagText,scale=1.30,angle=0){
 const players=ctx.players||[],ix=ctx.index?.(id)??players.findIndex(p=>p.id===id);
 if(ix<0||!players[ix])return '';
 const p=players[ix],raw=String(p.name??'Участник');
 return disc(x,y+124,292,64,'#11101b99')+
  head(ix,x,y,scale,angle,'woosh',.27)+
  approvedSpecialText(raw,x,y+140,390,59,39,22,P,-angle/4,'special-person-name','text-shadow:3px 4px var(--i);paint-order:stroke fill;-webkit-text-stroke:.065em var(--i);')+
  tag(tagText,x,y+184,26,I,angle/4,0,Math.min(320,Math.max(145,tagText.length*15+30)),'in');
}
function approvedSpecialTarget(e,ctx){
 const known=id=>typeof id==='string'&&(ctx.players||[]).some(p=>p.id===id);
 if(known(e.targetId))return e.targetId;
 const cards=approvedSpecialPublicCards(e);
 if(['heal','removePhobia'].includes(e.effectKind)&&cards.length&&known(cards[0].playerId))return cards[0].playerId;
 if(['heal','removePhobia','grantSpecial','privateChange'].includes(e.effectKind)&&known(e.playerId))return e.playerId;
 return null;
}
function approvedSpecialCompact(v,ctx,e,x,y,w){
 if(!approvedIsNewSpecial(e))return '';
 const spec=approvedSpecialSpec(e),target=approvedSpecialTarget(e,ctx);
 const name=target&&target!==e.playerId?(ctx.players||[]).find(p=>p.id===target)?.name:'';
 const title=String(e.title||'Спецкарта')+(name?' · '+name:'');
 const text='Спецкарта · '+title, color=spec.tone==='bad'?R:M;
 const oneLine=text.length*23*.51<=w-76;
 return approvedNewSpecialEmblem(v,e,x-w*.44,y,.24,true)+
  (oneLine?tag(esc(text),x+27,y,23,color,-2,0,w-58,''):
    center(x+27,y,w-58,50,rot(-2)+bg(color)+'border:4px solid var(--i);box-shadow:0 6px var(--i);display:grid;place-items:center;',
     approvedSpecialText(text,(w-66)/2,21,w-82,42,19,14,color===R?P:I,0,'special-compact-label','text-transform:uppercase;')));

}
function approvedSpecialResult(v,ctx,e){
 if(!approvedIsNewSpecial(e))return null;
 const spec=approvedSpecialSpec(e),kind=e.effectKind,story=approvedSpecialStory(e),target=approvedSpecialTarget(e,ctx);
 const title=String(e.title||'Спецкарта'),accent=spec.tone==='good'?M:spec.tone==='bad'?R:Y;
 const isStory=['discoverSecret','supplies','roomRepair','roomBreak'].includes(kind);
 const other=target&&target!==e.playerId,privacy=['grantSpecial','cancelSpecial','privateChange'].includes(kind);
 const cards=['heal','removePhobia','stealInventory'].includes(kind)?approvedSpecialPublicCards(e):[];
 const mainText=String(e.text||'Эффект применён');
 const caseArt=other&&!isStory?
   approvedSpecialActor(ctx,e.playerId,285,399,kind==='stealInventory'?'Новый владелец':'Сыграл карту',1.30,-10)+
   approvedSpecialArrow(523,401,133,kind==='stealInventory'?180:0,accent)+
   approvedNewSpecialEmblem(v,e,800,400,1.35)+
   approvedSpecialArrow(1074,401,129,kind==='stealInventory'?180:0,accent)+
   approvedSpecialActor(ctx,target,1315,399,kind==='stealInventory'?'Прежний владелец':'Участник',1.30,10):
   isStory?
   approvedSpecialActor(ctx,e.playerId,300,399,'Сыграл карту',1.29,-10)+
   approvedNewSpecialEmblem(v,e,788,400,1.43)+
   (story?box(1055,260,478,280,bk+bg(P)+sh+rot(3)+'border-radius:9px;',
      box(6,6,454,16,'','','haz')+
      approvedSpecialText(story.title||spec.lead,231,96,427,107,39,23,I,-2,'special-story-title')+
      (Number.isFinite(story.amount)?approvedSpecialText(String(story.amount),230,185,290,88,80,48,I,0,'special-story-amount')+copy('Ед. резерва',230,242,300,30,19,'color:var(--i);',''):
      typeof story.available==='boolean'?tag(story.available?'Доступно':'Недоступно',231,203,34,story.available?M:R,-2,0,318,'in'):
      tag(spec.lead,231,205,27,accent,-2,0,394,'in'))):''):
   approvedSpecialActor(ctx,e.playerId,455,398,target===e.playerId?'Сыграл на себя':'Сыграл карту',1.48,-9)+
   approvedNewSpecialEmblem(v,e,1040,398,1.44);
 let detail='';
 if(cards.length){
  const c=cards[0].card;
  const heading=String(c.title||e.categoryTitle||'Открытая карта');
  detail=tag(esc(heading),800,653,29,accent,-2,0,Math.min(660,Math.max(275,heading.length*20+52)),'in')+
   approvedSpecialText(c.text,800,746,1350,112,52,29,P,-1,'special-public-value','paint-order:stroke fill;-webkit-text-stroke:.05em var(--i);text-shadow:3px 4px var(--i);')+
   copy(esc(mainText),800,834,1420,44,27,'line-height:1.08;','fade',.78);
 }else{
  const resultText=String(story?.text||mainText);
  detail=tag(spec.lead,800,655,31,accent,-3,0,Math.min(730,Math.max(300,spec.lead.length*21+50)),'in')+
   approvedSpecialText(resultText,800,754,1380,118,48,26,P,-1,'special-result-text','paint-order:stroke fill;-webkit-text-stroke:.06em var(--i);text-shadow:3px 4px var(--i);')+
   (privacy?copy('Содержимое закрытых карт остаётся личным.',800,843,1370,30,25,'','fade',.9):'');
 }
 return room(spec.tone==='bad'?'red':spec.tone==='good'?'green':'blue')+
   all('','background:#10131cc9;')+
   star(800,407,1120,640,I,17,.75,-4,'punch',.16)+star(802,406,1066,590,'#2b2b3c',17,.76,-4,'punch',.23)+
   tag('Спецкарта',800,54,35,accent,-4,.11,310,'land')+
   approvedSpecialText(title,800,157,1450,114,83,42,Y,-3,'special-title','text-transform:uppercase;paint-order:stroke fill;-webkit-text-stroke:.1em var(--i);text-shadow:5px 7px var(--i);')+
   div('full special-effect-art',caseArt,'','data-effect-kind="'+esc(kind)+'" data-special-effect="new"')+
   box(0,622,1600,278,bg('#11101be8')+'border-top:7px solid var(--i);')+detail;
}
/* A dedicated illustrated broadcast lane. The caller supplies only the exact
   currently visible public cue; no narration or game facts are inferred here. */
function approvedNarratorScene(v,c,content){
  const cue=c.narrator;
  const valid=!!cue&&typeof cue.id==='string'&&cue.id.length>0&&v.phaseId!=null&&cue.phaseId===v.phaseId&&typeof cue.text==='string'&&cue.text.trim().length>0;
  if(!c.narratorEnabled&&!valid)return content;
  const visible=valid&&!(v.phase==='reveal'&&v.speakerStage==='speaking');
  // Limit only the visual caption; the sound mixer plays the full public script.
  // Never look at v.narrator/spokenText: that may contain an unplayed cue.
  const source=visible?cue.text.trim().replace(/\s+/gu,' '):'';
  const chars=Array.from(source);
  const caption=chars.length>220?chars.slice(0,217).join('').replace(/\s+\S*$/u,'')+'…':source;
  const talking=!!(visible&&cue.speaking);
  const size=chars.length<=80?36:chars.length<=148?32:23;
  return '<div class="approved-narrator-scene">'+content+'</div>'+
    '<div class="approved-narrator-lane'+(talking?' is-speaking':'')+'"'+(visible?' data-narrator-cue="'+esc(cue.id)+'"':'')+'>'+
      '<div class="approved-narrator-portrait" aria-hidden="true">'+radio(talking)+'</div>'+
      '<div class="approved-narrator-air" aria-hidden="true"><i></i><i></i><i></i></div>'+
      (visible?'<div class="approved-narrator-bubble" role="status"><span style="font-size:'+size+'px">'+esc(caption)+'</span></div>':'<div class="approved-narrator-idle" aria-hidden="true"></div>')+
    '</div>';
}

/* Pure CSS catastrophe markup. No DOM access, timers, event handlers, or
   per-frame JavaScript. Repeated public state yields byte-identical markup
   and existing patchTV preserves animation node identity. */
const approvedCataThemes=Object.freeze({
 "05":Object.freeze({key:"climate",title:"Климатическая катастрофа"}),
 "13":Object.freeze({key:"tsunami",title:"Цунами"}),
 "23":Object.freeze({key:"ecosystem",title:"Сверхэволюция экосистемы"}),
 "26":Object.freeze({key:"solar",title:"Солнечный супер-шторм"}),
 "28":Object.freeze({key:"oil",title:"Великий нефтяной кризис"})
});
const approvedCataMany=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const approvedCataEscape=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const approvedCataClimate=()=>approvedCataMany(10,i=>'<i class="acx-ripple" style="--x:'+(820+i*93%720)+'px;--y:'+(670+i*53%190)+'px;--w:'+(100+i%5*32)+'px;--r:'+(-5+i%4*4)+'deg;--d:-'+i*.4+'s"></i>');
const approvedCataTsunami=()=>'<div class="acx-wave-crash"><div class="acx-curl"></div><div class="acx-water-plane"></div><div class="acx-stream"></div><div class="acx-crest"></div>'+approvedCataMany(17,i=>'<div class="acx-foam" style="--x:'+(56+i*29%250)+'px;--y:'+(212+i*53%216)+'px;--w:'+(13+i%5*7)+'px;--h:'+(10+i%3*5)+'px;--r:'+(-20+i*9%65)+'deg;--d:-'+i*.19+'s"></div>')+'</div>'+approvedCataMany(11,i=>'<i class="acx-ripple" style="--x:'+(830+i*81%720)+'px;--y:'+(660+i*43%190)+'px;--w:'+(100+i%5*36)+'px;--r:'+(-6+i%4*4)+'deg;--d:-'+i*.3+'s"></i>');
const approvedCataEcosystem=()=>'<div class="acx-earth"></div><div class="acx-vines">'+approvedCataMany(7,i=>'<div class="acx-vine" style="--x:'+(30+i*140%680)+'px;--w:'+(70+i%3*40)+'px;--h:'+(350+i*97%440)+'px;--r:'+(-33+i*19%65)+'deg;--d:-'+i*.6+'s">'+approvedCataMany(4,j=>'<div class="acx-leaf" style="--x:'+(j%2?-125:30)+'px;--y:'+(60+j*90)+'px;--r:'+(j%2?-25:60)+'deg"></div>')+approvedCataMany(2,k=>'<i class="acx-tendril" style="--y:'+(115+k*147)+'px;--r:'+(k%2?34:-32)+'deg"></i>')+'</div>')+'</div><div class="acx-plant-flower">'+approvedCataMany(7,i=>'<div class="acx-petal" style="--r:'+i*51.43+'deg"></div>')+'<div class="acx-maw"></div></div>'+approvedCataMany(24,i=>'<i class="acx-spore" style="--x:'+(900+i*97%650)+'px;--y:'+(130+i*77%620)+'px;--s:'+(12+i%5*4)+'px;--d:-'+i*.29+'s"></i>');
const approvedCataSolar=()=>'<div class="acx-aurora"></div><div class="acx-aurora acx-second"></div><div class="acx-flare"></div><div class="acx-sun-core">'+approvedCataMany(5,i=>'<i class="acx-sunspot" style="--x:'+(130+i*77%290)+'px;--y:'+(88+i*101%335)+'px;--w:'+(33+i%3*13)+'px;--r:'+(-45+i*25)+'deg"></i>')+'</div><div class="acx-powerwire"></div><div class="acx-powerline">'+approvedCataMany(3,i=>'<i style="--y:'+(30+i*70)+'px"></i>')+'</div>'+approvedCataMany(9,i=>'<i class="acx-spark" style="--x:'+(1050+i*51%460)+'px;--y:'+(340+i*89%400)+'px;--d:-'+i*.43+'s"></i>');
const approvedCataOil=()=>approvedCataMany(12,i=>'<div class="acx-smoke" style="--x:'+(900+i*83%580)+'px;--y:'+(150+i*53%320)+'px;--w:'+(110+i%5*35)+'px;--h:'+(75+i%3*25)+'px;--d:-'+i*.41+'s"></div>')+'<div class="acx-oilground"></div><div class="acx-oil-puddle"></div><div class="acx-rig"><div class="acx-support"></div><div class="acx-brace"></div><div class="acx-brace acx-right-brace"></div><div class="acx-beam"></div><div class="acx-pivot"></div><div class="acx-base"></div></div>'+approvedCataMany(4,i=>'<div class="acx-barrel" style="--x:'+(945+i*135)+'px;--y:'+(20+i%2*52)+'px;--r:'+(-9+i*8)+'deg"></div>')+'<div class="acx-oil-drop"></div>';
const approvedCataExtra={climate:approvedCataClimate,tsunami:approvedCataTsunami,ecosystem:approvedCataEcosystem,solar:approvedCataSolar,oil:approvedCataOil};
function approvedCatastropheIntro(v,c={}){
 if(v?.phase!=="intro"||v?.introBeat!=="catastrophe")return null;
 const story=v.scenario||{},theme=approvedCataThemes[String(story.id||"")],title=String(story.title||"").trim(),description=String(story.description??story.intro??"").trim();
 // Only the five reviewed designs at their reviewed copy density. Custom
 // and long variants fall through to approvedOpening, not truncated.
 if(!theme||title!==theme.title||!description||Array.from(description).length>260)return null;
 const words=title.split(/\s+/),line1=words.shift(),line2=words.join(" "),key=theme.key;
 const rear=approvedCataMany(15,i=>'<div class="acx-building" style="--x:'+(480+i*85)+'px;--w:'+(86+i%4*22)+'px;--h:'+(180+i*83%220)+'px;--ground:280px;--c:#52636e;--rot:0deg;--lit:.30;--d:-'+i*.19+'s"></div>');
 const front=approvedCataMany(10,i=>'<div class="acx-building" style="--x:'+(700+i*101)+'px;--w:'+(98+i%4*15)+'px;--h:'+(230+i*109%260)+'px;--ground:185px;--c:'+['#374253','#5d585a','#70584e','#34485c'][i%4]+';--rot:'+[-3,1,0,4,-4,1,0,3,-2,4][i]+'deg;--lit:'+(.65-i%3*.16)+';--d:-'+i*.29+'s"><span class="acx-roof-rim"></span>'+(i%3===0?'<span class="acx-aerial" style="--ax:34px"></span>':'')+'</div>');
 const cloud=key==="climate"?'<div class="acx-storm">'+approvedCataMany(5,i=>'<div class="acx-cloud acx-cl'+(i+1)+'" style="--d:-'+[1,2,3,4,6][i]+'s"></div>')+'</div><div class="acx-lightning"></div>':'';
 const wind=key==="climate"?'<div class="acx-wind">'+approvedCataMany(7,i=>'<i style="left:'+(i*61%210)+'px;top:'+(i*33)+'px;--d:-'+i*.41+'s"></i>')+'</div>':'';
 const water=(key==="climate"||key==="tsunami")?'<div class="acx-water">'+[['12px','-2deg','#5dbbbb','-3s'],['89px','3deg','#21899d','-1s'],['170px','-2deg','#186780','-4s']].map(([top,r,col,d])=>'<div class="acx-wave-band" style="--top:'+top+';--r:'+r+';--water:'+col+';--d:'+d+'">'+approvedCataMany(8,i=>'<i style="--x:'+i*260+'px"></i>')+'</div>').join("")+'</div>':'';
 const splash=key==="climate"?'<div class="acx-splash">'+approvedCataMany(8,i=>'<i style="--x:'+(i*48)+'px;--y:'+(85+Math.abs(i-4)*16)+'px;--h:'+(70+i*11%100)+'px;--w:'+(35+i*9%40)+'px;--r:'+(-45+i*12)+'deg"></i>')+'</div>':'';
 const rain=key==="climate"?'<div class="acx-rain">'+approvedCataMany(68,i=>'<i style="--x:'+(i*137%1850)+'px;--y:'+(i*239%1140)+'px;--h:'+(35+i*31%91)+'px;--dur:'+(.68+(i%9)*.055)+'s;--d:-'+i*.122+'s"></i>')+'</div>':'';
 return '<section class="approved-catastrophe-intro" data-scene="'+key+'" data-scenario="'+approvedCataEscape(story.id)+'" aria-label="'+approvedCataEscape(title)+'"><div class="acx-art" aria-hidden="true"><div class="acx-sky-cast"></div>'+cloud+'<div class="acx-city acx-rear">'+rear+'</div><div class="acx-city acx-front">'+front+'</div>'+(key==="climate"?'<div class="acx-tower"></div>':'')+wind+water+splash+rain+'<div class="acx-extra">'+approvedCataExtra[key]()+'</div></div><div class="acx-foreground" aria-hidden="true"></div><div class="acx-titlebox" data-short="'+(!line2)+'"><span class="acx-eyebrow">Экстренное сообщение</span><h1 class="acx-heading">'+approvedCataEscape(line1)+(line2?'<span>'+approvedCataEscape(line2)+'</span>':'')+'</h1></div><section class="acx-copy" aria-label="Описание катастрофы"><p>'+approvedCataEscape(description)+'</p></section></section>';
}

// A continuing set can close around its actors. Start a new set behind
// closed steel instead of cutting to a blank frame while the doors travel.
function shutters(continuous){
return many(2,i=>box(i?798:-34,-12,837,934,`--off:${i?1:-1}00%;animation:${continuous?'door .82s':'sl-unlock .64s'} cubic-bezier(.36,0,.24,1) both;`,fullArt(i?'shutter-r':'shutter-l',all('','background:repeating-linear-gradient(90deg,#181925 0 15px,#383b51 15px 122px,#494b59 122px 128px);border:16px solid #10101b;')+box(i?10:750,0,63,940,'','','haz')+
many(2,j=>box(0,113+616*j,855,86,bg('#313545')+bk,many(8,k=>rivet(k*100+57,37,32))))+
box(i?15:657,388,154,128,bg('#525365')+bk+'border-radius:11px;',rivet(75,58,77)))))}
function switcher(kind,continuous){
  if(['shutter','seal'].includes(kind))return shutters(continuous)
  // Two short, raking side lights. Leave the speaker, caption and timer clear.
  const tone=({light:'#ffde84',bang:'#ffaf55',slam:'#ff702b',finish:'#ffbe56',alarm:'#ff4924',signal:'#66edce'})[kind]
  if(tone){
    const time=kind==='light'?.62:kind==='alarm'?.52:kind==='signal'?.4:.32
    return many(2,i=>box(i?1250:0,0,350,900,
      'background:linear-gradient('+(i?'270':'90')+'deg,'+tone+'a6,'+tone+'30 38%,transparent 100%);'+
      '--edge:'+(i?1:-1)+'00%;'+anim('sl-edge '+time+'s ease-out both'),
      box(i?335:0,0,15,900,bg(tone))))
  }
  if(kind==='cut')return box(0,-110,138,1179,'transform:skew(-20deg);animation:shaft .34s ease-in-out both;','','haz')
  return ''}
function entrance(kind){
  return ({light:'sl-settle .46s ease-out',push:'push .36s ease-out',pull:'closer .38s ease-out',
    down:'slideup .6s cubic-bezier(.63,0,.24,1)',cut:'sl-settle .32s ease-out',page:'sl-settle .38s ease-out',
    finish:'spread .47s ease-out',alarm:'sl-settle .34s ease-out',bang:'sl-settle .25s ease-out',
    pass:'sl-settle .22s ease-out',slam:'sl-settle .31s ease-out'})[kind]||''}

function approvedRender(v,ctx={}){
  if(!v||!v.tv)return null;
  approvedSetContentArt(v.contentArt,v.scenarioCatalog,v.contentAvatars,v.players||v.roster);
  const roster=Array.isArray(v.roster)?v.roster:[];
  const rosterBy=new Map(roster.map(p=>[p.id,p]));
  const players=(ctx.players||v.players||roster).map(p=>({...rosterBy.get(p.id),...p}));
  ppl.splice(0,ppl.length,...players.map(p=>String(p.name??'Участник')));
  approvedMoods=players.map(p=>approvedMood(v,p));
  avatars=players.map((p,i)=>Number.isInteger(p.avatar)&&p.avatar>=1&&p.avatar<=32?p.avatar-1:i%16);
  const c={...ctx,players,index:id=>players.findIndex(p=>p.id===id),name:id=>esc(players.find(p=>p.id===id)?.name??'Участник')};
  let html=approvedCatastropheIntro(v,c);
  if(html==null&&v.phase==="story-result"&&c.ability)html=approvedPlay(v,c);
  if(html==null)html=approvedStory(v,c);
  if(html==null)html=c.ability&&!["reveal","defense","vote","runoff","lobby","rules"].includes(v.phase)?approvedPlay(v,c):null;
  if(html==null)html=approvedOpening(v,c);
  if(html==null)html=approvedPlay(v,c);
  if(html==null)return null;
  // Match the exact public cue to the visible effect. The global audio mixer remains the sole owner of audio.
  if(c.ability&&html.includes('Спецкарта'))html+='<span class="broadcast-ability approved-effect-marker" aria-hidden="true" data-ability-id="'+esc(c.ability.id)+'"></span>';
  return approvedNarratorScene(v,c,html);
}
function approvedGraphic(raw,size=48,cls="glyph",alt=""){
  // A block div inside an inline icon closes a surrounding <p> in the
  // HTML parser. Keep tooltips, verdicts and captions valid phrasing content.
  raw=raw.replace(/<(\/?)div(?=[ >])/g,'<$1span');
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
function approvedPortrait(avatar,size=72,mood='mini'){
  const n=Number(avatar);if(!Number.isInteger(n)||n<1||n>32||(n>16&&!authoredAvatars[n]))return '';
  size=Math.min(300,Math.max(20,Number(size)||72));
  const old=avatars;avatars=[n-1];
  try{return '<span class="approved-portrait" style="width:'+size+'px;height:'+size+'px;--approved-portrait-scale:'+size/200+'" aria-hidden="true"><span class="approved-portrait-inner">'+face(0,mood==='mini'?'mini':'main',mood)+'</span></span>';}finally{avatars=old;}
}
function approvedSpecialIcon(effectKind,params={},size=62,cls="special atlas-illustration"){
 const e={effectKind,storyEffect:{resourceId:params?.resourceId??params?.resource,delta:params?.delta}};
 if(!approvedIsNewSpecial(e))return '';
 return approvedGraphic('<span class="approved-icon-drawing" style="display:block;position:relative;width:200px;height:200px;isolation:isolate">'+approvedNewSpecialEmblem({},e,100,100,.66,true)+'</span>',size,cls);
}
window.ShlyuzApproved=Object.freeze({render:approvedRender,props:Object.freeze(Object.keys(inkProps)),portrait:approvedPortrait,icon:approvedIcon,specialIcon:approvedSpecialIcon,card:approvedCard,scenario:approvedScenario,setContentArt:approvedSetContentArt,
  roomMarkup:color=>roomDrawings.get(color),
  turnNotice:approvedTurnNotice,
  transition:(kind,continuous)=>({overlay:switcher(kind,continuous),entrance:entrance(kind)})});

})();
