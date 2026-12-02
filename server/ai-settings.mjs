// Settings → AI: which AI providers are set up, saving or removing a key in .env from the app, and a one-call test.
// Keys never leave the server in full: the app only ever sees the first and last four characters.
import fs from 'node:fs';import path from 'node:path';import dotenv from 'dotenv';import {z} from 'zod';
import Anthropic from '@anthropic-ai/sdk';
import {ROOT} from './config.mjs';import {decodeEnv,loadEnv} from './env.mjs';import {askAI,metadataProvider,metadataModel} from './metadata-ai.mjs';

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
const provider=id=>{const p=Object.hasOwn(PROVIDERS,id)?PROVIDERS[id]:null;if(!p)throw fail('Unknown AI provider.');return p;};
/** The settings file Vyrlo reads (any of the names Windows editors save), or a new .env. */
const envFile=root=>FILES.map(n=>path.join(root,n)).find(f=>{try{return fs.statSync(f).isFile();}catch{return false;}})||path.join(root,'.env');
const fileValues=root=>{const f=envFile(root);try{return dotenv.parse(decodeEnv(fs.readFileSync(f)).text);}catch{return {};}};

/** {providers:[{id,name,free,url,note,configured,source,masked}], active, model} for Settings → AI and the AI chips. */
export function aiSettings({root=ROOT,env=process.env}={}){
 const saved=fileValues(root);
 const providers=Object.entries(PROVIDERS).map(([id,p])=>{
  const vars=Object.values(p.vars),set=vars.filter(v=>String(env[v]||'').trim());
  const shown=id==='ollama'?(env.OLLAMA_MODEL||env.OLLAMA_HOST||(env.OLLAMA_API_KEY?mask(env.OLLAMA_API_KEY):'')):mask(env[p.vars.key]);
  return {id,name:p.name,free:p.free,url:p.url,note:p.note||'',configured:set.length>0,
   // "file" only when the value in use is the file's: a Windows variable wins over .env, so saving there would do nothing.
   source:set.length?(set.some(v=>String(saved[v]||'').trim()&&env[v]===saved[v])?'file':'environment'):null,masked:set.length?shown:''};
 });
 return {providers,active:metadataProvider(env),model:metadataModel(env)};
}

/** Rewrites only the given variables in the settings file (UTF-8, comments and other lines kept, old file backed up). */
function writeVars({root,env,vars}){
 const file=envFile(root);let text='';
 if(fs.existsSync(file)){
  text=decodeEnv(fs.readFileSync(file)).text;
  const backups=path.join(root,'.cache','env-backup');fs.mkdirSync(backups,{recursive:true});
  fs.copyFileSync(file,path.join(backups,`${path.basename(file)}-${Date.now()}-${process.hrtime.bigint()}`));
  // Keep the latest 20: they hold keys in plain text, like .env itself.
  // Ordered by the time in the name: a copy keeps the original's file time on Windows.
  const made=n=>{const m=n.match(/-(\d+)-(\d+)$/);return m?m[1].padStart(16,'0')+m[2].padStart(24,'0'):'';};
  const old=fs.readdirSync(backups).sort((a,b)=>made(b).localeCompare(made(a)));
  for(const extra of old.slice(20))fs.rmSync(path.join(backups,extra),{force:true});
 }
 const lines=text.replace(/\r\n/g,'\n').split('\n');if(lines.at(-1)==='')lines.pop();
 for(const [name,value] of Object.entries(vars)){
  const isLive=l=>new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=`).test(l),live=lines.findIndex(isLive),commented=lines.findIndex(l=>new RegExp(`^\\s*#\\s*${name}\\s*=`).test(l));
  let at=live>=0?live:commented;if(at>=0)lines[at]=`${name}=${value}`;else at=lines.push(`${name}=${value}`)-1;
  // A second live line would win when .env is read, hiding the key just saved.
  for(let i=lines.length-1;i>at;i--)if(isLive(lines[i]))lines.splice(i,1);
 }
 const tmp=`${file}.${process.pid}.tmp`;
 try{fs.writeFileSync(tmp,lines.join('\n')+'\n','utf8');fs.renameSync(tmp,file);}finally{fs.rmSync(tmp,{force:true});}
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
 // One try of the main model within 15 s: no Gemini fallback model, no retries.
 const client=id==='claude'?new Anthropic({apiKey:env.ANTHROPIC_API_KEY||null,authToken:env.ANTHROPIC_AUTH_TOKEN||null,timeout:15000,maxRetries:0}):undefined;
 const {data}=await askAI({schema:Pong,system:'Connection check. Reply with the JSON {"ok": true} and nothing else.',user:'ping',maxTokens:200,timeout:15000},{client,env:{...env,METADATA_AI:id,GEMINI_FALLBACK_MODELS:''},retryDelays:[]});
 return data;
}

/** One small real request with the saved settings: {ok, message} in plain words. */
export async function testKey(id,{ask=askProvider}={}){
 const p=provider(id);
 try{await ask(id);return {ok:true,message:`${p.name} answered. ${id==='openai'?'The OpenAI moment picker is on.':'AI features are on.'}`};}
 catch(e){
  const text=String(e?.message||e);
  if(e?.name==='TimeoutError'||/aborted|timed? ?out|could not reach/i.test(text))return {ok:false,message:`${p.name} didn't answer within 15 seconds. Check your internet connection and try again.`};
  if([401,403].includes(e?.status)||/\b40[13]\b|rejected the API key|API key not valid|unauthori[sz]ed/i.test(text))return {ok:false,message:`${p.name} refused this key. Check you copied all of it, or make a new key on ${p.name}'s page.`};
  return {ok:false,message:`${p.name} test failed: ${text.slice(0,160)}`};
 }
}
