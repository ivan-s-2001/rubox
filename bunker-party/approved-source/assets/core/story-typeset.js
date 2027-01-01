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

/* Widths in em from the shipped Oswald Bold. Plan before fonts load, without
   DOM reads in the render loop. Leave tracking and stroke outside the budget. */
const approvedAdvances=Object.fromEntries(
 Array.from('АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:-/',(ch,i)=>[ch,
 [55,55,59,46,69,45,45,80,53,59,59,57,66,70,61,59,60,57,56,44,55,76,52,68,61,82,89,63,83,56,57,82,61,
 55,59,56,59,45,43,58,61,30,35,57,44,70,56,59,57,59,60,51,44,59,53,70,52,49,43,
 55,38,51,51,52,51,54,44,52,54,26,24,24,28,32,42][i]/100]))
function approvedTypeSize(value,w,h,max,lines=2,min=16,keepWords=false){
 const words=String(value).trim().toUpperCase().split(/\s+/).map(s=>Array.from(s,c=>approvedAdvances[c]??1))
 // Fit each word before wrapping the paragraph. Names may still use all
 // available lines, even for one unbroken nickname.
 if(keepWords)for(const word of words)max=Math.min(max,w/(word.reduce((a,b)=>a+b,0)+.12))
 for(let size=Math.floor(max);size>min;size--){
  let row=1,used=0;
  const limit=w/size-.12;
  for(const chars of words){
   const sum=chars.reduce((a,b)=>a+b,0);
   if(used&&used+.28+sum>limit){row++;used=0}
   if(used)used+=.28;
   for(const advance of chars){
    if(used+advance>limit){row++;used=0}
    used+=advance
   }
  }
  if(row<=lines&&row*1.1*size<=h)return size
 }
 return min
}
function approvedHeadline(value,x,y,w,h,max,color,angle,cl,delay,rows=2){
 const sz=approvedTypeSize(value,w-16,h,max,rows,22,true);
 return center(x,y,w,h,'font-size:'+sz+'px;color:'+color+';'+rot(angle)+dly(delay),
  '<span>'+esc(String(value))+'</span>','title text approved-type '+cl)
}
