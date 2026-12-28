/**
 * RuBox / Своя игра: deterministic geometry for the approved illustrated stage.
 * No game state, DOM, drawing, random values, private stakes or text baked into assets.
 * Coordinate space defaults to the existing auction art manifest (1920×1080).
 */
export const BOARD_WORLD=Object.freeze({width:1920,height:1080});
const finite=(v,label)=>{if(!Number.isFinite(v))throw new TypeError(label+' must be finite');return v};
const positive=(v,label)=>{if(finite(v,label)<=0)throw new RangeError(label+' must be > 0');return v};
const nonneg=(v,label)=>{if(finite(v,label)<0)throw new RangeError(label+' must be >= 0');return v};
const integer=(n,min,max,label)=>{if(!Number.isInteger(n)||n<min||n>max)throw new RangeError(label+' must be '+min+'..'+max);return n};
const rect=(x,y,w,h)=>({x:finite(x,'x'),y:finite(y,'y'),w:positive(w,'w'),h:positive(h,'h')});
const checkRect=(r)=>rect(r.x,r.y,r.w,r.h);
const center=(r)=>({x:r.x+r.w/2,y:r.y+r.h/2});
const at=(r,rx,ry)=>({x:r.x+r.w*rx,y:r.y+r.h*ry});
const inside=(r,l,t,right,bottom)=>rect(r.x+r.w*l,r.y+r.h*t,r.w*(1-l-right),r.h*(1-t-bottom));
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const interval=(origin,size,n,i,gap)=>origin+(size-gap*(n-1))/n*i+gap*i;
const equalSize=(size,n,gap)=>positive((size-gap*(n-1))/n,'slot size');
const boundsDefault=Object.freeze({x:100,y:112,w:1720,h:650});
const railDefault=Object.freeze({x:100,y:790,w:1720,h:258});
export const BOARD_METRICS=Object.freeze({
 cabinet:Object.freeze({width:1624,height:672,slice:60}),
 plate:Object.freeze({width:768,height:216,content:Object.freeze([80,40,688,175])}),
 stand:Object.freeze({width:652,height:309,nameAnchor:Object.freeze([.5,.22]),valueAnchor:Object.freeze([.5,.53]),inset:.13}),
 envelope:Object.freeze({width:640,height:390,flapAnchor:Object.freeze([326,187])}),
 seal:Object.freeze({width:256,height:200,anchor:Object.freeze([128,100]),widthRatio:.22})
});

/** All rendered objects share this one uniform scale (letterbox, no cropping). */
export function fitStage(viewWidth,viewHeight,world=BOARD_WORLD){
 const vw=positive(viewWidth,'viewWidth'),vh=positive(viewHeight,'viewHeight'),w=positive(world.width,'world.width'),h=positive(world.height,'world.height');
 const scale=Math.min(vw/w,vh/h),width=w*scale,height=h*scale;
 return {scale,x:(vw-width)/2,y:(vh-height)/2,w:width,h:height,world:{width:w,height:h}};
}
export function mapRect(fit,r){const q=checkRect(r);positive(fit.scale,'scale');return rect(fit.x+q.x*fit.scale,fit.y+q.y*fit.scale,q.w*fit.scale,q.h*fit.scale)}
export function mapPoint(fit,p){positive(fit.scale,'scale');return {x:fit.x+finite(p.x,'point.x')*fit.scale,y:fit.y+finite(p.y,'point.y')*fit.scale}}
/** Aspect-correctly fit a unique rigid illustration inside slot. */
export function fitAsset(slot,sourceWidth,sourceHeight){
 const r=checkRect(slot),w=positive(sourceWidth,'sourceWidth'),h=positive(sourceHeight,'sourceHeight'),s=Math.min(r.w/w,r.h/h);
 return rect(r.x+(r.w-w*s)/2,r.y+(r.h-h*s)/2,w*s,h*s);
}
/** Actual source safe aperture. The renderer must use a nine-sliced plate instead of stretching its corners. */
function plateInk(r){const p=BOARD_METRICS.plate;const [x0,y0,x1,y1]=p.content;return inside(r,x0/p.width,y0/p.height,1-x1/p.width,1-y1/p.height)}

