// A continuing set can close around its actors. Start a new set behind
// closed steel instead of cutting to a blank frame while the doors travel.
function shutters(continuous){
return many(2,i=>box(i?798:-34,-12,837,934,`--off:${i?1:-1}00%;animation:${continuous?'door .82s':'sl-unlock .64s'} cubic-bezier(.36,0,.24,1) both;`,fullArt(i?'shutter-r':'shutter-l',all('','background:repeating-linear-gradient(90deg,#181925 0 15px,#383b51 15px 122px,#494b59 122px 128px);border:16px solid #10101b;')+box(i?10:750,0,63,940,'','','haz')+
many(2,j=>box(0,113+616*j,855,86,bg('#313545')+bk,many(8,k=>rivet(k*100+57,37,32))))+
box(i?15:657,388,154,128,bg('#525365')+bk+'border-radius:11px;',rivet(75,58,77)))))}
function switcher(kind,continuous){
  if(['shutter','seal'].includes(kind))return shutters(continuous)
  // Two short, raking side lights. Leave the speaker, caption and timer clear.
  const tone=({light:'#ffde84',bang:'#ffaf55',slam:'#ff702b',finish:'#ffbe56',alarm:'#ff4924',signal:'#66edce'})[kind]
  if(tone){
    const time=kind==='light'?.62:kind==='alarm'?.52:kind==='signal'?.4:.32
    return many(2,i=>box(i?1250:0,0,350,900,
      'background:linear-gradient('+(i?'270':'90')+'deg,'+tone+'a6,'+tone+'30 38%,transparent 100%);'+
      '--edge:'+(i?1:-1)+'00%;'+anim('sl-edge '+time+'s ease-out both'),
      box(i?335:0,0,15,900,bg(tone))))
  }
  if(kind==='cut')return box(0,-110,138,1179,'transform:skew(-20deg);animation:shaft .34s ease-in-out both;','','haz')
  return ''}
function entrance(kind){
  return ({light:'sl-settle .46s ease-out',push:'push .36s ease-out',pull:'closer .38s ease-out',
    down:'slideup .6s cubic-bezier(.63,0,.24,1)',cut:'sl-settle .32s ease-out',page:'sl-settle .38s ease-out',
    finish:'spread .47s ease-out',alarm:'sl-settle .34s ease-out',bang:'sl-settle .25s ease-out',
    pass:'sl-settle .22s ease-out',slam:'sl-settle .31s ease-out'})[kind]||''}
