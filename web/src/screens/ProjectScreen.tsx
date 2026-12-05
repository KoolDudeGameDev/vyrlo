// A project: header with the stepper, then clip list | slate and preview | inspector, and the whole-stream dock along
// the bottom (timeline, summary, countdown). Fills the window; panels scroll on their own.
import {useEffect,useRef,useState} from 'react';
import {Film,Check,Loader2,X,Download,Pencil,RotateCcw,CircleAlert,Upload,Sparkles,CalendarPlus,ListOrdered,Trash2,ScissorsLineDashed,Copy,Scissors,Play,Pause,Volume2,VolumeX,Maximize,MoreHorizontal,FileText,Captions,Image,Braces,ChevronUp,ChevronDown,Target,Waves,Clapperboard} from 'lucide-react';
import type {Job,Clip,Health} from '../types';
import {formatTime,formatLength,clock,readyClips,downloadableIds,CATEGORY_INFO} from '../logic.mjs';
import {exportUrl} from '../api';import {creatorName} from '../CreatorPhoto';
import StreamSummary from '../StreamSummary';import ReadyCheck from '../ReadyCheck';import CampaignCard from '../Campaign';
import {ClipAgain,MoreStatus} from '../ClipAgain';import StreamTimeline,{SwapButton} from '../StreamTimeline';
import {AiChip} from '../ui/ai';import {ApplyStyle} from '../SavedStyles';
import {confirmAction} from '../ui/Confirm';import Menu from '../ui/Menu';import {toast} from '../ui/Toast';

type PostTarget=Clip|{id:string;title:string;settings:Record<string,unknown>};
type Props={focusId?:string|null;job:Job;health:Health|null;jobBusy:boolean;notice:string;queueing:boolean;batchTemplate:string;compilationTitle:string;
 action:(path:string,body?:unknown)=>Promise<void>;keep:(c:Clip)=>void;refresh:()=>Promise<unknown>;onEdit:(c:Clip)=>void;onOpenClip:(id:string)=>void;
 patchClip:(c:Clip,patch:{title?:string;settings?:Record<string,unknown>})=>Promise<void>;
 onPost:(c:PostTarget)=>void;onCut:()=>void;onCalendar:()=>void;onError:(m:string)=>void;addAllToCalendar:(c:Clip[])=>void;
 setBatchTemplate:(v:string)=>void;setCompilationTitle:(v:string)=>void};

const SOURCE:Record<string,string>={youtube:'YouTube',twitch:'Twitch',kick:'Kick'};
const STATIONS=['Link','Clips','Fix','Download','Post'] as const;
const TONE_ICON:Record<string,React.ReactNode>={ok:<Check size={12} strokeWidth={3}/>,roll:<Loader2 size={12} className="spin"/>,fail:<CircleAlert size={12}/>,warn:<i className="pj-dot"/>,muted:null};
type Dock='timeline'|'summary'|'countdown';
const DOCK_KEY='vyrlo-dock';
const pad=(n:number)=>String(n).padStart(2,'0');
/** Source timecode to the second, for the slate; the player shows tenths. */
const secs=(t:number)=>clock(Math.round(t)).replace(/\.\d$/,'');
const typing=(el:EventTarget|null)=>{const e=el as HTMLElement|null;return !!e&&(['INPUT','TEXTAREA','SELECT'].includes(e.tagName)||e.isContentEditable);};
/** The facecam note in plain words: clippers don't run commands. */
const facecamNote=(framing:string)=>/Vyrlo installer|Visual C\+\+/i.test(framing)?framing+'.':`${framing.replace(/ · center crop( for now)?$/,'')}. This clip used a centre crop instead of the facecam split.`;

/** Where the project is in Link · Clips · Fix · Download · Post. */
function station(job:Job,jobBusy:boolean){
 if(jobBusy)return ['import','probe','audio'].includes(job.stage)?0:1;
 if(!job.clips.length)return 1;
 const kept=job.clips.filter(c=>c.kept),ready=readyClips(job);
 return kept.length&&ready.length>=kept.length?3:2;
}