/** Rows are categories, columns are prices. Pure indices: no category or question data. */
export function boardGrid(rows,columns,options={}){
 integer(rows,2,8,'rows');integer(columns,2,7,'columns');
 const bounds=checkRect(options.bounds??boundsDefault),gap=nonneg(options.gap??12,'gap'),headH=positive(options.headerHeight??62,'headerHeight');
 const categoryW=positive(options.categoryWidth??Math.min(450,bounds.w*.28),'categoryWidth');
 const valueW=equalSize(bounds.w-categoryW-gap,columns,gap),rowH=equalSize(bounds.h-headH-gap,rows,gap);
 const headers=Array.from({length:columns},(_,column)=>{const slot=rect(interval(bounds.x+categoryW+gap,bounds.w-categoryW-gap,columns,column,gap),bounds.y,valueW,headH);return {column,slot,label:inside(slot,.08,.14,.08,.14)}});
 const categories=Array.from({length:rows},(_,row)=>{const slot=rect(bounds.x,interval(bounds.y+headH+gap,bounds.h-headH-gap,rows,row,gap),categoryW,rowH);return {row,slot,label:plateInk(slot)}});
 const cells=categories.flatMap(({row,slot:category})=>headers.map(({column,slot:header})=>{const slot=rect(header.x,category.y,valueW,rowH);return {row,column,slot,label:plateInk(slot)};}));
 return {bounds,rows,columns,headers,categories,cells};
}
/** A single stable register; preserve player's original seat index until the separate ranking shot. */
export function scoreStands(count,options={}){
 integer(count,4,10,'players');const bounds=checkRect(options.bounds??railDefault),gap=nonneg(options.gap??14,'gap'),cellW=equalSize(bounds.w,count,gap);
 if(bounds.h<64||cellW<48)throw new RangeError('score slot too small');
 const cap=positive(options.maxStandWidth??232,'maxStandWidth'),diameterCap=positive(options.maxMedalDiameter??156,'maxMedalDiameter');
 const s=BOARD_METRICS.stand;
 const slots=Array.from({length:count},(_,index)=>{
  const slot=rect(interval(bounds.x,bounds.w,count,index,gap),bounds.y,cellW,bounds.h);
  const standW=Math.min(cellW,cap,bounds.h*s.width/s.height*.70),standH=standW*s.height/s.width;
  const stand=rect(slot.x+(cellW-standW)/2,slot.y+slot.h-standH,standW,standH);
  const badgeHeight=Math.min(28,slot.h*.12),reserveHeight=badgeHeight+8;
  const d=positive(Math.min(standW*.84,diameterCap,slot.h-standH-reserveHeight),'portrait diameter');
  const portrait=rect(slot.x+(cellW-d)/2,stand.y-d+2,d,d);
  // Safe rectangles centered on real source anchors. No text-as-position hacks.
  const textWidth=standW*(1-s.inset*2),nameH=standH*.28,valueH=standH*.30;
  const name=rect(stand.x+standW*s.inset,stand.y+standH*s.nameAnchor[1]-nameH/2,textWidth,nameH);
  const value=rect(stand.x+standW*s.inset,stand.y+standH*s.valueAnchor[1]-valueH/2,textWidth,valueH);
  const turn=rect(slot.x+cellW*.70,slot.y,cellW*.28,badgeHeight);
  return {index,slot,stand,portrait,name,value,turn};
 });
 return {bounds,slots};
}
const colours=['gold','coral','teal','green','purple'];
/** Perspective-specific auction anchors from auction-v2/manifest.json. Widths for two rows
 * are slightly reduced from original 260/294 to reserve actual label height and prevent
 * back label/front envelope overlap. Never spread a private player or bid object here. */
