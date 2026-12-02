import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {compareVersions,checkUpdates,installUpdate} from '../server/updates.mjs';

const folder=()=>fs.mkdtempSync(path.join(process.env.TMP||os.tmpdir(),'updates-'));
const release={tag_name:'v1.2.0',body:'Faster renders',html_url:'https://github.com/KoolDudeGameDev/vyrlo-releases/releases/tag/v1.2.0',
 assets:[{name:'notes.txt',browser_download_url:'https://x/notes.txt',size:5},{name:'Vyrlo-Setup-1.2.0.exe',browser_download_url:'https://github.com/KoolDudeGameDev/vyrlo-releases/releases/download/v1.2.0/Vyrlo-Setup-1.2.0.exe',size:4}]};
const URL='https://github.com/KoolDudeGameDev/vyrlo-releases/releases/download/v1.2.0/Vyrlo-Setup-1.2.0.exe';
const json=(body,status=200)=>async()=>({ok:status<400,status,json:async()=>body});

test('updates: versions compare as numbers, with or without a leading v',()=>{
 assert.equal(compareVersions('1.0.0','1.0.1'),-1);
 assert.equal(compareVersions('v1.2.0','1.2.0'),0);
 assert.equal(compareVersions('1.10.0','1.9.9'),1);
});
test('updates: a newer release offers its installer',async()=>{
 const r=await checkUpdates({fetchImpl:json(release),version:'1.0.0',root:folder()});
 assert.equal(r.status,'available');assert.equal(r.current,'1.0.0');assert.equal(r.latest,'1.2.0');assert.equal(r.notes,'Faster renders');
 assert.deepEqual(r.asset,{name:'Vyrlo-Setup-1.2.0.exe',url:'https://github.com/KoolDudeGameDev/vyrlo-releases/releases/download/v1.2.0/Vyrlo-Setup-1.2.0.exe',size:4});
});
test('updates: the same version is current',async()=>{
 assert.equal((await checkUpdates({fetchImpl:json(release),version:'1.2.0',root:folder()})).status,'current');
});
test('updates: no releases yet or no internet says so in plain words',async()=>{
 const missing=await checkUpdates({fetchImpl:json({message:'Not Found'},404),version:'1.0.0',root:folder()});
 assert.equal(missing.status,'unknown');assert.match(missing.message,/no release/i);
 const offline=await checkUpdates({fetchImpl:async()=>{throw new Error('fetch failed');},version:'1.0.0',root:folder()});
 assert.equal(offline.status,'unknown');assert.match(offline.message,/internet/i);
});
test('updates: a source checkout is told to use git',async()=>{
 const root=folder();fs.mkdirSync(path.join(root,'.git'));
 assert.equal((await checkUpdates({fetchImpl:json(release),version:'1.0.0',root})).status,'source');
});
test('updates: refuses while a job is running',async()=>{
 await assert.rejects(installUpdate({asset:{name:'Vyrlo-Setup-1.2.0.exe',url:URL,size:4},root:folder(),busy:true}),/still running/);
});
test('updates: downloads the installer, checks its size, starts it and exits',async()=>{
 const root=folder(),spawned=[];let exited=false;
 const fetchImpl=async()=>({ok:true,status:200,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer});
 await installUpdate({asset:{name:'Vyrlo-Setup-1.2.0.exe',url:URL,size:4},root,busy:false,fetchImpl,spawnImpl:(file)=>spawned.push(file),exit:()=>{exited=true;}});
 const file=path.join(root,'.cache','tmp','Vyrlo-Setup-1.2.0.exe');
 assert.equal(fs.readFileSync(file).length,4);assert.deepEqual(spawned,[file]);assert.equal(exited,true);
});
test('updates: a cut-off download is not run',async()=>{
 const fetchImpl=async()=>({ok:true,status:200,arrayBuffer:async()=>new Uint8Array([1,2]).buffer});let ran=false;
 await assert.rejects(installUpdate({asset:{name:'Vyrlo-Setup-1.2.0.exe',url:URL,size:4},root:folder(),busy:false,fetchImpl,spawnImpl:()=>{ran=true;},exit:()=>{}}),/incomplete/);
 assert.equal(ran,false);
});
test('updates: only a Vyrlo installer from the releases repo is accepted',async()=>{
 await assert.rejects(installUpdate({asset:{name:'..\\evil.exe',url:URL,size:4},root:folder(),busy:false}),/installer/);
 await assert.rejects(installUpdate({asset:{name:'Vyrlo-Setup-1.2.0.exe',url:'https://evil.example/Vyrlo-Setup-1.2.0.exe',size:4},root:folder(),busy:false}),/installer/);
});
test('updates: work that starts during the download stops the update before the installer runs',async()=>{
 let calls=0,ran=false;const busy=()=>++calls>1;
 const fetchImpl=async()=>({ok:true,status:200,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer});
 await assert.rejects(installUpdate({asset:{name:'Vyrlo-Setup-1.2.0.exe',url:URL,size:4},root:folder(),busy,fetchImpl,spawnImpl:()=>{ran=true;},exit:()=>{}}),/still running/);
 assert.equal(ran,false);
});
test('updates: an older downloaded installer is removed',async()=>{
 const root=folder(),tmp=path.join(root,'.cache','tmp');fs.mkdirSync(tmp,{recursive:true});fs.writeFileSync(path.join(tmp,'Vyrlo-Setup-1.1.0.exe'),'old');
 const fetchImpl=async()=>({ok:true,status:200,arrayBuffer:async()=>new Uint8Array([1,2,3,4]).buffer});
 await installUpdate({asset:{name:'Vyrlo-Setup-1.2.0.exe',url:URL,size:4},root,busy:false,fetchImpl,spawnImpl:()=>{},exit:()=>{}});
 assert.deepEqual(fs.readdirSync(tmp),['Vyrlo-Setup-1.2.0.exe']);
});