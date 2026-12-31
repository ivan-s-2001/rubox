/* Opening direction, adapted from the approved CSS storyboard.
   Called inside the art/world closure. The server owns every game fact. */
/* Reuse the illustrated city geometry, but direct its lighting and weather by
   the actual catastrophe, rather than replaying the sample solar event. */
function approvedCatastropheSky(s,cfg){
  const custom=approvedCustomScene(s);if(custom)return custom+all('','background:linear-gradient(90deg,#100f18a0,transparent 71%),linear-gradient(0deg,#100f18a8,transparent 43%);');
  const id=String(s?.id||''), cold=id==='05';
  const sea=id==='13', strange=id==='26', bio=id==='23', blackout=id==='28';
  const filter=cold?'hue-rotate(170deg) saturate(.76) brightness(.77)':sea?'hue-rotate(157deg) saturate(.77) brightness(.85)':strange?'hue-rotate(242deg) saturate(.78) brightness(.75)':bio?'hue-rotate(47deg) saturate(.65) brightness(.75)':blackout?'saturate(.6) brightness(.53)':'';
  let sky=all(skyline(),filter?'filter:'+filter+';':'','approved-catastrophe-backdrop');
  if(cold)sky+=all(many(10,i=>disc(1020+i*55,126+i*53,7+i%4*3,7+i%4*3,'#ecfbff',anim('drift '+(4+i%4)+'s linear -'+i*.3+'s infinite'))),'opacity:.67;');
  else if(sea)sky+=all(many(4,i=>box(940,500+i*41,720,5,bg('#87e7ed')+'border-radius:50%;opacity:.23;'+anim('bob '+(2+i*.3)+'s ease-in-out infinite'))),'opacity:.72');
  else if(strange)sky+=center(1260,350,490,490,'border:10px dashed #e2c6ff55;border-radius:50%;'+rot(-18)+anim('fan 136s linear infinite'),disc(245,245,325,325,'transparent','border:5px solid #e8dcff42;'));
  else if(bio)sky+=all(many(12,i=>disc(1000+i*54%550,155+i*83%580,9+i%3*3,9+i%3*3,'#d7f0a744',anim('drift '+(3+i%5)+'s linear -'+i*.43+'s infinite'))),'opacity:.8');
  return sky+all('','background:linear-gradient(90deg,#100f1830,transparent 71%),linear-gradient(0deg,#100f18a8,transparent 43%);');
}
function approvedOpening(v,ctx) {
  const phase=v.phase, roster=ctx.players||v.players||v.roster||[];
  const s=v.scenario||{}, config=v.config||{}, n=roster.length;
  const text=x=>esc(x==null?'':String(x));
  const size=(x,max,cols,min=24)=>Math.max(min,Math.min(max,Math.floor(cols/Math.max(1,String(x||'').length))));
  const pad=x=>String(x).padStart(2,'0');
  const actor=(p,i,x,y,scale,compact=false)=>{
    const a=ctx.index(p.id), r=[-6,5,-4,4,-6,4][i%6];
    const maxW=compact?164:Math.min(236,Math.floor(1420/Math.max(1,n))-12);
    const raw=String(p.name||'Участник'), w=Math.min(maxW,Math.max(98,raw.length*(compact?13:19)+24));
    return head(a,x,y,scale,r,'up',.3+i*.062)+nam(a,x,y+87*scale,compact?23:35,-r*.63,.49+i*.05,P,w)+
      (p.online===false?tag('×',x+78*scale,y+22*scale,compact?23:31,R,4,.65,compact?34:48):
      p.ready!=null?check(x+78*scale,y+24*scale,scale*.88,!!p.ready,.45+i*.07):'');
  };
  const group=(list,lobby=true)=>{
    const len=list.length, cols=Math.ceil(len/Math.max(1,Math.ceil(len/8))), rows=Math.ceil(len/8), spacing=Math.min(282,1400/Math.max(1,cols));
    const scale=rows>1?.54:Math.min(1.16,spacing/230);
    return list.map((p,i)=>{
      const row=Math.floor(i/cols), count=Math.min(cols,len-row*cols), x=800+(i%cols-(count-1)/2)*spacing;
      const y=rows>1?(lobby?651:545)+row*137:lobby?710:640;
      return actor(p,i,x,y+(i%2?4:-3),scale,rows>1)+(!lobby&&rows===1?folder(x+72*scale,y+6,.24*scale,12,'woosh',.5+i*.1):'');
    }).join('');
  };
  if(phase==='lobby'){
    const ready=roster.filter(p=>p.ready&&p.online!==false).length, launch=n>=4&&ready===n;
    const url=(ctx.urls||v.urls||[])[0]||'';
    const display=String(url).replace(/^https?:\/\//i,'').replace(/\/$/,'');
    const ticket=place(fullArt('invite',all('',bg(P)+bk+sh,'shade')+box(5,359,325,41,'','','haz')+pin(162,-3))+
      center(166,49,310,47,'color:var(--i);font-size:36px','Камеру сюда!','label text')+
      box(61,89,210,210,'background:white;display:grid;place-items:center;',ctx.qr||'')+
      copy(display?text(display):'Адрес подключения',167,326,325,55,size(display,30,820,18),'color:var(--i);font-family:bold;overflow-wrap:anywhere;',''),
      1346,311,334,409,1,5,'land',.55);
    const logo=all(star(511,293,912,460,'#15141c',18,.76,-5)+star(527,275,870,440,'#ea4724',18,.74,-5)+star(530,266,844,433,'#131420',18,.68,-6)+
      box(194,145,681,260,rot(-7)+anim('rock 4s infinite'),many(4,i=>{
        const x=[87,260,465,623][i];
        return txt('ШЛЮЗ'[i],x,118,[233,228,249,233][i],Y,[-5,4,-2,7][i],'punch',.1+i*.086,240,`letter-spacing:-.03em;transform:rotate(${[-5,4,-2,7][i]}deg) scaleX(1.11);-webkit-text-stroke:25px var(--i);text-shadow:0 12px #ec5026,0 23px #110f16,8px 26px #0e0e15;`);
      }))+zig(151,213,62,107,-53,Y,'in',.4)+zig(908,114,64,96,39,Y,'in',.48),dly(.05),'in');
    return room('blue')+vault(730,421,1.32,true)+all('','background:linear-gradient(0deg,#12111e 0%,#11121d99 34%,#13121c84 75%,#10111a61);')+
      logo+tag('Останутся не все',535,432,45,P,-4,.59,470,'punch')+dj(1024,322,.81,12,'woosh',.42)+ticket+
      box(0,565,1600,345,'background:linear-gradient(#171625bb,#11111a);border-top:7px solid var(--i);',box(0,0,1600,20,'opacity:.9','','haz'))+
      tag(config.audience==='adult'?'Игра 18+':'Семейная игра',270,564,33,I,-3,.72,307)+
      tag('Прибыли  '+n+' / 16',654,569,37,Y,1,.75,339)+lampRack(1000,571,314,ready,n,launch)+
      tag(launch?'Все готовы!':'Готовы  '+ready+' / '+n,1320,565,34,launch?M:P,3,.8,265,launch?'approved-lock-label':'in')+
      (n?group(roster):copy('Подключитесь с телефона. Для старта нужно минимум четыре игрока.',800,730,1250,98,40,'','fade',.3));
  }
  if(phase==='rules'){
    const g=ctx.rules||v.rulesGuide||{},page=Math.max(1,Number(g.page||v.rulesGuide?.page)||1),total=v.rulesGuide?.total||4;
    const i=page-1, title=g.title||'',lead=g.lead||'',items=g.items||[];
    const capacity=v.capacity??Math.floor(n/2);
    const art=({survival:()=>txt(text(capacity),1082,415,291,Y,-8,'land',.2)+txt('из',1240,472,78,P,-9,'in',.36)+txt(text(n),1395,392,238,P,7,'land',.36),
      cards:()=>many(3,k=>place(cardBack(),1136+k*84,433-k*21,360,496,.78,-21+20*k,'woosh',.13*k)),
      shelter:()=>vault(1219,397,.76,true)+folder(1102,585,.55,-9,'woosh',.42)+tag('Схема меняется',1270,668,30,Y,-4,.56,410),
      discussion:()=>n?head(0,1219,397,1.91,7)+mic(1092,547,1,-17):mic(1219,397,1.4,-17),
      vote:()=>n>1?box(994,196,482,450,'',many(2,k=>head(k,118+k*236,233,1.19,k?6:-4,'up',.17+k*.14)+check(192+k*236,277,.8,k===1,.3))+
        tag(config.anonymousVote===false?'Открыто':'Тайно',233,400,34,Y,-4,.71)):folder(1219,397,1.8)
    })[g.key]||(()=>folder(1219,397,1.8));
    return room('green')+tag('Как играть   '+page+' / '+total,332,184,39,Y,-5,.08,374)+
      approvedHeadline(title,510,308,889,153,95,P,-4,'zip',.12)+
      copy(text(lead),536,425,905,105,size(lead,38,4800,25),rot(-2),'fade',.32)+
      star(1234,415,645,622,'#11212c',13,.79,-4,'in',.1)+art()+
      items.map((item,k)=>copy('<b>'+text(item.title)+'</b> · '+text(item.text),532,525+k*91,914,85,size(item.text,28,4000,21),'justify-content:flex-start;text-align:left;','fade',.58+k*.14)).join('')+
      dj(247,810,.61,8,'up',.2)+hand('Далее или пропуск — с телефона ведущего',865,820,42,-3,.43,1060);
  }
  if(phase==='intro'&&v.introBeat==='catastrophe'){
    const title=String(s.title||'Катастрофа'), desc=String(s.description||'');
    // Keep the large split headline without inserting hard-coded disaster text.
    const words=title.split(/\s+/), split=words.length>1?Math.max(1,Math.ceil(words.length/2)):1;
    const a=words.slice(0,split).join(' '), b=words.slice(split).join(' ');
    return approvedCatastropheSky(s,config)+tag('Экстренный выпуск',361,155,36,Y,-4,.45,408,'zip')+
      txt(text(a),583,b?302:380,size(a,145,1550,44),P,-5,'zip',.41,1080)+
      (b?txt(text(b),575,465,size(b,169,1520,44),Y,-5,'punch',.68,1080):'')+
      copy(text(desc),640,675,1100,205,size(desc,41,11300,23),'text-shadow:1px 3px 4px #0c0b10;','fade',1.1)+
      box(90,803,73,8,bg(R)+anim('lamp .79s infinite'))+copy('Сводка с поверхности',547,803,740,52,32,'color:#ffb16d;text-align:left;justify-content:flex-start;','fade',1.6);
  }
  if(phase==='intro'&&v.introBeat==='shelter'){
    const id=String(s.id||'').replace(/^ny(?=\d)/,'');
    const metricList=(ctx.metrics||[]).filter(m=>m&&m.value!=null&&m.value!=='').slice(0,4);
    const desc=s.shelterDescription||(!metricList.length?s.shelter:'')||'';
    return room('gold')+vault(1172,452,.89)+tag('Ваше убежище',334,164,37,Y,-4,.43,332)+
      approvedHeadline('Бункер'+(id?' № '+id:''),458,305,842,161,118,P,-4,'zip',.46)+
      metricList.map((m,j)=>{const x=291+j%2*330,y=482+Math.floor(j/2)*180;
        return txt(text(m.value),x,y,size(m.value,87,580,35),j===3?'#ff8752':Y,[2,-3,-5,2][j],'land',.5+j*.17,388)+
          copy(text(m.label),x,y+73,310,55,31,'','fade',.81+j*.17);
      }).join('')+(desc?copy(text(desc),1115,820,800,102,size(desc,29,5000,18),'text-shadow:0 2px #100f18;','fade',1.55):'');
  }
  if(phase==='intro'&&v.introBeat==='briefing'){
    return room('blue')+tag('Личные дела',801,142,36,Y,-4,.13,315)+txt('Убедите остальных',799,285,126,P,-3,'punch',.25)+
      hand('Мест: '+text(v.capacity)+'. Желающих: '+n+'.',799,417,62,-4,.47,1010)+group(roster.map(p=>({...p,ready:null})),false)+
      copy('Загляните в свои карты на телефоне',800,829,1200,55,36,'','fade',1.24);
  }
  if(phase==='round'){
    const r=Number(v.round)||1, discovery=String(ctx.currentDiscovery||''), desc=String(ctx.discoveryDescription||'');
    const secret=/секрет/i.test(discovery);
    const obj=/койк|жил|спальн/i.test(discovery)?deco(1210,422,1.11):
      /вентиля|генератор|электр|фильтр/i.test(discovery)?center(1200,425,0,0,'',fan(1.15),'in'):
      /затоп|протеч|потоп/i.test(discovery)?spray(1227,443,1.07):
      /мед|аптеч|лечени/i.test(discovery)?deco(1205,407,1.17,'med'):
      /продовольств|кухн|еда|пищ/i.test(discovery)?deco(1207,422,1.16,'food'):folder(1203,431,1.6,-7,'woosh',.27);
    const scheduled=Number(v.schedule?.[r-1]||0);
    // The public discovery can be a whole inventory. Only its room name is a title.
    const [sector,...inventory]=discovery.split(/\s+[—–-]\s+/u);
    const title=sector||'Новый раунд';
    const items=inventory.join(' — ');
    const detail=[items,desc].filter((a,i,r)=>a&&r.indexOf(a)===i).join(' · ');
    const artKey=approvedStoryRoomKind({id:'',title});
    const prop=artKey==='dossier'||artKey==='living'?obj:
      place(approvedStoryRoomArt({id:'',title,status:'available'}),1228,424,250,155,2.14,-6,'woosh',.27);
    const lines=detail.length>140?5:4;
    const descFont=Math.max(23,Math.min(41,Math.floor(166/lines),Math.floor(807*lines/(Math.max(1,detail.length)*.60))));
    return room(['blue','green','red','blue','gold'][(r-1)%5])+star(1203,431,680,654,'#110f1b9c',12,.76,-9,'in',.33)+
      tag('Раунд '+pad(r)+' / '+pad(v.rounds||5),344,205,45,Y,-6,.29,372,'land')+
      approvedHeadline(title,487,detail?342:410,852,176,112,P,-4,'zip',.31)+
      (detail?copy(text(detail),487,541,823,203,descFont,rot(-2)+'text-wrap:balance;overflow-wrap:anywhere;line-height:1.16;','fade',.62):'')+prop+
      tag(v.hasVote?'На поверхность: '+scheduled:'Без изгнания',472,696,39,v.hasVote?R:M,-4,.77,470,'punch')+
      copy(r===1?'Откройте профессию на телефоне':'Откройте ещё одну закрытую карту',800,826,1220,49,35,'','fade',1.18);
  }
  return null;
}