export function auctionSlots(count){
 integer(count,4,10,'players');
 const rows=count<=5?[{name:'single',n:count,cy:835,endpoint:[220,1700],width:294}]:
 [{name:'back',n:Math.ceil(count/2),cy:724,endpoint:[225,1693],width:238},
 {name:'front',n:Math.floor(count/2),cy:917,endpoint:[225,1693],width:272}];
 const en=BOARD_METRICS.envelope,seal=BOARD_METRICS.seal;let index=0;
 return rows.flatMap(r=>Array.from({length:r.n},(_,column)=>{
  const cx=r.n===1?(r.endpoint[0]+r.endpoint[1])/2:r.endpoint[0]+(r.endpoint[1]-r.endpoint[0])*column/(r.n-1),w=r.width,h=w*en.height/en.width;
  const paper=rect(cx-w/2,r.cy-h/2,w,h),sw=w*seal.widthRatio,sh=sw*seal.height/seal.width;
  const anchor=at(paper,en.flapAnchor[0]/en.width,en.flapAnchor[1]/en.height);
  const wax=rect(anchor.x-sw/2,anchor.y-sh/2,sw,sh);
  const label=rect(paper.x,paper.y+paper.h+4,w,26),p=column/(r.n-1),orientation=p<.4?'left':p>.6?'right':'center';
  return {index:index++,row:r.name,column,paper,seal:wax,label,orientation,color:colours[(index-1)%colours.length]};
 }));
}
/** Whitelist for presentation use; accepts acknowledged id list only, not a bids dictionary. */
export function publicEnvelopeSlots(players,bidDoneIds=[]){
 if(!Array.isArray(players)||!Array.isArray(bidDoneIds))throw new TypeError('players and bidDoneIds must be arrays');
 const slots=auctionSlots(players.length);if(bidDoneIds.length>10)throw new RangeError('too many accepted ids');const done=new Set(bidDoneIds);
 const ids=new Set();
 return slots.map((slot,i)=>{const p=players[i];if(!p||!['string','number'].includes(typeof p.id)||typeof p.name!=='string'||(typeof p.id==='number'&&!Number.isFinite(p.id)))throw new TypeError('invalid player');
  if(ids.has(p.id))throw new RangeError('duplicate player id');ids.add(p.id);
  return {...slot,id:p.id,name:p.name,sealed:done.has(p.id)};
 });
}
/** Geometry for independently drawn/repeated 9-slice textures. Source border widths
 * measured on the real artwork; target corner thickness is one uniform scale.
 * Modes describe renderer behavior, no bitmap sampling or asset loading here. */
export function nineSlicePlan(source,dest,{slice=60,cornerScale=0.36}={}){
 const sw=positive(source.width,'source.width'),sh=positive(source.height,'source.height'),d=checkRect(dest),b=positive(slice,'slice'),cs=positive(cornerScale,'cornerScale');
 if(2*b>=sw||2*b>=sh)throw new RangeError('slice must leave source center');
 // Always leave a positive center, even tiny targets.
 const scale=Math.min(cs,d.w/(2*b)*.98,d.h/(2*b)*.98),edge=b*scale;
 const sx=[0,b,sw-b,sw],sy=[0,b,sh-b,sh],dx=[d.x,d.x+edge,d.x+d.w-edge,d.x+d.w],dy=[d.y,d.y+edge,d.y+d.h-edge,d.y+d.h];
 const pieces=[];
 for(let row=0;row<3;row++)for(let column=0;column<3;column++){
  const mode=row===1&&column===1?'tile-both':row===1?'tile-y':column===1?'tile-x':'corner';
  pieces.push({row,column,mode,source:rect(sx[column],sy[row],sx[column+1]-sx[column],sy[row+1]-sy[row]),dest:rect(dx[column],dy[row],dx[column+1]-dx[column],dy[row+1]-dy[row]),scale});
 }
 return {scale,edge,pieces};
}
/** Repeated tile draw instructions, crop final tile at the actual destination edge.
 * Source coordinates refer to one approved texture, not the scene image.
 * Bound count prevents accidental huge work for pathological settings. */
