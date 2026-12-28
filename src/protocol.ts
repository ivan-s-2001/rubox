export type Role='host'|'player';
export type Phase='lobby'|'session';
export interface PlayerPublic {id:string;name:string;ready:boolean;online:boolean;}
export interface PublicRoom {code:string;phase:Phase;revision:number;players:PlayerPublic[];minimum:number;maximum:number;hostOnline:boolean;}
export interface HostView extends PublicRoom {role:'host';joinUrls:string[];}
export interface PlayerView extends PublicRoom {role:'player';me:{id:string;ready:boolean};}
export type Snapshot=HostView|PlayerView;
export interface Credential {code:string;role:Role;token:string}
export type Command={id:string;revision:number;type:'ready';ready:boolean}|{id:string;revision:number;type:'start'|'close'};
export interface Ack {ok:boolean;revision:number;error?:string}
