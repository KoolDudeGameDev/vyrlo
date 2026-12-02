// All projects as a table under the new-project form. Columns have fixed widths so nothing shifts while one renders.
import {useState} from 'react';
import {Sparkles,X} from 'lucide-react';
import type {Job} from '../types';
import {formatTime} from '../logic.mjs';
import {CreatorAvatar,creatorName} from '../CreatorPhoto';
import {useAi,openAiSettings} from '../ui/ai';

const SOURCE:Record<string,string>={youtube:'YouTube',twitch:'Twitch',kick:'Kick',upload:'File'};
const working=(j:Job)=>['queued','running','exporting'].includes(j.status);
function state(j:Job):[string,string]{
 if(j.status==='queued')return ['Queued','muted'];if(working(j))return [`${j.stage} · ${Math.round(j.progress*100)}%`,'roll'];
 if(j.status==='failed')return ['Needs attention','fail'];if(j.status==='cancelled'||j.status==='interrupted')return ['Stopped','warn'];
 return ['Done','ok'];
}

export default function ProjectsTable({jobs,photoVersion,onOpen,onNew}:{jobs:Job[];photoVersion:Record<string,number>;onOpen:(j:Job)=>void;onNew:()=>void}){
 if(!jobs.length)return <p className="ph-empty">No projects yet. Start one with <button type="button" className="link-button" onClick={onNew}>New project</button>.</p>;
 return <section className="ph-projects" aria-labelledby="ph-projects-title">
  <h2 id="ph-projects-title">Projects <span className="num">{jobs.length}</span></h2>
  <table className="ph-table">
   <colgroup><col style={{width:'22%'}}/><col/><col style={{width:'10%'}}/><col style={{width:'8%'}}/><col style={{width:'7%'}}/><col style={{width:'14%'}}/><col style={{width:'10%'}}/></colgroup>
   <thead><tr><th scope="col">Creator</th><th scope="col">Video</th><th scope="col">Source</th><th scope="col" className="r">Length</th><th scope="col" className="r">Clips</th><th scope="col">State</th><th scope="col" className="r">Created</th></tr></thead>
   <tbody>{jobs.map(j=>{const [s,tone]=state(j);return <tr key={j.id} onClick={()=>onOpen(j)}>
    <td><button type="button" className="ph-open" onClick={e=>{e.stopPropagation();onOpen(j);}}><CreatorAvatar job={j} version={photoVersion[j.id]||0} status={working(j)?'processing':j.status==='failed'?'failed':''}/><span translate="no">{creatorName(j)}</span></button></td>
    <td className="ph-title" title={j.title||undefined}>{j.title||'Preparing…'}</td>
    <td>{SOURCE[j.source.type]||'File'}</td>
    <td className="r num">{j.metadata?formatTime(j.metadata.duration):'—'}</td>
    <td className="r num">{j.clips.length||'—'}</td>
    <td><span className={`ph-state ${tone}`}>{s}</span></td>
    <td className="r num">{new Date(j.createdAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</td>
   </tr>;})}</tbody>
  </table>
 </section>;
}

const PROMPTED='openclip-ai-prompted';
/** One time, when no AI key is set: what a key adds and where to put it. Dismissed for good. */
export function AiFirstRun(){
 const {loaded,ready}=useAi();const [hidden,setHidden]=useState(()=>{try{return !!localStorage.getItem(PROMPTED);}catch{return true;}});
 if(!loaded||ready||hidden)return null;
 const dismiss=()=>{try{localStorage.setItem(PROMPTED,'1');}catch{/* hidden for this visit */}setHidden(true);};
 return <div className="ph-ai" role="status"><Sparkles size={16}/><span><strong>Turn on AI titles, hooks and campaign rules.</strong> A free Gemini key takes a minute.</span><button type="button" className="btn btn-sm" onClick={()=>{dismiss();openAiSettings();}}>Add a key</button><button type="button" className="icon-btn" aria-label="Not now" onClick={dismiss}><X size={15}/></button></div>;
}
