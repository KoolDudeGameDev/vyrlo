import test from 'node:test';import assert from 'node:assert/strict';import path from 'node:path';import fs from 'node:fs';import {randomUUID} from 'node:crypto';
import {createApp} from '../server/app.mjs';import {JobStore} from '../server/jobs.mjs';import {ROOT} from '../server/config.mjs';import {YouTubeClient} from '../server/youtube.mjs';

test('Video cutter draft: saved in the project folder, read back, bad input refused',async t=>{
 const store=new JobStore(path.join(ROOT,'.cache','cut-draft-'+randomUUID()));t.after(()=>fs.rmSync(store.root,{recursive:true,force:true}));
 const queue={isBusy:()=>false,isRendering:()=>false,enqueue(){},cancel(){},cancelClip:()=>false};
 const app=createApp({store,queue,youtube:new YouTubeClient({folder:path.join(store.root,'youtube-auth')})});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});t.after(()=>new Promise(r=>server.close(r)));const base=`http://127.0.0.1:${server.address().port}`;
 const job=store.create({type:'upload'},{});store.update(job.id,{status:'complete',metadata:{duration:600}});
 const url=`${base}/api/jobs/${job.id}/cut-draft`,put=body=>fetch(url,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(body)});

 let r=await fetch(url);assert.equal(r.status,200);assert.deepEqual(await r.json(),{segments:[],look:null,savedAt:null},'nothing saved yet');

 const draft={segments:[{start:10,end:25.5},{start:100,end:130}],look:{format:'shorts',framing:'split',texts:[{text:'hi',x:.5}]}};
 r=await put(draft);assert.equal(r.status,200,await r.clone().text());const saved=await r.json();assert.ok(Date.parse(saved.savedAt));
 r=await fetch(url);const back=await r.json();assert.deepEqual(back.segments,draft.segments);assert.deepEqual(back.look,draft.look);assert.equal(back.savedAt,saved.savedAt);
 assert.ok(fs.existsSync(path.join(store.folder(job.id),'cut-draft.json')),'kept with the project');

 for(const bad of [{segments:'x',look:{}},{segments:[{start:20,end:10}],look:{}},{segments:[{start:-1,end:5}],look:{}},{segments:[{start:590,end:700}],look:{}},{segments:[],look:[1]},{segments:[],look:'x'}])
  assert.equal((await put(bad)).status,400,JSON.stringify(bad));
 assert.equal((await put({segments:[],look:{texts:'x'.repeat(300_000)}})).status,413,'too large');
 assert.deepEqual((await (await fetch(url)).json()).segments,draft.segments,'a refused save keeps the last good one');

 r=await put({segments:[],look:{format:'video'}});assert.equal(r.status,200);assert.deepEqual((await (await fetch(url)).json()).segments,[],'clearing the parts is a save too');
 assert.equal((await fetch(`${base}/api/jobs/${randomUUID()}/cut-draft`)).status,404);
});
