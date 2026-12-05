// Settings: AI keys (paste, test, save, remove), where speech runs, updates and about.
import {useEffect,useRef,useState} from 'react';
import {KeyRound,Check,Loader2,ExternalLink,Trash2,Cpu,RefreshCw,Coffee,ShieldCheck,CircleAlert} from 'lucide-react';
import type {Health} from '../types';
import {useAi,refreshAi,takeSettingsSection,type AiProvider} from '../ui/ai';
import UpdateCheck from '../UpdateCheck';import {speechLabel} from '../editor/controls';import {askTip} from '../TipJar';
import {confirmAction} from '../ui/Confirm';

async function call<T>(url:string,method:string,body?:unknown):Promise<T>{const r=await fetch(url,{method,headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||`Request failed (${r.status})`);return d;}

/** What is wrong with the settings file itself (named .env.txt, UTF-16, a key commented out…), checked again after each save. */
function EnvProblems({status}:{status:unknown}){
 const [problems,setProblems]=useState<string[]>([]);
 useEffect(()=>{fetch('/api/settings-check').then(r=>r.ok?r.json():null).then(d=>setProblems(d?.problems||[])).catch(()=>{});},[status]);
 if(!problems.length)return null;
 return <div className="st-problems" role="status"><CircleAlert size={16}/><div><strong>Check your settings file</strong><ul>{problems.map(p=><li key={p}>{p}</li>)}</ul></div></div>;
}

const SECTIONS=[['st-ai','AI'],['st-speech','Speech'],['st-updates','Updates'],['st-about','About']] as const;
export default function SettingsScreen({health}:{health:Health|null}){
 const {status,ready,name,model}=useAi(),speech=health?.speech;
 const [current,setCurrent]=useState<string>('st-ai'),body=useRef<HTMLDivElement>(null),pinned=useRef(0);
 // The section list follows the scroll: the current section is the last one whose top has reached the top of the view.
 useEffect(()=>{const root=document.querySelector('.vy-main');if(!root)return;
  const spy=()=>{if(Date.now()<pinned.current)return;const top=root.getBoundingClientRect().top+48,atEnd=root.scrollTop+root.clientHeight>=root.scrollHeight-2;let id:string=SECTIONS[0][0];for(const [s] of SECTIONS){const el=body.current?.querySelector(`[aria-labelledby="${s}"]`);if(el&&el.getBoundingClientRect().top<=top)id=s;}setCurrent(atEnd?SECTIONS[SECTIONS.length-1][0]:id);};
  root.addEventListener('scroll',spy,{passive:true});return()=>root.removeEventListener('scroll',spy);},[]);
 // A click wins over the scroll position while its scroll runs, and at the end of the page when the section can't reach the top.
 const go=(id:string)=>{setCurrent(id);pinned.current=Date.now()+900;document.querySelector(`[aria-labelledby="${id}"]`)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});};
 // A status-line link (Speech, AI) names a section: jump there on opening, or when already here (after navigate's scroll to the top).
 useEffect(()=>{const jump=()=>setTimeout(()=>{const s=takeSettingsSection();if(s)go(s);});jump();addEventListener('vyrlo:settings-section',jump);return()=>removeEventListener('vyrlo:settings-section',jump);},[]);
 return <section className="st">
  <header className="st-head"><h1>Settings</h1></header>
  <div className="st-layout"><nav className="st-nav" aria-label="Settings sections">{SECTIONS.map(([id,label])=><button key={id} type="button" aria-current={current===id?'true':undefined} onClick={()=>go(id)}>{label}</button>)}</nav>
  <div className="st-body" ref={body}>
  <section className="st-section" aria-labelledby="st-ai">
   <div className="st-section-head"><h2 id="st-ai">AI</h2>{status&&<span className={`chip ${ready?'chip-on':'chip-off'}`}>{ready?`On · ${name}${model?` · ${model}`:''}`:'Off'}</span>}</div>
   <EnvProblems status={status}/>
   {!status?<div className="skeleton" style={{height:180}}/>:<div className="st-providers">{status.providers.map(p=><Provider key={p.id} p={p} active={status.active===p.id}/>)}</div>}
  </section>
  <section className="st-section" aria-labelledby="st-speech">
   <div className="st-section-head"><h2 id="st-speech">Speech</h2></div>
   <dl className="st-facts"><div><dt>Model</dt><dd>{speech?<><b className="num">{speech.model}</b><span className="st-dim">{speechLabel(speech.model)}</span></>:'…'}</dd></div>
    <div><dt>Runs on</dt><dd className="st-stack"><span><Cpu size={14}/>{speech?(speech.device==='cuda'?`Graphics card · ${speech.gpu}`:'Processor'):'…'}</span>{speech?.device==='cpu'&&speech.reason&&<small className="st-dim">{speech.reason.replace(/,? so speech runs on the processor\.?$/,'.')}</small>}</dd></div></dl>
   <p className="st-note">New projects use this model. To use another one for a project, pick it under Transcription when you start the project.</p>
  </section>
  <section className="st-section" aria-labelledby="st-updates">
   <div className="st-section-head"><h2 id="st-updates">Updates</h2></div>
   <div className="st-row"><span>Vyrlo <b className="num">{health?.version||'…'}</b></span><UpdateCheck/></div>
  </section>
  <section className="st-section" aria-labelledby="st-about">
   <div className="st-section-head"><h2 id="st-about">About</h2></div>
   <div className="st-row"><span><ShieldCheck size={15}/>Videos, projects and keys stay on this computer.</span></div>
   <div className="st-row"><span>Made by KoolDudeDev.</span><button type="button" className="btn btn-sm" onClick={askTip}><Coffee size={14}/>Buy me a coffee</button></div>
  </section>
  </div></div>
 </section>;
}

