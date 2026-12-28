/* RuBox adapter for Duntik Quiz Board's CC0 data shape and shared JSON editor. */
(function(root){
  'use strict';
  const KEY='rubox.oss.quizboard.pack.v1';
  const GAME='quizboard';
  function text(value,label,max,required=true){
    if(value===undefined||value===null||value===''){if(!required)return '';throw Error(label+' — обязательное поле.');}
    if(typeof value!=='string')throw Error(label+' — ожидается текст.');
    const v=value.trim();if((required&&!v)||v.length>max)throw Error(label+' — от '+(required?1:0)+' до '+max+' символов.');
    return v;
  }
  function tokens(value,row){
    const list=Array.isArray(value)?value:typeof value==='string'?value.split(/\r?\n/):value==null?[]:null;
    if(!list||list.length>20)throw Error('Строка '+row+': до 20 вариантов ответа.');
    return [...new Set(list.map(v=>text(v,'Строка '+row+': вариант ответа',120,false)).filter(Boolean))];
  }
  function flat(data){
    const items=[];
    for(const t of data.themes||[])for(const q of t.qs||[])items.push({type:'question',theme:t.title,question:q.q,answer:q.a,accepted:q.alt||[],comment:q.c||'',festive:t.ny?'yes':'no'});
    for(const t of data.finals||[])if(!t.pkg)items.push({type:'final',theme:t.title,question:t.q.q,answer:t.q.a,accepted:t.q.alt||[],comment:t.q.c||'',festive:t.ny?'yes':'no'});
    return items;
  }
  function validate(items){
    if(!Array.isArray(items)||items.length<1||items.length>10000)throw Error('Нужно от 1 до 10 000 вопросов.');
    const groups=new Map(),seen=new Set();let finals=0;
    const out=items.map((raw,i)=>{
      if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Строка '+(i+1)+': ожидался объект.');
      const n=i+1,label='Строка '+n+': ';
      const type=raw.type||'question',festive=raw.festive===true?'yes':raw.festive===false?'no':(raw.festive||'no');
      if(!['question','final'].includes(type)||!['yes','no'].includes(festive))throw Error(label+'неизвестный тип или сезон.');
      const theme=text(raw.theme,label+'тема',80),question=text(raw.question,label+'вопрос',600),answer=text(raw.answer,label+'ответ',120);
      const accepted=tokens(raw.accepted,n),comment=text(raw.comment,label+'комментарий',600,false);
      const k=type+'\0'+theme.toLocaleLowerCase('ru')+'\0'+question.toLocaleLowerCase('ru');
      if(seen.has(k))throw Error(label+'дубликат вопроса в теме.');seen.add(k);
      if(type==='question'){
        const gk=theme.toLocaleLowerCase('ru');const g=groups.get(gk)||{theme,n:0,festive};
        if(g.festive!==festive)throw Error(label+'у одной темы должен быть один сезон.');
        g.n++;groups.set(gk,g);
      }else if(festive==='no')finals++;
      return {type,theme,question,answer,accepted,comment,festive};
    });
    let standard=0;
    for(const g of groups.values()){
      if(g.n<5)throw Error('Тема «'+g.theme+'»: минимум 5 вопросов (сейчас '+g.n+').');
      if(g.festive==='no')standard++;
    }
    if(standard<5)throw Error('Для короткой игры нужно не менее 5 обычных тем по 5 вопросов.');
    if(finals<1)throw Error('Добавьте минимум один обычный финальный вопрос.');
    return out;
  }
  function shuffled(list){const result=list.slice();for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
  function native(items,title){
    const normalized=validate(items),groups=new Map(),finals=[];
    function q(x){return {q:x.question,a:x.answer,...(x.accepted.length?{alt:x.accepted}:{}),...(x.comment?{c:x.comment}:{})};}
    for(const x of normalized){
      if(x.type==='final'){finals.push({id:'ru-final-'+(finals.length+1),title:x.theme,cat:'misc',ny:x.festive==='yes',q:q(x)});continue;}
      const k=x.theme.toLocaleLowerCase('ru');let t=groups.get(k);
      if(!t){t={id:'ru-theme-'+(groups.size+1),title:x.theme,cat:'misc',ny:x.festive==='yes',qs:[]};groups.set(k,t);}
      t.qs.push(q(x));
    }
    const themes=[...groups.values()].map(t=>({...t,qs:t.qs.length>10?shuffled(t.qs).slice(0,10):t.qs}));
    return {version:1,source:'bundled',title:text(title||'Свои вопросы','Название набора',120),themes,finals};
  }
  function read(storage){
    const raw=storage.getItem(KEY);if(!raw)return null;const p=JSON.parse(raw);
    if(!p||p.schema!=='rubox-oss-pack'||p.version!==1||p.game!==GAME)throw Error('Неверная версия или игра в JSON.');
    const title=text(p.title||'Свои вопросы','Название набора',120);
    return {title,items:validate(p.items)};
  }
  const api={KEY,GAME,flat,validate,native,read};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.RuBoxQuizboardContent=api;
})(typeof globalThis==='undefined'?this:globalThis);
