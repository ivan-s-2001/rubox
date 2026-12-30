/* Replace only identity images with deterministic CSS faces from the approved
 * art system. Existing data-key buttons, accessible labels, state, cards and
 * server actions stay untouched. Invalid/unmapped avatars retain the source. */
(() => {
  "use strict";
  let observedDialog;
  let latestView;
  const disclosures=new Map();
  function numberFor(img, view) {
    // Use real avatar choice identifier, not the player's current roster index.
    const choice = img.closest('button[data-key^="av:"],button[data-key^="profile-av:"]');
    if (choice) return Number(choice.dataset.key.split(":").at(-1));
    const value = img.dataset.miniPath || img.getAttribute("src") || "";
    const match = /(?:^|\/)a\/(?:head)?(0[1-9]|1[0-6])\.(?:png|webp)(?:[?#].*)?$/i.exec(value);
    if (match) return Number(match[1]);
    // Runtime packages may embed the original image as a data URI. For the
    // signed-in identity we can safely use the actual projected roster.
    if (img.closest(".phone-identity")) {
      return Number((view?.roster || view?.players || []).find(p=>p.id===view.mine)?.avatar);
    }
    return NaN;
  }
  function decorate(root, view) {
    if (!document.body.classList.contains("phone") || !root ||
        typeof window.ShlyuzApproved?.portrait !== "function") return;
    for (const img of root.querySelectorAll("img.pic")) {
      if (img.closest(".approved-phone-avatar")) continue;
      const n = numberFor(img, view);
      if (!Number.isInteger(n) || n<1 || n>16) continue;
      const fallback = img.closest(".phone-join .pick,.approved-profile-pick") ? 50 :
        img.closest(".phone-turn-person") ? 64 :
        img.closest(".phone-identity") ? 35 : 40;
      const r = img.getBoundingClientRect();
      let size = Math.round(Math.min(r.width || fallback, r.height || fallback));
      if (!Number.isFinite(size) || size<22 || size>120) size = fallback;
      let markup;
      try { markup=window.ShlyuzApproved.portrait(n,size); }
      catch { continue; }
      if (typeof markup !== "string" || !markup.trim()) continue;
      const replacement = document.createElement("span");
      replacement.className="approved-phone-avatar";
      replacement.style.setProperty("--portrait-size",size+"px");
      replacement.setAttribute("aria-hidden","true"); // existing named buttons/rows carry accessible text
      replacement.dataset.avatar=String(n);
      replacement.innerHTML=markup;
      img.replaceWith(replacement);
    }
  }
  // Composition changes only: the existing real button nodes keep their key,
  // disabled state, and delegated click handling. A poll can rebuild the view.
  function portrait(n, size) {
    const span=document.createElement("span");
    span.className="approved-phone-avatar";
    span.style.setProperty("--portrait-size",size+"px");
    span.setAttribute("aria-hidden","true");
    if (Number.isInteger(n) && n>=1 && n<=16) {
      try {span.innerHTML=window.ShlyuzApproved.portrait(n,size);} catch {}
    }
    return span;
  }
  function text(tag, value, cls) {
    const node=document.createElement(tag);node.textContent=value;
    if(cls)node.className=cls;
    return node;
  }
  function rememberFold(details,view,key){
    const id=[view.gameId,view.phaseId,view.phase,key].join(":");
    details.open=disclosures.get(id)===true;
    details.addEventListener("toggle",()=>{disclosures.set(id,details.open);if(disclosures.size>64)disclosures.delete(disclosures.keys().next().value);});
  }
  function compose(root,view) {
    if(!root || !view || !document.body.classList.contains("phone"))return;
    const people=view.roster||view.players||[], mine=people.find(p=>p.id===view.mine);
    const stage=view.phase;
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
        const h=heading.querySelector("h2");if(h)h.textContent="Все в сборе?";
        if(!section.querySelector(".approved-lobby-hero")){
          const hero=document.createElement("div");hero.className="approved-lobby-hero";
          hero.append(portrait(Number(mine.avatar),184),text("b",mine.name));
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
          const icon=action.querySelector("img.ico");
          face.append(text("small",cat),...(icon?[icon.cloneNode(true)]:[]),text("b",value));
          const detail=copy.querySelector(".winter-card-note");if(detail)face.append(detail.cloneNode(true));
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
      const summary=root.querySelector(".phone-summary-panel");
      if(summary && !summary.querySelector(".approved-fold")){
        const details=document.createElement("details");details.className="approved-fold";
        details.append(text("summary","Карты участников"));
        const list=summary.querySelector(".phone-summary-list");if(list)details.append(list);
        summary.append(details);rememberFold(details,view,"discussion-cards");
        summary.querySelector(":scope > .phone-kicker")?.remove();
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
    latestView=view;
    compose(root,view);
    decorate(root,view);
    const dialog=document.querySelector("dialog");
    if (dialog && observedDialog!==dialog) {
      observedDialog=dialog;
      new MutationObserver(()=>{if(dialog.open)decorate(dialog,latestView);}).observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
    }
    if(dialog?.open)decorate(dialog,view);
  };
})();
