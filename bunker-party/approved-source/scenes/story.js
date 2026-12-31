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
      div('story-option-label',approvedStoryWords(label),'font-family:head;text-transform:uppercase;font-size:'+labelSize+'px;line-height:1.04;overflow-wrap:anywhere;max-width:100%;')+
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
   (vote?tag('Голоса  '+(Number(ballot.submitted)||0)+' / '+(Array.isArray(ballot.eligible)?ballot.eligible.length:Number(ballot.eligible)||0),1139,opts.length>=3?667:653,29,Y,-2,0,244,'')+center(1440,opts.length>=3?662:640,170,61,'display:grid;place-items:center;font-family:head;font-size:'+(opts.length>=3?43:49)+'px;line-height:1;color:var(--p);paint-order:stroke fill;-webkit-text-stroke:5px var(--i);text-shadow:4px 5px var(--i);','<span id="timer" aria-label="Время голосования"></span>')+approvedStoryRoster(v,ctx,ballot):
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
