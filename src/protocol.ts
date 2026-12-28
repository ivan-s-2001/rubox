import type {getPublicView,getPlayerView} from './games/bunker/rules';
export type Role='host'|'player';export type RoomPhase='lobby'|'session';
export interface PlayerPublic{id:string;name:string;ready:boolean;online:boolean;seat:number}
export interface PublicRoom{serverNow:number;code:string;phase:RoomPhase;revision:number;players:PlayerPublic[];minimum:number;maximum:number;hostOnline:boolean;packMode:'default'|'winter'|'classic';specialMode:'mixed'|'abilities';voiceStyle:'standard'|'duty';voiceStyles:('standard'|'duty')[];timing:{speechMs:number;discussionMs:number};gameEpoch?:string}
export interface HostView extends PublicRoom{role:'host';joinUrls:string[];game?:ReturnType<typeof getPublicView>}
export interface PlayerView extends PublicRoom{role:'player';me:{id:string;ready:boolean};game?:ReturnType<typeof getPlayerView>}
export type Snapshot=HostView|PlayerView;
export interface Credential{code:string;role:Role;token:string}
export interface Command{id:string;revision:number;type:'ready'|'start'|'close'|'return'|'reveal'|'vote'|'advance'|'pause'|'resume'|'advice'|'done'|'configure'|'kick'|'leave'|'ability';confirm?:true;ready?:boolean;gameEpoch?:string;phaseId?:string;cardId?:string;categoryId?:string;targetId?:string;playerId?:string;timing?:{speechMs:number;discussionMs:number};packMode?:'default'|'winter'|'classic';specialMode?:'mixed'|'abilities';voiceStyle?:'standard'|'duty';value?:unknown}
export interface Ack{ok:boolean;revision:number;error?:string}
