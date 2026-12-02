// AI availability, shared by every screen: Settings → AI saves keys, and every AI feature shows whether it can run.
import {useSyncExternalStore} from 'react';

export type AiProvider={id:string;name:string;free:boolean;url:string;note:string;configured:boolean;source:'file'|'environment'|null;masked:string};
export type AiStatus={providers:AiProvider[];active:string|null};

const NAMES:Record<string,string>={gemini:'Gemini',groq:'Groq',ollama:'Ollama',claude:'Claude'};
let state:AiStatus|null=null;const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(l=>l());
/** Reloads the AI status from the server (after a key is saved or removed). */
export async function refreshAi(){try{const r=await fetch('/api/settings/ai');if(r.ok){state=await r.json();emit();}}catch{/* keep the last known status */}}
const subscribe=(l:()=>void)=>{listeners.add(l);if(!state&&listeners.size===1)refreshAi();return()=>{listeners.delete(l);};};

/** {status, ready, name}: ready when titles, hooks, labels and campaign rules can use an AI provider. */
export function useAi(){
 const status=useSyncExternalStore(subscribe,()=>state);
 const active=status?.active||null;
 return {status,ready:!!active,name:active?NAMES[active]||active:'',loaded:!!status};
}

/** Opens Settings → AI from anywhere in the app. */
export const openAiSettings=()=>window.dispatchEvent(new CustomEvent('vyrlo:navigate',{detail:'settings'}));

/** "AI on · Gemini" or "AI off · Add a free key", placed beside the feature that needs it. */
export function AiChip({need='ai'}:{need?:'ai'|'openai'|'claude'}){
 const {status,ready,name,loaded}=useAi();
 if(!loaded)return null;
 const picker=need!=='ai'?status?.providers.find(p=>p.id===need):null;
 const on=need==='ai'?ready:!!picker?.configured;
 if(on)return <span className="chip chip-on" title={need==='ai'?`Uses your ${name} key`:`Uses your ${picker?.name} key`}>AI on · {need==='ai'?name:picker?.name}</span>;
 return <span className="chip chip-off">AI off · <button type="button" onClick={openAiSettings}>{need==='ai'?'Add a free key':`Add a ${picker?.name||need} key`}</button></span>;
}

/** Title text for an AI-only control that is off: why it can't run and where to fix it. */
export const aiOffReason='Needs an AI key. Add a free Gemini or Groq key in Settings → AI.';
