// Passive TV only. Never invoke browser/cloud/system synthesis.
export function createTVNarration({ fetchAudio=fetch,createAudio=()=>new Audio(),urls=URL }={}) {
  let key='', serial=0, controller=null, audio=null, url=null;
  function stop(){
    ++serial;controller?.abort();controller=null;
    if(audio){audio.pause();audio.removeAttribute('src');audio.load();audio=null;}
    if(url){urls.revokeObjectURL(url);url=null;}
  }
  async function sync(status){
    const id=status?.enabled===true && status?.state==='ready' && status?.mediaId;
    if(!id||typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)){key='';stop();return;}
    if(key===id)return;
    key=id;stop();const token=serial, ac=controller=new AbortController();
    try{
      const response=await fetchAudio('/tts-audio/'+id,{headers:{'X-Screen':'tv'},signal:ac.signal,cache:'no-store'});
      if(!response.ok||!/^audio\/wav(?:;|$)/i.test(response.headers.get('Content-Type')||''))return;
      const blob=await response.blob();
      if(token!==serial||ac.signal.aborted||blob.size<44||blob.size>2*1024*1024)return;
      url=urls.createObjectURL(blob);audio=createAudio();audio.src=url;
      const a=audio;
      a.addEventListener('ended',()=>{if(token===serial)stop();},{once:true});
      a.addEventListener('error',()=>{if(token===serial)stop();},{once:true});
      await a.play();
    }catch{if(token===serial)stop();}  // optional narration never interrupts the game
  }
  return {sync,close(){key='';stop();}};
}
