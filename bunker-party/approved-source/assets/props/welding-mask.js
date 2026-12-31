function weldingMask(x,y,s=1){
 const body=box(38,33,202,225,'border:9px solid var(--i);border-radius:27px 27px 67px 67px;background:#536977;box-shadow:inset -25px -13px #273342,0 8px var(--i);',
  box(12,21,160,79,bk+bg('#1b2b35')+'border-radius:8px;',box(8,9,131,45,bg('#66edce')+'border-radius:4px;',box(16,4,29,39,bg('#9affdc')+rot(23))+box(68,4,14,38,bg('#9affdc')+rot(23))))+
  box(33,128,134,40,bk+bg('#405264')+'border-radius:8px;',many(3,i=>box(7,4+i*8,104,4,bg(I))))+
  many(2,i=>disc(22+i*142,106,12,12,I)));
 const sparks=box(226,8,79,111,anim('weld-flash 1.9s ease infinite;'),star(39,49,81,91,Y,7,.38)+star(40,49,55,56,P,7,.39))+zig(272,141,32,56,20,R,'');
 return place(art('prop-welder',310,300,body+sparks),x,y,310,300,.83*s,10)
}