/** A clip's state in one word, with the class that colours it (and picks its icon). */
function clipState(job:Job,c:Clip,jobBusy:boolean):[string,string]{
 const out=job.exports.find(e=>e.clipId===c.id);
 if(c.render)return [c.render.state==='rendering'?`Updating ${Math.round((c.render.progress||0)*100)}%`:'Waiting','roll'];
 if(c.exportError)return ['Failed','fail'];
 if(c.dirty)return ['Needs update','warn'];
 if(out)return ['Rendered','ok'];
 return [jobBusy?'Editing…':'Not edited','muted'];
}

export default function ProjectScreen(p:Props){
 const {job,health,jobBusy}=p;
 const [selectedId,setSelectedId]=useState<string|null>(job.clips.some(c=>c.id===p.focusId)?p.focusId!:job.clips[0]?.id||null),[tab,setTab]=useState<'details'|'template'|'checks'>('details');
 // The whole-stream dock: closed (a strip) or open on one tab, remembered between projects.
 const [dock,setDockState]=useState<Dock|null>(()=>{try{const v=localStorage.getItem(DOCK_KEY);return v==='timeline'||v==='summary'||v==='countdown'?v:null;}catch{return null;}});
 const setDock=(d:Dock|null)=>{setDockState(d);try{if(d)localStorage.setItem(DOCK_KEY,d);else localStorage.removeItem(DOCK_KEY);}catch{/* remembering is optional */}};
 const clip=job.clips.find(c=>c.id===selectedId)||job.clips[0]||null;
 useEffect(()=>{if(!job.clips.some(c=>c.id===selectedId))setSelectedId(job.clips[0]?.id||null);},[job.id,job.clips.map(c=>c.id).join()]);
 // A clip whose video changed while the clipper looked elsewhere stays lit until it is selected.
 const seen=useRef<Record<string,string>>({}),[lit,setLit]=useState<Set<string>>(new Set());
 useEffect(()=>{const next=new Set(lit);let changed=false;for(const c of job.clips){const at=job.exports.find(e=>e.clipId===c.id)?.createdAt||'';
  if(!(c.id in seen.current)){seen.current[c.id]=at;continue;}
  if(at&&at!==seen.current[c.id]){seen.current[c.id]=at;if(c.id!==clip?.id){next.add(c.id);changed=true;}}}
  if(changed)setLit(next);},[job.exports]);
 const pick=(c:Clip)=>{setSelectedId(c.id);if(lit.has(c.id)){const n=new Set(lit);n.delete(c.id);setLit(n);}};
 const kept=job.clips.filter(c=>c.kept),downloads=downloadableIds(job),ready=readyClips(job),current=station(job,jobBusy);
 const source=SOURCE[job.source.type],ai=job.aiTitles,showDock=job.clips.length>0||(!jobBusy&&job.status==='complete');
 // Keys for a many-clips-a-day tool: ↑/↓ change clip, D downloads it, E edits it (Space plays, in the player).
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(typing(e.target)||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;const at=clip?job.clips.indexOf(clip):-1;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const next=job.clips[at+(e.key==='ArrowDown'?1:-1)];if(next){e.preventDefault();pick(next);document.querySelector(`[data-clip="${next.id}"]`)?.scrollIntoView({block:'nearest'});}}
  else if(e.key==='d'&&clip&&!clip.dirty&&job.exports.some(x=>x.clipId===clip.id))window.location.href=exportUrl(job,clip)+'&download=1';
  else if(e.key==='e'&&clip&&!jobBusy)p.onEdit(clip);};
  addEventListener('keydown',key);return()=>removeEventListener('keydown',key);});

 return <section className={`pj ${dock?'dock-open':''}`}>
  <header className="pj-head">
   <div className="pj-title">
    <h1 translate="no"><span className="pj-creator">{creatorName(job)}</span> · {job.title||'Preparing your video'}</h1>
    <div className="pj-facts-row"><p className="pj-facts">{source?`${source} ${job.source.kind==='clip'?'clip':'import'}`:'Local video'}{job.remote?.live&&` · live, first ${formatTime(job.remote.duration)}`}{job.metadata&&` · ${formatLength(job.metadata.duration)}`}{job.source.section&&` · section ${formatTime(job.source.section.start)}–${formatTime(job.source.section.end)}`} · {job.options.rawClip?'Raw clips · no transcription':job.transcriptSummary?`${job.transcriptSummary.wordCount.toLocaleString()} words · ${job.transcriptSummary.language.toUpperCase()}`:'Stays on this computer'}{job.clips.length>0&&` · ${job.clips.length} ${job.clips.length===1?'clip':'clips'}`}{!!job.people?.length&&` · ${job.people.join(', ')}`}</p>{job.campaign&&<Menu className="pj-campaign" label={job.campaign.status==='done'&&job.campaign.rules?`Campaign: ${job.campaign.rules.name}`:'Campaign not used'} icon={job.campaign.status==='done'?<Target size={13}/>:<CircleAlert size={13}/>}><CampaignCard campaign={job.campaign}/></Menu>}</div>
   </div>
   <ol className="vy-steps" aria-label="Progress">{STATIONS.map((s,i)=><li key={s} aria-current={i===current?'step':undefined} className={i<current?'done':''}>{i<current?<Check size={13} strokeWidth={3}/>:<span className="dot" aria-hidden="true"/>}<span className="step-label">{s}</span>{i<current&&<span className="sr-only"> (done)</span>}</li>)}</ol>
   <button className="btn" disabled={!job.sourceUrl||!job.metadata} title={!job.sourceUrl||!job.metadata?'Available once the video has downloaded':'Cut any parts of this video into one MP4'} onClick={p.onCut}><ScissorsLineDashed size={15}/>Cut video</button>
  </header>

  {jobBusy&&<section className="pj-processing" role="status"><Loader2 size={16} className="spin"/><strong>{job.message}</strong><span className="num">{Math.round(job.progress*100)}%</span><span className="pj-bar"><i style={{width:Math.max(1,job.progress*100)+'%'}}/></span><button className="btn-text" onClick={()=>p.action(`/api/jobs/${job.id}/cancel`)}>Cancel</button></section>}
  {['failed','cancelled','interrupted'].includes(job.status)&&<section className="pj-alert"><CircleAlert size={18}/><div><strong>{job.status==='failed'?'This project needs attention':'Processing stopped'}</strong><p>{job.message}</p></div><button className="btn" onClick={()=>p.action(`/api/jobs/${job.id}/retry`)}><RotateCcw size={15}/>Retry</button></section>}
  {p.notice&&<p className="pj-notice" role="status"><Check size={15}/>{p.notice}<button className="btn-text" onClick={p.onCalendar}>Open calendar</button></p>}
  {!jobBusy&&!p.notice&&ready.length>0&&<section className="pj-ready" role="status"><Sparkles size={15}/><span><strong>{ready.length} {ready.length===1?'clip is':'clips are'} ready to post.</strong> Add them to the calendar as private drafts, or post one at a time.</span><button className="btn btn-sm" disabled={p.queueing} onClick={()=>p.addAllToCalendar(ready)}>{p.queueing?<Loader2 className="spin" size={14}/>:<CalendarPlus size={14}/>}Add all to calendar</button></section>}
  <MoreStatus job={job} onStop={()=>p.action(`/api/jobs/${job.id}/more/cancel`,{})}/>

  {!job.clips.length?<div className="pj-empty"><Film size={36}/><h2>{jobBusy?'Looking for moments worth keeping':'No clips yet'}</h2><p>{jobBusy?'Vyrlo keeps working if you switch screens.':'Retry the project, or import a longer video with speech.'}</p></div>:
  <div className="pj-body">
   <aside className="pj-list" aria-label="Clips">
    <div className="pj-list-head">
     <span className="label">Clips <span className="num">{job.clips.length}</span></span>
     <ClipAgain job={job} disabled={jobBusy} onStart={count=>p.action(`/api/jobs/${job.id}/more`,{count})} onStop={()=>p.action(`/api/jobs/${job.id}/more/cancel`,{})}/>
    </div>
    <ol className="pj-rows">{job.clips.map((c,i)=>{const [state,tone]=clipState(job,c,jobBusy),out=job.exports.find(e=>e.clipId===c.id),cat=c.category&&CATEGORY_INFO[c.category];
     return <li key={c.id} data-clip={c.id} className={`pj-row ${c.id===clip?.id?'on':''} ${!c.kept?'dropped':''} ${lit.has(c.id)?'lit':''}`}>
      <button type="button" className="pj-row-main" onClick={()=>pick(c)} aria-current={c.id===clip?.id?'true':undefined}>
       <span className="pj-no num">{pad(i+1)}</span>
       <span className="pj-thumb">{out?.sidecars?.includes('jpg')?<img src={exportUrl(job,c)+'&type=jpg'} alt="" loading="lazy"/>:<Film size={16}/>}</span>
       <span className="pj-row-text"><strong title={c.title}>{c.title}</strong>
        <small><span className="num">{out?formatTime(out.duration):formatTime(c.end-c.start)}</span>{cat&&<span className="pj-cat">{cat.label}</span>}{c.addedBy==='more'&&<span>New</span>}<span className={`pj-state ${tone}`}>{lit.has(c.id)?<i className="pj-dot" aria-hidden="true"/>:TONE_ICON[tone]}{state}{lit.has(c.id)&&<span className="sr-only"> · changed</span>}</span></small></span>
      </button>
      <label className="pj-keep" title={c.kept?'Kept: included in exports and downloads':'Dropped: left out of exports'}><input type="checkbox" checked={c.kept} disabled={jobBusy} onChange={()=>p.keep(c)} aria-label={`Keep clip ${i+1}`}/></label>
     </li>;})}</ol>
    <div className="pj-list-foot">
     {job.clips.some(c=>!c.kept)&&<button type="button" className="btn-text btn-sm" disabled={jobBusy} title="Deletes every clip that is not kept" onClick={async()=>{const off=job.clips.filter(c=>!c.kept);if(await confirmAction({title:`Delete ${off.length} dropped clip${off.length===1?'':'s'}?`,body:`${off.length===1?'Its video goes':'Their videos go'} too. Kept clips stay.`,action:'Delete',danger:true}))p.action(`/api/jobs/${job.id}/clips/delete`,{clipIds:off.map(c=>c.id)});}}><Trash2 size={14}/>Delete dropped ({job.clips.filter(c=>!c.kept).length})</button>}
     <button className="btn btn-sm" disabled={jobBusy||!downloads.length} title={jobBusy?'Available when processing finishes':!downloads.length?'Render a kept clip first':undefined} onClick={()=>{window.location.href=`/api/jobs/${job.id}/download?clips=${downloads.join(',')}`;}}><Download size={14}/>Download all ({downloads.length})</button>
    </div>
   </aside>

   {clip&&<ClipStage {...p} clip={clip} index={job.clips.indexOf(clip)}/>}

   {clip&&<aside className="pj-inspector" aria-label="Clip details">
    <div className="tabs" role="tablist">{(['details','template','checks'] as const).map(t=><button key={t} type="button" role="tab" aria-selected={tab===t} onClick={()=>setTab(t)}>{t==='details'?'Hook & title':t==='template'?'Template':'Checks'}</button>)}</div>
    {tab==='details'&&<div className="pj-panel">
     <HookAndTitle key={`${clip.id}|${clip.title}|${hookOf(clip)}`} clip={clip} busy={jobBusy} onSave={patch=>p.patchClip(clip,patch)}/>
     <Field label="YouTube title & hashtags" aside={<AiChip/>}>
      {clip.metadata?.title?<p className="pj-value">{clip.metadata.title}</p>:<p className="pj-hint">Written when the clip is posted.</p>}
      {!job.options.rawClip&&<button className="btn btn-sm" disabled={jobBusy} title="Rebuilds titles, hooks and YouTube details from the transcript (AI when a key is set, local otherwise)" onClick={()=>p.action(`/api/jobs/${job.id}/context`)}><Sparkles size={14}/>Rewrite titles</button>}
      {ai?.status==='done'&&<p className="pj-hint">Titles and hooks written by {ai.provider||'AI'}{ai.model?` · ${ai.model}`:''}. Check names and facts before posting.</p>}
      {ai?.status==='failed'&&<p className="pj-hint">AI titles didn’t work this time ({ai.error||'unknown error'}), so these are local titles.</p>}
      {job.aiMoments&&job.aiMoments.status!=='skipped'&&<p className="pj-hint">{job.aiMoments.status==='done'?`${job.aiMoments.provider||'AI'} picked these clips from ${job.aiMoments.pool} candidate moments.`:`AI moment picking didn’t work this time (${job.aiMoments.error||'unknown error'}), so these are the local picks.`}</p>}
     </Field>
     {(clip.reasons||[]).find(r=>!/^Heuristic suggestion/.test(r))&&<Field label="Why this moment"><p className="pj-hint">{(clip.reasons||[]).find(r=>!/^Heuristic suggestion/.test(r))}</p></Field>}
     <Field label="Edit"><div className="pj-edit-row"><button className="btn" disabled={jobBusy} onClick={()=>p.onEdit(clip)}><Pencil size={14}/>Trim, captions & effects</button></div></Field>
    </div>}
    {tab==='template'&&<div className="pj-panel">
     <Field label="This clip"><p className="pj-value">{health?.templates.find(t=>t.id===clip.settings?.editTemplate)?.name||'Custom edit'}</p></Field>
     <Field label="Apply a template">
      <select aria-label="Template" value={p.batchTemplate} onChange={e=>p.setBatchTemplate(e.target.value)}>{health?.templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>
      <div className="pj-edit-row"><button className="btn btn-sm" disabled={jobBusy} onClick={()=>p.action(`/api/jobs/${job.id}/templates`,{templateId:p.batchTemplate,clipIds:[clip.id]})}>This clip</button><button className="btn btn-sm" disabled={jobBusy||!kept.length} onClick={()=>p.action(`/api/jobs/${job.id}/templates`,{templateId:p.batchTemplate,clipIds:kept.map(c=>c.id)})}>All kept ({kept.length})</button></div>
     </Field>
     <Field label="Apply a saved style"><ApplyStyle disabled={jobBusy} keptCount={kept.length} look={{...job.options,...clip.settings,style:clip.settings.style??job.options.style}} onError={p.onError} onApply={(styleId,all)=>p.action(`/api/jobs/${job.id}/styles/apply`,{styleId,clipIds:all?kept.map(c=>c.id):[clip.id]})}/></Field>
     <Field label="Videos"><button className="btn btn-sm" disabled={jobBusy||!kept.length} onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:kept.map(c=>c.id)})}><RotateCcw size={14}/>Re-render all kept ({kept.length})</button></Field>
    </div>}
    {tab==='checks'&&<div className="pj-panel">{(()=>{const out=job.exports.find(e=>e.clipId===clip.id);return out&&!clip.dirty&&String(clip.settings.framing||job.options.framing)==='stack'&&out.framing&&!/^(Facecam on top|Glow card facecam)/.test(out.framing)?<p className="pj-hint pj-note"><CircleAlert size={13}/>{facecamNote(out.framing)}</p>:null;})()}<ReadyCheck clip={clip} job={job}/></div>}
   </aside>}
  </div>}

  {showDock&&<section className="pj-dock" aria-label="Whole stream">
   <div className="pj-dock-bar">
    <span className="label"><Waves size={14}/>Whole stream</span>
    <div className="pj-dock-tabs" role="tablist" aria-label="Whole-stream tools">{([['timeline','Timeline',Waves],['summary','Summary',Clapperboard],['countdown','Countdown',ListOrdered]] as const).map(([id,label,Icon])=><button key={id} type="button" role="tab" aria-selected={dock===id} disabled={id==='timeline'&&(jobBusy||job.status!=='complete')} title={id==='timeline'&&(jobBusy||job.status!=='complete')?'Available when processing finishes':undefined} onClick={()=>setDock(dock===id?null:id)}><Icon size={14}/>{label}</button>)}</div>
    <button type="button" className="icon-btn" aria-label={dock?'Close the whole-stream tools':'Open the whole-stream tools'} aria-expanded={!!dock} onClick={()=>setDock(dock?null:(jobBusy||job.status!=='complete'?'summary':'timeline'))}>{dock?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button>
   </div>
   {dock&&<div className="pj-dock-body" role="tabpanel">
    {dock==='timeline'&&(!jobBusy&&job.status==='complete'?<StreamTimeline job={job} onAdded={()=>{p.refresh().catch(()=>{});}} onOpenClip={(c:Clip|string)=>p.onOpenClip(typeof c==='string'?c:c.id)}/>:<p className="pj-hint">The timeline opens when processing finishes.</p>)}
    {dock==='summary'&&(job.options.rawClip?<p className="pj-hint">Raw projects have no transcript to build a summary from. Use the <button type="button" className="btn-text" onClick={p.onCut}>Video cutter</button> to join parts into one video.</p>:
     <StreamSummary key={job.id} job={job} busy={jobBusy} onBuild={(format,targetSeconds)=>p.action(`/api/jobs/${job.id}/summary`,{format,targetSeconds})} onPost={()=>p.onPost({id:'stream-summary',title:job.summary?.metadata.title||'Stream summary',settings:{}})}/>)}
    {dock==='countdown'&&<div className="pj-countdown"><div><h3><ListOrdered size={16}/>Top-{Math.min(5,Math.max(2,kept.length))} countdown</h3><p className="pj-hint">Ranks 2–5 kept clips into one video, last place first.{kept.length<2||kept.length>5?` Keep 2–5 clips to build it (now ${kept.length}).`:''}</p></div>
     <input aria-label="Countdown title" maxLength={80} value={p.compilationTitle} placeholder="Countdown title" onChange={e=>p.setCompilationTitle(e.target.value)}/>
     <button className="btn" disabled={jobBusy||kept.length<2||kept.length>5} onClick={()=>p.action(`/api/jobs/${job.id}/compilation`,{clipIds:kept.map(c=>c.id),title:p.compilationTitle||job.title?.slice(0,80)||'Selected moments'})}><ListOrdered size={15}/>Build countdown</button>
     {job.compilation&&<a className="btn" href={`/api/jobs/${job.id}/compilation`}><Download size={15}/>Download countdown</a>}</div>}
   </div>}
  </section>}
 </section>;
}

