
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
