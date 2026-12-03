import test from 'node:test';import assert from 'node:assert/strict';
import {readPlayerPrefs,savePlayerPrefs,toggleMute,SPEEDS} from '../web/src/playerPrefs.mjs';
const fake=(init)=>{const m=new Map(init?[['vyrlo-player',init]]:[]);return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};};
const broken={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
const DEFAULTS={volume:1,muted:false,speed:1};

test('defaults when nothing is stored',()=>{assert.deepEqual(readPlayerPrefs(fake()),DEFAULTS);assert.deepEqual(SPEEDS,[1,1.5,2]);});
test('bad JSON and throwing storage fall back to defaults',()=>{
 assert.deepEqual(readPlayerPrefs(fake('{nope')),DEFAULTS);
 assert.deepEqual(readPlayerPrefs(broken),DEFAULTS);
 assert.doesNotThrow(()=>savePlayerPrefs({volume:.5},broken));
});
test('clamps and rejects odd values',()=>{
 const s=fake();assert.deepEqual(savePlayerPrefs({volume:3,speed:7},s),DEFAULTS);
 assert.equal(savePlayerPrefs({volume:-1},s).volume,0);
 assert.deepEqual(readPlayerPrefs(fake(JSON.stringify({volume:'x',muted:'yes',speed:1.5}))),{volume:1,muted:false,speed:1.5});
});
test('remembers across reads',()=>{
 const s=fake();savePlayerPrefs({volume:.4},s);savePlayerPrefs({speed:1.5},s);
 assert.deepEqual(readPlayerPrefs(s),{volume:.4,muted:false,speed:1.5});
});
test('toggleMute keeps the volume, and unmuting at 0 restores half volume',()=>{
 assert.deepEqual(toggleMute({volume:.6,muted:false,speed:1}),{volume:.6,muted:true,speed:1});
 assert.deepEqual(toggleMute({volume:0,muted:true,speed:2}),{volume:.5,muted:false,speed:2});
 assert.deepEqual(toggleMute({volume:0,muted:false,speed:1}),{volume:.5,muted:false,speed:1});
});
test('with storage blocked, changes still hold for the page',()=>{
 savePlayerPrefs({volume:.4,speed:2},broken);
 assert.deepEqual(readPlayerPrefs(broken),{volume:.4,muted:false,speed:2});
 savePlayerPrefs({muted:true},broken);
 assert.deepEqual(toggleMute(readPlayerPrefs(broken)),{volume:.4,muted:false,speed:2});
});
test('with storage full (reads work, writes fail), changes still hold for the page',()=>{
 const m=new Map([['vyrlo-player',JSON.stringify({volume:.9,muted:false,speed:1})]]);
 const full={getItem:k=>m.get(k)??null,setItem(){throw new Error('QuotaExceededError');}};
 savePlayerPrefs({volume:.2},full);assert.equal(readPlayerPrefs(full).volume,.2);
});