function Field({label,aside,children}:React.PropsWithChildren<{label:string;aside?:React.ReactNode}>){return <div className="pj-field"><div className="field-head"><span className="label">{label}</span>{aside}</div>{children}</div>;}

/** The selected clip: its slate, the video, and what to do with it. Download is the one primary; the rest is in "⋯". */
function ClipStage(p:Props&{clip:Clip;index:number}){
 const {job,clip:c,jobBusy}=p,out=job.exports.find(e=>e.clipId===c.id),ok=!!out&&!c.dirty;
 const template=p.health?.templates.find(t=>t.id===c.settings?.editTemplate)?.name||'Custom';
 async function remove(){if(await confirmAction({title:`Delete clip ${pad(p.index+1)}?`,body:`Its video goes too, and Clip again won’t bring this moment back.${c.render?' Its update stops first.':''}`,action:'Delete clip',danger:true}))p.action(`/api/jobs/${job.id}/clips/delete`,{clipIds:[c.id]});}
 return <section className="pj-stage" aria-label={`Clip ${p.index+1}`}>
  <p className="pj-slate" translate="no"><span className="num">Clip {pad(p.index+1)}</span><span className="pj-slate-tpl" title={template}>{template}</span><span className="num" title="In and out on the stream">{secs(c.start)}–{secs(c.end)}</span><span className="num" title="Length of the video">{formatTime(out?.duration??c.end-c.start)}</span></p>
  {out?<ClipPlayer key={out.createdAt} wide={String(c.settings?.outputFormat||job.options.outputFormat)==='video'} label={`Preview ${c.title}`} src={exportUrl(job,c)} poster={out.sidecars?.includes('jpg')?exportUrl(job,c)+'&type=jpg':undefined}/>:
   <div className={`pj-player ${String(c.settings?.outputFormat||job.options.outputFormat)==='video'?'wide':''}`}><div className={`pj-pending ${c.exportError?'failed':''}`}>{c.exportError?<><CircleAlert size={26}/><strong>This edit didn’t render</strong><small>{c.exportError}</small><button className="btn" disabled={jobBusy} onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:[c.id]})}><RotateCcw size={14}/>Render again</button></>:jobBusy?<><Loader2 className="spin" size={26}/><strong>Editing this clip…</strong></>:<><Film size={26}/><strong>Not edited yet</strong><button className="btn" onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:[c.id]})}><Scissors size={14}/>Edit now</button></>}</div></div>}
  {c.render&&<div className="pj-rendering" role="status"><Loader2 className="spin" size={16}/><strong>{c.render.state==='rendering'?`Updating · ${Math.round((c.render.progress||0)*100)}%`:'Waiting to update'}</strong><span className="pj-bar"><i style={{width:`${Math.round((c.render.progress||0)*100)}%`}}/></span><button type="button" className="btn-text btn-sm" onClick={()=>p.action(`/api/jobs/${job.id}/clips/${c.id}/render/cancel`,{})}><X size={13}/>Stop</button></div>}
  <div className="pj-actions">
   {c.dirty&&!c.render?<button className="btn-primary" disabled={jobBusy} onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:[c.id]})}><RotateCcw size={15}/>Update video</button>:
    <a className="btn-primary" aria-disabled={!ok} href={ok?exportUrl(job,c)+'&download=1':undefined} title={ok?'Download this clip (D)':c.render?'Wait for the update to finish':'Render the clip first'}><Download size={15}/>Download MP4</a>}
   <button className="btn" disabled={!ok} title={ok?'Post to YouTube or TikTok, or add it to the calendar':'Render the clip first'} onClick={()=>p.onPost(c)}><Upload size={15}/>Post…</button>
   <button className="btn" disabled={jobBusy} title={jobBusy?'Available when processing finishes':'Trim, captions and effects (E)'} onClick={()=>p.onEdit(c)}><Pencil size={15}/>Edit clip</button>
   <Menu up className="pj-more-menu" label={<span className="sr-only">More for this clip</span>} icon={<MoreHorizontal size={17}/>} title="More for this clip">
    <span className="pj-swap"><SwapButton job={job} clip={c} onSwapped={()=>{p.refresh().catch(()=>{});}}/></span>
    {ok&&<><hr/><a href={exportUrl(job,c)+'&type=srt&download=1'}><Captions size={14}/>Captions .srt</a><a href={exportUrl(job,c)+'&type=txt&download=1'}><FileText size={14}/>Title .txt</a>{out.sidecars?.includes('json')&&<a href={exportUrl(job,c)+'&type=json&download=1'}><Braces size={14}/>Metadata .json</a>}{out.sidecars?.includes('jpg')&&<a href={exportUrl(job,c)+'&type=jpg&download=1'}><Image size={14}/>Thumbnail</a>}<button type="button" onClick={()=>navigator.clipboard.writeText(c.title).then(()=>toast('Title copied')).catch(()=>p.onError('Copy failed. Select the clip title to copy it.'))}><Copy size={14}/>Copy title</button></>}
    <hr/><button type="button" className="danger" disabled={jobBusy} onClick={remove}><Trash2 size={14}/>Delete clip</button>
   </Menu>
  </div>
 </section>;
}

