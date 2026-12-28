/* Local, user-editable RuBox fact packs; no external runtime lookup. */
(function(root){
  'use strict';
  const KEY='rubox.oss.closest.pack.v1', MAX=999999999999;
  function str(v,n,label,required){if(typeof v!=='string'||v.length>n||(required&&!v.trim()))throw Error(label);return v.trim();}
  function validate(items){
    if(!Array.isArray(items)||items.length<3||items.length>10000)throw Error('Нужно от 3 до 10000 вопросов.');
    const seen=new Set();
    return items.map((x,i)=>{
      const tag='Запись '+(i+1)+': ';
      if(!x||typeof x!=='object')throw Error(tag+'нет данных');
      const question=str(x.question,240,tag+'вопрос до 240 символов',true);
      if(seen.has(question.toLowerCase()))throw Error(tag+'повтор вопроса'); seen.add(question.toLowerCase());
      const {answer,min,max}=x;
      if(![answer,min,max].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=MAX)||min>=max||answer<min||answer>max)throw Error(tag+'только целые числа от 0 до 999999999999; минимум < максимум, ответ в диапазоне.');
      const unit=str(x.unit??'',24,tag+'единица до 24 символов',false), comment=str(x.comment??'',200,tag+'пояснение до 200 символов',false), source=str(x.source??'',500,tag+'источник до 500 символов',false);
      return {question,answer,min,max,unit,comment,source};
    });
  }
  function load(){try{const winter=new URLSearchParams(location.search).get('pack')==='winter';const p=winter?root.RuBoxWinterPack:JSON.parse(localStorage.getItem(KEY));if(winter&&!p)throw Error('Новогодний набор недоступен');if(!p)return validate(root.RUBOX_CLOSEST_BANK);if(p.schema!=='rubox-oss-pack'||p.version!==1||p.game!=='closest')throw Error('Неверный формат набора');return validate(p.items);}catch(e){root.CLOSEST_LOAD_ERROR=e.message;return validate(root.RUBOX_CLOSEST_BANK)}}
  root.ClosestContent={KEY,MAX,validate,load};
})(window);