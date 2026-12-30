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
  const rx=['Браво!','Против','?','!','Ого!','Ха-ха!','Огонь!','Мрак','Люблю','Идея!','Хм…','Слово!'];
  let draw,kind;
  const rxMatch=/^rx(\d{2})$/.exec(k);
  if(rxMatch&&rx[+rxMatch[1]-1]){
    let i=+rxMatch[1]-1, color=[Y,M,R,P][i%4];
    draw=star(100,100,194,163,I,13,.70)+star(100,100,177,147,color,13,.68)+txt(rx[i],99,100,i===2||i===3?81:33,i%4===2?P:I,-3,'',0,180,'-webkit-text-stroke:0;text-shadow:none;');kind='reaction';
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
  else {draw=dossier();kind='dossier'}
  return '<span class="approved-icon-drawing" aria-hidden="true" data-css-icon="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':'')+'style="display:block;position:relative;width:200px;height:200px;isolation:isolate;">'+draw+'</span>';
}
