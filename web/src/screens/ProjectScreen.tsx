// A project: header with the flow stations, then clip list | slate and preview | inspector. Below the fold: the
// whole-stream timeline and the longer videos made from this stream.
import {useEffect,useMemo,useRef,useState} from 'react';
import {Film,Check,Loader2,X,Download,Pencil,RotateCcw,CircleAlert,Upload,Sparkles,CalendarPlus,ListOrdered,Trash2,ScissorsLineDashed,Copy,Scissors,Play,Pause,Volume2,VolumeX,Maximize} from 'lucide-react';
import type {Job,Clip,Health} from '../types';
import {formatTime,clock,readyClips,downloadableIds,CATEGORY_INFO,playSegments,toSource,outputLength} from '../logic.mjs';
import {exportUrl} from '../api';import {creatorName} from '../CreatorPhoto';
import StreamSummary from '../StreamSummary';import ReadyCheck from '../ReadyCheck';import CampaignCard from '../Campaign';
import {ClipAgain,MoreStatus} from '../ClipAgain';import StreamTimeline,{SwapButton} from '../StreamTimeline';
import {AiChip} from '../ui/ai';

type PostTarget=Clip|{id:string;title:string;settings:Record<string,unknown>};
type Props={job:Job;health:Health|null;jobBusy:boolean;notice:string;queueing:boolean;batchTemplate:string;compilationTitle:string;
 action:(path:string,body?:unknown)=>Promise<void>;keep:(c:Clip)=>void;refresh:()=>Promise<unknown>;onEdit:(c:Clip)=>void;onOpenClip:(id:string)=>void;
 patchClip:(c:Clip,patch:{title?:string;settings?:Record<string,unknown>})=>Promise<void>;
 onPost:(c:PostTarget)=>void;onCut:()=>void;onCalendar:()=>void;onError:(m:string)=>void;addAllToCalendar:(c:Clip[])=>void;
 setBatchTemplate:(v:string)=>void;setCompilationTitle:(v:string)=>void};

const SOURCE:Record<string,string>={youtube:'YouTube',twitch:'Twitch',kick:'Kick'};
const STATIONS=['Link','Clips','Fix','Download','Post'] as const;
const pad=(n:number)=>String(n).padStart(2,'0');
/** Source timecode to the second, for the slate; the player shows tenths. */
const secs=(t:number)=>clock(Math.round(t)).replace(/\.\d$/,'');
const typing=(el:EventTarget|null)=>{const e=el as HTMLElement|null;return !!e&&(['INPUT','TEXTAREA','SELECT'].includes(e.tagName)||e.isContentEditable);};
/** The facecam note in plain words: clippers don't run commands. */
const facecamNote=(framing:string)=>/setup:faces|not installed/i.test(framing)?'Face tools aren’t installed on this PC, so this clip used a centre crop instead of the facecam split. Run the Vyrlo installer again to add them, then render the clip again.':`${framing.replace(/ · center crop( for now)?$/,'')}. This clip used a centre crop instead of the facecam split.`;

/** Where the project is in Link · Clips · Fix · Download · Post. */
function station(job:Job,jobBusy:boolean){
 if(jobBusy)return ['import','probe','audio'].includes(job.stage)?0:1;
 if(!job.clips.length)return 1;
 const kept=job.clips.filter(c=>c.kept),ready=readyClips(job);
 return kept.length&&ready.length>=kept.length?3:2;
}

/** A clip's state in one word, with the class that colours it. */
function clipState(job:Job,c:Clip,jobBusy:boolean):[string,string]{
 const out=job.exports.find(e=>e.clipId===c.id);
 if(c.render)return [c.render.state==='rendering'?`Rendering ${Math.round((c.render.progress||0)*100)}%`:'Queued','roll'];
 if(c.exportError)return ['Failed','fail'];
 if(c.dirty)return ['Needs update','warn'];
 if(out)return ['Rendered','ok'];
 return [jobBusy?'Editing…':'Not edited','muted'];
}