export function tileRegion(source,dest,{scale=1,axis='both',limit=4096}={}){
 const s=checkRect(source),d=checkRect(dest),z=positive(scale,'scale');integer(limit,1,4096,'limit');
 if(!['both','x','y'].includes(axis))throw new RangeError('invalid axis');
 // Never stretch the texture's perpendicular axis: the slice plan determines scale.
 const tw=axis==='y'?d.w:s.w*z,th=axis==='x'?d.h:s.h*z;
 const effectiveX=axis==='y'?d.w/s.w:z,effectiveY=axis==='x'?d.h/s.h:z;
 if(Math.abs(effectiveX-effectiveY)>1e-8)throw new RangeError('perpendicular edge must preserve uniform texture scale');
 const nx=Math.max(1,Math.ceil(d.w/tw-1e-10)),ny=Math.max(1,Math.ceil(d.h/th-1e-10));
 if(nx*ny>limit)throw new RangeError('tile budget exceeded');
 const tiles=[];
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const xx=d.x+x*tw,yy=d.y+y*th,w=Math.min(tw,d.x+d.w-xx),h=Math.min(th,d.y+d.h-yy);
  tiles.push({source:rect(s.x,s.y,w/z,h/z),dest:rect(xx,yy,w,h)});
 }
 return tiles;
}
/** Text layout is a report, never a truncation. Inject measured width from canvas or DOM
 * after fonts load. Default estimate is conservative and deterministic, useful in tests.
 * If minimum does not fit, report overflow; renderer must use alternate layout or wrap.
 * Segmenter uses graphemes when available; fallback code points avoid splitting a surrogate pair. */
const fallbackWidth=(text,size)=>Array.from(text).reduce((a,ch)=>a+(ch===' '?0.36:/[ilI1|.,:;]/.test(ch)?0.35:0.72)*size,0);
function splitWord(word,width,size,measure){
 let out=[],part='';const segments=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ru',{granularity:'grapheme'}).segment(word),x=>x.segment):Array.from(word);for(const ch of segments){const candidate=part+ch;if(part&&measure(candidate,size)>width){out.push(part);part=ch}else part=candidate;}if(part)out.push(part);return out;
}
function wrap(text,width,size,measure){
 let lines=[];for(const paragraph of text.split('\n')){
  const words=paragraph.split(/\s+/).filter(Boolean);let line='';
  for(const word of words){
   const parts=measure(word,size)>width?splitWord(word,width,size,measure):[word];
   for(let j=0;j<parts.length;j++){
    const p=parts[j],next=line?line+' '+p:p;
    if(line&&measure(next,size)>width){lines.push(line);line=p}else line=next;
    if(j<parts.length-1){lines.push(line);line=''}
   }
  }lines.push(line);
 }return lines;
}
export function fitLabel(text,label,{maxFont=38,minFont=22,maxLines=2,lineHeight=1.1,measure=fallbackWidth}={}){
 const b=checkRect(label);positive(maxFont,'maxFont');positive(minFont,'minFont');positive(lineHeight,'lineHeight');integer(maxLines,1,12,'maxLines');
 if(minFont>maxFont||maxFont>256||lineHeight>4||typeof measure!=='function')throw new RangeError('invalid label options');
 // Keep full accessible value unchanged. Limit calculation to bounded accepted UI input.
 if(typeof text!=='string'||text.length>512)throw new RangeError('label text must be string ≤512 units');
 const measureSafe=(value,size)=>nonneg(measure(value,size),'measured width');
 const attempt=size=>{const lines=wrap(text,b.w,size,measureSafe),overflow=lines.length>maxLines||lines.length*size*lineHeight>b.h+1e-8||lines.some(l=>measureSafe(l,size)>b.w+1e-8);return {fontSize:size,lines,overflow,text};};
 for(let size=maxFont;size>=minFont;size-=1){const r=attempt(size);if(!r.overflow)return r;}
 return attempt(minFont);
}
