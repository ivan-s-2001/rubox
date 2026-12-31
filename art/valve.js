function valve(x=0,y=0,s=1){
return place(art('wheel',350,350,disc(175,175,338,338,'transparent','border:32px solid #ec4424;outline:10px solid var(--i);box-shadow:inset 0 0 0 10px var(--i),inset 0 12px #08071870,0 18px var(--i);')+
center(175,175,0,0,'',ring(151,6,r=>center(r/2,0,r,33,bg('#e94524')+'border-top:7px solid #1b1120;border-bottom:7px solid #1b1120;box-shadow:inset 0 6px #ff8752;')))+disc(175,175,99,99,'#fc612c','border:10px solid var(--i);',rivet(40,40,52))),
x,y,350,350,s,4,'',0,anim('turn .97s var(--e) .24s both'))}
