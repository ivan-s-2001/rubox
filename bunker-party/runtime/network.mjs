import dgram from "node:dgram";
import http from "node:http";

// Local address policy and advertised LAN URLs. The HTTP runtime remains
// responsible for Host/TV/Origin authorization and revision ownership.
export const isLocalAddress = (ip) =>
  /^(127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.)/.test(ip);

// Prefer real network adapters over VPNs, virtual switches and link-local
// addresses. Keep all valid LAN candidates available for manual selection.
function adapterPriority(name,address){
  if(address.startsWith("169.254."))return 5;
  if(/virtual|hyper.?v|vethernet|virtualbox|vmware|wsl|docker|tailscale|hamachi|zerotier|vpn|wireguard|tun(?:nel)?|tap/i.test(name))return 4;
  if(/wi.?fi|wlan|wireless|беспровод/i.test(name))return 0;
  if(/ethernet|^eth|локальн|local area/i.test(name))return 1;
  return 2;
}

// UDP connect performs a routing-table lookup without sending any packet.
export async function routeSourceAddress(){
  return new Promise(resolve=>{
    const socket=dgram.createSocket("udp4");
    let done=false;
    const finish=address=>{if(done)return;done=true;clearTimeout(timer);try{socket.close();}catch{}resolve(address);};
    const timer=setTimeout(()=>finish(null),900);
    socket.once("error",()=>finish(null));
    try{socket.connect(9,"192.0.2.1",()=>finish(socket.address().address));}catch{finish(null);}
  });
}
export async function chooseHealthyLan(candidates,probe){
  for(const url of candidates){try{if(await probe(url))return url;}catch{}}
  return null;
}
export function localHttpProbe(url){
  return new Promise(resolve=>{
    let done=false;const finish=ok=>{if(!done){done=true;resolve(ok);}};
    const req=http.get(url+"/lan-health",res=>{res.resume();finish(res.statusCode===204);});
    req.setTimeout(800,()=>{req.destroy();finish(false);});req.on("error",()=>finish(false));
  });
}
export function createLanAddresses({ip,networkInterfaces,getPort,preferredAddress=null}){
  const urls=[],physicalUrls=[];
  // Failed enumeration is not interpreted as removal. Explicit override is
  // authoritative; sorting prevents spurious changes on adapter reordering.
  function detectedAddresses(){
    if(ip)return {all:[ip],physical:[ip]};
    try{
      const candidates=new Map();
      for(const [name,entries] of Object.entries(networkInterfaces()??{})){
        for(const i of entries??[]){
          if(!i||i.internal||!["IPv4",4].includes(i.family)||!isLocalAddress(i.address))continue;
          const priority=adapterPriority(name,i.address);
          candidates.set(i.address,Math.min(candidates.get(i.address)??Infinity,priority));
        }
      }
      const addresses=[...candidates.keys()];
      addresses.sort((a,b)=>Number(b===preferredAddress&&candidates.get(b)<4)-Number(a===preferredAddress&&candidates.get(a)<4)||candidates.get(a)-candidates.get(b)||Number(b.startsWith("192.168."))-Number(a.startsWith("192.168."))||a.localeCompare(b,"en",{numeric:true}));
      return {all:addresses.length?addresses:["127.0.0.1"],physical:addresses.filter(a=>candidates.get(a)<4)};
    }catch{return null;}
  }
  function refresh(initial=false){
    const addresses=detectedAddresses();
    if(!addresses&&!initial)return false;
    const format=address=>"http://"+address+":"+getPort();
    const next=(addresses?.all??["127.0.0.1"]).map(format), physical=(addresses?.physical??[]).map(format);
    physicalUrls.splice(0,physicalUrls.length,...physical);
    if(next.length===urls.length&&next.every((url,i)=>url===urls[i]))return false;
    urls.splice(0,urls.length,...next);
    return true;
  }
  return {urls,physicalUrls,refresh};
}
