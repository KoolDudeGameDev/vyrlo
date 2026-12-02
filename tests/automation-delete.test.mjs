import test from 'node:test';import assert from 'node:assert/strict';import path from 'node:path';import fs from 'node:fs';import {randomUUID} from 'node:crypto';
import {createApp} from '../server/app.mjs';import {JobStore} from '../server/jobs.mjs';import {ROOT} from '../server/config.mjs';import {YouTubeClient} from '../server/youtube.mjs';import {AutomationStore} from '../server/automation.mjs';

test('deleting a live workflow keeps the footage of the projects it made',async t=>{
 const store=new JobStore(path.join(ROOT,'.cache','automation-delete-'+randomUUID()));t.after(()=>fs.rmSync(store.root,{recursive:true,force:true}));
 let busy=null;const queue={isBusy:id=>id===busy,isRendering:()=>false,enqueue(){},cancel(){},cancelClip:()=>false};
 const app=createApp({store,queue,youtube:new YouTubeClient({folder:path.join(store.root,'youtube-auth')})});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});t.after(()=>new Promise(r=>server.close(r)));const base=`http://127.0.0.1:${server.address().port}`;
 const scripts=new AutomationStore(path.join(store.root,'automations')),a=scripts.create({url:'https://youtu.be/R6gKMvetXUU',posting:'prepare'});
 const captures=path.join(scripts.folder(a.id),'captures','1'),segment=path.join(captures,'segment-001.mkv');fs.mkdirSync(captures,{recursive:true});fs.writeFileSync(segment,'footage');
 const job=store.create({type:'upload'},{});store.update(job.id,{status:'complete',sourcePath:segment,metadata:{duration:600}});
 const other=store.create({type:'upload'},{}),otherSource=path.join(store.folder(other.id),'source.mp4');fs.writeFileSync(otherSource,'mine');store.update(other.id,{status:'complete',sourcePath:otherSource});

 busy=job.id;let r=await fetch(`${base}/api/automations/${a.id}`,{method:'DELETE'});assert.equal(r.status,409,'not while a project it made is processing');
 assert.ok(fs.existsSync(segment));assert.doesNotThrow(()=>scripts.get(a.id));busy=null;

 r=await fetch(`${base}/api/automations/${a.id}`,{method:'DELETE'});assert.equal(r.status,200,await r.clone().text());
 assert.throws(()=>scripts.get(a.id),'the workflow is gone');
 const moved=store.get(job.id).sourcePath;assert.ok(moved.startsWith(store.folder(job.id)+path.sep),'the footage now lives with its project');assert.equal(fs.readFileSync(moved,'utf8'),'footage');
 assert.equal(store.get(other.id).sourcePath,otherSource,'other projects are untouched');
});