/** The clip's video with Vyrlo's own transport: elapsed time, the bar from 0 to the clip's length. In and out on the stream are on the slate. */
function ClipPlayer({src,poster,label,wide}:{src:string;poster?:string;label:string;wide:boolean}){
 const v=useRef<HTMLVideoElement>(null),[t,setT]=useState(0),[d,setD]=useState(0),[playing,setPlaying]=useState(false),[muted,setMuted]=useState(false);
 const toggle=()=>{const el=v.current;if(!el)return;if(el.paused)el.play().catch(()=>{});else el.pause();};
 return <div className={`pj-preview ${wide?'wide':''}`} onKeyDown={e=>{if(e.key===' '&&!typing(e.target)){e.preventDefault();toggle();}}}>
  <div className={`pj-player ${wide?'wide':''}`}><video ref={v} aria-label={label} src={src} poster={poster} playsInline preload="metadata" muted={muted} onClick={toggle} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={e=>setT(e.currentTarget.currentTime)} onLoadedMetadata={e=>setD(e.currentTarget.duration)}/></div>
  <div className="pj-transport">
   <button type="button" className="icon-btn" aria-label={playing?'Pause':'Play'} title={playing?'Pause (Space)':'Play (Space)'} onClick={toggle}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>
   <span className="tc num pj-playhead" title="Time in the clip">{formatTime(Math.min(t,d||t))}</span>
   <input type="range" className="scrub" style={{'--p':d?Math.min(1,t/d):0} as React.CSSProperties} aria-label="Position in the clip" min={0} max={d||1} step={0.04} value={Math.min(t,d||0)} onChange={e=>{const el=v.current;if(el){el.currentTime=e.target.valueAsNumber;setT(e.target.valueAsNumber);}}}/>
   <span className="tc num" title="Length of the clip">{formatTime(d)}</span>
   <button type="button" className="icon-btn" aria-label={muted?'Unmute':'Mute'} onClick={()=>setMuted(m=>!m)}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button>
   <button type="button" className="icon-btn" aria-label="Full screen" title="Full screen" onClick={()=>v.current?.requestFullscreen?.().catch(()=>{})}><Maximize size={15}/></button>
  </div>
 </div>;
}

