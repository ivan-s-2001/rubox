import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { readFile } from 'node:fs/promises';

// Only the PC operator chooses this configuration. Never populate it from a phone.
const MAX_TEXT = 1600, MAX_WAV = 8 * 1024 * 1024, MAX_LINE = 12 * 1024 * 1024;
const norm = t => String(t ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g,' ').trim();
const integer = (n, low, high, fallback) => Number.isInteger(n) && n >= low && n <= high ? n : fallback;
const hash = (...v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
export async function readTTSConfig(file) {
  if (!file) return null;
  try { return validateConfig(JSON.parse(await readFile(file, 'utf8'))); }
  catch { return null; } // no stack, path or credentials in server/player UI
}
export function validateConfig(c) {
  if (!c || typeof c !== 'object' || typeof c.executable !== 'string' || !isAbsolute(c.executable) ||
      typeof c.modelId !== 'string' || !c.modelId.trim() || c.modelId.length > 200 ||
      !Array.isArray(c.args) || c.args.length > 30 || c.args.some(x=>typeof x !== 'string' || x.length > 1000 || x.includes('\0')) ||
      c.executable.includes('\0')) throw Error('Некорректная локальная озвучка');
  // Settings are static JSON, bounded and intentionally never derived from HTTP requests.
  const settings = c.settings ?? {};
  if (!settings || Array.isArray(settings) || typeof settings !== 'object' || JSON.stringify(settings).length > 1000) throw Error('Некорректные настройки озвучки');
  return { executable:c.executable,args:[...c.args],modelId:c.modelId,settings:structuredClone(settings),
    startupMs:integer(c.startupMs,100,90000,30000),synthMs:integer(c.synthMs,100,120000,60000),
    threads:integer(c.threads,1,8,2),cacheBytes:integer(c.cacheBytes,4096,64*1024*1024,24*1024*1024) };
}
function workerEnv(threads) {
  // Don't inherit bearer tokens or cloud service credentials.
  const e = {};
  for(const key of ['PATH','Path','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','LOCALAPPDATA','APPDATA','LANG','LC_ALL'])
    if(process.env[key]) e[key] = process.env[key];
  return { ...e, PYTHONUTF8:'1', PYTHONNOUSERSITE:'1', HF_HUB_OFFLINE:'1', TRANSFORMERS_OFFLINE:'1', HF_DATASETS_OFFLINE:'1', PIP_NO_INDEX:'1', OMP_NUM_THREADS:String(threads), MKL_NUM_THREADS:String(threads) };
}
export function checkedWav(encoded) {
  if (typeof encoded !== 'string' || encoded.length > Math.ceil(MAX_WAV*4/3)+4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4) throw Error('Неверный формат аудио');
  const b=Buffer.from(encoded,'base64');
  if (b.length < 44 || b.length > MAX_WAV || b.subarray(0,4).toString()!=='RIFF' || b.subarray(8,12).toString()!=='WAVE' || b.readUInt32LE(4)!==b.length-8) throw Error('Неверный WAV');
  let fmt, data;
  for (let i=12;i+8<=b.length;) {
    const kind=b.subarray(i,i+4).toString(), size=b.readUInt32LE(i+4),start=i+8,end=start+size;
    if(end>b.length) throw Error('Повреждённый WAV');
    if(kind==='fmt ') {
      if(fmt || size<16) throw Error('Неверный PCM');
      fmt={format:b.readUInt16LE(start),channels:b.readUInt16LE(start+2),rate:b.readUInt32LE(start+4),bytes:b.readUInt32LE(start+8),align:b.readUInt16LE(start+12),bits:b.readUInt16LE(start+14)};
    }
    if(kind==='data') { if(data)throw Error('Повтор аудиоданных'); data=b.subarray(start,end); }
    i=end+(size%2);
  }
  if(!fmt||!data||fmt.format!==1||fmt.channels!==1||fmt.bits!==16||fmt.align!==2||fmt.bytes!==2*fmt.rate||fmt.rate<8000||fmt.rate>48000||data.length%2||data.length<fmt.rate*.12||data.length>fmt.rate*2*120||!data.some(x=>x!==0))throw Error('Требуется слышимый mono PCM16, не более 120 секунд');
  return b;
}

class LocalWorker {
  constructor(config) {this.config=config;this.proc=null;this.starting=null;this.pending=null;this.closed=false;}
  start() {
    if(this.closed)return Promise.reject(Error('Рабочий процесс закрыт'));
    if(this.proc?.ready)return Promise.resolve();
    if(this.starting)return this.starting;
    this.starting=new Promise((resolve,reject)=>{
      const p=spawn(this.config.executable,this.config.args,{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],env:workerEnv(this.config.threads)});
      this.proc=p;p.ready=false;let buffer=Buffer.alloc(0),settled=false;
      const fail=()=>{
        if(this.proc!==p)return;
        clearTimeout(startTimer);this.proc=null;this.starting=null;
        try{p.kill();}catch{}
        if(!settled){settled=true;reject(Error('Локальный диктор недоступен'));}
        if(this.pending){const q=this.pending;this.pending=null;clearTimeout(q.timer);q.reject(Error('Синтез речи недоступен'));}
      };
      const startTimer=setTimeout(fail,this.config.startupMs);
      p.once('error',fail);p.once('exit',fail);p.stdin.on('error',fail);p.stdout.on('error',fail);
      p.stdout.on('data',chunk=>{
        if(this.proc!==p)return;
        if(buffer.length+chunk.length>MAX_LINE){fail();return;}
        buffer=Buffer.concat([buffer,chunk]);
        let nl;
        while((nl=buffer.indexOf(10))>=0) {
          const bytes=buffer.subarray(0,nl); buffer=buffer.subarray(nl+1);
          let m;try{m=JSON.parse(bytes.toString('utf8'));}catch{fail();return;}
          if(!p.ready){
            if(m?.type!=='ready'||m.protocol!==1){fail();return;}
            p.ready=true;settled=true;clearTimeout(startTimer);this.starting=null;resolve();continue;
          }
          const q=this.pending;
          if(!q||m?.id!==q.id||m.type!=='speech'){fail();return;}
          this.pending=null;clearTimeout(q.timer);
          if(m.ok!==true){q.reject(Error('Синтез речи не выполнен'));continue;}
          try{q.resolve(checkedWav(m.wav));}catch(e){q.reject(e);}
        }
      });
    });
    return this.starting;
  }
  async speak(text) {
    await this.start();
    if(this.pending||!this.proc?.ready||this.closed)throw Error('Диктор занят');
    const p=this.proc,id=randomUUID();
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{if(this.pending?.id!==id)return;this.pending=null;reject(Error('Синтез превысил время'));try{p.kill();}catch{}},this.config.synthMs);
      this.pending={id,resolve,reject,timer};
      p.stdin.write(JSON.stringify({type:'speak',id,text,settings:this.config.settings})+'\n');
    });
  }
  close(){this.closed=true;if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(Error('Диктор закрыт'));this.pending=null;}try{this.proc?.kill();}catch{}}
}

