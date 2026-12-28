import {readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import type {NarrationCue} from '../src/games/bunker/narration-text';
type Entry={file:string;text:string;durationMs:number;root:string};
export class VoiceStore{
 private constructor(private readonly entries:Map<string,Entry[]>){}
 static async load(root=resolve('src/games/bunker/voice')){const entries=new Map<string,Entry[]>();for(const dir of [root,join(root,'neutral'),join(root,'winter'),join(root,'classic'),join(root,'abilities'),join(root,'goals')]){try{const raw=JSON.parse(await readFile(join(dir,'manifest.json'),'utf8'));const source=raw.cues??raw.entries??raw;if(source&&typeof source==='object'&&!Array.isArray(source)){for(const [id,e] of Object.entries(source)){const v=e as Entry;if(v&&typeof v.file==='string'&&/^[a-zA-Z0-9._-]+\.(?:mp3|wav|ogg)$/.test(v.file)&&typeof v.text==='string'&&Number.isFinite(v.durationMs)&&v.durationMs>0){const list=entries.get(id)??[];list.push({...v,root:dir});entries.set(id,list)}}}}catch{}}return new VoiceStore(entries)}
 private entry(cue:NarrationCue){return this.entries.get(cue.id)?.find(e=>e.text===cue.text)}
 duration(cue:NarrationCue){return this.entry(cue)?.durationMs}
 async read(cue:NarrationCue){const e=this.entry(cue);if(!e)return;try{return {data:await readFile(join(e.root,e.file)),type:e.file.endsWith('.wav')?'audio/wav':e.file.endsWith('.ogg')?'audio/ogg':'audio/mpeg'}}catch{return}}
}
