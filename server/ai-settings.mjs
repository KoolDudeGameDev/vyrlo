// Settings → AI: which AI providers are set up, saving or removing a key in .env from the app, and a one-call test.
// Keys never leave the server in full: the app only ever sees the first and last four characters.
import fs from 'node:fs';import path from 'node:path';import dotenv from 'dotenv';import {z} from 'zod';
import {ROOT} from './config.mjs';import {decodeEnv,loadEnv} from './env.mjs';import {askAI,metadataProvider} from './metadata-ai.mjs';

export const PROVIDERS={
 gemini:{name:'Gemini',free:true,url:'https://aistudio.google.com/app/apikey',vars:{key:'GEMINI_API_KEY'}},
 groq:{name:'Groq',free:true,url:'https://console.groq.com/keys',vars:{key:'GROQ_API_KEY'}},
 claude:{name:'Claude',free:false,url:'https://console.anthropic.com/',vars:{key:'ANTHROPIC_API_KEY'}},
 openai:{name:'OpenAI',free:false,url:'https://platform.openai.com/api-keys',vars:{key:'OPENAI_API_KEY'},note:'Used by the OpenAI moment picker only'},
 ollama:{name:'Ollama',free:true,url:'https://ollama.com/download',vars:{model:'OLLAMA_MODEL',host:'OLLAMA_HOST',key:'OLLAMA_API_KEY'},note:'Runs AI on this computer; no key needed'},
};
const FILES=['.env','.env.txt','env','.env.env'];
const SHAPES={key:/^[A-Za-z0-9_\-.:~+/=]{16,200}$/,model:/^[\w.:/-]{1,80}$/,host:/^[\w.:/-]{1,200}$/};
const fail=message=>Object.assign(new Error(message),{status:400});

/** "AIza…7f2c": enough to recognise a key, never enough to use it. */
export const mask=value=>{const v=String(value||'');return v.length<12?'••••':`${v.slice(0,4)}…${v.slice(-4)}`;};
const clean=value=>String(value??'').trim().replace(/^(['"])([\s\S]*)\1$/,'$2').trim();
const provider=id=>{const p=PROVIDERS[id];if(!p)throw fail('Unknown AI provider.');return p;};
/** The settings file Vyrlo reads (any of the names Windows editors save), or a new .env. */
const envFile=root=>FILES.map(n=>path.join(root,n)).find(f=>{try{return fs.statSync(f).isFile();}catch{return false;}})||path.join(root,'.env');
const fileValues=root=>{const f=envFile(root);try{return dotenv.parse(decodeEnv(fs.readFileSync(f)).text);}catch{return {};}};

/** {providers:[{id,name,free,url,note,configured,source,masked}], active} for Settings → AI and the AI chips. */
export function aiSettings({root=ROOT,env=process.env}={}){
 const saved=fileValues(root);
 const providers=Object.entries(PROVIDERS).map(([id,p])=>{
  const vars=Object.values(p.vars),set=vars.filter(v=>String(env[v]||'').trim());
  const shown=id==='ollama'?(env.OLLAMA_MODEL||env.OLLAMA_HOST||(env.OLLAMA_API_KEY?mask(env.OLLAMA_API_KEY):'')):mask(env[p.vars.key]);
  return {id,name:p.name,free:p.free,url:p.url,note:p.note||'',configured:set.length>0,
   source:set.length?(set.some(v=>String(saved[v]||'').trim())?'file':'environment'):null,masked:set.length?shown:''};
 });
 return {providers,active:metadataProvider(env)};
}

/** Rewrites only the given variables in the settings file (UTF-8, comments and other lines kept, old file backed up). */
function writeVars({root,env,vars}){
 const file=envFile(root);let text='';
 if(fs.existsSync(file)){
  text=decodeEnv(fs.readFileSync(file)).text;
  const backups=path.join(root,'.cache','env-backup');fs.mkdirSync(backups,{recursive:true});
  fs.copyFileSync(file,path.join(backups,`${path.basename(file)}-${Date.now()}-${process.hrtime.bigint()}`));
 }
 const lines=text.replace(/\r\n/g,'\n').split('\n');if(lines.at(-1)==='')lines.pop();
 for(const [name,value] of Object.entries(vars)){
  const live=lines.findIndex(l=>new RegExp(`^\\s*${name}\\s*=`).test(l)),commented=lines.findIndex(l=>new RegExp(`^\\s*#\\s*${name}\\s*=`).test(l));
  const at=live>=0?live:commented;if(at>=0)lines[at]=`${name}=${value}`;else lines.push(`${name}=${value}`);
 }
 const tmp=`${file}.${process.pid}.tmp`;fs.writeFileSync(tmp,lines.join('\n')+'\n','utf8');fs.renameSync(tmp,file);
 loadEnv({root,env});
}

/** Saves a provider's key (or Ollama's model and host). Throws a plain message on anything that is not a clean value. */
export function saveKey({root=ROOT,env=process.env,provider:id,values={}}){
 const p=provider(id),vars={};
 for(const [field,name] of Object.entries(p.vars)){
  if(!(field in values))continue;const v=clean(values[field]);
  if(!v){if(field==='key'&&id!=='ollama')throw fail('Paste a key first.');continue;}
  if(!SHAPES[field].test(v))throw fail(field==='key'?'That key has a space, line break or odd character in it. Copy it again from the provider\'s page.':`That ${field} doesn't look right.`);
  vars[name]=v;
 }
 if(!Object.keys(vars).length)throw fail(id==='ollama'?'Enter the Ollama model you pulled, for example llama3.1.':'Paste a key first.');
 writeVars({root,env,vars});
 return aiSettings({root,env});
}

/** Clears a provider's values (the lines stay, empty, so the file keeps its shape). */
export function removeKey({root=ROOT,env=process.env,provider:id}){
 const p=provider(id),names=Object.values(p.vars);
 writeVars({root,env,vars:Object.fromEntries(names.map(n=>[n,'']))});
 for(const n of names)if(!String(env[n]||'').trim())delete env[n];
 return aiSettings({root,env});
}

const Pong=z.object({ok:z.boolean()});
async function askProvider(id,env=process.env){
 if(id==='openai'){
  const r=await fetch('https://api.openai.com/v1/models',{headers:{authorization:`Bearer ${env.OPENAI_API_KEY||''}`},signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Object.assign(new Error(`OpenAI error ${r.status}`),{status:r.status});return {ok:true};
 }
 const {data}=await askAI({schema:Pong,system:'Connection check. Reply with the JSON {"ok": true} and nothing else.',user:'ping',maxTokens:200,timeout:15000},{env:{...env,METADATA_AI:id},retryDelays:[]});
 return data;
}

/** One small real request with the saved settings: {ok, message} in plain words. */
export async function testKey(id,{ask=askProvider}={}){
 const p=provider(id);
 try{await ask(id);return {ok:true,message:`${p.name} answered. ${id==='openai'?'The OpenAI moment picker is on.':'AI features are on.'}`};}
 catch(e){
  const text=String(e?.message||e);
  if(e?.name==='TimeoutError'||/aborted|timed? ?out/i.test(text))return {ok:false,message:`${p.name} didn't answer within 15 seconds. Check your internet connection and try again.`};
  if([401,403].includes(e?.status)||/\b40[13]\b|not valid|invalid|unauthori[sz]ed|permission/i.test(text))return {ok:false,message:`${p.name} refused this key. Check you copied all of it, or make a new key on ${p.name}'s page.`};
  return {ok:false,message:`${p.name} test failed: ${text.slice(0,160)}`};
 }
}
