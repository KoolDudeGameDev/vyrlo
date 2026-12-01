import test from 'node:test';import assert from 'node:assert/strict';
import {decide,waitForHealth} from '../scripts/launch.mjs';

test('launch: Vyrlo already running just opens the browser',()=>{
 assert.equal(decide({health:{name:'Vyrlo'},portBusy:true}),'open');
});
test('launch: another program on the port is reported, not opened',()=>{
 assert.equal(decide({portBusy:true}),'busy');
 assert.equal(decide({health:{name:'Something else'},portBusy:true}),'busy');
});
test('launch: a free port starts Vyrlo',()=>{
 assert.equal(decide({portBusy:false}),'start');
});
test('launch: waits until the server answers',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;if(calls<3)throw new Error('refused');return {ok:true,json:async()=>({name:'Vyrlo'})};};
 assert.equal(await waitForHealth('http://x/api/health',{timeoutMs:2000,intervalMs:5,fetchImpl}),true);
 assert.equal(calls,3);
});
test('launch: gives up after the timeout',async()=>{
 const fetchImpl=async()=>{throw new Error('refused');};
 assert.equal(await waitForHealth('http://x/api/health',{timeoutMs:50,intervalMs:5,fetchImpl}),false);
});
