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
