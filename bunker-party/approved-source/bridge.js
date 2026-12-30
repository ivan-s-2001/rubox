function approvedRender(v,ctx={}){
  if(!v||!v.tv)return null;
  const roster=Array.isArray(v.roster)?v.roster:[];
  const rosterBy=new Map(roster.map(p=>[p.id,p]));
  const players=(ctx.players||v.players||roster).map(p=>({...rosterBy.get(p.id),...p}));
  ppl.splice(0,ppl.length,...players.map(p=>String(p.name??'Участник')));
  avatars=players.map((p,i)=>Number.isInteger(p.avatar)&&p.avatar>=1&&p.avatar<=16?p.avatar-1:i%16);
  const c={...ctx,players,index:id=>players.findIndex(p=>p.id===id),name:id=>esc(players.find(p=>p.id===id)?.name??'Участник')};
  let html=c.ability&&!["reveal","defense","vote","runoff","lobby","rules"].includes(v.phase)?approvedPlay(v,c):null;
  if(html==null)html=approvedOpening(v,c);
  if(html==null)html=approvedPlay(v,c);
  if(html==null)return null;
  if(v.config?.newYear===true)html+=div('full approved-snow',many(22,i=>disc(21+i*81,-20,8+i%6,8+i%6,P,anim(`fall ${4+i%5*.57}s linear -${i*.67}s infinite`))));
  // Match the exact public cue to the visible effect. The global audio mixer remains the sole owner of audio.
  if(c.ability&&html.includes('Спецкарта'))html+='<span class="broadcast-ability approved-effect-marker" aria-hidden="true" data-ability-id="'+esc(c.ability.id)+'"></span>';
  return html;
}
function approvedPortrait(avatar,size=72){
  const n=Number(avatar);if(!Number.isInteger(n)||n<1||n>16)return '';
  size=Math.min(300,Math.max(20,Number(size)||72));
  const old=avatars;avatars=[n-1];
  try{return '<span class="approved-portrait" style="width:'+size+'px;height:'+size+'px" aria-hidden="true"><span class="approved-portrait-inner" style="transform:scale('+size/200+')">'+face(0,'mini')+'</span></span>';}finally{avatars=old;}
}
window.ShlyuzApproved=Object.freeze({render:approvedRender,portrait:approvedPortrait,transition:(kind)=>({overlay:switcher(kind),entrance:entrance(kind)})});
