// Local address policy and advertised LAN URLs. The HTTP runtime remains
// responsible for Host/TV/Origin authorization and revision ownership.
export const isLocalAddress = (ip) =>
  /^(127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.)/.test(ip);

export function createLanAddresses({ip,networkInterfaces,getPort}){
  const urls=[];
  // Failed enumeration is not interpreted as removal. Explicit override is
  // authoritative; sorting prevents spurious changes on adapter reordering.
  function detectedAddresses(){
    if(ip)return [ip];
    try{
      const addresses=[...new Set(Object.values(networkInterfaces()??{}).flat()
        .filter(i=>i&&!i.internal&&i.family==="IPv4"&&isLocalAddress(i.address))
        .map(i=>i.address))];
      addresses.sort((a,b)=>Number(b.startsWith("192.168."))-Number(a.startsWith("192.168."))||a.localeCompare(b,"en",{numeric:true}));
      return addresses.length?addresses:["127.0.0.1"];
    }catch{return null;}
  }
  function refresh(initial=false){
    const addresses=detectedAddresses();
    if(!addresses&&!initial)return false;
    const next=(addresses??["127.0.0.1"]).map(address=>"http://"+address+":"+getPort());
    if(next.length===urls.length&&next.every((url,i)=>url===urls[i]))return false;
    urls.splice(0,urls.length,...next);
    return true;
  }
  return {urls,refresh};
}
