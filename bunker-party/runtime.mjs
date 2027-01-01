import http from "node:http";
import {botPhaseActive,createBotController} from "./bot-controller.mjs";
import os from "node:os";
import { randomInt, randomUUID } from "node:crypto";
import { readFileSync, lstatSync } from "node:fs";
import { lobby, view, dispatch, phaseIdFor } from "./session.mjs";
import {allResponsesIn} from "./rules.ts";
import {studioAvatarSlots} from "./content/studio/runtime-art.mjs";
import {studioAudioManifest} from "./content/studio/runtime-narrative.mjs";
import {createActiveStudioRecord,validateActiveStudioRecord} from "./content/studio/active-record.mjs";
import sourceStudioRecord from "./content/studio/active.json" with {type:"json"};
import defaultStudioCompiled from "./content/studio/compiled.json" with {type:"json"};
import {ACTIVE_EXTENSION} from "./content/active-catalog.mjs";
export {createActiveStudioRecord,validateActiveStudioRecord};
export {loadVerifiedDutyBank,inspectVerifiedDutyBank} from "./duty-bank-loader.mjs";
import {serveStaticHttp} from "./runtime/static-http.mjs";
import {createSeatReturn} from "./runtime/seat-return.mjs";
import {isLocalAddress,createLanAddresses,routeSourceAddress,chooseHealthyLan,localHttpProbe} from "./runtime/network.mjs";
import { createNarrator } from "./ai-host.mjs";
import { createLocalTTS } from "./local-tts.mjs";
import { createBankTTS, readPCM16 } from "./voice-bank.mjs";
import { createHybridTTS } from "./hybrid-tts.mjs";
import { createVoiceGate } from "./voice-gate.mjs";
import {DUTY_PREVIEW_TEXT} from "./duty-preview-text.mjs";
import {DEFAULT_AUDIO,validatedAudioPatch,voicePlaybackRate} from "./public/audio-mixer.js";
import {AUDIO_MANIFEST} from "./public/audio-manifest.js";