/** One provider: its status, and the form to paste, test, save or remove its key. */
function Provider({p,active}:{p:AiProvider;active:boolean}){
 const ollama=p.id==='ollama';
 const [key,setKey]=useState(''),[model,setModel]=useState(''),[host,setHost]=useState(''),[busy,setBusy]=useState<''|'save'|'test'|'remove'>(''),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[works,setWorks]=useState<boolean|null>(null);
 async function save(e:React.FormEvent){e.preventDefault();setBusy('save');setMsg(null);
  try{await call('/api/settings/ai','PUT',{provider:p.id,values:ollama?{model,host,...(key?{key}:{})}:{key}});await refreshAi();setKey('');setModel('');setHost('');
   setBusy('test');const t=await call<{ok:boolean;message:string}>('/api/settings/ai/test','POST',{provider:p.id});setWorks(t.ok);setMsg({ok:t.ok,text:t.ok?`Saved. ${t.message}`:`Saved, but the test failed: ${t.message}`});}
  catch(err){setMsg({ok:false,text:(err as Error).message});}finally{setBusy('');}}
 async function test(){setBusy('test');setMsg(null);try{const t=await call<{ok:boolean;message:string}>('/api/settings/ai/test','POST',{provider:p.id});setWorks(t.ok);setMsg({ok:t.ok,text:t.message});}catch(err){setWorks(false);setMsg({ok:false,text:(err as Error).message});}finally{setBusy('');}}
 async function remove(){if(!await confirmAction({title:`Remove the ${p.name} key?`,body:'Features that use it switch off until you add a key again.',action:'Remove key',danger:true}))return;setBusy('remove');setMsg(null);try{await call(`/api/settings/ai/${p.id}`,'DELETE');await refreshAi();setWorks(null);setMsg({ok:true,text:`${p.name} removed.`});}catch(err){setMsg({ok:false,text:(err as Error).message});}finally{setBusy('');}}
 const canSave=ollama?!!(model.trim()||host.trim()||key.trim()):!!key.trim();
 return <article className={`st-provider ${p.configured&&works?'set':''} ${p.configured&&works===false?'fail':''}`}>
  <div className="st-provider-head">
   <KeyRound size={16}/><h3>{p.name}</h3>{p.free&&<span className="chip">Free</span>}{active&&<span className="chip chip-on">In use</span>}
   <span className="st-provider-state">{p.configured?<>{works?<Check size={14}/>:null}<span className="num">{p.masked}</span>{p.source==='environment'&&' · from Windows settings'}<span className="st-tested">{works===null?' · not tested':works?' · works':' · test failed'}</span></>:'Not set'}</span>
  </div>
  {p.note&&<p className="st-note">{p.note}</p>}
  {p.source==='environment'?<p className="st-note">This key comes from a Windows environment variable, which wins over anything saved here. Change it there.</p>:
  <form className="st-form" onSubmit={save}>
   {ollama&&<><input aria-label="Ollama model" placeholder="Model you pulled in Ollama" value={model} onChange={e=>setModel(e.target.value)} autoComplete="off" spellCheck={false}/><input aria-label="Ollama address" placeholder="Address, blank for this computer" value={host} onChange={e=>setHost(e.target.value)} autoComplete="off" spellCheck={false}/></>}
   <input type="password" aria-label={`${p.name} key`} placeholder={ollama?'Ollama Cloud key, only for Ollama Cloud':p.configured?'Paste a new key to replace it':`Paste your ${p.name} key`} value={key} onChange={e=>setKey(e.target.value)} autoComplete="off" spellCheck={false}/>
   <div className="st-actions">
    <button className={canSave?'btn-primary btn-sm':'btn btn-sm'} disabled={!canSave||!!busy}>{busy==='save'?<Loader2 className="spin" size={14}/>:null}Save</button>
    {p.configured&&<button type="button" className="btn btn-sm" disabled={!!busy} onClick={test}>{busy==='test'?<Loader2 className="spin" size={14}/>:<RefreshCw size={14}/>}Test</button>}
    <a className="btn-text btn-sm" href={p.url} target="_blank" rel="noopener noreferrer">{ollama?'Get Ollama':`Get a ${p.free?'free ':''}key`}<ExternalLink size={13}/></a>
    {p.configured&&<button type="button" className="icon-btn st-remove" disabled={!!busy} aria-label={`Remove the ${p.name} key`} title="Remove" onClick={remove}><Trash2 size={14}/></button>}
   </div>
  </form>}
  {msg&&<p className={`st-msg ${msg.ok?'ok':'fail'}`} role="status">{msg.text}</p>}
 </article>;
}