export default function ProjectScreen(p:Props){
 const {job,health,jobBusy}=p;
 const [selectedId,setSelectedId]=useState<string|null>(job.clips[0]?.id||null),[confirmClip,setConfirmClip]=useState<string|null>(null),[tab,setTab]=useState<'details'|'template'|'checks'>('details');
 const [snap,setSnap]=useState(false);
 const clip=job.clips.find(c=>c.id===selectedId)||job.clips[0]||null;
 useEffect(()=>{if(!job.clips.some(c=>c.id===selectedId))setSelectedId(job.clips[0]?.id||null);},[job.id,job.clips.map(c=>c.id).join()]);
 // A clip whose video changed while the clipper looked elsewhere stays lit until it is selected.
 const seen=useRef<Record<string,string>>({}),[lit,setLit]=useState<Set<string>>(new Set());
 useEffect(()=>{const next=new Set(lit);let changed=false;for(const c of job.clips){const at=job.exports.find(e=>e.clipId===c.id)?.createdAt||'';
  if(!(c.id in seen.current)){seen.current[c.id]=at;continue;}
  if(at&&at!==seen.current[c.id]){seen.current[c.id]=at;if(c.id===clip?.id){setSnap(true);setTimeout(()=>setSnap(false),520);}else{next.add(c.id);changed=true;}}}
  if(changed)setLit(next);},[job.exports]);
 const pick=(c:Clip)=>{setSelectedId(c.id);setConfirmClip(null);if(lit.has(c.id)){const n=new Set(lit);n.delete(c.id);setLit(n);}};
 const kept=job.clips.filter(c=>c.kept),downloads=downloadableIds(job),ready=readyClips(job),current=station(job,jobBusy);
 const source=SOURCE[job.source.type],ai=job.aiTitles;
 // Keys for a many-clips-a-day tool: ↑/↓ change clip, D downloads it, E edits it (Space plays, in the player).
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(typing(e.target)||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return;const at=clip?job.clips.indexOf(clip):-1;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){const next=job.clips[at+(e.key==='ArrowDown'?1:-1)];if(next){e.preventDefault();pick(next);}}
  else if(e.key==='d'&&clip&&!clip.dirty&&job.exports.some(x=>x.clipId===clip.id))window.location.href=exportUrl(job,clip)+'&download=1';
  else if(e.key==='e'&&clip&&!jobBusy)p.onEdit(clip);};
  addEventListener('keydown',key);return()=>removeEventListener('keydown',key);});

 return <section className="pj">
  <div className="pj-top">
  <header className="pj-head">
   <div className="pj-title">
    <h1 translate="no">{creatorName(job)} · {job.title||'Preparing your video'}</h1>
    <p className="pj-facts">{source?`${source} ${job.source.kind==='clip'?'clip':'import'}`:'Local video'}{job.remote?.live&&` · live, first ${formatTime(job.remote.duration)}`}{job.metadata&&` · ${formatTime(job.metadata.duration)}`}{job.source.section&&` · section ${formatTime(job.source.section.start)}–${formatTime(job.source.section.end)}`} · {job.options.rawClip?'Raw clips · no transcription':job.transcriptSummary?`${job.transcriptSummary.wordCount.toLocaleString()} words · ${job.transcriptSummary.language.toUpperCase()}`:'Stays on this computer'}{job.clips.length>0&&` · ${job.clips.length} ${job.clips.length===1?'clip':'clips'}`}{!!job.people?.length&&` · ${job.people.join(', ')}`}</p>
   </div>
   <ol className="pj-stations" aria-label="Progress">{STATIONS.map((s,i)=><li key={s} aria-current={i===current?'step':undefined} className={i<current?'done':''}>{i<current&&<Check size={12} strokeWidth={3}/>}{s}</li>)}</ol>
   <button className="btn" disabled={!job.sourceUrl||!job.metadata} title="Cut any parts of this video into one MP4" onClick={p.onCut}><ScissorsLineDashed size={15}/>Cut video</button>
  </header>

  {jobBusy&&<section className="pj-processing" role="status"><Loader2 size={16} className="spin"/><strong>{job.message}</strong><span className="num">{Math.round(job.progress*100)}%</span><span className="pj-bar"><i style={{width:Math.max(1,job.progress*100)+'%'}}/></span><button className="btn-text" onClick={()=>p.action(`/api/jobs/${job.id}/cancel`)}>Cancel</button></section>}
  {job.campaign&&<CampaignCard campaign={job.campaign}/>}
  {['failed','cancelled','interrupted'].includes(job.status)&&<section className="pj-alert"><CircleAlert size={18}/><div><strong>{job.status==='failed'?'This project needs attention':'Processing stopped'}</strong><p>{job.message}</p></div><button className="btn" onClick={()=>p.action(`/api/jobs/${job.id}/retry`)}><RotateCcw size={15}/>Retry</button></section>}
  {p.notice&&<p className="pj-notice" role="status"><Check size={15}/>{p.notice}<button className="btn-text" onClick={p.onCalendar}>Open calendar</button></p>}
  <MoreStatus job={job} onStop={()=>p.action(`/api/jobs/${job.id}/more/cancel`,{})}/>

  {!job.clips.length?<div className="pj-empty"><Film size={36}/><h2>{jobBusy?'Looking for moments worth keeping':'No clips yet'}</h2><p>{jobBusy?'Vyrlo keeps working if you switch screens.':'Retry the project, or import a longer video with speech.'}</p></div>:
  <div className="pj-body">
   <aside className="pj-list" aria-label="Clips">
    <div className="pj-list-head">
     <span className="label">Clips · <span className="num">{job.clips.length}</span></span>
     <ClipAgain job={job} disabled={jobBusy} onStart={count=>p.action(`/api/jobs/${job.id}/more`,{count})} onStop={()=>p.action(`/api/jobs/${job.id}/more/cancel`,{})}/>
    </div>
    <ol className="pj-rows">{job.clips.map((c,i)=>{const [state,tone]=clipState(job,c,jobBusy),out=job.exports.find(e=>e.clipId===c.id),cat=c.category&&CATEGORY_INFO[c.category];
     return <li key={c.id} className={`pj-row ${c.id===clip?.id?'on':''} ${!c.kept?'dropped':''} ${lit.has(c.id)?'lit':''}`}>
      <button type="button" className="pj-row-main" onClick={()=>pick(c)} aria-current={c.id===clip?.id?'true':undefined}>
       <span className="pj-no num">{pad(i+1)}</span>
       <span className="pj-thumb">{out?.sidecars?.includes('jpg')?<img src={exportUrl(job,c)+'&type=jpg'} alt="" loading="lazy"/>:<Film size={16}/>}</span>
       <span className="pj-row-text"><strong title={c.title}>{c.title}</strong><small className="num">{out?formatTime(out.duration):formatTime(c.end-c.start)}{cat&&` · ${cat.label}`}{c.addedBy==='more'&&' · New'}</small></span>
       <span className={`pj-state ${tone}`}>{lit.has(c.id)&&<i aria-label="Changed"/>}{state}</span>
      </button>
      <label className="pj-keep" title={c.kept?'Kept: included in exports and downloads':'Dropped: left out of exports'}><input type="checkbox" checked={c.kept} disabled={jobBusy} onChange={()=>p.keep(c)} aria-label={`Keep clip ${i+1}`}/></label>
     </li>;})}</ol>
    <div className="pj-list-foot">
     {job.clips.some(c=>!c.kept)&&<button type="button" className="btn-text btn-sm" disabled={jobBusy} title="Deletes every clip that is not kept" onClick={()=>{const off=job.clips.filter(c=>!c.kept);if(window.confirm(`Delete ${off.length} dropped clip${off.length===1?'':'s'} and ${off.length===1?'its video':'their videos'}? Kept clips stay.`))p.action(`/api/jobs/${job.id}/clips/delete`,{clipIds:off.map(c=>c.id)});}}><Trash2 size={14}/>Delete dropped ({job.clips.filter(c=>!c.kept).length})</button>}
     <button className="btn btn-sm" disabled={jobBusy||!downloads.length} onClick={()=>{window.location.href=`/api/jobs/${job.id}/download?clips=${downloads.join(',')}`;}}><Download size={14}/>Download all ({downloads.length})</button>
    </div>
   </aside>

   {clip&&<ClipStage {...p} clip={clip} index={job.clips.indexOf(clip)} snap={snap} confirm={confirmClip===clip.id} setConfirm={v=>setConfirmClip(v?clip.id:null)}/>}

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
     <Field label="Videos"><button className="btn btn-sm" disabled={jobBusy||!kept.length} onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:kept.map(c=>c.id)})}><RotateCcw size={14}/>Re-render all kept ({kept.length})</button></Field>
    </div>}
    {tab==='checks'&&<div className="pj-panel">{(()=>{const out=job.exports.find(e=>e.clipId===clip.id);return out&&!clip.dirty&&String(clip.settings.framing||job.options.framing)==='stack'&&out.framing&&!/^(Facecam on top|Glow card facecam)/.test(out.framing)?<p className="pj-hint pj-note"><CircleAlert size={13}/>{facecamNote(out.framing)}</p>:null;})()}<ReadyCheck clip={clip} job={job}/></div>}
   </aside>}
  </div>}
  </div>

  {!jobBusy&&ready.length>0&&<section className="pj-ready" role="status"><Sparkles size={16}/><span><strong>{ready.length} {ready.length===1?'clip is':'clips are'} ready to post.</strong> Add them all to your calendar as private drafts, or post one at a time.</span><button className="btn" disabled={p.queueing} onClick={()=>p.addAllToCalendar(ready)}>{p.queueing?<Loader2 className="spin" size={15}/>:<CalendarPlus size={15}/>}Add all to calendar</button></section>}
  {!jobBusy&&job.status==='complete'&&<section className="pj-more"><h2>Whole stream</h2><StreamTimeline job={job} onAdded={()=>{p.refresh().catch(()=>{});}} onOpenClip={(c:Clip|string)=>p.onOpenClip(typeof c==='string'?c:c.id)}/></section>}
  {job.clips.length>0&&<section className="pj-more" aria-labelledby="more-title"><h2 id="more-title">Longer videos from this stream</h2>
   {job.options.rawClip?<p className="pj-hint">Raw projects have no transcript to build a summary from. Use the <button type="button" className="btn-text" onClick={p.onCut}>Video cutter</button> to join parts into one video.</p>:
    <StreamSummary key={job.id} job={job} busy={jobBusy} onBuild={(format,targetSeconds)=>p.action(`/api/jobs/${job.id}/summary`,{format,targetSeconds})} onPost={()=>p.onPost({id:'stream-summary',title:job.summary?.metadata.title||'Stream summary',settings:{}})}/>}
   <div className="pj-countdown"><div><h3><ListOrdered size={16}/>Top-{Math.min(5,Math.max(2,kept.length))} countdown</h3><p className="pj-hint">Ranks 2–5 kept clips into one video, last place first.{kept.length<2||kept.length>5?` Keep 2–5 clips to build it (now ${kept.length}).`:''}</p></div>
    <input aria-label="Countdown title" maxLength={80} value={p.compilationTitle} placeholder="Countdown title" onChange={e=>p.setCompilationTitle(e.target.value)}/>
    <button className="btn" disabled={jobBusy||kept.length<2||kept.length>5} onClick={()=>p.action(`/api/jobs/${job.id}/compilation`,{clipIds:kept.map(c=>c.id),title:p.compilationTitle||job.title?.slice(0,80)||'Selected moments'})}><ListOrdered size={15}/>Build countdown</button>
    {job.compilation&&<a className="btn" href={`/api/jobs/${job.id}/compilation`}><Download size={15}/>Download countdown</a>}</div>
  </section>}
 </section>;
}