// The CLI, packaged desktop and transport tests all use this exact server.
export async function startServer({ port = 8787, root, ip = process.env.RUBOX_IP, voiceConfig=null, voiceBank=null, narratorSelector, voiceGateOptions, networkInterfaces = os.networkInterfaces, studioCatalogPath=process.env.SHLYUZ_CATALOG_FILE, studioRecord } = {}) {
  if (!root) throw new Error("Укажите папку public");
  // The active content pack is a local, reviewed startup input only. No LAN
  // action can import, modify or select a filesystem path.
  let record=studioRecord??sourceStudioRecord;
  if(studioCatalogPath&&studioRecord===undefined){
    try{
      const meta=lstatSync(studioCatalogPath);
      if(!meta.isFile()||meta.isSymbolicLink()||meta.size>16*1024*1024)throw Error("Некорректный файл каталога");
      record=JSON.parse(readFileSync(studioCatalogPath,"utf8"));
    }catch(error){if(error?.code!=="ENOENT")throw Error("Не удалось загрузить активный каталог: "+error.message);}
  }
  const reviewed=validateActiveStudioRecord(record);
  const studio=reviewed.compiled??(ACTIVE_EXTENSION.pack?null:defaultStudioCompiled);
  const audioManifest=studioAudioManifest(studio,AUDIO_MANIFEST);

  const host = { role: "host", id: "tv" },
    sessions = new Map();
// Unjoined browser sessions are disposable. Preserve every joined participant
// (including those outside the shelter) separately from this bounded guest set.
const guestTokens = new Set(), MAX_GUEST_SESSIONS = 256;
const seatReturn = createSeatReturn();
const OFFLINE_MS = 10000;
function touchGuest(token){
  guestTokens.delete(token);guestTokens.add(token);
  while(guestTokens.size>MAX_GUEST_SESSIONS){
    const stale=guestTokens.values().next().value;
    guestTokens.delete(stale);
    const staleId=sessions.get(stale);
    sessions.delete(stale);
    seatReturn.forget(stale);
    if(staleId)seen.delete(staleId);
  }
}
const productionNetwork=networkInterfaces===os.networkInterfaces&&!ip;
const preferredAddress=productionNetwork?await routeSourceAddress():null;
const {urls,physicalUrls,refresh:refreshUrls}=createLanAddresses({ip,networkInterfaces,getPort:()=>port,preferredAddress});
const inviteUrls=[];let inviteRevision=0;
async function refreshInvite(){
  const revision=++inviteRevision;
  // Do not change the invitation while its address remains available.
  if(inviteUrls[0]&&physicalUrls.includes(inviteUrls[0]))return false;
  const candidates=[...physicalUrls];
  const selected=productionNetwork?await chooseHealthyLan(candidates,localHttpProbe):candidates[0];
  if(revision!==inviteRevision)return false;
  const next=selected||"http://127.0.0.1:"+port;
  if(inviteUrls[0]===next)return false;
  inviteUrls.splice(0,inviteUrls.length,next);
  return true;
}
let s = lobby(undefined,undefined,studio),
  leader = null;
let audioSettings={...DEFAULT_AUDIO},audioPreviewRevision=0,audioPreviewUntil=0;
let botFast=false, botController=createBotController();
const seen = new Map();
function restoreSeat(actorId, action) {
  const now = Date.now();
  if (!s.game || actorId !== leader || action.phaseId !== currentPhase() || action.confirm !== true)
    throw Error("Вернуть место может только ведущий текущей партии");
  const seat = s.roster.find(p => p.id === action.targetId && !p.bot && p.id !== leader);
  if (!seat || seat.online !== false || now - (seen.get(seat.id) ?? 0) < OFFLINE_MS)
    throw Error("Вернуть можно только место игрока без связи");
  const newToken = seatReturn.take(action.code, s.game.gameId, now);
  const guestId = sessions.get(newToken);
  if (!guestTokens.has(newToken) || !guestId || now - (seen.get(guestId) ?? 0) >= OFFLINE_MS)
    throw Error("Открой игру на новом телефоне и запроси код ещё раз.");
  // No await between revocation and reassignment. Pending POSTs also check
  // their original mapping after the body arrives. Game and ballots stay put.
  for (const [oldToken, id] of sessions) if (id === seat.id) sessions.delete(oldToken);
  guestTokens.delete(newToken);
  sessions.set(newToken, seat.id);
  seen.delete(guestId);
  seen.set(seat.id, now);
  seat.online = true;
  s.revision++;
}
const secureRandom = () => randomInt(0, 0x100000000) / 0x100000000;
// The CSS edition ships without a selected narrator. Voice is an explicit
// server-side injection only; old files, environment variables and installed
// synthesizers cannot activate it. Keep the interface for a future approved
// bank/worker and the transport tests; LAN clients never send a voice config.
let selector = narratorSelector, config = voiceConfig;
let bank=voiceBank?.available?voiceBank:null,tts;
try { tts=bank&&config?createHybridTTS({bank,config}):bank?createBankTTS({bank}):createLocalTTS({config}); } catch { bank=null;config=null;tts=createLocalTTS(); }
const builtInVoice=!!bank, liveVoice=!!config, autoVoice=builtInVoice;
const audioPreviewAvailable=Boolean(bank?.split?.(DUTY_PREVIEW_TEXT));
// New canonical stage always has a visual host; no old audio is activated.
const autoHost=autoVoice||(!liveVoice&&Boolean(studio));
if(autoVoice)tts.setEnabled(true,true);
const voiceGate=createVoiceGate(voiceGateOptions);
// The receipt gate uses the same server-selected speed as the TV. Freeze per
// cue, independent of slider changes and untrusted receipt payloads.
let playbackCueId=null,playbackRate=1;
const narrator=createNarrator({enabled:autoHost,natural:true,completionDriven:true,selector,studioCatalog:studio,onCue:c=>{
  const v=view(s,null);
  const outdated=(c.cueKey==="bunker.ability.used"&&!v.abilityEvents?.some(e=>e.id===c.publicEventId&&e.round===v.round))||(c.cueKey==="bunker.discussion.ready"&&!(v.eligible>0&&v.submitted===v.eligible));
  const naturalText=c.spokenText||c.text;
  const fallbackText=c.fallbackText;
  const text=bank?.line?.(c.cueKey,v,naturalText,fallbackText,c.cardVoice,c.fallbackText) ??
    (bank&&!liveVoice&&!bank.split(naturalText)?fallbackText||naturalText:naturalText);
  playbackCueId=c.id;playbackRate=voicePlaybackRate(audioSettings);
  const offered=!outdated&&tts.offer({...c,text,fallbackText});voiceGate.begin(c,offered);
  // No stuck queue if bank/worker refuses a cue or an old discussion event is no longer visible.
  if(!offered)queueMicrotask(()=>{if(narrator.snapshot().cue?.id===c.id)finishVoice({id:c.id,phaseId:c.phaseId,key:c.cueKey,reason:outdated?"outdated":"unavailable"});});
},onClear:()=>{tts.clear();voiceGate.clear();}});
const observeNarration=()=>{try{narrator.observe(view(s,null));}catch{/* optional observer may never block the game */}};
const currentPhase=()=>phaseIdFor(s);
const voiceProjection=()=>voiceGate.snapshot(currentPhase());
// The TV's visible live line must track the actual audio variant. A reserved
// cached voice can contain a different, vetted remark. Never show that remark
// as if it were the live one; never expose this text on phone projections.
const tvVoiceProjection=()=>{
 const model=narrator.snapshot(),audio=tts.status({tv:true}),c=model.cue;
 if(c&&audio.source==="built-in"&&audio.captionCueId===c.id&&audio.captionPhaseId===c.phaseId&&typeof audio.captionText==="string"){
  const full=audio.captionText;
  const truncated=full.length>340?full.slice(0,337).replace(/\s+\S*$/u,"")+"…":full;
  model.cue={...c,text:truncated,spokenText:full,...(full!==c.spokenText?{commentText:undefined}:{})};
 }
 return {narrator:model,narration:c&&c.id===playbackCueId?{...audio,playbackRate}:audio};
};
let durationId=null,durationMs=null,announcementPhase=null,announcementAt=0;
function durationOf(status){
  if(!status?.mediaId)return null;
  if(durationId===status.mediaId)return durationMs;
  durationId=status.mediaId;durationMs=null;
  try{const wav=tts.media(status.mediaId,{tv:true}),pcm=readPCM16(wav);durationMs=1000*pcm.pcm.length/(2*pcm.rate*(status.cueId===playbackCueId?playbackRate:1));}catch{}
  return durationMs;
}
function releaseAnnouncement(){
  if(s.game?.phase!=="reveal"||s.game.speakerStage!=="announcing"||!s.game.activeId)return false;
  s=dispatch(s,{role:"player",id:s.game.activeId},{type:"begin-speech",phaseId:s.game.phaseId},Date.now(),secureRandom);
  observeNarration();return true;
}
function finishVoice(receipt){
  if(!receipt)return;
  // The actual natural (or failed) readout releases the actor automatically.
  // No TV game commands or automatic advancement of ordinary game phases.
  if(receipt.phaseId===currentPhase()&&receipt.key==="bunker.reveal.card-open"&&releaseAnnouncement())return;
  try{
    // Missing/stalled physical playback keeps the current visual caption, but
    // invalidates any late WAV before the next scene or queued comment.
    const keepCaption=["unavailable","no-playback","playback-timeout"].includes(receipt.reason);
    if(keepCaption)tts.clear();
    narrator.completeCue?.(receipt.id,{retainCaption:keepCaption});
  }catch{}
}
function pollVoice(){
  const phase=currentPhase(),status=tts.status({tv:true});
  finishVoice(voiceGate.tick(phase,status,durationOf(status)));
  if(s.game?.phase==="reveal"&&s.game.speakerStage==="announcing"){
    const id=s.game.phaseId;if(announcementPhase!==id){announcementPhase=id;announcementAt=Date.now();}
    const projection=voiceProjection();
    // Even absent/disabled/unavailable narration never traps a player in this beat.
    if(!projection.active&&(projection.state==="done"||Date.now()-announcementAt>=3000))releaseAnnouncement();
  }else announcementPhase=null;
}
// The use of a presentation beat is exclusively a server decision, contingent
// on a real initialized local voice. No client can add or remove that beat.
const withCardAnnouncement=a=>{
  const {announceCard: _untrusted,holdPresentation: _untrustedHold,...clean}=a;
  if(voiceProjection().active&&["vote","story-vote","advice"].includes(clean.type))clean.holdPresentation=true;
  if ((clean.type==="reveal"||clean.type==="advance") && narrator.snapshot().enabled===true && tts.readyForSpeech()) {
    // Never force an extra tap for a custom card the installed bank cannot speak.
    let supported=true;
    if(bank&&s.game?.phase==="reveal"&&s.game.speakerStage==="choose"){
      const p=s.game.players.find(p=>p.id===s.game.activeId),c=clean.type==="reveal"?p?.cards.find(c=>clean.cardId?c.id===clean.cardId:c.categoryId===clean.categoryId):p?.cards.find(c=>!c.revealed&&(s.game.round!==1||c.categoryId==="profession"));
      const text=c?.spokenText||c?.text||"";const spoken=/[.!?…]$/u.test(text)?text:text+".";supported=Boolean(text&&(tts.supportsText?tts.supportsText(spoken):bank.split(spoken)));

    }
    if(supported)clean.announceCard=true;
  }
  return clean;
};
const narratorMode=selector?.label && ["ollama","cloudflare","groq"].includes(selector.label)?selector.label:"script";
// A private forecast is not a public state update. Hold the TV and other
// controllers at their existing poll validators; only the forecast owner
// gets a new private stamp. Public phase/presence/audio changes still update all.
const stampFor=(tv,isLeader,mine)=>s.id+"-viewer"+(tv?"tv":mine??"guest")+"-gate"+voiceProjection().revision+((tv||isLeader)?"-voice"+narrator.snapshot().revision+"-"+tts.status().revision:"")+"-r"+(s.revision-(s.camp?.privateChanges??0))+"-p"+(mine?s.camp?.privateBySeat?.[mine]??0:0);

const leaderTimer = setInterval(() => {
  const now = Date.now();
  if(!ip&&refreshUrls()){s.revision++;void refreshInvite().then(changed=>{if(changed)s.revision++;});}
  let onlineChanged = false;
  s.roster = s.roster.map((p) => {
    const online = p.bot===true || now - (seen.get(p.id) ?? 0) < OFFLINE_MS;
    if (p.online === online) return p;
    onlineChanged = true;
    return { ...p, online };
  });
  if (onlineChanged) s.revision++;
  if (leader && now - (seen.get(leader) ?? 0) > 45000) {
    const next = s.roster.find((p) => p.bot!==true && Date.now() - seen.get(p.id) < 5000);
    if (next) {
      leader = next.id;
      s.revision++;
    }
  }
}, 2000);
function releaseHeldPhase(){
 // A complete ballot/answer remains committed while the exact current host
 // cue finishes. Unlike extending a vote deadline, this cannot accept another
 // ballot or change the result. No blocking when audio is missing or skipped.
 if(!s.game||s.game.paused||!allResponsesIn(s.game)||voiceProjection().active)return;
 s=dispatch(s,host,{type:"advance",phaseId:s.game.phaseId,confirm:true},Date.now(),secureRandom);observeNarration();
}
const phaseTimer = setInterval(() => {
  try{pollVoice();releaseHeldPhase();}catch{voiceGate.clear();}
  if(s.roster.some(p=>p.bot===true)&&!Number.isInteger(s.tutorialPage)&&botPhaseActive(s.game?.phase??"lobby"))botController.tick({publicView:()=>({...view(s,null),voiceGate:voiceProjection()}),viewFor:id=>({...view(s,id),voiceGate:voiceProjection()}),send:(id,a,now)=>{
    if(!s.roster.some(p=>p.id===id&&p.bot===true))throw Error("Бот удалён");
    s=dispatch(s,{role:"player",id},withCardAnnouncement(a),now);if(!["forecast","ask","take-question"].includes(a.type))observeNarration();
  },now:Date.now()});
  if (s.game?.deadline && Date.now() >= s.game.deadline && !voiceProjection().active) {
    const revision=s.revision;
    s = dispatch(s, host, { type: "tick", phaseId: s.game.phaseId });
    if(s.revision!==revision)observeNarration();
  }
}, 150);
const server = http.createServer(async (req, res) => {
    if (!isLocalAddress(req.socket.remoteAddress)) {
      res.writeHead(403);
      return res.end();
    }
    const path = req.url.split("?")[0],
      tv =
        req.socket.remoteAddress === "127.0.0.1" &&
        ["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host) &&
        req.headers["x-screen"] === "tv";
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
    );
    if (
      ![
        "127.0.0.1:" + port,
        "localhost:" + port,
        ...urls.map((u) => u.slice(7)),
      ].includes(req.headers.host)
    ) {
      res.writeHead(403);
      return res.end();
    }
    try {
      if(path==="/lan-health"&&req.method==="GET"){res.writeHead(204,{"Cache-Control":"no-store"});return res.end();}
      if(path==="/tts-playback"){
        // Passive TV may report only exact local audio playback, not command the game.
        if(req.method!=="POST"||!tv||req.headers.origin!=="http://"+req.headers.host){res.writeHead(403);return res.end();}
        let body="";req.setEncoding("utf8");for await(const chunk of req){body+=chunk;if(body.length>800){res.writeHead(413);return res.end();}}
        let message;try{message=JSON.parse(body);}catch{res.writeHead(400);return res.end();}
        const status=tts.status({tv:true}),result=voiceGate.ack(message,currentPhase(),status,durationOf(status));
        if(!result.ok){res.writeHead(409);return res.end();}
        finishVoice(result.done);res.writeHead(204);return res.end();
      }
      if(path==="/tts-preview"){
        if(!tv||req.method!=="GET"||view(s).phase!=="lobby"||!audioPreviewAvailable){res.writeHead(404);return res.end();}
        const wav=await bank.render(DUTY_PREVIEW_TEXT);
        if(!wav){res.writeHead(404);return res.end();}
        res.writeHead(200,{"Content-Type":"audio/wav","Content-Length":wav.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});return res.end(wav);
      }
      const audioMatch=/^\/tts-audio\/([a-f0-9-]{36})$/i.exec(path);
      if(audioMatch){
        const wav=req.method==="GET"&&tv&&tts.media(audioMatch[1],{tv:true});
        if(!wav){res.writeHead(404);return res.end();}
        res.writeHead(200,{"Content-Type":"audio/wav","Content-Length":wav.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
        return res.end(wav);
      }
      if (path === "/api") {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Content-Type", "application/json");
        if (!["tv", "mobile"].includes(req.headers["x-screen"]))
          throw Error("Нет доступа");
        let token = req.headers.cookie?.match(/(?:^|; )rb=([\w-]+)/)?.[1];
        const freshSession = !sessions.has(token);
        if (freshSession) {
          token = randomUUID();
          sessions.set(token, randomUUID());
          guestTokens.add(token);
          res.setHeader(
            "Set-Cookie",
            "rb=" + token + "; HttpOnly; SameSite=Strict; Path=/",
          );
        }
        if(guestTokens.has(token))touchGuest(token); // refresh LRU position
        const id = sessions.get(token);
        if (!tv) {
          seen.set(id, Date.now());
          const person = s.roster.find((p) => p.id === id);
          if (person && person.online !== true) {
            person.online = true;
            s.revision++;
          }
        }
        if (req.method === "POST") {
          if (req.headers["x-screen"] === "tv") throw Error("Только просмотр");
          if (req.headers.origin !== "http://" + req.headers.host)
            throw Error("Нет доступа");
          let body = "";
          req.setEncoding("utf8");
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 5000) throw Error("Слишком длинная команда");
          }
          // A slow unjoined POST may outlive its disposable token while other
          // guests arrive. Revalidate mapping after the last awaited read and
          // before dispatch, so it cannot produce an inaccessible roster member.
          if(sessions.get(token)!==id)throw Error("Сессия устарела. Обновите страницу и повторите.");
          const a = JSON.parse(body);
          // Never let a client choose a deterministic seed: the seed determines
          // every private hand. Keep deterministic seeds in the offline engine only.
          if (a.type === "start") delete a.seed;
          if(Object.hasOwn(a,"bot"))throw Error("Тип участника назначает сервер");
          if (
            a.type === "join" &&
            (!studioAvatarSlots(s.studio,s.extension).includes(a.avatar) ||
              s.roster.some((p) => p.avatar === a.avatar))
          )
            throw Error("Выберите свободный портрет");
          // A profile edit is a player action even when the caller is leader.
          // An unjoined (or kicked) cookie must never create or change a seat.
          if (a.type === "profile" &&
              !s.roster.some(p => p.id === id && p.bot !== true))
            throw Error("Профиль можно изменить только лично в лобби");
          const beforeRevision=s.revision;
          // Host's normal Next waits for current narration, but an explicitly
          // labeled skip remains instant. Card selection is NEVER gated by voice.
          if(id===leader&&["advance","rule-next","rule-skip"].includes(a.type)&&a.phaseId===currentPhase()){
            const gate=voiceProjection();
            // The phone's confirmation is about one cue, not any later cue in this phase.
            if(gate.active&&a.skipCueId!==undefined&&a.skipCueId!==gate.cueId)throw Error("Началась другая реплика. Подтвердите переход заново.");
            if(gate.active&&a.type!=="rule-skip"&&a.skipNarration!==true)throw Error("Диктор ещё говорит. Дождитесь окончания или выберите «Пропустить озвучку».");
          }
          if (a.type === "return-code" || a.type === "cancel-return") {
            if (!s.game || !guestTokens.has(token) || a.phaseId !== currentPhase())
              throw Error("Код доступен на новом телефоне во время партии");
            if (a.type === "return-code") seatReturn.issue(token, s.game.gameId, Date.now());
            else seatReturn.forget(token);
          } else if (a.type === "return-seat") {
            restoreSeat(id, a);
          } else if(["bot-add","bot-remove","bot-clear","bot-fast"].includes(a.type)){
            if(id!==leader||!s.roster.some(p=>p.id===id&&p.bot!==true)||view(s).phase!=="lobby"||a.phaseId!==view(s).phaseId)
              throw Error("Боты доступны только ведущему в лобби");
            if(a.type==="bot-add"){
              const count=a.count??1;
              if(!Number.isInteger(count)||count<1||count>15||s.roster.length+count>16)throw Error("Нельзя превысить 16 участников");
              for(let i=0;i<count;i++){
                const avatar=studioAvatarSlots(s.studio,s.extension).find(n=>!s.roster.some(p=>p.avatar===n));
                const botId="bot-"+randomUUID(),bot={role:"player",id:botId};
                let index=1;while(s.roster.some(p=>p.name==="Бот "+index))index++;
                s=dispatch(s,bot,{type:"join",phaseId:view(s).phaseId,value:"Бот "+index},Date.now());
                Object.assign(s.roster.find(p=>p.id===botId),{bot:true,avatar,online:true});
                s=dispatch(s,bot,{type:"ready",phaseId:view(s).phaseId,value:true},Date.now());
              }
            }else if(a.type==="bot-clear"){
              const targets=s.roster.filter(p=>p.bot===true).map(p=>p.id);
              for(const targetId of targets)s=dispatch(s,host,{type:"kick",phaseId:view(s).phaseId,targetId},Date.now());
              botController.reset();
            }else if(a.type==="bot-remove"){
              if(!s.roster.some(p=>p.id===a.targetId&&p.bot===true))throw Error("Бот не найден");
              s=dispatch(s,host,{type:"kick",phaseId:view(s).phaseId,targetId:a.targetId},Date.now());
            }else{
              if(typeof a.value!=="boolean")throw Error("Недопустимый режим ботов");
              botFast=a.value;botController.close();botController=createBotController({fast:botFast});s.revision++;
            }
          }else if(a.type==="audio-preview"){
            if(id!==leader||a.phaseId!==view(s).phaseId||view(s).phase!=="lobby"||!audioPreviewAvailable)throw Error("Прослушивание Дежурного доступно ведущему в лобби после установки банка");
            if(audioSettings.muted||!audioSettings.master||!audioSettings.voice)throw Error("Включите звук и громкость диктора");
            if(Date.now()<audioPreviewUntil)throw Error("Тестовая фраза уже воспроизводится");
            audioPreviewRevision++;audioPreviewUntil=Date.now()+8000;s.revision++;
          }else if(a.type==="audio-settings"){
            if(id!==leader||a.phaseId!==view(s).phaseId)throw Error("Звук ТВ доступен только ведущему текущего этапа");
            audioSettings={...audioSettings,...validatedAudioPatch(a.value)};s.revision++;
          } else if (a.type === "narration-nicknames") {
            if(id!==leader||view(s).phase!=="lobby"||a.phaseId!==view(s).phaseId||typeof a.value!=="boolean")throw Error("Озвучка имён настраивается только ведущим в лобби");
            if(a.value&&!liveVoice)throw Error("Для игровых имён нужен отдельный локальный синтез");
            narrator.setNicknames(a.value,true);s.revision++;
          } else if (a.type === "narration") {
            if(id!==leader || a.phaseId!==view(s).phaseId || typeof a.value!=="boolean")throw Error("Настройка доступна только ведущему текущего этапа");
            // Silence on any explicit disable; no voice files, paths or model keys accepted over LAN.
            if(tts.status().available)tts.setEnabled(a.value,true);
            narrator.setEnabled(a.value,true);
            s.revision++;
          } else if (a.type === "transfer") {
            if (
              id !== leader ||
              a.phaseId !== view(s).phaseId ||
              !s.roster.find((p) => p.id === a.targetId && p.bot!==true && p.online !== false && p.id !== leader)
            )
              throw Error("Передать ведение можно только другому игроку на связи.");
            leader = a.targetId;
            s.revision++;
          } else {
            if (a.type === "kick" && a.targetId === leader)
              throw Error("Сначала передайте роль");
            s = dispatch(
              s,
              id === leader &&
                [
                  "settings",
                  "start",
                  "rule-next",
                  "rule-skip",
                  "advance",
                  "pause",
                  "resume",
                  "lobby",
                  "close-plans",
                  "kick",
                ].includes(a.type)
                ? host
                : { role: "player", id },
              withCardAnnouncement(a),
              Date.now(),
              secureRandom,
            );
            if (!leader && a.type === "join") leader = id;
          }
          if (a.type === "join") {
            Object.assign(s.roster.at(-1), { avatar: a.avatar, online: true });
            guestTokens.delete(token);
            seatReturn.forget(token);
          }
          if (a.type === "lobby") seatReturn.clear();
          // A kicked seat is no longer protected by the joined-session cap
          // exemption. Keep immediate rejoin possible, but subject its cookie
          // to the same LRU bound as any other guest. Outside survivors remain
          // roster members and retain their authenticated sessions.
          if(a.type==="kick"&&s.revision!==beforeRevision&&!s.roster.some(p=>p.id===a.targetId)){
            for(const [oldToken,oldId] of sessions)if(oldId===a.targetId){touchGuest(oldToken);break;}
          }
          if(s.revision!==beforeRevision&&!["forecast","ask","take-question"].includes(a.type))observeNarration();
        }
        const mine = !tv && s.roster.some((p) => p.id === id) ? id : null;
        const pairing = !tv && !mine && s.game ? seatReturn.current(token, s.game.gameId, Date.now()) : null;
        const stamp=stampFor(tv,id===leader,mine) + (pairing ? "-waiting-"+pairing.expires : "");
        // Poll validators belong to the authenticated projection, not just the room.
        if (req.method === "GET" && !freshSession && req.url === "/api?" + stamp) {
          res.writeHead(204);
          return res.end();
        }
        const projected=view(s,mine);
        if(!mine&&projected.phase==="final"){
          // Written advice stays on joined phones, even in network responses.
          projected.advice={};
          delete projected.planCards;
        }
        return res.end(
          JSON.stringify({
            ...projected,
            roomInstanceId: s.id,
            mine,
            tv,
            leader,
            stamp,
            voiceGate:voiceProjection(),
            ...(tv ? tvVoiceProjection() : mine===leader&&mine ? {narratorSettings:{enabled:narrator.snapshot().enabled,nicknames:narrator.snapshot().nicknames,nicknamesSupported:liveVoice,voiceSource:liveVoice&&builtInVoice?"hybrid":liveVoice?"local":builtInVoice?"built-in":"none",dynamicReady:tts.status().dynamicReady??(liveVoice&&tts.readyForSpeech()),currentVoiceSource:tts.status().source??(liveVoice?"local":"none"),mode:narratorMode,voiceAvailable:tts.status().available,voiceState:tts.status().state,source:narrator.snapshot().cue?.source??null}} : {}),
            ...(mine&&mine===leader?{botSettings:{fast:botFast,count:s.roster.filter(p=>p.bot===true).length}}:{}),
            ...(tv||(mine&&mine===leader)?{audioSettings:{...audioSettings},audioPreviewRevision,audioPreviewUntil,audioPreviewAvailable,audioChannels:{music:audioManifest.enabled===true,ambience:audioManifest.ambienceEnabled===true,sfx:audioManifest.sfxEnabled===true,voice:tts.status().available,voiceSpace:tts.status().available}}:{}),
            clock: Date.now(),
            urls: tv ? inviteUrls : [],
            ...(pairing ? {pairing} : {}),
            ...(mine && mine === leader && s.game ? {joinQrIndex:inviteUrls.indexOf("http://" + req.headers.host)} : {}),
          }),
        );
      }
      return serveStaticHttp(req,res,{path,root,tv,urls:inviteUrls,studio,audioManifest});
    } catch (e) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: e.message }));
    }
  });
  const close = () => {
    narrator.close();tts.close();botController.close();
    clearInterval(leaderTimer);
    clearInterval(phaseTimer);
    return new Promise((done, reject) => {
      server.close((error) => error ? reject(error) : done());
      server.closeAllConnections();
    });
  };
  try {
    await new Promise((done, reject) => {
      server.once("error", reject);
      server.listen(port, "0.0.0.0", () => {
        server.removeListener("error", reject);
        port = server.address().port;
        refreshUrls(true);
        done();
      });
    });
  } catch (error) {
    narrator.close();tts.close();botController.close();
    clearInterval(leaderTimer);
    clearInterval(phaseTimer);
    throw error;
  }
  await refreshInvite();
  return { port, urls, close };
}

