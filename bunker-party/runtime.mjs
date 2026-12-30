import http from "node:http";
import {createBotController} from "./bot-controller.mjs";
import os from "node:os";
import { randomInt, randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { lobby, view, dispatch, phaseIdFor } from "./session.mjs";
import QR from "./qr/index.js";
import { resolve } from "node:path";
import { createNarrator } from "./ai-host.mjs";
import { createLocalTTS, readTTSConfig } from "./local-tts.mjs";
import { createVoiceBank, createBankTTS, readPCM16, winterFallbackText } from "./voice-bank.mjs";
import { createHybridTTS } from "./hybrid-tts.mjs";
import { withDispatcher } from "./dispatcher.mjs";
import { createVoiceGate } from "./voice-gate.mjs";
import {DEFAULT_AUDIO,validatedAudioPatch} from "./public/audio-mixer.js";
import {AUDIO_MANIFEST} from "./public/audio-manifest.js";

// A mistyped LAN link is a navigation error, not an API failure. Never leak
// filesystem paths or serve user-provided HTML in this response.
const ROOM_NOT_FOUND_HTML=`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Шлюз · Ссылка не найдена</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;background:linear-gradient(#0b1217b5,#0b1217ec),url('/a/bg_lobby_entrance.webp') center/cover;color:#f3eee1;font:16px/1.5 system-ui,sans-serif}main{width:min(100%,36rem);padding:24px;border:1px solid #ad956b;background:#152027e8;box-shadow:0 12px 40px #0008}small{color:#ffdc8c;font-weight:800;letter-spacing:.14em}h1{font-size:clamp(24px,6vw,36px);line-height:1.15;margin:12px 0}p{margin:0 0 20px}a{display:block;padding:12px;text-align:center;background:#ffbf36;color:#1b1810;font-weight:800;text-decoration:none;border:1px solid #ffd370;border-radius:3px}a:focus-visible{outline:2px solid #fff;outline-offset:3px}</style><main><small>ШЛЮЗ</small><h1>Ссылка не найдена</h1><p>Проверь ссылку или снова отсканируй QR-код на телевизоре.</p><a href="/">Открыть вход в игру</a></main></html>`;
function routeNotFound(req,res){
  const page=req.method==='GET' && /\btext\/html\b/i.test(req.headers.accept||'');
  res.writeHead(404,{'Content-Type':page?'text/html; charset=utf-8':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  return res.end(page?ROOM_NOT_FOUND_HTML:'Ресурс не найден');
}
// The CLI, packaged desktop and transport tests all use this exact server.
export async function startServer({ port = 8787, root, ip = process.env.RUBOX_IP, recordedOnly=false, voiceConfig, narratorSelector, voiceGateOptions, networkInterfaces = os.networkInterfaces } = {}) {
  if (!root) throw new Error("Укажите папку public");
  const host = { role: "host", id: "tv" },
    sessions = new Map();
// Unjoined browser sessions are disposable. Preserve every joined participant
// (including those outside the shelter) separately from this bounded guest set.
const guestTokens = new Set(), MAX_GUEST_SESSIONS = 256;
const local = (ip) =>
  /^(127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.)/.test(ip);
// Keep the room reachable when Windows connects another private network adapter.
// An explicit administrator override remains authoritative. Failed enumeration is
// not treated as an adapter removal, and a stable order prevents spurious updates.
function detectedAddresses() {
  if (ip) return [ip];
  try {
    const addresses=[...new Set(Object.values(networkInterfaces()??{}).flat()
      .filter(i=>i&&!i.internal&&i.family==="IPv4"&&local(i.address))
      .map(i=>i.address))];
    addresses.sort((a,b)=>Number(b.startsWith("192.168."))-Number(a.startsWith("192.168.")) || a.localeCompare(b,"en",{numeric:true}));
    return addresses.length?addresses:["127.0.0.1"];
  } catch { return null; }
}
const urls=[];
function refreshUrls(initial=false) {
  const addresses=detectedAddresses();
  if(!addresses&&!initial)return;
  const next=(addresses??["127.0.0.1"]).map(address=>"http://"+address+":"+port);
  if(next.length===urls.length&&next.every((url,i)=>url===urls[i]))return;
  urls.splice(0,urls.length,...next);
  if(!initial)s.revision++;
}
function qr(url) {
  const q = new QR(4, 0);
  q.addData(url);
  q.make();
  return (
    '<svg viewBox="-4 -4 41 41" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-4" y="-4" width="41" height="41" fill="white"/><path d="' +
    q.modules
      .map((row, y) =>
        row.map((v, x) => (v ? "M" + x + " " + y + "h1v1h-1z" : "")).join(""),
      )
      .join("") +
    '"/></svg>'
  );
}
let s = lobby(),
  leader = null;
let audioSettings={...DEFAULT_AUDIO};
let botFast=false, botController=createBotController();
const seen = new Map();
const secureRandom = () => randomInt(0, 0x100000000) / 0x100000000;
// Optional operator-provided local voice and explicitly configured selector.
// Neither starts nor contacts a provider before the leader explicitly enables it.
let selector = narratorSelector, config = voiceConfig;
// Production uses the instant local procedural director. A selector may only be explicitly injected by an operator/test.
// No discovery of an old installed voice runtime. Only an explicit operator
// config (or an injected test fixture) can opt into the legacy worker.
let bank=null,tts;
if(voiceConfig===undefined){
  const dir=resolve(root,"../voicebank");
  const requestedDuty=Boolean(process.env.SHLYUZ_VOICE_BANK)||process.env.SHLYUZ_DUTY_ONLY==="1"||existsSync(resolve(dir,"duty/voice-bank.json"));
  // A published complete Duty bank is the default even when an old TTS
  // config remains on the machine. Explicit injected voiceConfig is separate.
  if(!requestedDuty&&!recordedOnly) config=await readTTSConfig(process.env.RUBOX_TTS_CONFIG);
  let factory=null;
  if(!requestedDuty)try{factory=createVoiceBank({manifestPath:resolve(dir,"voice-bank.json"),packPath:dir});}catch{/* legacy bank optional */}
  try{const selected=config?factory:withDispatcher(factory,dir,process.env.SHLYUZ_VOICE_BANK);bank=selected?.available?selected:null;}catch{/* captions only */}
}
try { tts=bank&&config?createHybridTTS({bank,config}):bank?createBankTTS({bank}):createLocalTTS({config}); } catch { bank=null;config=null;tts=createLocalTTS(); }
const builtInVoice=!!bank, liveVoice=!!config, autoVoice=builtInVoice;
if(autoVoice)tts.setEnabled(true,true);
const voiceGate=createVoiceGate(voiceGateOptions);
const narrator=createNarrator({enabled:autoVoice,natural:true,completionDriven:true,selector,onCue:c=>{
  const v=view(s,null);
  const outdated=(c.cueKey==="bunker.ability.used"&&v.lastAbility?.id!==c.publicEventId)||(c.cueKey==="bunker.discussion.ready"&&!(v.eligible>0&&v.submitted===v.eligible));
  const naturalText=c.spokenText||c.text;
  const fallbackText=v.config?.newYear===true?winterFallbackText(c,bank):c.fallbackText;
  const text=bank?.line?.(c.cueKey,v,naturalText,fallbackText,c.cardVoice,c.fallbackText) ??
    (bank&&!liveVoice&&!bank.split(naturalText)?fallbackText||naturalText:naturalText);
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
  model.cue={...c,text:truncated,spokenText:full};
 }
 return {narrator:model,narration:audio};
};
let durationId=null,durationMs=null,announcementPhase=null,announcementAt=0;
function durationOf(status){
  if(!status?.mediaId)return null;
  if(durationId===status.mediaId)return durationMs;
  durationId=status.mediaId;durationMs=null;
  try{const wav=tts.media(status.mediaId,{tv:true}),pcm=readPCM16(wav);durationMs=1000*pcm.pcm.length/(2*pcm.rate);}catch{}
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
  const {announceCard: _untrusted,...clean}=a;
  if ((clean.type==="reveal"||clean.type==="advance") && narrator.snapshot().enabled===true && tts.readyForSpeech()) {
    // Never force an extra tap for a custom card the installed bank cannot speak.
    let supported=true;
    if(bank&&s.game?.phase==="reveal"&&s.game.speakerStage==="choose"){
      const p=s.game.players.find(p=>p.id===s.game.activeId),c=clean.type==="reveal"?p?.cards.find(c=>clean.cardId?c.id===clean.cardId:c.categoryId===clean.categoryId):p?.cards.find(c=>!c.revealed&&(s.game.round!==1||c.categoryId==="profession"));
      const text=c?.text||"";const spoken=/[.!?…]$/u.test(text)?text:text+".";supported=Boolean(text&&(tts.supportsText?tts.supportsText(spoken):bank.split(spoken)));
      // Seasonal additions may temporarily lack a full reserve recording.
      // If the already-vetted generic category announcement is available,
      // let it play through the same completion-driven beat (never skip it).
      if(!supported&&s.config.newYear===true&&text&&c){
        const category=({profession:"Профессия",biology:"Биология",health:"Здоровье",hobby:"Увлечение",inventory:"Багаж",fact:"Личный факт"})[c.categoryId];
        const fallback=category&&winterFallbackText({cueKey:"bunker.reveal.card-open",fallbackText:`Характеристика: ${category}. ${spoken}`},bank);
        supported=Boolean(fallback&&bank.split(fallback));
      }
    }
    if(supported)clean.announceCard=true;
  }
  return clean;
};
const narratorMode=selector?.label && ["ollama","cloudflare","groq"].includes(selector.label)?selector.label:"script";
const stampFor=(tv,isLeader,mine)=>s.id+"-viewer"+(tv?"tv":mine??"guest")+"-gate"+voiceProjection().revision+((tv||isLeader)?"-voice"+narrator.snapshot().revision+"-"+tts.status().revision:"")+"-"+s.revision;

const leaderTimer = setInterval(() => {
  const now = Date.now();
  if(!ip)refreshUrls();
  let onlineChanged = false;
  s.roster = s.roster.map((p) => {
    const online = p.bot===true || now - (seen.get(p.id) ?? 0) < 10000;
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
const phaseTimer = setInterval(() => {
  try{pollVoice();}catch{voiceGate.clear();}
  if(s.roster.some(p=>p.bot===true))botController.tick({publicView:()=>({...view(s,null),voiceGate:voiceProjection()}),viewFor:id=>({...view(s,id),voiceGate:voiceProjection()}),send:(id,a,now)=>{
    if(!s.roster.some(p=>p.id===id&&p.bot===true))throw Error("Бот удалён");
    s=dispatch(s,{role:"player",id},withCardAnnouncement(a),now);observeNarration();
  },now:Date.now()});
  if (s.game?.deadline && Date.now() >= s.game.deadline && !(s.game.phase==="discussion"&&voiceProjection().active)) {
    const revision=s.revision;
    s = dispatch(s, host, { type: "tick", phaseId: s.game.phaseId });
    if(s.revision!==revision)observeNarration();
  }
}, 150);
const server = http.createServer(async (req, res) => {
    if (!local(req.socket.remoteAddress)) {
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
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    try {
      if(path==="/tts-playback"){
        // Passive TV may report only exact local audio playback, not command the game.
        if(req.method!=="POST"||!tv||req.headers.origin!=="http://"+req.headers.host){res.writeHead(403);return res.end();}
        let body="";req.setEncoding("utf8");for await(const chunk of req){body+=chunk;if(body.length>800){res.writeHead(413);return res.end();}}
        let message;try{message=JSON.parse(body);}catch{res.writeHead(400);return res.end();}
        const status=tts.status({tv:true}),result=voiceGate.ack(message,currentPhase(),status,durationOf(status));
        if(!result.ok){res.writeHead(409);return res.end();}
        finishVoice(result.done);res.writeHead(204);return res.end();
      }
      const audioMatch=/^\/tts-audio\/([a-f0-9-]{36})$/i.exec(path);
      if(audioMatch){
        const wav=req.method==="GET"&&tv&&tts.media(audioMatch[1],{tv:true});
        if(!wav){res.writeHead(404);return res.end();}
        res.writeHead(200,{"Content-Type":"audio/wav","Content-Length":wav.length,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
        return res.end(wav);
      }
      if(/^\/audio\/(music|amb|sfx)-[a-z0-9-]+\.ogg$/.test(path)){
        if(req.method!=="GET"||!tv){res.writeHead(404);return res.end();}
        let bytes;
        try{bytes=readFileSync(resolve(root,path.slice(1)));}
        catch(error){
          if(error?.code==='ENOENT'||error?.code==='ENOTDIR')return routeNotFound(req,res);
          res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
          return res.end('Не удалось открыть ресурс');
        }
        if(bytes.length>4*1024*1024)throw Error("Неверный размер звукового ресурса");
        res.writeHead(200,{"Content-Type":"audio/ogg","Content-Length":bytes.length,"Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"});
        return res.end(bytes);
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
        if(guestTokens.has(token)){
          guestTokens.delete(token);guestTokens.add(token); // refresh LRU position
          while(guestTokens.size>MAX_GUEST_SESSIONS){
            const stale=guestTokens.values().next().value;
            guestTokens.delete(stale);
            const staleId=sessions.get(stale);
            sessions.delete(stale);
            if(staleId)seen.delete(staleId);
          }
        }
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
            (!Number.isInteger(a.avatar) ||
              a.avatar < 1 ||
              a.avatar > 16 ||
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
          if(["bot-add","bot-remove","bot-clear","bot-fast"].includes(a.type)){
            if(id!==leader||!s.roster.some(p=>p.id===id&&p.bot!==true)||view(s).phase!=="lobby"||a.phaseId!==view(s).phaseId)
              throw Error("Боты доступны только ведущему в лобби");
            if(a.type==="bot-add"){
              const count=a.count??1;
              if(!Number.isInteger(count)||count<1||count>15||s.roster.length+count>16)throw Error("Нельзя превысить 16 участников");
              for(let i=0;i<count;i++){
                const avatar=Array.from({length:16},(_,i)=>i+1).find(n=>!s.roster.some(p=>p.avatar===n));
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
          }else if(a.type==="audio-settings"){
            if(id!==leader||a.phaseId!==view(s).phaseId)throw Error("Звук ТВ доступен только ведущему текущего этапа");
            audioSettings={...audioSettings,...validatedAudioPatch(a.value)};s.revision++;
          } else if (a.type === "narration-nicknames") {
            if(id!==leader||view(s).phase!=="lobby"||a.phaseId!==view(s).phaseId||typeof a.value!=="boolean")throw Error("Озвучка имён настраивается только ведущим в лобби");
            if(a.value&&builtInVoice&&!liveVoice)throw Error("Для игровых имён нужен отдельный локальный синтез");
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
              !s.roster.find((p) => p.id === a.targetId && p.bot!==true)
            )
              throw Error("Передача недоступна");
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
          }
          if(s.revision!==beforeRevision)observeNarration();
        }
        const mine = !tv && s.roster.some((p) => p.id === id) ? id : null;
        const stamp=stampFor(tv,id===leader,mine);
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
            ...(tv ? tvVoiceProjection() : mine===leader&&mine ? {narratorSettings:{enabled:narrator.snapshot().enabled,nicknames:narrator.snapshot().nicknames,nicknamesSupported:liveVoice||!builtInVoice,voiceSource:liveVoice&&builtInVoice?"hybrid":liveVoice?"local":builtInVoice?"built-in":"none",dynamicReady:tts.status().dynamicReady??(liveVoice&&tts.readyForSpeech()),currentVoiceSource:tts.status().source??(liveVoice?"local":"none"),mode:narratorMode,voiceAvailable:tts.status().available,voiceState:tts.status().state,source:narrator.snapshot().cue?.source??null}} : {}),
            ...(mine&&mine===leader?{botSettings:{fast:botFast,count:s.roster.filter(p=>p.bot===true).length}}:{}),
            ...(tv||(mine&&mine===leader)?{audioSettings:{...audioSettings},audioChannels:{music:AUDIO_MANIFEST.enabled===true,ambience:AUDIO_MANIFEST.ambienceEnabled===true,sfx:AUDIO_MANIFEST.sfxEnabled===true,voiceSpace:tts.status().available}}:{}),
            clock: Date.now(),
            urls: tv ? urls : [],
          }),
        );
      }
      if (/^\/qr\d+$/.test(path)) {
        const current=urls[+path.slice(3)];
        if(!current){res.writeHead(404);return res.end();}
        res.setHeader("Content-Type", "image/svg+xml");
        res.setHeader("Cache-Control", "no-store");
        return res.end(qr(current));
      }
      // Same CSS bytes, but a seasonal URL gives all relative art references
      // the new/ root. Only the two public stylesheets are aliases.
      const file = ["/", "/tv"].includes(path) ? "/index.html" : ["/new/style.css","/new/phone.css"].includes(path)?path.slice(4):path;
      if (!/^\/(?:a\/)?[\w-]+\.(css|js|html|png|webp)$/.test(file)&&!/^\/new\/(?:a\/)?[\w-]+\.(png|webp)$/.test(file)&&!/^\/approved-(?:head|bold|body|hand)\.woff$/.test(file)) return routeNotFound(req,res);
      let data;
      try{data=readFileSync(resolve(root,file.slice(1)));}
      catch(error){
        if(error?.code==='ENOENT'||error?.code==='ENOTDIR')return routeNotFound(req,res);
        res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
        return res.end('Не удалось открыть ресурс');
      }
      if (/\.(webp|png|woff)$/.test(file))
        res.setHeader("Cache-Control", "private, max-age=3600");
      res.setHeader(
        "Content-Type",
        {
          js: "text/javascript",
          html: "text/html",
          css: "text/css",
          png: "image/png",
          webp: "image/webp",
          woff: "font/woff",
        }[file.split(".").pop()],
      );
      res.end(data);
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
  return { port, urls, close };
}

