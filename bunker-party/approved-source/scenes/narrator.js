/* A dedicated illustrated broadcast lane. The caller supplies only the exact
   currently visible public cue; no narration or game facts are inferred here. */
function approvedNarratorScene(v,c,content){
  const cue=c.narrator;
  const valid=!!cue&&typeof cue.id==='string'&&cue.id.length>0&&v.phaseId!=null&&cue.phaseId===v.phaseId&&typeof cue.text==='string'&&cue.text.trim().length>0;
  if(!c.narratorEnabled&&!valid)return content;
  const visible=valid&&!(v.phase==='reveal'&&v.speakerStage==='speaking');
  // Limit only the visual caption; the sound mixer plays the full public script.
  // Never look at v.narrator/spokenText: that may contain an unplayed cue.
  const source=visible?cue.text.trim().replace(/\s+/gu,' '):'';
  const chars=Array.from(source);
  const caption=chars.length>220?chars.slice(0,217).join('').replace(/\s+\S*$/u,'')+'…':source;
  const talking=!!(visible&&cue.speaking);
  const size=chars.length<=80?36:chars.length<=148?32:23;
  return '<div class="approved-narrator-scene">'+content+'</div>'+
    '<div class="approved-narrator-lane'+(talking?' is-speaking':'')+'"'+(visible?' data-narrator-cue="'+esc(cue.id)+'"':'')+'>'+
      '<div class="approved-narrator-portrait" aria-hidden="true">'+radio(talking)+'</div>'+
      '<div class="approved-narrator-air" aria-hidden="true"><i></i><i></i><i></i></div>'+
      (visible?'<div class="approved-narrator-bubble" role="status"><span style="font-size:'+size+'px">'+esc(caption)+'</span></div>':'<div class="approved-narrator-idle" aria-hidden="true"></div>')+
    '</div>';
}
