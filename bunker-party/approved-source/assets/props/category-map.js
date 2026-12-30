/* User-approved category CSS props. Original primitive palette and animation. */
const approvedCategoryProp=(key,x,y,s=1)=>({
  body:()=>bodyScale(x,y,s),
  phobia:()=>fearEyes(x,y,s),
  personality:()=>temperMasks(x,y,s),
  skill:()=>skillTools(x,y,s),
  'height-tape':()=>heightTape(x,y,s),
  'spider-fear':()=>spiderFear(x,y,s),
  welding:()=>weldingMask(x,y,s)
}[key]?.()||folder(x,y,.76*s,-7,'',0));

// Body mass: mechanical platform, weighted needle and rolled tailor's measure.
