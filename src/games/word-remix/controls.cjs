"use strict";
// UI-only helpers. Do not edit the server-owned bank or restore consumed tokens.
function sortTokens(tokens,mode="alphabet"){
 const arr=[...tokens];if(mode==="alphabet")return arr.sort((a,b)=>a.text.localeCompare(b.text,"ru")||a.id.localeCompare(b.id));
 if(mode==="source")return arr.sort((a,b)=>["donated","prompt","stock","basic"].indexOf(a.kind)-["donated","prompt","stock","basic"].indexOf(b.kind)||a.text.localeCompare(b.text,"ru"));return arr;
}
function shuffleTokens(tokens,random=Math.random){const a=[...tokens];for(let i=a.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[a[i],a[j]]=[a[j],a[i]];}return a;}
function suggestThree(tokens,used=[],random=Math.random){return shuffleTokens(tokens.filter(t=>!used.includes(t.id)),random).slice(0,3);}
module.exports={sortTokens,shuffleTokens,suggestThree};
