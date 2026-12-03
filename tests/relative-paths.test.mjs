import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {CACHE} from '../server/config.mjs';import {JobStore} from '../server/jobs.mjs';import {PostingQueue} from '../server/posting.mjs';
const input={metadata:{title:'A finished edit',description:'',tags:[]},settings:{privacy:'private',madeForKids:false},format:'shorts',timeZone:'Asia/Manila'};

test('projects and posts keep their videos when the Vyrlo folder is moved',t=>{
 fs.mkdirSync(CACHE,{recursive:true});const base=fs.mkdtempSync(path.join(CACHE,'move-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true,maxRetries:5}));
 const before=path.join(base,'before','work'),after=path.join(base,'after','work');
 // A project whose video and music live in its folder, plus a local file picked from elsewhere on disk.
 const store=new JobStore(before),outside=path.join(base,'Videos','stream.mp4');fs.mkdirSync(path.dirname(outside));fs.writeFileSync(outside,'elsewhere');
 const job=store.create({type:'local',path:outside,name:'stream.mp4'}),video=path.join(store.folder(job.id),'source.mp4'),music=path.join(store.folder(job.id),'music.mp3');
 fs.writeFileSync(video,'video');fs.writeFileSync(music,'music');store.update(job.id,{sourcePath:video,musicPath:music});
 const saved=JSON.parse(fs.readFileSync(path.join(store.folder(job.id),'job.json'),'utf8'));
 assert.equal(saved.sourcePath,`${job.id}/source.mp4`,'saved relative to the work folder');assert.equal(saved.musicPath,`${job.id}/music.mp3`);
 assert.equal(saved.source.path,outside,'a file outside the work folder keeps its full path');
 assert.equal(store.get(job.id).sourcePath,video,'readers still get a full path');assert.equal(store.list()[0].musicPath,music);
 // A post's video snapshot.
 const posting=new PostingQueue({root:path.join(before,'posting'),youtube:{}}),post=posting.create(video,{width:1080,height:1920,duration:30},input);
 assert.equal(JSON.parse(fs.readFileSync(path.join(posting.folder(post.id),'post.json'),'utf8')).file,`${post.id}/video.mp4`);
 assert.equal(posting.get(post.id).file,path.join(posting.folder(post.id),'video.mp4'));
 // Move the whole folder: everything resolves under the new place.
 fs.renameSync(path.join(base,'before'),path.join(base,'after'));
 const moved=new JobStore(after).get(job.id);assert.equal(moved.sourcePath,path.join(after,job.id,'source.mp4'));assert.ok(fs.existsSync(moved.sourcePath));
 assert.ok(fs.existsSync(moved.musicPath));assert.equal(moved.source.path,outside);
 const movedPost=new PostingQueue({root:path.join(after,'posting'),youtube:{}}).get(post.id);assert.ok(fs.existsSync(movedPost.file));
});

test('projects saved with full paths before this change still open',t=>{
 fs.mkdirSync(CACHE,{recursive:true});const root=fs.mkdtempSync(path.join(CACHE,'old-paths-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true,maxRetries:5}));
 const store=new JobStore(root),job=store.create({type:'upload'}),video=path.join(store.folder(job.id),'source.mp4');
 fs.writeFileSync(path.join(store.folder(job.id),'job.json'),JSON.stringify({...store.get(job.id),sourcePath:video}));
 assert.equal(store.get(job.id).sourcePath,video);
});
