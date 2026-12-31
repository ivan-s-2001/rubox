// Passive TV only. Never invoke browser/cloud/system synthesis.
export function createTVNarration({ fetchAudio=fetch,createAudio=()=>new Audio(),urls=URL,
  reportPlayback=event=>fetch('/tts-playback',{method:'POST',headers:{'X-Screen':'tv','Content-Type':'application/json'},body:JSON.stringify(event),cache:'no-store'}).catch(()=>{}),
  setTimer=setTimeout,clearTimer=clearTimeout,tailMs=1050,onPlayback=()=>{},
  newPlaybackId=()=>globalThis.crypto?.randomUUID?.()??("p"+Date.now().toString(36)+Math.random().toString(36).slice(2))
}={}) {
  let key='', serial=0, controller=null, audio=null, url=null, tail=0, retiring=null;
  const dispose=(a,u)=>{if(a){a.pause();a.removeAttribute('src');a.load();}if(u)urls.revokeObjectURL(u);};
  function stop(soft=false){
    ++serial;clearTimer(tail);tail=0;controller?.abort();controller=null;
    const old=audio,oldUrl=url;audio=null;url=null;
    if(!old){if(oldUrl)urls.revokeObjectURL(oldUrl);return;}
    if(soft&&typeof old.fadeOut==='function'&&!old.paused&&!old.ended){
      retiring?.finish();let done=false,resolve;
      const item={promise:new Promise(r=>resolve=r),finish:()=>{if(done)return;done=true;dispose(old,oldUrl);if(retiring===item)retiring=null;resolve();}};
      retiring=item;Promise.resolve().then(()=>old.fadeOut(120)).then(item.finish,item.finish);
    }else dispose(old,oldUrl);
  }
  async function sync(status,{soft=false}={}){
    const id=status?.enabled===true && status?.state==='ready' && status?.mediaId;
    if(!id||typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)){key='';stop(soft);return;}
    if(key===id)return;
    key=id;stop();const token=serial, ac=controller=new AbortController();
    const context={mediaId:id,cueId:status.cueId,phaseId:status.phaseId,playbackId:newPlaybackId()};
    let started=false,terminal=false;
    const publish=event=>{
      if(token!==serial||ac.signal.aborted||terminal)return;
      if(event==='started'){if(started)return;started=true;}
      else terminal=true;
      if(typeof context.cueId!=='string'||typeof context.phaseId!=='string')return;
      try{onPlayback({event,...context});}catch{}
      try{Promise.resolve(reportPlayback({event,...context})).catch(()=>{});}catch{}
    };
    const fail=()=>{if(token===serial&&!terminal){publish('error');stop();}};
    try{
      const response=await fetchAudio('/tts-audio/'+id,{headers:{'X-Screen':'tv'},signal:ac.signal,cache:'no-store'});
      if(token!==serial||ac.signal.aborted)return;
      if(!response.ok||!/^audio\/wav(?:;|$)/i.test(response.headers.get('Content-Type')||'')){fail();return;}
      const blob=await response.blob();
      if(token!==serial||ac.signal.aborted)return;
      if(blob.size<44||blob.size>8*1024*1024){fail();return;}
      // Fetch the new audio concurrently, but do not overlap its actual voice
      // with the short tail of a superseded optional cue (also reduced motion).
      if(retiring)await retiring.promise;
      if(token!==serial||ac.signal.aborted)return;
      url=urls.createObjectURL(blob);audio=createAudio();audio.src=url;if(Number.isFinite(status.playbackRate)&&status.playbackRate>=1&&status.playbackRate<=1.24)audio.shlyuzPlaybackRate=status.playbackRate;
      const a=audio;
      a.addEventListener('playing',()=>publish('started'),{once:true});
      a.addEventListener('ended',()=>{
        if(token!==serial||terminal||tail)return;
        // Don't call pause() at natural media end: let the mixer's short
        // convolver/reflection response decay. Explicit sync(null) cancels now.
        publish('started');
        tail=setTimer(()=>{tail=0;if(token===serial&&!terminal){publish('ended');stop();}},Math.max(0,Math.min(1300,tailMs)));
      },{once:true});
      a.addEventListener('error',fail,{once:true});
      await a.play();
      // Some test/native media implementations resolve play without playing.
      publish('started');
    }catch{if(token===serial)fail();}  // optional narration never interrupts the game
  }
  return {sync,close(){key='';stop();retiring?.finish();}};
}

