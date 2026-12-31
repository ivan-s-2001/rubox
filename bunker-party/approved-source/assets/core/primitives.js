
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
