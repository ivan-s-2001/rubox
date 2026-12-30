/* Pure CSS catastrophe markup. No DOM access, timers, event handlers, or
   per-frame JavaScript. Repeated public state yields byte-identical markup
   and existing patchTV preserves animation node identity. */
const approvedCataThemes=Object.freeze({
 "05":Object.freeze({key:"climate",title:"Климатическая катастрофа"}),
 "13":Object.freeze({key:"tsunami",title:"Цунами"}),
 "23":Object.freeze({key:"ecosystem",title:"Сверхэволюция экосистемы"}),
 "26":Object.freeze({key:"solar",title:"Солнечный супер-шторм"}),
 "28":Object.freeze({key:"oil",title:"Великий нефтяной кризис"})
});
const approvedCataMany=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const approvedCataEscape=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
