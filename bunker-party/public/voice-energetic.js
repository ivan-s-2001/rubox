// Original live DSP for the selected service-robot voice. No file mutation,
// no sampled carrier, no speech dropout. Native nodes only, disposable per cue.
export const voicePlaybackRate=(settings={voiceTempo:100})=>1+.24*Math.max(0,Math.min(1,(Number(settings.voiceTempo)||0)/100));
const clamp=x=>Math.max(0,Math.min(1,x));
const scaled=(value,mid,max=1.35)=>value<=mid?clamp(value/mid):1+(max-1)*clamp((value-mid)/(100-mid));
export function wireEnergeticVoice(ctx,source,destination){
  const nodes=[],running=[],dispose=()=>{try{source.disconnect();}catch{}for(const n of running)try{n.stop();}catch{}for(const n of nodes)try{n.disconnect();}catch{}running.length=nodes.length=0;},make=(kind,...args)=>{const n=ctx[kind](...args);nodes.push(n);return n;};
  const gain=(x=0)=>{const n=make('createGain');n.gain.value=x;return n;};
  const filter=(type,hz,q=.707,g=0)=>{const n=make('createBiquadFilter');n.type=type;n.frequency.value=hz;n.Q.value=q;n.gain.value=g;return n;};
  const route=(...ns)=>{for(let i=1;i<ns.length;i++)ns[i-1].connect(ns[i]);};
  function ctl(values,dt){const b=ctx.createBuffer(1,values.length,ctx.sampleRate);b.copyToChannel(values,0);const n=make('createBufferSource');n.buffer=b;n.loop=true;n.start(dt);running.push(n);return n;}
  function osc(hz,type='sine'){const n=make('createOscillator');n.frequency.value=hz;n.type=type;n.start();running.push(n);return n;}
  try{
  const output=gain(.88),direct=gain(1),fx=gain(),body=gain(),shifted=gain(1),base=gain(1),dryPitch=gain(1),pitchMix=gain();route(source,direct,output,destination);route(fx,output);
  // Two overlapping delay heads with complementary windows. Delay slope .18
  // lowers pitch ~18% while HTMLMediaElement owns independent speed and end.
  const pitchScales=[];const cycle=.09,n=Math.round(ctx.sampleRate*cycle);for(const phase of [0,.5]){
    const delays=new Float32Array(n),windows=new Float32Array(n);
    for(let i=0;i<n;i++){const p=(i/n+phase)%1;delays[i]=.002+.18*cycle*p;windows[i]=Math.sin(Math.PI*p)**2;}
    const d=make('createDelay',.035),w=gain();d.delayTime.value=0;const depth=gain(1);pitchScales.push(depth);route(ctl(delays,ctx.currentTime),depth);depth.connect(d.delayTime);ctl(windows,ctx.currentTime).connect(w.gain);route(source,d,w,shifted);
  }
  route(source,dryPitch,base);route(shifted,pitchMix,base);
  const hp=filter('highpass',82),low=filter('peaking',170,.8,2.4),mud=filter('peaking',410,.95,-3),air=filter('peaking',2700,1,2.2),lp=filter('lowpass',8000),comp=make('createDynamicsCompressor');comp.threshold.value=-19;comp.knee.value=9;comp.ratio.value=2.3;comp.attack.value=.012;comp.release.value=.085;route(base,hp,low,mud,air,lp,comp,body,fx);
  const voiceSum=gain(1),vocMix=gain(),ringMix=gain(),doubleMix=gain(),flangeMix=gain(),burstMix=gain();
  const carrier=osc(103,'sawtooth'),carrier2=osc(206),carrierA=gain(.65),carrierB=gain(.35);route(carrier,carrierA,voiceSum);route(carrier2,carrierB,voiceSum);
  const rect=Float32Array.from({length:257},(_,i)=>Math.abs(i/128-1));
  // Speech-controlled harmonics, each band has its own envelope follower.
  for(let i=0;i<16;i++){const lo=130*(7600/130)**(i/16),hi=130*(7600/130)**((i+1)/16),f=Math.sqrt(lo*hi),q=f/(hi-lo);const speech=filter('bandpass',f,q),tone=filter('bandpass',f,q),rectifier=make('createWaveShaper');rectifier.curve=rect;const env=filter('lowpass',35,.707),mod=gain(0),scale=gain(Math.min(5,Math.sqrt(f/130)*.75));route(comp,speech,rectifier,env);env.connect(mod.gain);route(voiceSum,tone,mod,scale,vocMix);}
  route(vocMix,fx);
  const rb=filter('highpass',180),rl=filter('lowpass',5500),ring=gain(),r1=gain(.6),r2=gain(.4);route(comp,rb,ring,rl,ringMix,fx);route(osc(43),r1);route(osc(91),r2);r1.connect(ring.gain);r2.connect(ring.gain);
  const d=make('createDelay',.04);d.delayTime.value=.019;route(comp,d,doubleMix,fx);
  const fl=make('createDelay',.01),lfo=gain(.0012);fl.delayTime.value=.0028;route(osc(.65),lfo);lfo.connect(fl.delayTime);route(comp,fl,flangeMix,fx);
  // Additive quantised radio accents, never attenuate or interrupt dry speech.
  const crush=make('createWaveShaper');crush.curve=Float32Array.from({length:4097},(_,i)=>Math.round((i/2048-1)*40)/40);const burstBand=filter('highpass',500),bd=make('createDelay',.06);bd.delayTime.value=.023;const burst=gain();route(comp,crush,burstBand,bd,burst,burstMix,fx);
  const period=Math.round(ctx.sampleRate*1.52),gate=Float32Array.from({length:period},(_,i)=>{const t=i/ctx.sampleRate;return t>=.18&&t<.265?Math.sin(Math.PI*(t-.18)/.085)**2:0;});ctl(gate,ctx.currentTime).connect(burst.gain);
  const set=(settings,t=ctx.currentTime,duration=.06)=>{const p=scaled(settings.voicePresence,40),m=scaled(settings.voiceMetal,45),s=scaled(settings.voiceSpace,66),amount=clamp(Math.max(p,m,s)),pitchWet=clamp(p*4),params=[[direct,1-amount],[fx,amount],[dryPitch,1-pitchWet],[pitchMix,pitchWet],[body,1-.27*.45*m],[vocMix,.27*m],[ringMix,.15*m],[doubleMix,.06*s],[flangeMix,.07*s],[burstMix,.19*m],...pitchScales.map(node=>[node,p])];for(const [node,v] of params){node.gain.cancelScheduledValues(t);node.gain.setTargetAtTime(v,t,Math.max(.001,duration/3));}};
  return {set,fade(t=ctx.currentTime,duration=.12){output.gain.cancelScheduledValues(t);output.gain.setTargetAtTime(0,t,duration/5);},stop:dispose};
  }catch(error){dispose();throw error;}
}
