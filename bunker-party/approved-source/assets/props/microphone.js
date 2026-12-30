function mic(x,y,s,r,pass=false,t=.2){
return place(art('microphone',130,232,box(57,130,17,97,bg(I))+box(4,67,122,108,'border:13px solid var(--i);border-top:none;border-radius:0 0 44% 44%;')+box(18,0,94,149,'border:9px solid var(--i);border-radius:54px;background:repeating-linear-gradient(0deg,#f3d9a3 0 9px,#272938 10px 18px);overflow:hidden;',box(28,0,15,144,bg('#ffde93'))+disc(38,70,43,43,Y,bk))),x,y,130,232,s,r,pass?'':'woosh',t,pass?anim('micpass .66s ease both'):anim('arc .58s var(--e) .24s both'))}

