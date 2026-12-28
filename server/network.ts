import {networkInterfaces,type NetworkInterfaceInfo} from 'node:os';
import {isIPv4} from 'node:net';
import {execFileSync} from 'node:child_process';
export type Adapter={ip:string;name:string;priority:number;virtual:boolean;physical:boolean|null;gateway:boolean;metric:number;kind:'wifi'|'ethernet'|'virtual'|'unknown'};
export type AdapterMetadata={ip:string;name:string;description:string;physical:boolean|null;gateway:boolean;metric:number|null;medium:string};
type Assigned=Record<string,NetworkInterfaceInfo[]|undefined>;
const virtualRE=/vpn|virtual|hyper-v|vmware|virtualbox|vbox|wsl|docker|tailscale|wireguard|zerotier|hamachi|tunnel|tun\d|tap[- ]|loopback|teredo|wan miniport|vethernet|npcap/i;
const wifiRE=/wi[- ]?fi|wlan|wireless|802\.11|беспровод/i;
const ethernetRE=/ethernet|802\.3|gigabit|^eth\d|^en[opsx]|локальн/i;
export function usableAddress(ip:string):boolean{
 if(!isIPv4(ip))return false;
 const [a,b]=ip.split('.').map(Number);
 return a!==0&&a!==127&&!(a===169&&b===254)&&a<224;
}
const isPrivate=(ip:string)=>{const [a,b]=ip.split('.').map(Number);return a===10||a===192&&b===168||a===172&&b>=16&&b<=31};
export function rankAdapters(assigned:Assigned,metadata:AdapterMetadata[]=[],preferred?:string):Adapter[]{
 const result:Adapter[]=[];const seen=new Set<string>();
 for(const [name,entries] of Object.entries(assigned))for(const item of entries||[]){
  if(item.family!=='IPv4'||item.internal||!usableAddress(item.address)||seen.has(item.address))continue;
  seen.add(item.address);const m=metadata.find(x=>x.ip===item.address);const n=m?.name||name;
  const combined=[name,n,m?.description,m?.medium].filter(Boolean).join(' ');
  const virtual=m?.physical===false||virtualRE.test(combined);
  const kind=virtual?'virtual':wifiRE.test(combined)?'wifi':ethernetRE.test(combined)?'ethernet':'unknown';
  const gateway=!!m?.gateway,physical=m?.physical??null;
  const priority=(preferred===item.address?1000:0)+(virtual?0:100)+(physical===true?35:0)+(kind==='wifi'||kind==='ethernet'?15:0)+(gateway?30:0)+(isPrivate(item.address)?5:0);
  result.push({ip:item.address,name:n,priority,virtual,physical,gateway,metric:m?.metric??Number.MAX_SAFE_INTEGER,kind});
 }
 return result.sort((a,b)=>b.priority-a.priority||a.metric-b.metric||a.name.localeCompare(b.name)||a.ip.localeCompare(b.ip));
}
const windowsScript=String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.Encoding]::UTF8
$rows=@(Get-NetIPConfiguration | ForEach-Object {
 $c=$_
 $a=Get-NetAdapter -InterfaceIndex $c.InterfaceIndex -IncludeHidden -ErrorAction SilentlyContinue
 $i=Get-NetIPInterface -InterfaceIndex $c.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Select-Object -First 1
 @($c.IPv4Address) | ForEach-Object {
  if($_.IPAddress){
   [pscustomobject]@{ip=[string]$_.IPAddress;name=[string]$c.InterfaceAlias;description=[string]$a.InterfaceDescription;physical=if($null -eq $a){$null}else{[bool]$a.HardwareInterface};gateway=[bool]$c.IPv4DefaultGateway;metric=if($null -eq $i){$null}else{[int]$i.InterfaceMetric};medium=[string]$a.PhysicalMediaType}
  }
 }
})
ConvertTo-Json -InputObject $rows -Compress
`;
export function parseWindowsAdapters(raw:string):AdapterMetadata[]{
 const decoded=JSON.parse(raw.replace(/^\uFEFF/,''));const entries=Array.isArray(decoded)?decoded:[decoded];
 return entries.flatMap(x=>x&&typeof x.ip==='string'&&usableAddress(x.ip)?[{ip:x.ip,name:typeof x.name==='string'?x.name:'',description:typeof x.description==='string'?x.description:'',physical:typeof x.physical==='boolean'?x.physical:null,gateway:x.gateway===true,metric:typeof x.metric==='number'&&Number.isFinite(x.metric)?x.metric:null,medium:typeof x.medium==='string'?x.medium:''}]:[]);
}
let cache:{until:number;metadata:AdapterMetadata[]}|null=null;
export function discoverAdapters(preferred?:string):Adapter[]{
 let assigned:Assigned={};try{assigned=networkInterfaces()}catch{return []}
 if(process.platform==='win32'&&(!cache||cache.until<Date.now())){
  let metadata:AdapterMetadata[]=[];
  try{
   const ps=(process.env.SystemRoot||'C:\\Windows')+'\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
   metadata=parseWindowsAdapters(execFileSync(ps,['-NoLogo','-NoProfile','-NonInteractive','-Command',windowsScript],{timeout:1800,maxBuffer:256*1024,windowsHide:true,encoding:'utf8'}));
  }catch{/* fallback to current Node-assigned addresses */}
  cache={until:Date.now()+15000,metadata};
 }
 return rankAdapters(assigned,cache?.metadata||[],preferred);
}
export function lanDiagnostic(adapters:readonly Adapter[],port:number){
 return {port,listener:'0.0.0.0',assigned:adapters.length,adapters,checks:[
 'ПК и телефон должны быть в одной доверенной локальной сети. Гостевая сеть может изолировать устройства.',
 'Сверьте Wi-Fi/Ethernet IPv4 компьютера (ipconfig) с выбранной ссылкой.',
 'Если страница не открывается, проверьте профиль сети и входящее разрешение брандмауэра.',
 'Только для доверенной сети: разрешите входящее соединение фактическому процессу сервера на выбранном TCP-порту, профиль «Частный», область LocalSubnet. Не отключайте брандмауэр.',
 'Если страница открывается, но вход не работает, проверьте код комнаты и состояние подключения.'
 ]};
}