/*
 * Only drawings from the approved original CSS prototype.
 * An unillustrated card gets a neutral dossier, never a misleading unique prop.
 * Shared identifier means shared artwork; the actual text and card ID are untouched.
 */
function approvedCardKind(card={}){
  const value=String(card.text||'').trim().toLowerCase().replace(/ё/g,'е');
  const category=String(card.categoryId||card.category||card.id?.split(':').at(-1)?.split('-')[0]||'');
  if(category==='profession'){
    if(/^сантехник(?:\s|$|-)/.test(value))return 'plunger';
    if(/^(?:фельдшер|врач|медсестра|медбрат|медик)(?:\s|$|-)/.test(value))return 'prop-med';
  }
  if(category==='inventory'&&/^аптечк/.test(value))return 'prop-med';
  if(category==='inventory'&&/^(?:консерв|банки консерв)/.test(value))return 'prop-food';
  if(category==='body')return /^рост 152 см, вес 48 кг/i.test(value)?'height-tape':'body';
  if(category==='phobia')return /паук|пауков|пауки/.test(value)?'spider-fear':'phobia';
  if(category==='personality')return 'personality';
  if(category==='skill')return /сварк|сварив/.test(value)?'welding':'skill';
  if(category==='biology'){
    if(/^(?:женщина|ж)(?:\b|[ ,.]|$)/u.test(value))return 'biology-f';
    if(/^(?:мужчина|м)(?:\b|[ ,.]|$)/u.test(value))return 'biology-m';
  }
  return 'dossier';
}
function approvedSexSymbol(female,x=100,y=100,s=1){
  const c=female?R:M;
  // Only the two sex symbols; the original card text contains the other attributes.
  return place(disc(female?80:60,female?60:92,81,81,I,'',disc(40,40,47,47,c,'',disc(23.5,23.5,31,31,'var(--p)'))) +
    (female?box(72,93,16,67,bg(I))+box(47,113,66,16,bg(I)):
      box(94,23,17,67,bg(I)+rot(46))+box(103,21,49,17,bg(I))+box(135,21,17,49,bg(I))) ,
    x,y,160,160,s);
}
function approvedOriginalCardProp(kind,x,y,s=1){
  switch(kind){
    case 'plunger':return plunger(x,y,.64*s);
    case 'prop-med':return deco(x,y,.57*s,'med');
    case 'prop-food':return deco(x,y,.57*s,'food');
    case 'biology-f':return approvedSexSymbol(true,x,y,1.43*s);
    case 'biology-m':return approvedSexSymbol(false,x,y,1.43*s);
    case 'height-tape':case 'body':case 'phobia':case 'spider-fear':case 'personality':case 'skill':case 'welding':return approvedCategoryProp(kind,x,y,s);
    default:return folder(x,y,.76*s,-7,'',0);
  }
}
function approvedCardDrawing(card={}){
  const custom=approvedCustomCard(card);
  if(custom)return div("approved-card-drawing",custom,"position:absolute;inset:0;width:200px;height:200px;","data-css-drawing=\"authored\" aria-hidden=\"true\"");
  const kind=approvedCardKind(card);
  return div('approved-card-drawing',approvedOriginalCardProp(kind,100,100,.66),
    'position:absolute;inset:0;width:200px;height:200px;',
    'data-css-drawing="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':'')+'aria-hidden="true"');
}
