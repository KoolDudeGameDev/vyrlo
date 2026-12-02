import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {mask,aiSettings,saveKey,removeKey,testKey} from '../server/ai-settings.mjs';

const folder=()=>fs.mkdtempSync(path.join(process.env.TMP||os.tmpdir(),'ai-settings-'));
const GEMINI='AIzaSyD4fakeKeyForTests0123456789abcd7f2c';

test('ai settings: a key is masked to its first and last four characters',()=>{
 assert.equal(mask(GEMINI),'AIza…7f2c');
 assert.equal(mask('short-key'),'••••');
});
test('ai settings: saving a key keeps comments and every other setting in .env',()=>{
 const root=folder(),env={};
 fs.writeFileSync(path.join(root,'.env'),'# Vyrlo settings\nGROQ_API_KEY=gsk_existing1234567890\n# GEMINI_API_KEY=\nPORT=5180\n');
 saveKey({root,env,provider:'gemini',values:{key:GEMINI}});
 const text=fs.readFileSync(path.join(root,'.env'),'utf8');
 assert.match(text,/^# Vyrlo settings$/m);assert.match(text,/^GROQ_API_KEY=gsk_existing1234567890$/m);assert.match(text,/^PORT=5180$/m);
 assert.match(text,new RegExp(`^GEMINI_API_KEY=${GEMINI}$`,'m'));assert.doesNotMatch(text,/^# GEMINI_API_KEY/m);
 assert.equal(env.GEMINI_API_KEY,GEMINI);
});
test('ai settings: a .env saved as UTF-16 is rewritten as UTF-8 with the same values',()=>{
 const root=folder(),env={};
 fs.writeFileSync(path.join(root,'.env'),Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from('PORT=5181\r\n','utf16le')]));
 saveKey({root,env,provider:'groq',values:{key:'gsk_new1234567890abcdef'}});
 const bytes=fs.readFileSync(path.join(root,'.env'));
 assert.notEqual(bytes[1],0);const text=bytes.toString('utf8');
 assert.match(text,/^PORT=5181$/m);assert.match(text,/^GROQ_API_KEY=gsk_new1234567890abcdef$/m);
});
test('ai settings: no .env yet creates one, and the previous file is backed up',()=>{
 const root=folder(),env={};
 saveKey({root,env,provider:'gemini',values:{key:GEMINI}});
 assert.match(fs.readFileSync(path.join(root,'.env'),'utf8'),/^GEMINI_API_KEY=/m);
 saveKey({root,env,provider:'gemini',values:{key:GEMINI.replace('7f2c','8a3d')}});
 assert.equal(fs.readdirSync(path.join(root,'.cache','env-backup')).length,1);
});
test('ai settings: spaces and wrapping quotes are trimmed from a pasted key',()=>{
 const root=folder(),env={};
 saveKey({root,env,provider:'gemini',values:{key:`  "${GEMINI}"\n`}});
 assert.equal(env.GEMINI_API_KEY,GEMINI);
});
test('ai settings: a key with a line break or a space inside is refused',()=>{
 const root=folder();
 assert.throws(()=>saveKey({root,env:{},provider:'gemini',values:{key:'AIzaSyD4fake\nPORT=1'}}),/key/i);
 assert.throws(()=>saveKey({root,env:{},provider:'gemini',values:{key:'AIza SyD4fakeKeyForTests'}}),/key/i);
 assert.equal(fs.existsSync(path.join(root,'.env')),false);
});
test('ai settings: an unknown provider or an empty key is refused',()=>{
 assert.throws(()=>saveKey({root:folder(),env:{},provider:'evil',values:{key:GEMINI}}),/provider/i);
 assert.throws(()=>saveKey({root:folder(),env:{},provider:'gemini',values:{key:'  '}}),/key/i);
});
test('ai settings: Ollama saves a model and a host, no key needed',()=>{
 const root=folder(),env={};
 saveKey({root,env,provider:'ollama',values:{model:'llama3.1',host:'localhost:11434'}});
 assert.equal(env.OLLAMA_MODEL,'llama3.1');assert.equal(env.OLLAMA_HOST,'localhost:11434');
 assert.equal(aiSettings({root,env}).providers.find(p=>p.id==='ollama').configured,true);
});
test('ai settings: removing one provider keeps the others',()=>{
 const root=folder(),env={};
 saveKey({root,env,provider:'gemini',values:{key:GEMINI}});saveKey({root,env,provider:'groq',values:{key:'gsk_new1234567890abcdef'}});
 removeKey({root,env,provider:'gemini'});
 const text=fs.readFileSync(path.join(root,'.env'),'utf8');
 assert.match(text,/^GEMINI_API_KEY=$/m);assert.match(text,/^GROQ_API_KEY=gsk_new1234567890abcdef$/m);
 assert.equal(env.GEMINI_API_KEY,undefined);
});
test('ai settings: the status never contains a full key, and says where a key came from',()=>{
 const root=folder(),env={OPENAI_API_KEY:'sk-fromTheEnvironment1234567890'};
 saveKey({root,env,provider:'gemini',values:{key:GEMINI}});
 const s=aiSettings({root,env}),json=JSON.stringify(s);
 assert.doesNotMatch(json,new RegExp(GEMINI));assert.doesNotMatch(json,/fromTheEnvironment/);
 assert.equal(s.providers.find(p=>p.id==='gemini').source,'file');
 assert.equal(s.providers.find(p=>p.id==='openai').source,'environment');
 assert.equal(s.providers.find(p=>p.id==='groq').configured,false);
 assert.equal(s.active,'gemini');
});
test('ai settings: Test reports success, a refused key and a timeout in plain words',async()=>{
 assert.deepEqual(await testKey('gemini',{ask:async()=>({ok:true})}),{ok:true,message:'Gemini answered. AI features are on.'});
 const refused=await testKey('gemini',{ask:async()=>{throw Object.assign(new Error('Gemini error 401: API key not valid'),{status:401});}});
 assert.equal(refused.ok,false);assert.match(refused.message,/refused/i);
 const slow=await testKey('groq',{ask:async()=>{throw Object.assign(new Error('The operation was aborted due to timeout'),{name:'TimeoutError'});}});
 assert.equal(slow.ok,false);assert.match(slow.message,/15 seconds/);
});
test('ai settings: Test refuses an unknown provider',async()=>{
 await assert.rejects(testKey('evil',{ask:async()=>({})}),/provider/i);
});
test('ai settings: built-in object names are not providers',async()=>{
 const root=folder(),env={};
 for(const id of ['constructor','__proto__','toString'])assert.throws(()=>saveKey({root,env,provider:id,values:{key:GEMINI}}),/Unknown AI provider/);
 await assert.rejects(testKey('constructor',{ask:async()=>({ok:true})}),/Unknown AI provider/);
});
test('ai settings: Test explains a refused key and an unreachable provider in their real wording',async()=>{
 const refused=await testKey('groq',{ask:async()=>{throw new Error('Groq rejected the API key. Check GROQ_API_KEY in your .env file.');}});
 assert.match(refused.message,/Groq refused this key/);assert.doesNotMatch(refused.message,/\.env/);
 const offline=await testKey('gemini',{ask:async()=>{throw new Error('Could not reach Gemini. Check your internet connection.');}});
 assert.match(offline.message,/didn't answer within 15 seconds/);
});
test('ai settings: a key listed twice in .env is saved once, so the new key is the one used',()=>{
 const root=folder(),env={},old='AIzaOldKeyOld0123456789abcdefghijk1111';
 fs.writeFileSync(path.join(root,'.env'),`GEMINI_API_KEY=${old}\nPORT=5173\nGEMINI_API_KEY=${old}\n`);
 saveKey({root,env,provider:'gemini',values:{key:GEMINI}});
 const text=fs.readFileSync(path.join(root,'.env'),'utf8');
 assert.equal(text.match(/^GEMINI_API_KEY=/gm).length,1);assert.match(text,/^PORT=5173$/m);assert.equal(env.GEMINI_API_KEY,GEMINI);
});
test('ai settings: only the latest 20 backups of .env are kept',()=>{
 const root=folder(),env={};
 for(let i=0;i<25;i++)saveKey({root,env,provider:'gemini',values:{key:GEMINI.replace('7f2c',String(1000+i))}});
 assert.equal(fs.readdirSync(path.join(root,'.cache','env-backup')).length,20);
});
test('ai settings: a Windows variable that overrides .env is reported as coming from Windows',()=>{
 const root=folder(),win='AIzaWindowsKey0123456789abcdefghij9999';
 fs.writeFileSync(path.join(root,'.env'),`GEMINI_API_KEY=${GEMINI}\n`);
 const env={GEMINI_API_KEY:win};
 assert.equal(aiSettings({root,env}).providers.find(p=>p.id==='gemini').source,'environment');
});
test('ai settings: an "export NAME=" line is replaced too, so it cannot hide the saved key',()=>{
 const root=folder(),env={};
 fs.writeFileSync(path.join(root,'.env'),`GROQ_API_KEY=gsk_oldKeyOld0123456789abcdef\nexport GROQ_API_KEY=gsk_olderKey0123456789abcdef\n`);
 saveKey({root,env,provider:'groq',values:{key:'gsk_newKeyNew0123456789abcdef'}});
 const text=fs.readFileSync(path.join(root,'.env'),'utf8');
 assert.equal(text.match(/GROQ_API_KEY=/g).length,1);assert.equal(env.GROQ_API_KEY,'gsk_newKeyNew0123456789abcdef');
});
test('ai settings: backups are trimmed by when they were made, not by file time',()=>{
 const root=folder(),env={},dir=path.join(root,'.cache','env-backup');
 for(let i=0;i<20;i++)saveKey({root,env,provider:'gemini',values:{key:GEMINI.replace('7f2c',String(2000+i))}});
 fs.writeFileSync(path.join(dir,'.env-1000-1'),'old');// made long ago, but its file time is now
 saveKey({root,env,provider:'gemini',values:{key:GEMINI}});
 const names=fs.readdirSync(dir);assert.equal(names.length,20);assert.ok(!names.includes('.env-1000-1'));
});
test('ai settings: a bad model name is not blamed on the key',async()=>{
 const r=await testKey('gemini',{ask:async()=>{throw new Error('Gemini request failed (HTTP 400): model "gemini-x" is invalid.');}});
 assert.doesNotMatch(r.message,/refused this key/);assert.match(r.message,/model/);
});
test('ai settings: the status names the model the active provider uses',()=>{
 const root=folder();
 assert.equal(aiSettings({root,env:{GEMINI_API_KEY:GEMINI}}).model,'gemini-3.8-flash');
 assert.equal(aiSettings({root,env:{GEMINI_API_KEY:GEMINI,GEMINI_MODEL:'gemini-x'}}).model,'gemini-x');
 assert.equal(aiSettings({root,env:{OLLAMA_MODEL:'llama3.1'}}).model,'llama3.1');
 assert.equal(aiSettings({root,env:{}}).model,null);
});
