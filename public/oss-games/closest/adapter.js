/* Standalone numeric mode using original upstream Quiz/P/Party selection & score flow. */
(function(){
  'use strict';
  const Q=Quiz,el=TV.el, facts=ClosestContent.load(), param=new URLSearchParams(location.search);
  Q.GAME='closest';Q.TITLE='Ближе всех';Q.title=()=>Q.TITLE;
  TV.init({id:'rubox-closest',title:Q.TITLE});
  try{const u=new URL(param.get('hub')||'/oss-party',location.href);if(u.protocol==='http:'||u.protocol==='https:')Party.configure({url:u.href.replace(/\/$/,'')});}catch(e){}
  Q.loadCfg();Q.cfg.teams=0;Q.cfg.rounds='classic';Q.cfg.diff='any';Q.cfg.cats=[];Q.cfg.fest='off';Q.cfg.snow=false;
  Q.SECS=[10,20,30];if(!Q.SECS.includes(Q.cfg.secs))Q.cfg.secs=20;
  Q.decor=()=>{};Q.bulbs=()=>{};
  let mode='facts';
  function lengths(n){let a=[3,5,8,12].filter(x=>x<=n);Q.LENGTHS=a.map(x=>({id:'n'+x,n:x,name:String(x),note:x+' вопросов'}));if(!Q.LENGTHS.some(x=>x.id===Q.cfg.len))Q.cfg.len=Q.LENGTHS.find(x=>x.n===5)?.id||Q.LENGTHS[0].id;}
  function configure(m){mode=m;Q.cfg.teams=0;Q.cfg.cats=[];Q.cfg.diff='any';Q.mode='normal';lengths(m==='secret'?12:facts.length);}
  Q.loadData=function(cb){Q.pool.number=facts.map((x,i)=>Object.assign(Q.sane({id:'own-'+i,type:'number',text:x.question,answer:x.answer,min:x.min,max:x.max,unit:x.unit,explanation:x.comment,category:'misc',difficulty:2}),{own:true}));Q.info.own=Q.pool.number.length;if(cb)cb();};
  Q.plan=n=>Array(n).fill('number');
  const pick=Q.pick;
  Q.pick=function(type,n,o){
    if(mode!=='secret'||type!=='number')return pick(type,n,o);
    const ranges=[100,500,1000,10000,100000],used=new Set();
    return Array.from({length:n},(_,i)=>{const max=ranges[i%ranges.length];let answer;do{answer=Math.floor(Math.random()*(max+1));}while(used.has(max+':'+answer));used.add(max+':'+answer);return {id:'secret-'+Date.now()+'-'+i,type:'number',text:'Загадано целое число от 0 до '+max.toLocaleString('ru-RU')+'. Попадите как можно ближе!',answer,min:0,max,unit:'',category:'misc',difficulty:2,explanation:'Число выбрано случайно до начала вопроса.',own:true};});
  };
  let leaving=false;
  TV.exit=function(){if(leaving)return;leaving=true;const home=()=>location.assign('/oss-games/');Q.party.close(home);setTimeout(home,4500);};
  TV.screen('home',{render(root){
    root.classList.add('closest-home');
    const ui=TV.layout(root,{sub:'Числовая дуэль',hints:[]});
    const wrap=el('div','closest-home-wrap',null,ui.body);
    const left=el('div','closest-home-left',null,wrap);
    el('div','closest-kicker','НАБЛЮДАТЕЛЬНОСТЬ  /  ИНТУИЦИЯ',left);
    el('h1','closest-title','Ближе\nвсех',left);
    el('p','closest-rule','Угадай число. Самые точные получают 150, 100 и 50 очков. Точные ответы — ещё 50. Равное отклонение — равные очки.',left);
    el('div','closest-range-art',[el('span','','0'),el('i'),el('i'),el('b','','?'),el('i'),el('span','','100')],left);
    const right=el('div','closest-choices',null,wrap);
    function start(m){configure(m);Q.checkHub(ok=>{if(ok)TV.go('lobby');else TV.toast('Хаб недоступен. Проверьте Wi-Fi и сетевой адрес.');});}
    function tile(label,desc,m,id){const b=TV.button(label,()=>start(m),'closest-mode',{id,autofocus:m==='facts'});b.appendChild(el('small','',desc));right.appendChild(b);}
    tile('Числа вокруг нас','Удивительные факты. Найди ближайший ответ.','facts','facts');
    tile('Тайное число','Случайное число в заданном диапазоне.','secret','secret');
    const foot=el('div','closest-home-links',null,right);
    foot.appendChild(TV.button('Редактор',()=>location.assign('editor.html'+location.search),'',{id:'editor'}));
    foot.appendChild(TV.button('Сборник',()=>TV.exit(),'',{id:'collection'}));
    if(window.CLOSEST_LOAD_ERROR)TV.after(400,()=>TV.toast(window.CLOSEST_LOAD_ERROR));
  }});
  TV.screen('final',{render(root,params){
    root.classList.add('closest-final');const ui=TV.layout(root,{sub:'Итоги',hints:[]}),rows=params.rows||[],best=rows[0]?.score??0;
    const winners=rows.filter(r=>r.score===best),top=el('div','closest-final-top',null,ui.body);
    el('div','closest-kicker',winners.length>1?'НИЧЬЯ':'ПОБЕДИТЕЛЬ',top);
    el('h1','closest-winner',winners.map(r=>r.name).join(' · ')||'—',top);el('div','closest-win-score',Q.fmt(best)+' очков',top);
    const list=el('div','closest-final-grid',null,ui.body);
    rows.forEach((r)=>{const rank=rows.findIndex(x=>x.score===r.score)+1;const card=el('div','closest-final-row'+(rank===1?' is-first':''),null,list);el('b','',String(rank),card);el('span','',r.name,card);el('strong','',Q.fmt(r.score),card);});
    const btns=el('div','closest-final-buttons',null,ui.body);
    (params.buttons||[]).forEach(b=>btns.appendChild(TV.button(b.label,b.onPick,b.primary?'tv-btn--primary':'',{autofocus:!!b.primary})));
    btns.appendChild(TV.button('Сборник',()=>TV.exit(),'',{id:'collection'}));
  }});
  configure('facts');Q.loadData();TV.go('home');
})();