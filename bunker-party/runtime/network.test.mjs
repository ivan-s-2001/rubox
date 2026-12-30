import test from 'node:test';
import assert from 'node:assert/strict';
import {createLanAddresses,isLocalAddress} from './network.mjs';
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
