import test from 'node:test';import assert from 'node:assert/strict';import path from 'node:path';import fs from 'node:fs';import {randomUUID} from 'node:crypto';
import {createApp} from '../server/app.mjs';import {JobStore} from '../server/jobs.mjs';import {ROOT} from '../server/config.mjs';import {YouTubeClient} from '../server/youtube.mjs';
import {styleBook} from '../server/styles.mjs';

const temp=t=>{const dir=path.join(ROOT,'.cache','styles-tests-'+randomUUID());fs.mkdirSync(dir,{recursive:true});t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return path.join(dir,'styles.json');};

test('a missing styles file is an empty list',t=>{
 assert.deepEqual(styleBook(temp(t)).list(),{styles:[],defaultId:null});
});

test('a corrupt styles file is kept aside and the list starts again; a second one never overwrites the first',t=>{
 const file=temp(t),bad=()=>fs.readdirSync(path.dirname(file)).filter(f=>f.startsWith('styles.json.bad')).sort();
 fs.writeFileSync(file,'{not json');assert.deepEqual(styleBook(file).list(),{styles:[],defaultId:null});
 assert.equal(fs.existsSync(file),false);assert.equal(bad().length,1);assert.equal(fs.readFileSync(path.join(path.dirname(file),bad()[0]),'utf8'),'{not json');
 fs.writeFileSync(file,'{"styles":"wrong shape"}');styleBook(file).list();assert.equal(bad().length,2,'both broken files are kept');
});

test('a styles file that cannot be read right now (locked, a folder) is left where it is',t=>{
 const file=temp(t);fs.mkdirSync(file);
 assert.throws(()=>styleBook(file).list());assert.ok(fs.statSync(file).isDirectory(),'not moved aside');
 assert.equal(fs.readdirSync(path.dirname(file)).some(f=>f.includes('.bad')),false);
});

test('saving keeps the look and drops what belongs to one clip',t=>{
 const book=styleBook(temp(t));
 const saved=book.save({name:'  My look  ',style:'boxed',settings:{editTemplate:'context-hit',font:'anton',accentColor:'#ff0000',hookEnabled:true,hookDuration:3,motionIntensity:'punchy',
  hookText:'Only this clip',contextText:'Only this clip',camBox:{x:0,y:0,w:.3,h:.3},gameBox:null,stackSplit:.4,captionX:.5,captionY:.5,coldOpenAt:12,cropX:.2,rawClip:false,wordEdits:{1:'x'},count:5,model:'small.en'}});
 assert.equal(saved.name,'My look');assert.match(saved.id,/^[0-9a-f-]{36}$/);assert.equal(saved.settings.style,'boxed');
 for(const k of ['hookText','contextText','camBox','gameBox','stackSplit','captionX','captionY','coldOpenAt','cropX','rawClip','wordEdits','count','model'])assert.equal(k in saved.settings,false,k);
 assert.equal(saved.settings.font,'anton');assert.equal(saved.settings.hookDuration,3);
 assert.deepEqual(book.list().styles.map(s=>s.id),[saved.id],'it is written to disk');
});

test('bad names, bad values and too many styles are refused',t=>{
 const book=styleBook(temp(t));
 for(const name of ['','   ',undefined,'x'.repeat(41),42])assert.throws(()=>book.save({name,settings:{}}),/name/i);
 assert.throws(()=>book.save({name:'Bad',settings:{editTemplate:'no-such-template'}}),/template/i);
 assert.throws(()=>book.save({name:'Bad',style:'comic-sans',settings:{}}),/style/i);
 assert.throws(()=>book.save({name:'Bad',settings:'nope'}),/Invalid/);
 for(let i=0;i<50;i++)book.save({name:'Look '+i,settings:{}});
 assert.throws(()=>book.save({name:'One more',settings:{}}),/50/);
});