/** The hook text the clip's settings hold, as render.mjs reads it (blank renders the title; none when switched off). */
const hookOf=(c:Clip)=>c.settings?.hookEnabled===false?'':String(c.settings?.hookText??'');

/** The on-screen hook and the clip title, edited in place. Saving marks the video for an update. */
function HookAndTitle({clip,busy,onSave}:{clip:Clip;busy:boolean;onSave:(patch:{title?:string;settings?:Record<string,unknown>})=>Promise<void>}){
 const savedHook=hookOf(clip),[hook,setHook]=useState(savedHook),[title,setTitle]=useState(clip.title),[saving,setSaving]=useState(false);
 const changed=hook!==savedHook||title.trim()!==clip.title;
 async function save(e:React.FormEvent){e.preventDefault();if(!changed)return;setSaving(true);try{await onSave({...(title.trim()!==clip.title?{title:title.trim()}:{}),...(hook!==savedHook?{settings:hook.trim()?{hookText:hook,hookEnabled:true}:{hookText:''}}:{})});}finally{setSaving(false);}}
 return <form className="pj-hook" onSubmit={save}>
  <label className="pj-field"><span className="field-head"><span className="label">On-screen hook</span><span className="num muted">{hook.length} / 80</span></span>
   <textarea rows={2} maxLength={80} value={hook} disabled={busy} placeholder={clip.settings?.hookEnabled===false?'No hook on this clip. Type one to add it':'Blank uses the clip title'} onChange={e=>setHook(e.target.value)}/></label>
  <label className="pj-field"><span className="field-head"><span className="label">Clip title</span><span className="num muted">{title.length} / 100</span></span>
   <input maxLength={100} value={title} disabled={busy} placeholder="What happens in this clip" onChange={e=>setTitle(e.target.value)}/></label>
  {changed&&<div className="pj-edit-row"><button className="btn btn-sm" disabled={busy||saving||!title.trim()}>{saving?<Loader2 className="spin" size={14}/>:<Check size={14}/>}Save</button><button type="button" className="btn-text btn-sm" onClick={()=>{setHook(savedHook);setTitle(clip.title);}}>Reset</button></div>}
 </form>;
}