function Field({label,aside,children}:React.PropsWithChildren<{label:string;aside?:React.ReactNode}>){return <div className="pj-field"><div className="field-head"><span className="label">{label}</span>{aside}</div>{children}</div>;}

/** The selected clip: its slate, the video, and what to do with it. */
function ClipStage(p:Props&{clip:Clip;index:number;snap:boolean;confirm:boolean;setConfirm:(v:boolean)=>void}){
 const {job,clip:c,jobBusy}=p,out=job.exports.find(e=>e.clipId===c.id),ok=!!out&&!c.dirty;
 const template=p.health?.templates.find(t=>t.id===c.settings?.editTemplate)?.name||'Custom';
 return <section className="pj-stage" aria-label={`Clip ${p.index+1}`}>
  <div className={`slate ${p.snap?'snap':''}`} translate="no">
   <i className="slate-stripe" aria-hidden="true"/>
   <dl>
    <div><dt>Clip</dt><dd className="num">{pad(p.index+1)}</dd></div>
    <div><dt>Template</dt><dd title={template}>{template}</dd></div>
    <div><dt>In</dt><dd className="num">{secs(c.start)}</dd></div>
    <div><dt>Out</dt><dd className="num">{secs(c.end)}</dd></div>
    <div><dt>Length</dt><dd className="num">{formatTime(out?.duration??c.end-c.start)}</dd></div>
   </dl>
  </div>
  <div className={`pj-player ${String(c.settings?.outputFormat||job.options.outputFormat)==='video'?'wide':''}`}>
   {out?<ClipPlayer key={out.createdAt} label={`Preview ${c.title}`} src={exportUrl(job,c)} poster={out.sidecars?.includes('jpg')?exportUrl(job,c)+'&type=jpg':undefined} start={c.start} end={c.end} cuts={c.cuts} parts={c.parts} coldOpen={!!c.settings?.coldOpen}/>:
    <div className={`pj-pending ${c.exportError?'failed':''}`}>{c.exportError?<><CircleAlert size={26}/><strong>This edit didn’t render</strong><small>{c.exportError}</small><button className="btn" disabled={jobBusy} onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:[c.id]})}><RotateCcw size={14}/>Render again</button></>:jobBusy?<><Loader2 className="spin" size={26}/><strong>Editing this clip…</strong></>:<><Film size={26}/><strong>Not edited yet</strong><button className="btn" onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:[c.id]})}><Scissors size={14}/>Edit now</button></>}</div>}
   {c.render&&<div className="pj-rendering" role="status"><Loader2 className="spin" size={18}/><strong>{c.render.state==='rendering'?`Updating · ${Math.round((c.render.progress||0)*100)}%`:'Waiting to update'}</strong><span className="pj-bar"><i style={{width:`${Math.round((c.render.progress||0)*100)}%`}}/></span><button type="button" className="btn-text btn-sm" onClick={()=>p.action(`/api/jobs/${job.id}/clips/${c.id}/render/cancel`,{})}><X size={13}/>Stop</button></div>}
  </div>
  <div className="pj-actions">
   {c.dirty&&!c.render?<button className="btn-primary" disabled={jobBusy} onClick={()=>p.action(`/api/jobs/${job.id}/export`,{clipIds:[c.id]})}><RotateCcw size={15}/>Update video</button>:
    <a className="btn-primary" aria-disabled={!ok} href={ok?exportUrl(job,c)+'&download=1':undefined} title={ok?'Download this clip (D)':'Render the clip first'}><Download size={15}/>Download MP4</a>}
   <button className="btn" disabled={!ok} title={ok?'Post to YouTube or TikTok, or add it to the calendar':'Render the clip first'} onClick={()=>p.onPost(c)}><Upload size={15}/>Post…</button>
   <button className="btn" disabled={jobBusy} title="Trim, captions and effects (E)" onClick={()=>p.onEdit(c)}><Pencil size={15}/>Edit clip</button>
   <SwapButton job={job} clip={c} onSwapped={()=>{p.refresh().catch(()=>{});}}/>
   <span className="pj-actions-gap"/>
   {ok&&<details className="pj-files"><summary className="btn-text btn-sm">Files</summary><div><a href={exportUrl(job,c)+'&type=srt&download=1'}>Captions .srt</a><a href={exportUrl(job,c)+'&type=txt&download=1'}>Title .txt</a>{out.sidecars?.includes('json')&&<a href={exportUrl(job,c)+'&type=json&download=1'}>Metadata .json</a>}{out.sidecars?.includes('jpg')&&<a href={exportUrl(job,c)+'&type=jpg&download=1'}>Thumbnail</a>}<button type="button" onClick={()=>navigator.clipboard.writeText(c.title).catch(()=>p.onError('Copy failed. Select the clip title to copy it.'))}><Copy size={13}/>Copy title</button></div></details>}
   <button type="button" className="icon-btn pj-delete" disabled={jobBusy} aria-label={`Delete clip ${p.index+1}`} title="Delete this clip" onClick={()=>p.setConfirm(!p.confirm)}><Trash2 size={15}/></button>
  </div>
  {p.confirm&&<div className="pj-confirm" role="group" aria-label={`Delete clip ${p.index+1}?`}><span>Delete this clip and its video? Clip again won’t bring this moment back.{c.render?' Its update stops first.':''}</span><button className="btn btn-sm btn-danger" onClick={()=>{p.setConfirm(false);p.action(`/api/jobs/${job.id}/clips/delete`,{clipIds:[c.id]});}}><Trash2 size={13}/>Delete</button><button className="btn btn-sm" onClick={()=>p.setConfirm(false)}>Keep it</button></div>}
 </section>;
}

