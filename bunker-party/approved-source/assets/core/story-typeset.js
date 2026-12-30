/*
 * Story field — approved original CSS visual language, backed only by public
 * story projection. No client-side decisions, fabricated paths or secret data.
 * This module owns only TV scenes; the game transport, clock and audio mixer
 * are owned by the real UI. Re-rendering a ballot preserves DOM order/identity.
 */
function approvedStoryWords(s){return esc(String(s??''))}
function approvedStoryStatus(r){
  if(r.status==='locked')return {key:'locked',label:'Закрыто',color:'#4f5269',ink:P,mark:'▣'};
  if(r.status==='disabled'||r.available===false)return {key:'disabled',label:'Недоступно',color:'#4f5269',ink:P,mark:'×'};
  if(r.status==='damaged'||r.status==='damage')return {key:'damaged',label:'Повреждено',color:Y,ink:I,mark:'!'};
  if(r.status==='discovered')return {key:'discovered',label:'Обнаружено',color:M,ink:I,mark:'✓'};
  return {key:'available',label:'Доступно',color:M,ink:I,mark:'✓'};
}
function approvedStoryWrap(s,x,y,w,h,sz,color=P,angle=0,style=''){
  return center(x,y,w,h,'display:grid;place-items:center;overflow:hidden;text-align:center;overflow-wrap:anywhere;white-space:normal;font-family:head;font-size:'+sz+'px;line-height:1.04;text-transform:uppercase;color:'+color+';'+rot(angle)+style,
    '<span>'+approvedStoryWords(s)+'</span>');
}
function approvedStoryAuto(s,width,max,min=18){
  const words=String(s??'').split(/\s+/), longest=Math.max(1,...words.map(w=>w.length));return Math.max(min,Math.min(max,Math.floor(width/(longest*.53))));
}
