// Display-local quality preference: no game state, GPU fingerprints or network traffic.
(function(){
  'use strict';
  if(location.pathname!=='/tv')return;
  const modes=['auto','light','full'],storageKey='shlyuz.tv.motion',heavy=new Set(['story-vote','story-result','vote','runoff','elimination','final']);
  const params=new URLSearchParams(location.search);
  const stored=()=>{try{return localStorage.getItem(storageKey)}catch{return null}};
  let chosen=params.get('motion')||stored()||'auto';
  if(!modes.includes(chosen))chosen='auto';
  const lowHint=params.get('motionGpu')==='software';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let mode='full',stage=null,phase='',frame=0,last=0,start=0,windowStart=0,slowWindows=0,samples=[];
  function cancel(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;samples=[];slowWindows=0;}
  function apply(value){mode=value;if(stage)stage.dataset.motion=value;cancel();}
  function reset(){
    // Auto is latched once genuine sustained slowness is detected.
    // Re-entering auto explicitly is the only reset within the session.
    apply(chosen==='auto'?(lowHint||reduced.matches?'light':'full'):chosen);
    begin();
  }
  function begin(){
    if(frame||!stage||document.hidden||chosen!=='auto'||mode!=='full'||!heavy.has(phase))return;
    start=performance.now();last=0;windowStart=start+400;samples=[];slowWindows=0;
    frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(document.hidden||chosen!=='auto'||mode!=='full'||!heavy.has(phase))return;
    const delta=last?now-last:0;last=now;
    // Ignore the first transition paint. Use repeated slow windows, not a single stall.
    if(now>start+400&&delta>0&&now-delta>=start+400){
      samples.push(delta);
      if(now-windowStart>=650){
        const sorted=[...samples].sort((a,b)=>a-b);
        const median=sorted[Math.floor(sorted.length/2)];
        const slow=samples.filter(x=>x>33).length/samples.length;
        slowWindows=(median>30||slow>=0.45)?slowWindows+1:0;
        samples=[];windowStart=now;
        if(slowWindows>=3){apply('light');return;}
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function observe(next,nextPhase){
    const changed=stage!==next||phase!==nextPhase;
    stage=next;phase=nextPhase;stage.dataset.motion=mode;
    if(changed){cancel();begin();}
  }
  function select(next){
    if(!modes.includes(next))return;
    chosen=next;
    try{localStorage.setItem(storageKey,next)}catch{}
    // A user menu choice is a stronger preference than the original URL.
    try{const u=new URL(location.href);u.searchParams.delete('motion');history.replaceState(null,'',u)}catch{}
    reset();
  }
  document.addEventListener('visibilitychange',()=>{cancel();begin();});
  reduced.addEventListener('change',()=>{if(chosen==='auto'&&reduced.matches)apply('light');});
  window.ShlyuzMotion=Object.freeze({observe,select,get preference(){return chosen},get effective(){return mode}});
  reset();
})();