/** The clip's video with Vyrlo's own transport: play, the playhead as source timecode between the clip's in and out. */
function ClipPlayer({src,poster,label,start,end,cuts,parts,coldOpen}:{src:string;poster?:string;label:string;start:number;end:number;cuts?:Clip['cuts'];parts?:Clip['parts'];coldOpen:boolean}){
 const v=useRef<HTMLVideoElement>(null),[t,setT]=useState(0),[d,setD]=useState(0),[playing,setPlaying]=useState(false),[muted,setMuted]=useState(false);
 const toggle=()=>{const el=v.current;if(!el)return;if(el.paused)el.play().catch(()=>{});else el.pause();};
 // Player time → source time through the clip's cuts and parts. The renderer can also tighten pauses, add freezes or a
 // cold open; when the video's length shows that happened, the mapping isn't exact, so show the time in the video instead.
 const segments=useMemo(()=>playSegments(start,end,cuts||[],parts||[]),[start,end,cuts,parts]),exact=!coldOpen&&!!d&&Math.abs(d-outputLength(segments))<.3;
 return <div className="pj-preview" onKeyDown={e=>{if(e.key===' '&&!typing(e.target)){e.preventDefault();toggle();}}}>
  <video ref={v} aria-label={label} src={src} poster={poster} playsInline preload="metadata" muted={muted} onClick={toggle} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={e=>setT(e.currentTarget.currentTime)} onLoadedMetadata={e=>setD(e.currentTarget.duration)}/>
  <div className="pj-transport">
   <button type="button" className="icon-btn" aria-label={playing?'Pause':'Play'} title={playing?'Pause (Space)':'Play (Space)'} onClick={toggle}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>
   <span className="tc num" title="Clip in, on the source">{clock(start)}</span>
   <input type="range" aria-label="Position in the clip" min={0} max={d||0} step={0.04} value={t} onChange={e=>{const el=v.current;if(el){el.currentTime=e.target.valueAsNumber;setT(e.target.valueAsNumber);}}}/>
   <span className="tc num" title="Clip out, on the source">{clock(end)}</span>
   <span className="tc num pj-playhead" title={exact?'Playhead, on the source':'Time in the video'}>{exact?clock(toSource(t,segments)):formatTime(t)}</span>
   <button type="button" className="icon-btn" aria-label={muted?'Unmute':'Mute'} onClick={()=>setMuted(m=>!m)}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button>
   <button type="button" className="icon-btn" aria-label="Full screen" title="Full screen" onClick={()=>v.current?.requestFullscreen?.().catch(()=>{})}><Maximize size={15}/></button>
  </div>
 </div>;
}

/** The hook text the video shows (none when the clip's hook is switched off). */
const hookOf=(c:Clip)=>c.settings?.hookEnabled===false?'':String(c.settings?.hookText??c.hook??'');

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
