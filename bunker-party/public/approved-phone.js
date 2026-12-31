/* Composition and sizing for the CSS-only handset. Identity artwork is
 * supplied by ShlyuzApproved, and actions remain in the existing UI. */
(() => {
  "use strict";
  let observedDialog;
  const disclosures=new Map();
  let sizes;
  const observedGraphics=new Set();
  function fitGraphic(el){
    const isScene=el.classList.contains("approved-scenario");
    const isHead=el.classList.contains("approved-portrait");
    const prop=isScene?"--approved-scenario-scale":isHead?"--approved-portrait-scale":"--approved-icon-scale";
    const scale=isScene?Math.min(el.clientWidth/1600,el.clientHeight/900):Math.min(el.clientWidth,el.clientHeight)/200;
    if(scale>0 && Number.isFinite(scale)){
      const n=String(Math.round(scale*10000)/10000);
      if(el.style.getPropertyValue(prop)!==n)el.style.setProperty(prop,n);
    }
  }
  function fitGraphics(root){
    if(!root || !window.ResizeObserver)return;
    if(!sizes)sizes=new ResizeObserver(entries=>entries.forEach(e=>{if(e.target.isConnected)fitGraphic(e.target);}));
    // Native resize delivery runs after layout; do not force a synchronous
    // resize read for each of the hundreds of CSS pieces on every poll.
    for(const el of observedGraphics)if(!el.isConnected||el.closest("dialog:not([open])")){sizes.unobserve(el);observedGraphics.delete(el);}
    for(const el of root.querySelectorAll(".approved-icon,.approved-portrait,.approved-scenario")){
      if(!observedGraphics.has(el)){observedGraphics.add(el);sizes.observe(el);}
    }
  }
  // Composition changes only: the existing real button nodes keep their key,
  // disabled state, and delegated click handling. A poll can rebuild the view.
  function portrait(n, size) {
    const span=document.createElement("span");
    span.className="approved-phone-avatar";
    span.style.setProperty("--portrait-size",size+"px");
    span.setAttribute("aria-hidden","true");
    if (Number.isInteger(n) && n>=1 && n<=32) {
      try {span.innerHTML=window.ShlyuzApproved.portrait(n,size,size>100?'idle':'mini');} catch {}
    }
    return span;
  }
  function text(tag, value, cls) {
    const node=document.createElement(tag);node.textContent=value;
    if(cls)node.className=cls;
    return node;
  }
  const foldId=(view,key)=>[view.gameId,view.phaseId,view.phase,key].join(":");
  window.approvedPhoneFoldOpen=(view,key,initial=false)=>disclosures.has(foldId(view,key))?disclosures.get(foldId(view,key))===true:initial;
  function rememberFold(details,view,key,initial=false,materialize){
    const id=foldId(view,key);
    details.open=window.approvedPhoneFoldOpen(view,key,initial);
    const mount=()=>{if(details.open&&details.isConnected&&materialize&&!details.dataset.foldMounted){
      details.dataset.foldMounted="true";materialize(details);fitGraphics(details);
    }};
    details.addEventListener("toggle",()=>{if(!details.isConnected)return;disclosures.set(id,details.open);if(disclosures.size>64)disclosures.delete(disclosures.keys().next().value);mount();});
    mount();
  }
  function compose(root,view) {
    if(!root || !view || !document.body.classList.contains("phone"))return;
    const people=view.roster||view.players||[], mine=people.find(p=>p.id===view.mine);
    const stage=view.phase;
    for(const fold of root.querySelectorAll("details[data-story-fold]"))if(fold.dataset.storyRemembered!=="true"){fold.dataset.storyRemembered="true";rememberFold(fold,view,"story-"+fold.dataset.storyFold,fold.open,d=>{if(v?.gameId===view.gameId&&v?.phaseId===view.phaseId&&v.story)d.insertAdjacentHTML("beforeend",phoneStoryMap(v.story)+phoneStoryHistory(v.story));});}
    if(mine && !root.querySelector(".approved-phone-footer")){
      const footer=document.createElement("div");
      footer.className="approved-phone-footer";
      footer.append(portrait(Number(mine.avatar),42));
      const identity=document.createElement("div");
      identity.className="approved-footer-identity";
      identity.append(text("b",mine.name),text("small",stage==="lobby"?(view.leader===view.mine?"Ведущий":"Участник"):view.me?.alive===false?"На поверхности":"В отборе"));
      footer.append(identity);
      root.append(footer);
    }
    if(stage==="lobby" && mine){
      const section=root.querySelector(".phone-lobby-actions");
      const heading=section?.querySelector(".phone-heading");
      if(heading){
        const h=heading.querySelector("h2");const allReady=people.length>=4&&people.every(p=>p.ready&&p.online!==false);
        if(h)h.textContent=allReady?"Все готовы!":"Все в сборе?";
        if(!section.querySelector(".approved-lobby-hero")){
          const hero=document.createElement("div");hero.className="approved-lobby-hero";
          const badge=document.createElement("div");badge.className="approved-lobby-badge";
          badge.append(portrait(Number(mine.avatar),160));
          if(mine.ready&&mine.online!==false)badge.append(text("span","Готов","approved-ready-seal"));
          hero.append(badge,text("b",mine.name));
          heading.after(hero);
        }
      }
      const list=root.querySelector(".phone-roster");
      if(list&&!list.querySelector(".approved-fold")){
        const details=document.createElement("details");details.className="approved-fold";
        details.append(text("summary","Участники · "+people.length));
        const rows=list.querySelector(".phone-person-list");
        if(rows)details.append(rows);
        list.querySelector(":scope > .phone-kicker")?.remove();
        list.prepend(details);rememberFold(details,view,"lobby-roster");
      }
    }
    if(stage==="reveal"){
      const section=root.querySelector(".phone-turn"), header=section?.querySelector(".phone-turn-person");
      const owned=section?.classList.contains("phone-turn-own");
      if(owned && header){
        const title=header.querySelector("b"), actual=view.speakerStage;
        if(title)title.textContent=actual==="choose"?"Твой ход":actual==="announcing"?"Карта открыта":"Твоё слово";
        const kicker=header.querySelector(".phone-kicker");
        if(kicker)kicker.textContent="Ход "+(Math.max(0,(view.order||[]).indexOf(view.activeId))+1)+" / "+(view.order?.length||people.length);
      }
      const revealed=section?.querySelector(".phone-revealed-card");
      const category=revealed?.querySelector(".phone-kicker");
      if(revealed&&category&&category.parentElement!==revealed)revealed.prepend(category);
      const choose=section?.querySelector(".phone-card-list");
      if(owned && view.speakerStage==="choose" && choose && choose.children.length===1 && !section.querySelector(".approved-focus-card")){
        const action=choose.firstElementChild, copy=action?.querySelector(".phone-card-copy");
        if(action?.matches("button[data-key^='reveal:']") && copy){
          const face=document.createElement("article");
          face.className="approved-focus-card";
          const cat=copy.querySelector("small")?.textContent||"Карта", value=copy.querySelector("b")?.textContent||"";
          const icon=action.querySelector(".ico");
          face.append(text("small",cat),...(icon?[icon.cloneNode(true)]:[]),text("b",value));
          const detail=copy.querySelector(".card-detail-note");if(detail)face.append(detail.cloneNode(true));
          action.className="gold wide phone-primary approved-reveal-button";
          action.textContent=view.round===1?"Раскрыть профессию":"Раскрыть карту";
          choose.prepend(face);
          const hint=header.nextElementSibling;
          if(hint?.matches("p"))action.before(hint);
        }
      }
    }
    if(stage==="discussion"){
      const section=root.querySelector(".phone-discuss-actions"), heading=section?.querySelector(".phone-heading");
      if(heading){
        const h=heading.querySelector("h2");if(h)h.textContent=view.hasVote?"Кого оставим?":"Обсудите карты";
        if(!section.querySelector(".approved-discuss-faces")){
          const faces=document.createElement("div");faces.className="approved-discuss-faces";
          const living=(view.players||people).filter(p=>p.alive!==false);
          const size=living.length>9?35:living.length>5?41:48;
          for(const p of living){
            const item=document.createElement("span");item.className="approved-discuss-face";
            item.title=p.name||"Участник";item.append(portrait(Number(p.avatar||people.find(x=>x.id===p.id)?.avatar),size));
            if(p.ready){const tick=text("i","✓","approved-ready-tick");tick.setAttribute("aria-label","Готов");item.append(tick);}
            faces.append(item);
          }
          heading.after(faces);
        }
      }
      const ready=section?.querySelector("button[data-key='ready']"),tools=section?.querySelector(".phone-discussion-tools");
      if(ready&&tools&&section.querySelector(".phone-count")){
        section.querySelector(".phone-count").before(tools);
      }
      const summary=root.querySelector("details[data-phone-summary-fold]");
      if(summary&&!summary.dataset.foldRemembered){
        summary.dataset.foldRemembered="true";
        rememberFold(summary,view,"discussion-cards",false,d=>{if(v?.gameId===view.gameId&&v?.phaseId===view.phaseId&&v.phase==="discussion")d.insertAdjacentHTML("beforeend",phoneSummaryList());});
      }
    }
    if(stage==="final"){
      const panel=root.querySelector(".phone-final"), crew=panel?.querySelector("#crew");
      if(crew && !crew.matches("details")){
        const outsideLabel=crew.nextElementSibling, outsideList=outsideLabel?.nextElementSibling;
        if(outsideLabel?.classList.contains("phone-kicker")&&outsideList?.classList.contains("phone-person-list")){
          const details=document.createElement("details");details.id="crew";details.tabIndex=-1;details.className="approved-fold approved-crew";
          crew.removeAttribute("id");crew.removeAttribute("tabindex");crew.before(details);
          details.append(text("summary","Состав групп"),crew,outsideLabel,outsideList);rememberFold(details,view,"final-crew");
          panel.querySelector("button[data-key='crew']")?.addEventListener("click",()=>{details.open=true;});
        }
      }
    }
    if(stage==="vote"||stage==="runoff"){
      for(const row of root.querySelectorAll(".phone-vote .phone-person")){
        const action=row.querySelector("button[data-key^='vote:']");
        if(action && !action.classList.contains("approved-vote-hit")){
          const name=row.querySelector(".phone-person-name b")?.textContent||"участника";
          action.classList.add("approved-vote-hit");
          action.setAttribute("aria-label","Изгнать: "+name);
          action.textContent="›";
        }
      }
      const list=root.querySelector(".phone-vote .phone-person-list"),compare=root.querySelector(".phone-vote button[data-key='list']");
      if(list&&compare){compare.classList.add("approved-compare-link");list.after(compare);}
    }
  }
  window.approvedPhoneEnhance=(root,view)=>{
    compose(root,view);
    fitGraphics(root);
    const dialog=document.querySelector("dialog");
    if (dialog && observedDialog!==dialog) {
      observedDialog=dialog;
      new MutationObserver(()=>{fitGraphics(dialog.open?dialog:root);}).observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
    }
    if(dialog?.open)fitGraphics(dialog);
  };
})();
