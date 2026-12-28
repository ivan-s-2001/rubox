import {readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import type {NarrationCue} from '../src/games/bunker/narration-text';
export type VoiceStyle='standard'|'duty';
type Entry={file:string;text:string;durationMs:number;root:string;style:VoiceStyle};
const packs=['neutral','winter','classic','abilities','goals'];
export class VoiceStore{
 private constructor(private readonly entries:Map<string,Entry[]>){}
 static async load(root=resolve('src/games/bunker/voice')){const entries=new Map<string,Entry[]>();const dirs:[string,VoiceStyle][]=[[root,'standard'],...packs.map(p=>[join(root,p),'standard']as [string,VoiceStyle]),...packs.map(p=>[join(root,'duty',p),'duty']as [string,VoiceStyle])];for(const [dir,style] of dirs){try{const raw=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));const source=raw.cues??raw.entries??raw;if(source&&typeof source==='object'&&!Array.isArray(source)){for(const [id,e] of Object.entries(source)){const v=e as Entry;if(v&&typeof v.file==='string'&&/^[a-zA-Z0-9._-]+\.(?:mp3|wav|ogg)$/.test(v.file)&&typeof v.text==='string'&&Number.isFinite(v.durationMs)&&v.durationMs>0){const list=entries.get(id)??[];list.push({...v,root:dir,style});entries.set(id,list)}}}}catch{}}return new VoiceStore(entries)}
 availableStyles():VoiceStyle[]{const all=[...this.entries.values()];return all.length>0&&all.every(es=>es.filter(e=>e.style==='standard').every(e=>es.some(d=>d.style==='duty'&&d.text===e.text)))&&all.some(es=>es.some(e=>e.style==='duty'))?['standard','duty']:['standard']}
 private candidates(cue:NarrationCue,style:VoiceStyle){const exact=(this.entries.get(cue.id)??[]).filter(e=>e.text===cue.text);return style==='duty'?[...exact.filter(e=>e.style==='duty'),...exact.filter(e=>e.style==='standard')]:exact.filter(e=>e.style==='standard')}
 duration(cue:NarrationCue,style:VoiceStyle='standard'){return this.candidates(cue,style)[0]?.durationMs}
 async read(cue:NarrationCue,style:VoiceStyle='standard'){for(const e of this.candidates(cue,style)){try{return {data:await readFile(join(e.root,e.file)),type:e.file.endsWith('.wav')?'audio/wav':e.file.endsWith('.ogg')?'audio/ogg':'audio/mpeg'}}catch{}}return}
}
