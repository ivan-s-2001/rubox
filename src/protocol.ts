import type {getPublicView,getPlayerView} from './games/na-glaz/rules';
export type Role='host'|'player';
export type Phase='lobby'|'session';
export interface PlayerPublic {id:string;name:string;ready:boolean;online:boolean;bot?:boolean;}
export interface PublicRoom {code:string;phase:Phase;revision:number;players:PlayerPublic[];minimum:number;maximum:number;hostOnline:boolean;gameEpoch?:string;}
export interface HostView extends PublicRoom {role:'host';joinUrls:string[];game?:ReturnType<typeof getPublicView>;}
export interface PlayerView extends PublicRoom {role:'player';me:{id:string;ready:boolean};game?:ReturnType<typeof getPlayerView>;}
export type Snapshot=HostView|PlayerView;
export interface Credential {code:string;role:Role;token:string}
export type Command={id:string;revision:number;type:'ready';ready:boolean}|{id:string;revision:number;type:'start'|'close'|'return'|'addBot'}|{id:string;revision:number;type:'removeBot';playerId:string}|{id:string;revision:number;type:'submit';gameEpoch:string;phaseId:string;value:unknown}|{id:string;revision:number;type:'advance'|'keep';gameEpoch:string;phaseId:string};
export interface Ack {ok:boolean;revision:number;error?:string}
