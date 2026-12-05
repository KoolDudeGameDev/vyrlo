// All projects as a table under the new-project form. Columns have fixed widths so nothing shifts while one renders.
import {useState} from 'react';
import {Sparkles,X,Trash2,Clock,Loader2,CircleAlert,CircleStop,Check,MoreHorizontal,FolderOpen,Camera,RotateCcw,type LucideIcon} from 'lucide-react';
import type {Job} from '../types';
import {formatLength,stageLabel,failedStep} from '../logic.mjs';
import {CreatorAvatar,creatorName,sendCreatorPhoto,hasChannelPhoto} from '../CreatorPhoto';import Menu from '../ui/Menu';import {toast} from '../ui/Toast';
import {useAi,openAiSettings} from '../ui/ai';
import {confirmAction} from '../ui/Confirm';

const SOURCE:Record<string,string>={youtube:'YouTube',twitch:'Twitch',kick:'Kick',upload:'File'};
const working=(j:Job)=>['queued','running','exporting'].includes(j.status);
/** Words plus an icon, so a state is never colour alone. */
function state(j:Job):[string,string,LucideIcon]{
 if(j.status==='queued')return ['Queued','muted',Clock];if(working(j))return [`${stageLabel(j.stage)} · ${Math.round(j.progress*100)}%`,'roll',Loader2];
 if(j.status==='failed')return [failedStep(j),'fail',CircleAlert];if(j.status==='cancelled'||j.status==='interrupted')return ['Stopped','warn',CircleStop];
 return ['Done','ok',Check];
}

