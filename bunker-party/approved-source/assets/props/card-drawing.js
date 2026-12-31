/*
 * The editor catalogue keeps its stable illustration IDs. Additional native
 * subject drawings are selected at presentation time in ink-routes.js.
 * An unillustrated card gets a neutral dossier, never a misleading unique prop.
 * Shared identifier means shared artwork; the actual text and card ID are untouched.
 */
const approvedStaticCardKinds=new Set([
 'alarm','arrow','biology-f','biology-m','body','card-back','clock','cross','dispatcher','dossier','fan','height-tape','lock','microphone',
 'mute','personality','phobia','plunger','prop-bunk','prop-food','prop-med','reaction','ready','room-plants','room-power','room-radio',
 'room-seed-store','room-service','room-store','room-tank','room-terrarium','skill','sound','spider-fear','spray','star','unlock','valve','wait','welding'
]);
function approvedCardKind(card={}){
  const value=String(card.text||'').trim().toLowerCase().replace(/ё/g,'е');
  const category=String(card.categoryId||card.category||card.id?.split(':').at(-1)?.split('-')[0]||'');
  if(category!=='biology'&&approvedStaticCardKinds.has(card.illustration)&&!['biology-m','biology-f'].includes(card.illustration))return card.illustration;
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
  if(Object.hasOwn(inkProps,kind))return inkDrawing(kind,x,y,1.24*s);
  switch(kind){
    case 'alarm':return place(alarm(),x,y,84,66,2.1*s);
    case 'dispatcher':return dj(x,y,.47*s,0,'',0,false);
    case 'fan':return box(x,y,0,0,'',fan(.55*s));
    case 'valve':return valve(x,y,.61*s);
    case 'spray':return spray(x,y,.48*s);
    case 'card-back':return place(cardBack(),x,y,360,480,.46*s);
    case 'prop-bunk':return deco(x,y,.57*s,'bunk');
    case 'room-plants':case 'room-power':case 'room-radio':case 'room-seed-store':
    case 'room-service':case 'room-store':case 'room-tank':case 'room-terrarium':{
      const names={'room-plants':'теплица','room-power':'электрощит','room-radio':'радиорубка','room-seed-store':'банк семян','room-service':'вентиляция','room-store':'склад','room-tank':'резервуар','room-terrarium':'террариум'};
      return place(approvedStoryRoomArt({id:kind,title:names[kind],status:'available'}),x,y,250,156,.85*s);
    }
    case 'arrow':case 'clock':case 'cross':case 'lock':case 'microphone':case 'mute':
    case 'reaction':case 'ready':case 'sound':case 'star':case 'unlock':case 'wait':
      return place(approvedIconDrawing(kind==='reaction'?'rx01':kind==='star'?'host':kind),x,y,200,200,s);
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
  const kind=approvedCardSubject(card);
  return div('approved-card-drawing',approvedOriginalCardProp(kind,100,100,.66),
    'position:absolute;inset:0;width:200px;height:200px;',
    'data-css-drawing="'+kind+'" '+(kind==='dossier'?'data-art-fallback="true" ':'')+'aria-hidden="true"');
}
