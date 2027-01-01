/* Approved stage compositions, driven exclusively by the public game view. */
function approvedTurnNotice(v){
  const f=v.speakerStage==='speaking'&&v.floor;
  if(f)return box(41,14,668,153,'',
    tag((f.locked?'Вопрос принят':'Вопрос из зала')+' · ×'+Number(f.support),325,25,26,f.locked?Y:M,-2,0,350,'')+
    copy(esc(f.text),333,99,648,96,34,'color:#ffefca;font-family:body;line-height:1.13;text-wrap:balance;',''),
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
        copy(label(value),180,405,317,147,approvedTypeSize(value,310,145,39,6,16,true),'font-family:head;color:var(--i);text-transform:uppercase;overflow-wrap:anywhere;text-wrap:balance;line-height:1.05;',''));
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
    const glyph=(t,xp,yp,siz,col=I,w=160)=>copy(t,xp,yp,w,siz*1.35,siz,'font-family:head;color:'+col+';','');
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
              'color:var(--i);font-family:head;font-size:'+f+'px;line-height:1.04;',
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
          center(nameX,y,nameW,step-4,'font-family:head;font-size:'+font+'px;color:var(--i);line-height:1.04;justify-content:center;text-transform:uppercase;',
            '<span class="approved-tally-name" title="'+label(raw)+'">'+label(raw)+'</span>','text')+
          box(barX,y-Math.min(11,step*.17),barW,Math.min(22,step*.34),'',
            count(c)>0?div('approved-tally-fill'+(pid===id?' is-out':''),'',
              'width:'+100*count(c)/max+'%;--hit:'+(.52+row*.037)+'s;'):'','approved-tally-track')+
          copy(String(c),x+(dense?322:640),y,dense?36:68,step,Math.min(dense?27:40,step*.64),'color:var(--i);font-family:head;',''),
          '', 'data-tally-player="'+label(pid)+'"');
      }).join('');
      return skyline()+all('','background:#16121c76;')+tag(tally.method==='draw'?'Решил жребий':'Решение группы',462,132,42,Y,-5,.27,444)+star(444,421,716,560,I,13,.71,0,'in',.19)+
        h(id,430,395,2.34,8,'up',.12)+n(id,438,586,61,-4,.58,P,480)+
        center(458,707,622,114,rot(-9)+bg(R)+bk+'box-shadow:inset 0 0 0 6px var(--a),inset 0 0 0 10px var(--i);font-size:64px;color:var(--i);animation:stamp .34s cubic-bezier(.2,.8,.2,1) 1.1s both;','На поверхность','text label')+
        box(809,132,panelW,630,rot(2)+bg(P)+bk+sh+dly(.4),tag('Итоги голосования',panelW/2-6,30,38,Y,-5,.51,450)+
          rowsArt+copy('Бюллетени: '+count(tally.ballots)+' · учтено: '+pairs.reduce((a,[,c])=>a+count(c),0),panelW/2-6,575,660,55,33,'color:var(--i);','fade',.9),'zip right shade')+
        copy(alive.length>v.capacity?'Лагерь на связи! Вопросы с двойным весом и личный прогноз на изгнание':'Последний совет дают все, даже из лагеря',800,841,1480,67,34,'color:#ffefca;font-family:bold;','fade',1.45);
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
              pin(w/2,9)+h(g.playerId,53,70,.49,-6,'in',.4)+copy(nm(g.playerId)+' · '+label(g.title),w*.58,70,w*.68,62,cols===4?22:30,'font-family:head;color:var(--i);overflow-wrap:anywhere;','')+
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
                copy(show.map(g=>nm(g.playerId)).join(' · ')+(a.winners.length>3?' · ещё '+(a.winners.length-3):''),w/2,278,w-30,106,awards.length===4?21:26,'font-family:head;color:var(--i);overflow-wrap:anywhere;line-height:1.04;','fade',.62)+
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