/** Why a project can't be deleted right now, or '' when it can. */
const cannotDelete=(j:Job)=>working(j)?'Stop processing before deleting this project':j.clips.some(c=>c.render)?'Wait for the clips that are updating':'';
/** The row's ⋯ menu: Open, Change creator photo (or back to the channel photo), Delete. */
function RowMenu({j,onOpen,onDelete,onPhoto,onError}:{j:Job;onOpen:(j:Job)=>void;onDelete:(j:Job)=>void;onPhoto:(j:Job)=>void;onError:(m:string)=>void}){
 const why=cannotDelete(j),name=j.title||creatorName(j);
 const photo=async(el:Element,init:RequestInit)=>{el.closest('details')?.removeAttribute('open');try{await sendCreatorPhoto(j.id,init);onPhoto(j);toast('Photo updated');}catch(err){onError((err as Error).message);}};
 return <Menu className="as-icon ph-more" label={<span className="sr-only">More for {name}</span>} icon={<MoreHorizontal size={16}/>} title="More">
  <button type="button" onClick={()=>onOpen(j)}><FolderOpen size={15}/>Open</button>
  <label className="ph-photo"><Camera size={15}/>Change creator photo…<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;const form=new FormData();form.append('photo',f);void photo(e.target,{method:'POST',body:form});}}/></label>
  {hasChannelPhoto(j)&&<button type="button" onClick={e=>void photo(e.currentTarget,{method:'DELETE'})}><RotateCcw size={15}/>Use channel photo</button>}
  <hr/>
  <button type="button" aria-disabled={!!why||undefined} data-keep={why?'':undefined} aria-describedby={why?`why-${j.id}`:undefined} onClick={async()=>{if(why)return;if(await confirmAction({title:`Delete “${name}”?`,body:'Its clips and files go too. This can’t be undone.',action:'Delete project',danger:true}))onDelete(j);}}><Trash2 size={15}/>Delete…</button>
  {why&&<small className="ph-why" id={`why-${j.id}`}>{why}</small>}
 </Menu>;
}
export default function ProjectsTable({jobs,photoVersion,onOpen,onNew,onDelete,onPhoto,onError}:{jobs:Job[];photoVersion:Record<string,number>;onOpen:(j:Job)=>void;onNew:()=>void;onDelete:(j:Job)=>void;onPhoto:(j:Job)=>void;onError:(m:string)=>void}){
 const [q,setQ]=useState(''),text=q.trim().toLowerCase(),shown=text?jobs.filter(j=>`${creatorName(j)} ${j.title||''}`.toLowerCase().includes(text)):jobs;
 if(!jobs.length)return <p className="ph-empty">No projects yet. Start one with <button type="button" className="link-button" onClick={onNew}>New project</button>.</p>;
 return <section className="ph-projects" aria-labelledby="ph-projects-title">
  <div className="ph-head"><h2 id="ph-projects-title">Projects <span className="num">{jobs.length}</span></h2>{jobs.length>6&&<input type="search" className="ph-search" aria-label="Search projects" placeholder="Search by creator or title" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQ('');}}/>}</div>
  <table className="ph-table">
   <colgroup><col style={{width:'24%'}}/><col/><col style={{width:'88px'}}/><col style={{width:'84px'}}/><col style={{width:'60px'}}/><col style={{width:'176px'}}/><col style={{width:'76px'}}/><col style={{width:'48px'}}/></colgroup>
   <thead><tr><th scope="col">Creator</th><th scope="col">Video</th><th scope="col">Source</th><th scope="col" className="r">Length</th><th scope="col" className="r">Clips</th><th scope="col">State</th><th scope="col" className="r">Created</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
   <tbody>{shown.map(j=>{const [s,tone,Icon]=state(j);return <tr key={j.id} onClick={()=>onOpen(j)}>
    <td><button type="button" className="ph-open" onClick={e=>{e.stopPropagation();onOpen(j);}}><CreatorAvatar job={j} version={photoVersion[j.id]||0} status={working(j)?'processing':j.status==='failed'?'failed':''}/><span translate="no">{creatorName(j)}</span></button></td>
    <td className="ph-title" title={j.title||undefined}>{j.title||'Preparing…'}</td>
    <td>{SOURCE[j.source.type]||'File'}</td>
    <td className="r num">{j.metadata?formatLength(j.metadata.duration):'—'}</td>
    <td className="r num">{j.clips.length||'—'}</td>
    <td><span className={`ph-state ${tone}`} title={tone==='fail'?j.message:undefined}><Icon size={14} aria-hidden="true" className={tone==='roll'?'spin':undefined}/><span className="num">{s}</span></span></td>
    <td className="r num">{new Date(j.createdAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</td>
    <td className="ph-actions" onClick={e=>e.stopPropagation()}><RowMenu j={j} onOpen={onOpen} onDelete={onDelete} onPhoto={onPhoto} onError={onError}/></td>
   </tr>;})}</tbody>
  </table>
  {!shown.length&&<p className="ph-empty">No projects match “{q.trim()}”. <button type="button" className="link-button" onClick={()=>setQ('')}>Clear search</button></p>}
 </section>;
}

const PROMPTED='openclip-ai-prompted';
/** When no AI key is set: what a key adds and where to put it. Not now hides it for 30 days; Settings always shows the AI state. */
export function AiFirstRun(){
 const {loaded,ready}=useAi();const [hidden,setHidden]=useState(()=>{try{const v=localStorage.getItem(PROMPTED);if(v==='1')return true;/* dismissed before the snooze existed */const at=Number(v||0);return at>0&&Date.now()-at<30*864e5;}catch{return true;}});
 if(!loaded||ready||hidden)return null;
 const dismiss=()=>{try{localStorage.setItem(PROMPTED,String(Date.now()));}catch{/* hidden for this visit */}setHidden(true);};
 return <div className="ph-ai" role="status"><Sparkles size={16}/><span><strong>Turn on AI titles, hooks and campaign rules.</strong> A free Gemini key takes a minute.</span><button type="button" className="btn btn-sm" onClick={()=>{dismiss();openAiSettings();}}>Add a key</button><button type="button" className="icon-btn" aria-label="Not now" onClick={dismiss}><X size={15}/></button></div>;
}
