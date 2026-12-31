import test from 'node:test';
import assert from 'node:assert/strict';
import {createLanAddresses,isLocalAddress,chooseHealthyLan,localHttpProbe} from './network.mjs';
test('address refresh keeps the last working list on enumeration failure and reports only actual changes',()=>{
 let data=null,fail=true,port=8787;
 const network=createLanAddresses({ip:null,getPort:()=>port,networkInterfaces:()=>{if(fail)throw Error('enumeration');return data;}});
 const sameArray=network.urls;
 assert.equal(network.refresh(true),true);assert.deepEqual(network.urls,['http://127.0.0.1:8787']);
 assert.equal(network.refresh(),false);fail=false;
 data={wifi:[{address:'192.168.10.3',family:'IPv4',internal:false},{address:'192.168.10.3',family:'IPv4',internal:false}],vpn:[{address:'10.0.0.4',family:'IPv4',internal:false}],public:[{address:'8.8.8.8',family:'IPv4',internal:false}]};
 assert.equal(network.refresh(),true);assert.strictEqual(network.urls,sameArray);assert.deepEqual(network.urls,['http://192.168.10.3:8787','http://10.0.0.4:8787']);
 fail=true;assert.equal(network.refresh(),false);assert.deepEqual(network.urls,['http://192.168.10.3:8787','http://10.0.0.4:8787']);
 fail=false;assert.equal(network.refresh(),false);port=8788;assert.equal(network.refresh(),true);assert(network.urls.every(x=>x.endsWith(':8788')));
 assert(isLocalAddress('127.0.0.1'));assert(isLocalAddress('169.254.1.1'));assert(!isLocalAddress('8.8.8.8'));assert(!isLocalAddress('172.32.0.1'));
});
test('Wi-Fi and physical Ethernet rank before virtual/private and link-local adapters',()=>{
  const mock=(address,family='IPv4')=>({address,family,internal:false});
  const data={
    'vEthernet (WSL)':[mock('192.168.1.1')],
    'VMware Network Adapter VMnet8':[mock('192.168.2.1')],
    'Wi-Fi':[mock('10.0.0.25',4)],
    'Ethernet':[mock('192.168.50.5')],
    'Tailscale':[mock('10.0.0.4')],
    'other':[mock('169.254.1.1')]
  };
  const n=createLanAddresses({ip:null,getPort:()=>8787,networkInterfaces:()=>data});
  n.refresh(true);
  assert.deepEqual(n.urls.slice(0,2),['http://10.0.0.25:8787','http://192.168.50.5:8787']);
  assert.equal(n.urls.at(-1),'http://169.254.1.1:8787');
  assert.equal(n.urls.length,6);
});

test('OS route source wins only if it belongs to a physical interface',()=>{
 const data={wifi:[{address:'192.168.10.3',family:'IPv4'}],Ethernet:[{address:'10.0.0.20',family:'IPv4'}],VPN:[{address:'10.8.0.4',family:'IPv4'}],apipa:[{address:'169.254.5.3',family:'IPv4'}]};
 for(const [preferred,expected] of [['10.0.0.20','10.0.0.20'],['10.8.0.4','192.168.10.3']]){
  const n=createLanAddresses({ip:null,getPort:()=>8787,networkInterfaces:()=>data,preferredAddress:preferred});n.refresh(true);
  assert.equal(n.physicalUrls[0],'http://'+expected+':8787');assert.equal(n.physicalUrls.length,2);
 }
});
test('probe tries ranked candidates until first confirmed HTTP listener',async()=>{
 const tried=[];const urls=['http://192.168.1.3:8787','http://192.168.2.3:8787','http://192.168.3.3:8787'];
 assert.equal(await chooseHealthyLan(urls,async x=>{tried.push(x);return x===urls[1]}),urls[1]);
 assert.deepEqual(tried,urls.slice(0,2));assert.equal(await chooseHealthyLan(urls,async()=>false),null);
});
