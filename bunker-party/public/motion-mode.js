// Display-local quality preference: no game state, GPU fingerprints or network traffic.
(function(){
  'use strict';
  if(location.pathname!=='/tv')return;
  const modes=['auto','light','full'],storageKey='shlyuz.tv.motion',monitored=new Set(['lobby','rules','intro','round','reveal','discussion','story-prepare','story-vote','story-result','vote','runoff','defense','elimination','final','threat']);
  const params=new URLSearchParams(location.search);
  const stored=()=>{try{return localStorage.getItem(storageKey)}catch{return null}};
  let chosen=params.get('motion')||stored()||'auto';
  if(!modes.includes(chosen))chosen='auto';
  const lowHint=params.get('motionGpu')==='software';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let mode='full',stage=null,phase='',frame=0,last=0,start=0,windowStart=0,slowWindows=0,samples=[],cadence=0,lastCallback=0,stallCount=0,lastStall=-Infinity;
  function cancel(resetSlow=true){if(frame)cancelAnimationFrame(frame);frame=0;last=0;samples=[];if(resetSlow)slowWindows=0;}
  function apply(value){mode=value;if(stage&&stage.dataset.motion!==value)stage.dataset.motion=value;cancel();}
  function reset(){
    // Auto is latched once genuine sustained slowness is detected.
    // Re-entering auto explicitly is the only reset within the session.
    cadence=0;stallCount=0;lastStall=-Infinity;
    apply(chosen==='auto'?(lowHint||reduced.matches?'light':'full'):chosen);
    begin();
  }
  function begin(){
    if(frame||!stage||document.hidden||chosen!=='auto'||mode!=='full'||!monitored.has(phase))return;
    start=performance.now();last=0;lastCallback=start;windowStart=start+400;samples=[];
    frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(document.hidden||chosen!=='auto'||mode!=='full'||!monitored.has(phase))return;
    const wall=performance.now(),gap=wall-lastCallback;lastCallback=wall;
    // Cold shader/raster work can block the very first callback. A single
    // expensive cut is tolerated; two severe visible stalls in a short span
    // mean full motion is unsuitable even if steady-state frames recover.
    if(gap>=400){
      stallCount=wall-lastStall<=45000?stallCount+1:1;lastStall=wall;
      if(stallCount>=2){apply('light');return;}
    }
    const delta=last?now-last:0;last=now;
    // Ignore the first transition paint. Use repeated slow windows, not a single stall.
    if(now>start+400&&delta>0&&now-delta>=start+400){
      samples.push(delta);
      if(now-windowStart>=650){
        const sorted=[...samples].sort((a,b)=>a-b);
        const median=sorted[Math.floor(sorted.length/2)];
        // Calibrate against the fastest stable callback cadence actually reached.
        // On a 120 Hz screen this is ~8.33 ms, so dropping to 60 Hz becomes
        // detectable instead of waiting for 30 FPS. No clocks are overridden.
        if(samples.length>=12&&median>=4&&median<=22)cadence=cadence?Math.min(cadence,median):median;
        const medianLimit=cadence?Math.max(10,cadence*1.6):30;
        const slowLimit=cadence?Math.max(12,cadence*1.8):33;
        const slow=samples.filter(x=>x>slowLimit).length/samples.length;
        slowWindows=(median>medianLimit||slow>=.45)?slowWindows+1:0;
        samples=[];windowStart=now;
        if(slowWindows>=3){apply('light');return;}
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function observe(next,nextPhase){
    const changed=stage!==next||phase!==nextPhase;
    stage=next;phase=nextPhase;if(stage.dataset.motion!==mode)stage.dataset.motion=mode;
    if(changed){cancel(false);begin();}
  }
  function select(next){
    if(!modes.includes(next))return;
    chosen=next;
    try{localStorage.setItem(storageKey,next)}catch{}
    // A user menu choice is a stronger preference than the original URL.
    try{const u=new URL(location.href);u.searchParams.delete('motion');history.replaceState(null,'',u)}catch{}
    reset();
  }
  document.addEventListener('visibilitychange',()=>{stallCount=0;lastStall=-Infinity;cancel();begin();});
  reduced.addEventListener('change',()=>{if(chosen==='auto'&&reduced.matches)apply('light');});
  window.ShlyuzMotion=Object.freeze({observe,select,get preference(){return chosen},get effective(){return mode},get observedPeriodMs(){return cadence||null}});
  reset();
})();
