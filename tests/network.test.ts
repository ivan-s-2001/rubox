import test from 'node:test';
import assert from 'node:assert/strict';
import {rankAdapters,usableAddress,parseWindowsAdapters,lanDiagnostic,type AdapterMetadata} from '../server/network';
import type {NetworkInterfaceInfo} from 'node:os';
const v=(address:string,internal=false):NetworkInterfaceInfo=>({address,netmask:'255.255.255.0',family:'IPv4',mac:'00:00:00:00:00:00',internal,cidr:address+'/24'});
const m=(ip:string,name:string,physical:boolean,gateway:boolean,metric:number):AdapterMetadata=>({ip,name,physical,gateway,metric,description:name,medium:''});
test('LAN: actual physical default route ranked ahead of VPN and virtual interfaces',()=>{
 const assigned={VPN:[v('10.9.9.2')],vEthernet:[v('172.21.1.1')],WiFi:[v('192.168.1.9')],Ethernet:[v('192.168.2.9')],loop:[v('127.0.0.2',true)],apipa:[v('169.254.20.2')]};
 const meta=[m('10.9.9.2','WireGuard',false,true,1),m('172.21.1.1','Hyper-V',false,false,10),m('192.168.1.9','Wi-Fi',true,true,30),m('192.168.2.9','Ethernet',true,false,5)];
 const a=rankAdapters(assigned,meta);
 assert.deepEqual(a.map(x=>x.ip),['192.168.1.9','192.168.2.9','10.9.9.2','172.21.1.1']);
 assert.equal(a[0].kind,'wifi');assert.equal(a[2].virtual,true);
 assert.equal(rankAdapters(assigned,meta,'192.168.2.9')[0].ip,'192.168.2.9');
 assert.equal(rankAdapters(assigned,meta,'10.0.0.99')[0].ip,'192.168.1.9');
});
test('LAN: physical routes tie-break by metric; no fabricated default',()=>{
 const assigned={Tailscale:[v('100.64.1.2')],Ethernet:[v('192.168.4.3')],'Wi-Fi':[v('192.168.4.2')]};
 const meta=[m('192.168.4.3','Ethernet',true,true,10),m('192.168.4.2','Wi-Fi',true,true,20)];
 assert.equal(rankAdapters(assigned,meta)[0].ip,'192.168.4.3');
 assert.equal(rankAdapters(assigned)[2].ip,'100.64.1.2');
 assert.deepEqual(rankAdapters({}),[]);
});
test('LAN: exclude invalid, loopback, link-local, multicast; tolerate BOM/empty Windows output',()=>{
 for(const bad of ['127.1.2.3','0.0.0.0','169.254.1.1','224.1.1.1','255.255.255.255','::1','192.168.1.1:8787','example.com'])assert.equal(usableAddress(bad),false,bad);
 assert.equal(usableAddress('192.168.1.8'),true);
 assert.deepEqual(parseWindowsAdapters('[]'),[]);
 const raw=JSON.stringify(m('192.168.1.9','Wi-Fi',true,true,5));
 assert.equal(parseWindowsAdapters('\uFEFF'+raw)[0].name,'Wi-Fi');
 assert.deepEqual(parseWindowsAdapters(JSON.stringify([{ip:'127.0.0.1'}])),[]);
 assert.equal(lanDiagnostic([],8787).assigned,0);
});
