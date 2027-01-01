function approvedRender(v,ctx={}){
  if(!v||!v.tv)return null;
  approvedSetContentArt(v.contentArt,v.scenarioCatalog,v.contentAvatars,v.players||v.roster);
  const roster=Array.isArray(v.roster)?v.roster:[];
  const rosterBy=new Map(roster.map(p=>[p.id,p]));
  const players=(ctx.players||v.players||roster).map(p=>({...rosterBy.get(p.id),...p}));
  ppl.splice(0,ppl.length,...players.map(p=>String(p.name??'Участник')));
  approvedMoods=players.map(p=>approvedMood(v,p));
  avatars=players.map((p,i)=>Number.isInteger(p.avatar)&&p.avatar>=1&&p.avatar<=32?p.avatar-1:i%16);
  const c={...ctx,players,index:id=>players.findIndex(p=>p.id===id),name:id=>esc(players.find(p=>p.id===id)?.name??'Участник')};
  let html=approvedCatastropheIntro(v,c);
  if(html==null&&v.phase==="story-result"&&c.ability)html=approvedPlay(v,c);
  if(html==null)html=approvedStory(v,c);
  if(html==null)html=c.ability&&!["reveal","defense","vote","runoff","lobby","rules"].includes(v.phase)?approvedPlay(v,c):null;
  if(html==null)html=approvedOpening(v,c);
  if(html==null)html=approvedPlay(v,c);
  if(html==null)return null;
  // Match the exact public cue to the visible effect. The global audio mixer remains the sole owner of audio.
  if(c.ability&&html.includes('Спецкарта'))html+='<span class="broadcast-ability approved-effect-marker" aria-hidden="true" data-ability-id="'+esc(c.ability.id)+'"></span>';
  return approvedNarratorScene(v,c,html);
}
function approvedGraphic(raw,size=48,cls="glyph",alt=""){
  // A block div inside an inline icon closes a surrounding <p> in the
  // HTML parser. Keep tooltips, verdicts and captions valid phrasing content.
  raw=raw.replace(/<(\/?)div(?=[ >])/g,'<$1span');
  const n=Math.max(16,Math.min(256,Number(size)||48));
  return '<span class="approved-icon '+esc(cls)+'" style="--approved-icon-scale:'+n/200+';width:'+n+'px;height:'+n+'px" '+(alt?'role="img" aria-label="'+esc(alt)+'"':'aria-hidden="true"')+'><span class="approved-icon-inner">'+raw+'</span></span>';
}
function approvedIcon(key,size=48,cls="glyph",alt=""){
  return approvedGraphic(approvedIconDrawing(String(key??"")),size,cls,alt);
}
function approvedCard(card,size=112,cls="ico atlas-illustration"){
  return approvedGraphic(approvedCardDrawing(card||{}),size,cls,"");
}
function approvedScenario(s,size=300,cls=""){
  const w=Math.min(520,Math.max(180,Number(size)||300));
  return '<span class="approved-scenario '+esc(cls)+'" style="width:'+w+'px;--approved-scenario-scale:'+w/1600+'" aria-hidden="true"><span class="approved-scenario-inner">'+approvedCatastropheSky(s||{}, {})+'</span></span>';
}
function approvedPortrait(avatar,size=72,mood='mini'){
  const n=Number(avatar);if(!Number.isInteger(n)||n<1||n>32||(n>16&&!authoredAvatars[n]))return '';
  size=Math.min(300,Math.max(20,Number(size)||72));
  const old=avatars;avatars=[n-1];
  try{return '<span class="approved-portrait" style="width:'+size+'px;height:'+size+'px;--approved-portrait-scale:'+size/200+'" aria-hidden="true"><span class="approved-portrait-inner">'+face(0,mood==='mini'?'mini':'main',mood)+'</span></span>';}finally{avatars=old;}
}
function approvedSpecialIcon(effectKind,params={},size=62,cls="special atlas-illustration"){
 const e={effectKind,storyEffect:{resourceId:params?.resourceId??params?.resource,delta:params?.delta}};
 if(!approvedIsNewSpecial(e))return '';
 return approvedGraphic('<span class="approved-icon-drawing" style="display:block;position:relative;width:200px;height:200px;isolation:isolate">'+approvedNewSpecialEmblem({},e,100,100,.66,true)+'</span>',size,cls);
}
window.ShlyuzApproved=Object.freeze({render:approvedRender,props:Object.freeze(Object.keys(inkProps)),portrait:approvedPortrait,icon:approvedIcon,specialIcon:approvedSpecialIcon,card:approvedCard,scenario:approvedScenario,setContentArt:approvedSetContentArt,
  roomMarkup:color=>roomDrawings.get(color),
  turnNotice:approvedTurnNotice,
  transition:(kind,continuous)=>({overlay:switcher(kind,continuous),entrance:entrance(kind)})});
