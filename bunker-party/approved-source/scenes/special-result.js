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
 return disc(x,y,size,size,c,bk+sh,center(size/2-6,size/2-6,size-12,size-12,'display:grid;place-items:center;font-family:head;font-size:'+Math.round(size*.63)+'px;line-height:1;color:'+I+';',esc(t)));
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
 return center(x,y,w,h,'display:grid;place-items:center;text-align:center;overflow-wrap:anywhere;white-space:normal;font-family:head;font-size:'+size+'px;line-height:1.04;color:'+color+';'+rot(angle)+extra,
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