class LRU {
  constructor(bytes){this.limit=bytes;this.bytes=0;this.map=new Map();}
  get(k){const b=this.map.get(k); if(b){this.map.delete(k);this.map.set(k,b);}return b;}
  set(k,b){if(b.length>this.limit)return;const old=this.map.get(k);if(old){this.bytes-=old.length;this.map.delete(k);}while(this.bytes+b.length>this.limit||this.map.size>=100){const [key,x]=this.map.entries().next().value;this.bytes-=x.length;this.map.delete(key);}this.map.set(k,b);this.bytes+=b.length;}
}

// Internal server interface. Caller must derive cues EXCLUSIVELY from public game projection.
// There's no endpoint for arbitrary supplied text and no queue of private player info.
export function createLocalTTS({config=null}={}) {
  const c=config ? validateConfig(config):null, cache=new LRU(c?.cacheBytes??4096);
  let enabled=false, state='off', revision=0, worker=null, preloadPromise=null, active=null, latest=null, running=false, generation=0, closed=false;
  const update=s=>{state=s;revision++;};
  function clear(){generation++;active=null;latest=null;revision++;if(enabled&&state!=='error'&&state!=='loading')state='ready';}
  async function preload(){
    if(!c||closed)return false;
    if(preloadPromise)return preloadPromise;
    if(worker?.proc?.ready)return true;
    worker?.close();const w=worker=new LocalWorker(c);
    if(enabled)update('loading');
    preloadPromise=w.start().then(()=>{if(worker!==w||closed)return false;if(enabled)update('ready');return true;},()=>{if(worker===w&&enabled)update('error');return false;}).finally(()=>{if(worker===w)preloadPromise=null;});
    return preloadPromise;
  }
  function setEnabled(on,isHost){
    if(isHost!==true||typeof on!=='boolean')throw Error('Только ведущий');
    if(!c)return false;
    if(enabled===on && !(on&&state==='error'))return true;
    enabled=on;clear();update(on?'loading':'off');
    if(on)void preload().then(ok=>{if(enabled&&ok&&state==='loading')update('ready');});
    return true;
  }
  function offer(cue){
    if(!enabled||closed||!c||state==='error')return false;
    if(!cue||typeof cue.id!=='string'||!cue.id||cue.id.length>200||typeof cue.phaseId!=='string'||!cue.phaseId||cue.phaseId.length>200||typeof cue.text!=='string'||cue.text.length>MAX_TEXT)return false;
    const t=norm(cue.text);if(!t||t.length>MAX_TEXT)return false;
    if(active?.cueId===cue.id&&active.phaseId===cue.phaseId)return false;
    generation++;const request={cueId:cue.id,phaseId:cue.phaseId,text:t,key:hash(c.modelId,c.settings,t),gen:generation,mediaId:randomUUID()};
    const found=cache.get(request.key);active={...request,wav:null}; latest=null;
    if(found){active.wav=found;delete active.text;update('ready');return true;}
    latest=request;update('loading');void pump();return true;
  }
  async function pump(){
    if(running||!latest||!enabled||closed)return;
    running=true;
    try{
      if(!(await preload()))return;
      while(latest&&enabled&&!closed){
        const q=latest;latest=null;
        if(q.gen!==generation)continue;
        update('synthesizing');
        try{
          const b=cache.get(q.key)??await worker.speak(q.text);
          cache.set(q.key,b);
          if(q.gen===generation&&active&&enabled){active.wav=b;delete active.text;update('ready');}
        }catch{
          if(q.gen===generation){active=null;update('error');latest=null;}
        }
      }
    }finally{running=false;if(latest&&enabled&&!closed&&state!=='error')void pump();}
  }
  function status({tv=false}={}){return {available:Boolean(c),enabled,state,revision,...(tv===true&&active?.wav&&enabled?{mediaId:active.mediaId,cueId:active.cueId,phaseId:active.phaseId}:{})};}
  function media(id,{tv=false}={}){return tv===true&&enabled&&active?.mediaId===id&&active.wav instanceof Buffer?active.wav:null;}
  function close(){closed=true;enabled=false;clear();worker?.close();update('off');}
  // Actual local subprocess readiness, not simply presence of a configuration.
  const readyForSpeech=()=>Boolean(c&&enabled&&!closed&&state!=='error'&&worker?.proc?.ready);
  return {preload,setEnabled,offer,clear,status,media,close,readyForSpeech};
}
