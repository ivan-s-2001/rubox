/* Board-only presentation coordinator; never mutates engine, timer or player data. */
const SHOTS = new Set(["opening","intro","lobby","board","selected","category","question","answering","closed","answer","reveal","reaction","score","final","cat","cat-transfer","auction","auction-bids","intercept","buzz"]);
const CUES = new Set(["intro","category","question","reveal","award","penalty","return","score","final","cat-transfer","auction-bids","auction-resolve","buzz","answer-claim","neutral"]);
const REACTION = new Set(["award","penalty","cat-transfer","buzz","answer-claim"]);
const GESTURE = new Set(["intro","category","reveal","award","penalty","score","final","cat-transfer","auction-bids","auction-resolve","buzz"]);

export function createBoardMotion(){
  let current = null, lastEpoch = null, voicePlaying = false;
  function apply(stage, {shot, cue="neutral", epoch, fresh=false, actor=null}={}){
    // Board opt-in marker and attachment only: no effect on sibling games.
    if(!stage?.classList?.contains("board-world")) {
      current = null; voicePlaying = false; lastEpoch = null; return false;
    }
    const validEpoch = (typeof epoch==="string" || (typeof epoch==="number"&&Number.isFinite(epoch))) && String(epoch)!=="";
    const e = validEpoch ? String(epoch) : null;
    const validShot = SHOTS.has(shot) ? shot : "category";
    const validCue = CUES.has(cue) ? cue : "neutral";
    const duplicate = e!==null && e===lastEpoch;
    if(duplicate&&fresh&&current?.stage===stage) return false;
    const active = Boolean(fresh && !duplicate && e!==null && validCue!=="neutral");
    // Re-render of this same live event preserves the actual voice status only.
    if(!duplicate) voicePlaying=false;
    if(!fresh && !duplicate) voicePlaying=false;
    if(current?.stage!==stage || !duplicate || !fresh) {
      stage.dataset.boardAnimate="false";
    }
    stage.dataset.boardShot=validShot;
    stage.dataset.boardCue=validCue;
    stage.dataset.boardEpoch=e??"";
    stage.dataset.boardVoice=String(duplicate&&fresh&&voicePlaying);
    for(const node of stage.querySelectorAll("[data-board-actor]")){
      node.dataset.boardReact=String(active&&REACTION.has(validCue)&&actor!==null&&String(actor)===node.dataset.boardActor);
    }
    stage.dataset.boardGesture=String(active&&GESTURE.has(validCue));
    stage.dataset.boardAnimate=String(active);
    if(!fresh){ voicePlaying=false; stage.dataset.boardVoice="false"; }
    lastEpoch=e;
    current={stage,epoch:e,active,voiceEligible:fresh&&e!==null};
    return active;
  }
  function setVoice({epoch, playing=false}={}){
    // Old audio completion/start callbacks are ignored, as are reconnect/undo.
    if(!current||!current.voiceEligible||current.epoch===null||String(epoch)!==current.epoch) return false;
    voicePlaying=playing===true;
    if(voicePlaying) current.stage.dataset.boardGesture="false"; // do not replay gesture after actual speech
    current.stage.dataset.boardVoice=String(voicePlaying);
    return true;
  }
  function clear(){
    if(current){
      current.stage.dataset.boardAnimate="false";
      current.stage.dataset.boardVoice="false";
      current.stage.dataset.boardGesture="false";
      for(const node of current.stage.querySelectorAll("[data-board-actor]")) node.dataset.boardReact="false";
    }
    current=null;lastEpoch=null;voicePlaying=false;
  }
  return {apply,setVoice,clear};
}
