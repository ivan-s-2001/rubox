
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
const ppl=[]
const tones=['#ff8427','#40d4bd','#ffc43d','#fc8099','#adb1ff','#adcd52','#f75932','#ffe6a5','#89c7ff','#ea622c','#66ddb4','#ca95d5','#b6c761','#e89d54','#e2777d','#6bc6e8']
let avatars=[...ppl.keys()]
function face(idx,view='main'){
let i=avatars[idx],t=tones[i],j=i%8,m=j%2==0?1:-1,simp=view=='mini',tall=j==3,glass=j==1||j==4,angry=j==2||j==6
// The first five approved portraits are intentionally preserved verbatim.
// Remaining portraits use their own CSS silhouettes, not recoloured earlier heads.
// These are mascots: accessories never depend on the assigned profession/biology.
if(i>=5 && i<=15){
  const k=i-5, light='#fff1ca', outline='border:7px solid '+I+';',
    bevel=(depth=8,shadow='#40243b48')=>'box-shadow:inset '+depth+'px '+Math.max(3,depth-2)+'px #fff5,inset -'+(depth+3)+'px -'+depth+'px '+shadow+',0 4px #0e0e1866;',
    tone=(base)=>'linear-gradient(145deg,#fff4 0%,transparent 34%,#30152c0e 58%,#30152c36 100%),'+base,
    form=(x,y,w,h,fill,border,st='',inner='',texture=false)=>box(x,y,w,h,bg(tone(fill))+outline+'border-radius:'+border+';'+bevel(6)+st,inner,texture?'shade':''),
    lob=(x,y,w,h,fill,angle=0)=>disc(x,y,w,h,tone(fill),outline+rot(angle)+bevel(5),'','shade'),
    peak=(x,y,w,h,fill,angle=0)=>center(x,y,w,h,rot(angle)+bg(I)+'clip-path:polygon(44% 0,100% 100%,0 100%);',
      box(w*.12,h*.18,w*.76,h*.74,bg(tone(fill))+'clip-path:polygon(44% 0,100% 100%,0 100%);',box(w*.12,h*.12,w*.17,h*.48,bg('#fff5')+rot(-13)))),
    bar=(x,y,w,h,fill,angle=0)=>center(x,y,w,h,bg(tone(fill))+outline+rot(angle)+'border-radius:23px;'+bevel(5)),
    shell=(x,y,w,h,rad,more='')=>form(x,y,w,h,t,rad,bevel(10,'#32162855')+more,
      box(w*.2,13,w*.47,10,'background:#fff4;border-radius:100%;transform:rotate(-9deg)')+
      disc(w*.24,h*.78,26,17,'#ffb07288')+disc(w*.74,h*.79,26,17,'#ffb07288'),true),
    earPad=(x,y,w,h,fill,angle=0)=>disc(x,y,w,h,tone(fill),outline+rot(angle)+bevel(6,'#251a34aa'),
      disc(w*.37,h*.37,w*.48,h*.53,'#432f4d','border:4px solid '+I+';box-shadow:inset 4px 4px #ffffff36;'),'shade'),
    brow=(x,y,w=49,r=0,h=13)=>center(x,y,w,h,bg(I)+rot(r)+'border-radius:60% 51% 20% 27%;',box(w*.17,1,w*.52,3,bg('#4b4450')+'border-radius:100%;')),
    eye=(x,y,w,h,slant=0,pupilW=19,pupilH=27,ir='#59463f',dx=0)=>disc(x,y,w,h,'radial-gradient(ellipse at 37% 30%,#fffced 0 38%,#ffedcb 60%,#d1ab83 100%)',
      'border:6px solid '+I+';'+rot(slant)+'box-shadow:0 3px #241b2f77,inset 2px 3px #fff7,inset -3px -4px #b58b662a;',
      center((w-12)/2+1+dx,(h-12)/2+1,pupilW+5,pupilH+5,'border-radius:50%;background:'+ir+';'+(simp?'':anim('gaze 5.2s ease-in-out '+(-i*.3)+'s infinite')),
        disc((pupilW+5)/2,(pupilH+5)/2,pupilW*.89,pupilH*.93,'#13121b','',disc(6,7,8,8,'white')+disc(pupilW-6,pupilH-6,4,4,'#e4d1ac')))),
    ringEye=(x,y,w,h,col,slant=0,dx=0)=>disc(x,y,w+15,h+15,tone(col),'border:4px solid '+I+';'+rot(slant)+'box-shadow:inset 0 0 0 3px #e6bf7d88,0 3px #1e1724;','')+eye(x,y,w,h,slant,19,27,'#655047',dx),
    wink=(x,y,w=42)=>center(x,y,w,21,'border:7px solid '+I+';border-bottom:0;border-left:0;border-right:0;border-radius:65% 65% 0 0;'+rot(-5)),
    mouth=(x,y,w=46,h=31)=>disc(x,y,w,h,'#201521','overflow:hidden;border:4px solid '+I+';box-shadow:inset 0 4px #070510;',
      disc(w*.49,h*.88,w*.7,h*.46,'linear-gradient(135deg,#ffc4a0,#f16f76 45%,#ad4456)')+box(w*.24,1,w*.42,4,bg('#fff0c8')+'border-radius:0 0 6px 6px;')),
    grin=(x,y,w=72,h=34)=>form(x-w/2,y-h/2,w,h,'#23141e','12px 12px 35px 35px','overflow:hidden;box-shadow:inset 0 6px #05040a;',box(4,1,w-22,12,bg('repeating-linear-gradient(90deg,#ffefd1 0 10px,#bea58e 10px 12px)')+'border-bottom:4px solid '+I)+disc(w*.47,h*.8,w*.5,12,'#e76a61')),
    blush=(x,y)=>disc(x,y,24,17,'#ffb07288','',many(3,a=>box(3+a*5,4,2,7,bg('#bc696b')+rot(20)))),
    curl=(x,y,w,h,fill,angle)=>center(x,y,w,h,'border:8px solid '+I+';background:'+tone(fill)+';border-radius:80% 34% 64% 30%;'+rot(angle)+bevel(6)+'overflow:hidden;',
      box(w*.15,h*.13,w*.17,h*.48,bg('#fff5')+'border-radius:70%;'+rot(7)),'shade'),
    eyeSet=html=>all(html,simp?'':anim('blink '+(3.4+i*.18)+'s '+(-i*.45)+'s infinite')),
    collar=(x,y,fill)=>disc(x,y,31,31,tone(fill),outline+bevel(3),disc(9,8,7,7,light)),
    mark=(x,y,fill=Y)=>disc(x,y,34,34,'#473643','border:5px solid '+I+';'+bevel(4),star(12,12,24,24,fill,5,.42)),
    bolt=(x,y,diam=12)=>disc(x,y,diam,diam,'#827c87','border:3px solid '+I+';box-shadow:0 2px #151320;',box(2,2,diam-7,2,bg(I)+rot(-32))),
    strip=(x,y,w,h,col,r=0)=>center(x,y,w,h,bg(tone(col))+outline+rot(r)+'border-radius:13px;'+bevel(4)),
    dash=(x,y,w,h,col,r=0)=>center(x,y,w,h,bg(col)+rot(r)+'border-radius:100%;');
  let body='';
  switch(k){
    case 0: // Speckled lime cyclops, single pointed crown and industrial ring.
      body=peak(100,31,83,56,t)+earPad(39,70,53,64,'#94b134',-24)+earPad(161,70,53,64,'#94b134',24)+
        shell(20,40,160,132,'44% 44% 42% 42%')+
        disc(100,98,112,100,tone('#4c5960'),outline+bevel(7,'#20202daa'),'','shade')+
        disc(100,98,93,85,'#d7a93b','border:5px solid '+I+';box-shadow:inset 0 0 0 3px #ffef85;')+
        eyeSet(eye(100,99,81,73,0,27,36,'#869147',2))+
        bolt(52,68,13)+bolt(148,68,13)+bolt(49,121,13)+bolt(151,121,13)+brow(102,57,38,-9,10)+
        blush(51,135)+blush(149,135)+grin(100,148,62,28)+mark(100,35,'#ffe294');
      break;
    case 1: // Coral horns, wide mask, snaggled smile and side plate.
      body=curl(46,45,54,76,'#ffc43d',-37)+curl(154,45,54,76,'#ffc43d',37)+shell(18,38,164,132,'39% 39% 46% 46%')+
        form(29,66,142,51,'#493747','16px 16px 30px 30px',bevel(3,'#211926ab'),box(17,0,96,7,bg('#927e7b')+'border-radius:7px;'),true)+
        eyeSet(eye(65,91,58,50,12,18,25,'#9b6447',4)+eye(135,91,58,50,-12,18,25,'#9b6447',1))+
        brow(64,67,50,15,12)+brow(137,66,49,-12,11)+mouth(100,140,68,35)+
        box(91,124,14,18,bg(light)+'border:3px solid '+I+';border-radius:4px;'+rot(-12))+
        many(3,a=>disc(49+a*9,126+a%2*4,5,5,I))+many(3,a=>disc(134+a*9,126+a%2*4,5,5,I))+
        strip(29,111,27,44,'#4c485c',-4)+bolt(29,101,12)+bolt(29,123,12)+
        dash(83,48,25,5,'#ffb18b',-5)+dash(112,48,13,5,'#ffb18b',4);
      break;
    case 2: // Cream cloud with sculpted tufts, bronze spectacles and warm beak.
      body=lob(55,43,69,66,t,-13)+lob(100,33,76,71,t)+lob(145,43,69,66,t,13)+
        shell(24,36,152,134,'45% 45% 49% 49%')+earPad(22,108,38,50,'#ffd978',11)+earPad(178,108,38,50,'#ffd978',-11)+
        strip(100,95,34,16,'#a1763f',0)+eyeSet(ringEye(67,94,53,62,'#b67e3e',-5)+ringEye(133,94,53,62,'#b67e3e',5))+
        brow(66,57,35,-8,11)+brow(135,57,35,5,9)+
        form(73,121,54,30,'#ffb444','48% 48% 46% 46%',bevel(3),box(8,7,24,3,bg(I))+dash(15,1,16,5,'#fff0b0'))+
        blush(51,137)+blush(149,137)+dash(79,20,23,5,'#fff8dd',-15)+dash(130,20,19,5,'#fff8dd',8);
      break;
    case 3: // Blue floppy ears and tucked fabric bands; blue muzzle with asymmetric grin.
      body=curl(32,74,46,116,'#507aa9',20)+curl(168,72,46,111,'#507aa9',-20)+shell(30,33,140,138,'43% 46% 42% 42%')+
        curl(67,32,31,40,t,-34)+strip(25,82,27,46,'#55536d',18)+strip(175,82,27,46,'#55536d',-18)+
        bolt(25,81,13)+bolt(175,81,13)+eyeSet(eye(70,92,55,57,-4,18,27,'#466e9a',-3)+eye(130,92,55,57,4,18,27,'#466e9a',-3))+
        brow(70,63,38,8,11)+brow(130,62,34,-8,10)+
        disc(100,138,84,48,tone('#d7efff'),outline+bevel(4),many(3,a=>disc(20+19*a,14,6,6,'#5279a4')),'shade')+
        disc(100,126,25,20,'linear-gradient(145deg,#626683,#151726 58%)','border:4px solid '+I+';',dash(8,3,7,4,'#b2c3d6'))+grin(100,151,35,19);
      break;
    case 4: // Copper fox-like outline, cream cheeks, slanted eyes and little neck cloth.
      body=peak(42,44,74,80,t,-21)+peak(158,44,74,80,t,21)+peak(45,48,38,48,'#ffedb9',-22)+peak(155,48,38,48,'#ffedb9',22)+
        shell(21,46,158,124,'46% 46% 65% 65%')+
        lob(58,126,69,61,'#ffe5b6',18)+lob(142,126,69,61,'#ffe5b6',-18)+
        eyeSet(eye(68,96,55,51,13,18,28,'#a26434',3)+eye(132,96,55,51,-13,18,28,'#a26434',1))+
        brow(65,66,49,15,12)+brow(136,66,48,-15,12)+disc(100,128,24,15,I)+dash(96,125,9,3,'#f1bd9b')+
        mouth(100,148,38,23)+many(2,a=>dash(50,127+a*8,23,4,'#ad7452',-13+a*12))+many(2,a=>dash(150,127+a*8,23,4,'#ad7452',13-a*12))+
        strip(102,164,81,27,'#4a4659',-4)+bolt(100,164,13);
      break;
    case 5: // Angular mint capsule, inset dark faceplate, ribbed ear hardware.
      body=bar(144,26,10,40,I,16)+disc(150,11,26,26,tone(Y),outline+bevel(2),disc(6,5,8,7,'#fff9c6'))+
        form(21,34,158,131,t,'26px 26px 35px 35px',bevel(9,'#297c6f99'),box(12,4,104,4,bg('#b5f6de')+'border-radius:10px;'),true)+
        strip(19,100,28,66,'#4b536b',0)+strip(181,100,28,66,'#4b536b',0)+
        many(3,a=>dash(19,84+a*15,12,6,'#a5a3ad'))+many(3,a=>dash(181,84+a*15,12,6,'#a5a3ad'))+
        form(33,50,134,91,'#343747','24px 24px 40px 40px','box-shadow:inset 6px 7px #13131c,inset -4px -7px #555168;',box(3,5,112,14,'background:#6e77864a;border-radius:100%;'),true)+
        eyeSet(eye(66,88,50,49,0,15,23,'#607c83')+eye(134,88,50,49,0,15,23,'#607c83'))+
        brow(65,62,37,8,9)+brow(133,62,37,-8,9)+form(75,117,50,22,'#20222a','8px 8px 12px 12px','',box(2,1,32,8,bg('repeating-linear-gradient(90deg,#ffd274 0 5px,#584b3f 6px 8px)')))+
        collar(44,150,Y)+collar(156,150,'#f64a28')+many(3,a=>bolt(85+a*15,150,10));
      break;
    case 6: // Plum jelly mascot with crown, stitched flower and split eyelid wink.
      body=lob(64,39,53,57,t)+lob(104,24,59,48,t)+lob(145,37,48,49,t)+
        shell(26,41,148,121,'48% 49% 29% 27%')+
        many(4,a=>lob(43+a*38,151,36,35,t,0))+eyeSet(ringEye(69,91,53,59,'#5d536a',-9)+wink(133,91,49))+
        brow(67,57,45,-8,12)+brow(133,62,48,-10,11)+
        mouth(102,127,42,37)+blush(139,118)+
        many(3,a=>dash(137+a*8,109+(a%2)*7,4,5,'#583d70'))+
        disc(148,40,48,48,'#56405b','border:4px solid '+I+';')+
        many(5,a=>disc(148+Math.cos(a*1.257)*16,40+Math.sin(a*1.257)*16,20,20,tone('#ffc43d'),'border:4px solid '+I+';box-shadow:inset 2px 3px #ffeb99;'))+disc(148,40,18,18,R,'border:4px solid '+I+';box-shadow:inset 2px 2px #ffb26a;');
      break;
    case 7: // Olive mushroom-like dome with riveted visor and heavy lens rims.
      body=shell(36,46,128,126,'40% 40% 42% 42%')+
        form(10,18,180,69,'#7d9446','95px 95px 18px 18px','box-shadow:inset 4px 8px #c9da79,inset -5px -5px #374c36,0 6px #242031;',many(3,a=>disc(39+a*43,29+a%2*9,27,19,tone('#ffdf84'),'border:4px solid '+I+';box-shadow:inset 2px 3px #fff3;')),true)+
        strip(100,79,159,18,'#3f4054',0)+bolt(36,79,11)+bolt(164,79,11)+
        eyeSet(ringEye(66,107,48,46,'#5c6473',-6)+ringEye(134,107,48,46,'#5c6473',6))+grin(100,147,69,33)+
        strip(100,167,78,24,'#935f38',-3)+dash(94,163,36,4,'#e1bd7b',-3);
      break;
    case 8: // Amber pear, curled leaves, small asymmetrical eyebrow and cheek seams.
      body=curl(103,28,44,43,'#5a9e70',-41)+curl(139,25,43,38,'#9bca66',42)+
        shell(24,34,152,138,'62% 62% 34% 34%')+
        strip(99,60,117,20,'#6f546b',-7)+bolt(47,66,13)+bolt(151,54,13)+
        eyeSet(eye(69,91,54,56,-8,18,27,'#805a36',2)+ringEye(132,91,47,50,'#ae713e',6,1))+brow(69,65,41,-10,11)+
        earPad(46,128,32,24,'#c7703a')+earPad(154,128,32,24,'#c7703a')+
        mouth(100,145,38,30)+disc(100,123,14,10,I)+dash(96,120,7,3,'#ffd582')+
        many(3,a=>dash(62+a*7,113,4,5,'#b96b48'));
      break;
    case 9: // Rose butterfly-like side fins, inner shell lines and double tooth grin.
      body=curl(37,64,59,78,'#ae5676',-28)+curl(163,64,59,78,'#ae5676',28)+
        curl(28,124,48,51,'#f2b7c9',19)+curl(172,124,48,51,'#f2b7c9',-19)+
        disc(37,65,25,44,'#8f4267','border:4px solid '+I+';'+rot(-28)+bevel(3))+disc(163,65,25,44,'#8f4267','border:4px solid '+I+';'+rot(28)+bevel(3))+
        shell(40,38,120,128,'50% 50% 44% 44%')+
        disc(69,92,63,64,tone('#844363'),'border:4px solid '+I+';'+bevel(4))+disc(131,92,63,64,tone('#844363'),'border:4px solid '+I+';'+bevel(4))+
        eyeSet(eye(69,91,49,56,-8,17,29,'#7d4a66')+eye(131,91,49,56,8,17,29,'#7d4a66'))+
        brow(68,59,40,-9,10)+brow(132,60,40,12,10)+mouth(100,139,52,41)+
        many(2,a=>box(84+a*16,121,13,16,bg(light)+'border:3px solid '+I+';border-radius:4px;'))+
        blush(56,126)+blush(144,126)+collar(30,130,Y)+collar(170,130,Y);
      break;
    case 10: // Aqua sawtooth crest and striped ear hardware with slanted visor.
      body=many(5,a=>peak(35+a*32,36+(a===2?-8:0),51,52,'#348cbb',a*8-16))+
        shell(15,46,170,119,'46% 46% 38% 38%')+
        form(6,83,32,52,'#3e5e8a','18px 5px 5px 18px','',many(3,a=>box(3,6+a*11,15,4,bg(light))))+
        form(162,83,32,52,'#3e5e8a','5px 18px 18px 5px','',many(3,a=>box(3,6+a*11,15,4,bg(light))))+
        strip(100,69,138,24,'#455475',-3)+bolt(41,68,11)+bolt(159,68,11)+
        eyeSet(eye(66,91,59,56,0,20,28,'#476b91',-1)+eye(134,91,59,56,0,20,28,'#476b91',-1))+
        brow(64,66,45,10,12)+brow(135,64,48,-9,11)+grin(100,140,86,36)+mark(100,43,'#ffdc6b')+bolt(39,132)+bolt(161,132);
      break;
  }
  return all(fullArt('head-'+String(i+1).padStart(2,'0')+(simp?'-mini':''),body),simp?'':anim('headbob '+(.81+i*.039)+'s ease-in-out '+(-i*.29)+'s alternate infinite'));
}
let ear=(x,r,h=54)=>center(x,57,51,h,bg(t)+bk+rot(r)+'border-radius:65% 35% 45% 28%;box-shadow:inset 0 0 0 9px '+t+',inset 0 0 0 30px #4c263a;')
let hat=[
box(53,26,93,30,bg('#493c39')+bk+'border-radius:18px;',many(2,k=>disc(15+52*k,10,49,42,'linear-gradient(130deg,#99fff3 26%,#263138 27% 64%,#6e938c 65%)',bk+'box-shadow:inset 0 0 0 4px #efb339;'))),
box(79,20,45,38,bg(P)+bk+'border-radius:12px;',box(12,2,9,22,bg(R))+box(5,9,23,9,bg(R))),
box(19,24,160,50,bg(t)+bk+'border-radius:80px 80px 7px 6px;box-shadow:inset 0 7px #ffec91;',box(50,-19,44,55,bg(t)+bk+'border-radius:10px;border-bottom:0')+box(-14,38,177,20,bg(t)+bk+'border-radius:17px;')),
box(75,35,59,15,bg('#b91e46')+bk+'border-radius:9px;'),
box(39,7,118,53,bg('#47376f')+bk+rot(-6)+'border-radius:4px 4px 14px 14px;box-shadow:inset 0 -12px #fb846f;',box(-28,39,164,18,bg('#47376f')+bk+'border-radius:50%')),
star(101,33,145,60,t,8,.52),
center(103,46,149,49,bg('#263237')+bk+rot(7)+'border-radius:62% 40% 20% 20%',disc(74,17,28,28,P,bk)),
disc(60,40,49,46,t,bk)+disc(98,25,61,49,t,bk)+disc(139,42,52,48,t,bk)
][j]
let ears=j==0||j==1?ear(48,-23,76)+ear(149,24,76):j==3?ear(66,-17,105)+ear(130,24,105):j==2||j==5?disc(43,54,55,53,t,bk)+disc(155,54,55,53,t,bk):j==4?ear(37,-34)+ear(164,29):''
let pupil=(x,k)=>disc(x,97,glass?65:60,glass?62:54,P,'border:7px solid '+I+';'+rot((k?-1:1)*(angry?13:-5))+(glass?'box-shadow:0 0 0 4px #f4a731;':''),disc(23+m*6,20,18,j==4?15:25,I,simp?'':'animation:gaze 5.2s ease-in-out '+(-i*.3)+'s infinite;',disc(6,7,6,6,'white')))
let faceC=ears+box(18,33,164,140,bg(t)+'border:8px solid '+I+';border-radius:48% 49% 38% 40%;box-shadow:inset -12px -13px #3216284a,inset 8px 8px #fff4;',many(2,k=>disc(12+k*122,86,32,31,'#ffb07288')),'shade')+
many(2,k=>box(7+k*160,82,28,56,bg('#474669')+bk+'border-radius:11px;'))+
(j==4?disc(100,99,157,72,I):'')+
all(pupil(67,0)+pupil(131,1),simp?'':`animation:blink ${3.4+i*.18}s ${-i*.45}s infinite;`)+
(angry||j==0?many(2,k=>center(67+k*65,74,55,10,bg(I)+'border-radius:10px;'+rot((k?-1:1)*(angry?15:4)))):'')+
hat+
(i>=8?center(91,41,108,23,bg(R)+bk+rot(-6),'')+star(95,40,33,33,Y,5,.5):'')+
(j==3||j==1?
disc(99,133,25,18,I)+box(95,136,7,16,bg(I))+disc(99,151,35,19,I,'overflow:hidden;',disc(17,18,24,18,'#ff6e64'))+many(2,k=>center(25+k*150,145,41,5,bg(I)+rot(k?13:-13)))
:j==4?disc(100,131,39,24,I)+box(74,143,54,22,bk+bg('repeating-linear-gradient(90deg,ivory 0 9px,#37232e 9px 12px)')+'border-radius:0 0 19px 18px;'+rot(-4)):
disc(100,142,77,69,'#343343',bk,disc(32,28,46,45,'repeating-linear-gradient(0deg,#96959c 0 4px,#26202d 5px 10px)',bk))+many(2,k=>disc(49+k*102,146,40,39,t,bk,disc(14,14,16,16,I))))
return all(fullArt('head-'+String(i+1).padStart(2,'0')+(simp?'-mini':''),faceC),simp?'':`animation:headbob ${.81+i*.039}s ease-in-out ${-i*.29}s alternate infinite;`)
}
function head(i,x,y,s=1,r=0,cl='up',d=.2,v='main',st=''){
return place(face(i,v),x,y,200,184,s,r,cl,d,st)}
function nam(i,x,y,sz=35,r=0,t=.25,col=P,w=0,cl='in'){
let n=String(ppl[i]??'Участник'),lim=w||Math.max(135,n.length*sz*.59+32)
const shortSize=Math.min(sz,(lim-14)/Math.max(1,n.length*.67))
if(shortSize>=Math.max(19,sz*.72))return tag(esc(n),x,y,shortSize,col,r,t,lim,cl)
const f=Math.max(15,Math.min(sz,Math.floor((lim-16)/(Math.min(n.length,Math.ceil(n.length/2)+3)*.52))))
return center(x,y,lim,Math.max(51,f*2.35),rot(r)+dly(t)+'font-size:'+f+'px;'+bg(col)+'color:'+(col==I||col==R?P:I)+';border:4px solid var(--i);box-shadow:0 6px var(--i);padding:3px 6px;', '<span title="'+esc(n)+'" class="approved-name-text">'+esc(n)+'</span>', 'approved-name text '+cl)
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