test('the default style is one that exists, and deleting it clears the default',t=>{
 const book=styleBook(temp(t)),a=book.save({name:'A',settings:{}});
 assert.throws(()=>book.setDefault('nope'),/not found/i);
 assert.equal(book.setDefault(a.id).defaultId,a.id);assert.equal(book.setDefault(null).defaultId,null);
 book.setDefault(a.id);assert.deepEqual(book.remove(a.id),{styles:[],defaultId:null});
 assert.throws(()=>book.remove(a.id),/not found/i);
});

test('style routes: save, list, default, apply to chosen clips only, delete',async t=>{
 const store=new JobStore(path.join(ROOT,'.cache','styles-api-'+randomUUID()));t.after(()=>fs.rmSync(store.root,{recursive:true,force:true}));
 const app=createApp({store,queue:{isBusy:()=>false,enqueue(){},cancel(){}},youtube:new YouTubeClient({folder:path.join(store.root,'youtube-auth')})});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});t.after(()=>new Promise(r=>server.close(r)));const base=`http://127.0.0.1:${server.address().port}`;
 const call=(p,method='GET',body)=>fetch(base+p,{method,headers:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 let r=await call('/api/styles');assert.deepEqual(await r.json(),{styles:[],defaultId:null});
 r=await call('/api/styles','POST',{name:'Loud',style:'meme-word',settings:{font:'anton',accentColor:'#00ff00',hookText:'not saved'}});assert.equal(r.status,201);const loud=await r.json();assert.equal(loud.settings.hookText,undefined);
 r=await call('/api/styles','POST',{name:'',settings:{}});assert.equal(r.status,400);assert.match((await r.json()).error,/name/i);
 r=await call('/api/styles/default','PUT',{id:loud.id});assert.equal((await r.json()).defaultId,loud.id);
 const job=store.create({type:'upload',name:'s.mp4'},{});const [a,b,c]=[randomUUID(),randomUUID(),randomUUID()];
 store.update(job.id,{status:'complete',metadata:{duration:600},clips:[a,b,c].map((id,i)=>({id,start:i*60,end:i*60+30,title:'Clip '+i,kept:true,dirty:false,settings:{editTemplate:'context-hit',hookText:'Hook '+i,font:'barlow'}}))});
 r=await call(`/api/jobs/${job.id}/styles/apply`,'POST',{styleId:loud.id,clipIds:[a,c]});assert.equal(r.status,200,await r.clone().text());const clips=(await r.json()).clips;
 assert.deepEqual(clips.map(x=>x.dirty),[true,false,true],'only the chosen clips change');
 assert.equal(clips[0].settings.font,'anton');assert.equal(clips[0].settings.style,'meme-word');assert.equal(clips[0].settings.hookText,'Hook 0','each clip keeps its own hook');assert.equal(clips[1].settings.font,'barlow');
 r=await call(`/api/jobs/${job.id}/styles/apply`,'POST',{styleId:'nope',clipIds:[a]});assert.equal(r.status,404);
 r=await call(`/api/jobs/${job.id}/styles/apply`,'POST',{styleId:loud.id,clipIds:['not-a-clip']});assert.equal(r.status,400);
 r=await call(`/api/styles/${loud.id}`,'DELETE');assert.deepEqual(await r.json(),{styles:[],defaultId:null});
 r=await call('/api/styles','POST',{name:'Sneaky',settings:{}},);r=await fetch(base+'/api/styles',{method:'POST',headers:{'content-type':'application/json',origin:'https://evil.test'},body:'{"name":"x","settings":{}}'});assert.equal(r.status,403,'the origin guard covers style routes');
});

test('a style never carries the video shape, the series badge or keep-pauses onto other clips',t=>{
 const s=styleBook(temp(t)).save({name:'From a gameplay clip',settings:{outputFormat:'video',seriesLabel:'Part 3',keepPauses:true,font:'anton'}});
 assert.deepEqual(Object.keys(s.settings),['font']);
});
