function shutters(){
return many(2,i=>box(i?798:-34,-12,837,934,`--off:${i?1:-1}00%;animation:door .82s cubic-bezier(.36,0,.24,1) both;`,fullArt(i?'shutter-r':'shutter-l',all('','background:repeating-linear-gradient(90deg,#181925 0 15px,#383b51 15px 122px,#494b59 122px 128px);border:16px solid #10101b;')+box(i?10:750,0,63,940,'','','haz')+
many(2,j=>box(0,113+616*j,855,86,bg('#313545')+bk,many(8,k=>rivet(k*100+57,37,32))))+
box(i?15:657,388,154,128,bg('#525365')+bk+'border-radius:11px;',rivet(75,58,77)))))}
function switcher(kind){
if(['shutter','seal'].includes(kind))return shutters()
if(['light','bang','slam','finish'].includes(kind))return all('',bg(kind=='light'?'#ffde84':'#ffaf55')+anim(`flashout ${kind=='light'?.77:.29}s ease-out both`))
if(kind=='alarm')return all('',bg('#f34c24')+anim('flashout .59s ease-out both'))
if(kind=='cut')return box(0,-110,244,1179,'transform:skew(-20deg);animation:shaft .38s ease-in-out both;','','haz')
return ''}
function entrance(kind){
return ({light:'snap .4s linear',push:'push .38s ease-out',pull:'closer .41s ease-out',shutter:'snap .83s linear',seal:'snap .83s linear',down:'slideup .6s cubic-bezier(.63,0,.24,1)',cut:'wipe .33s ease-out',finish:'spread .47s ease-out',alarm:'fade .25s ease',bang:'fade .2s ease',pass:'fade .22s ease',slam:'fade .21s ease'})[kind]||''}

