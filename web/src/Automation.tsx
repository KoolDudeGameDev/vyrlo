import {lazy,Suspense,useEffect,useRef,useState,Fragment} from 'react';
import {Play,Square,Download,ExternalLink,Loader2,Link2,Upload,Check,Trash2,Plus,ChevronRight,ArrowLeft,MoreHorizontal,Pencil,FileCode2,BookOpen} from 'lucide-react';
import TemplateMock from './TemplateMock';import type {EditTemplate} from './types';
import YouTubeSetupGuide from './YouTubeSetupGuide';
import {confirmAction} from './ui/Confirm';
import Drawer from './ui/Drawer';
import Menu from './ui/Menu';
import {stageLabel} from './logic.mjs';
import {ZONE,ZONE_SHORT,localDate,toIso} from './zone.mjs';import {toast} from './ui/Toast';
const TikTokConnection=lazy(()=>import('./TikTok').then(module=>({default:module.TikTokConnection})));
type Connection={configured:boolean;connected:boolean;channelTitle:string};
type Recipe={name:string;url:string;template:string;sourceMode:string;segmentSeconds:number;maxSegments:number;maxPending:number;minScore:number;maxUploadsPerRun:number;maxDailyUploads:number;posting:string;publishingEnabled:boolean;madeForKids:boolean;intervalMinutes:number;startAt:string;autoResume:boolean;outputMode:string;contextText:string;metadata:{titleTemplate?:string;descriptionTemplate?:string;tags?:string[]};options:{outputFormat?:string;model:string;language:string;picker:string;count:number}};
type Script={id:string;recipe:Recipe;enabled:boolean;status:string;message:string;jobs:{id:string;key:string}[];publications:{key:string;jobId:string;state:string;videoId?:string;url?:string;error?:string;visibility?:string;metadata:{title:string;description:string;tags:string[]}}[];log:{time:string;message:string}[]};
async function request<T>(url:string,method='GET',body?:unknown):Promise<T>{const response=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw new Error(data.error||'Request failed');return data;}
const SOURCE:Record<string,string>={auto:'Video or live stream',vod:'Recorded video',live:'Waits for live'};
const POSTING:Record<string,string>={private:'Private review',prepare:'Files only',unlisted:'Unlisted',public:'Public',schedule:'Scheduled public'};
const STATUS:Record<string,string>={starting:'Starting',checking:'Checking the link',waiting:'Waiting for live',recording:'Recording',processing:'Processing',uploading:'Uploading','waiting-limit':'Waiting · daily limit',backpressure:'Paused · catching up',reconnecting:'Reconnecting','segment-failed':'A segment failed','needs-connection':'Needs YouTube',interrupted:'Interrupted',stopped:'Stopped',complete:'Done'};
const statusLabel=(s:string)=>STATUS[s]||stageLabel(s)||s.replaceAll('-',' ');
const statusTone=(s:Script)=>s.status==='complete'?'good':['segment-failed','needs-connection','interrupted','failed','error'].includes(s.status)?'warn':s.enabled?'live':'idle';
const lastRun=(s:Script)=>{const t=s.log.at(-1)?.time;if(!t)return '—';const d=new Date(t),today=new Date().toLocaleDateString('sv-SE',{timeZone:ZONE})===d.toLocaleDateString('sv-SE',{timeZone:ZONE});return today?d.toLocaleTimeString('en-PH',{timeZone:ZONE,hour:'numeric',minute:'2-digit'}):d.toLocaleDateString('en-PH',{timeZone:ZONE,month:'short',day:'numeric'});};
const host=(url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
/** One sentence saying what a workflow will do, built from its settings. */
function describe(r:Recipe,template?:EditTemplate){
 const src=r.sourceMode==='live'?`Waits for the stream to go live, then every ${Math.round(r.segmentSeconds/60)} min (up to ${r.maxSegments} segments)`:r.sourceMode==='vod'?'Takes the recorded video and':'Takes the video, or waits for the stream if it is live, and';
 const what=r.outputMode==='compilation'?`builds a ${template?.name||'Ranked Moments'} countdown`:`makes up to ${r.options.count} ${template?.name||''} ${r.options.outputFormat==='video'?'videos':'Shorts'}`.replace(/\s+/g,' ');
 const post=r.posting==='prepare'?'and keeps the files here without uploading':r.posting==='private'?'and uploads them privately for review':r.posting==='unlisted'?'and uploads them unlisted':r.posting==='public'?'and publishes them publicly':`and schedules them publicly ${r.intervalMinutes} min apart`;
 const pace=r.posting==='prepare'?'':`, at most ${r.maxUploadsPerRun} a run and ${r.maxDailyUploads} a day`;
 return `${src} ${r.sourceMode==='live'?'it ':''}${what} ${post}${pace}.`;
}
/** builder: the builder the address asks for ('new', a workflow id, or null for the list); onBuilder changes it. */
export default function Automation({templates,cachedModels,onOpenJob,builder,onBuilder}:{templates:EditTemplate[];cachedModels:string[];onOpenJob:(id:string)=>void;builder:string|null;onBuilder:(b:string|null,fix?:boolean)=>void}){
 const initial:Recipe={name:'YouTube clip workflow',url:'',template:'context-hit',sourceMode:'auto',segmentSeconds:300,maxSegments:12,maxPending:3,minScore:55,maxUploadsPerRun:6,maxDailyUploads:5,posting:'private',publishingEnabled:true,madeForKids:false,intervalMinutes:180,startAt:'',autoResume:true,outputMode:'clips',contextText:'',metadata:{titleTemplate:'{title}',descriptionTemplate:'{context}\n\n{transcript}\n\nSource: {sourceTitle}\n{sourceUrl}\n\n#Shorts',tags:[]},options:{outputFormat:'shorts',model:cachedModels.includes('small.en')?'small.en':'small',language:'auto',picker:'heuristic',count:3}};
 const [recipe,setRecipe]=useState<Recipe>(initial),[connection,setConnection]=useState<Connection>({configured:false,connected:false,channelTitle:''}),[scripts,setScripts]=useState<Script[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(''),[jsonMode,setJsonMode]=useState(false),[json,setJson]=useState(''),[editId,setEditId]=useState<string|null>(null),[message,setMessage]=useState('');
 const [building,setBuilding]=useState(false),[open,setOpen]=useState<string|null>(null),[setupOpen,setSetupOpen]=useState(false),[loaded,setLoaded]=useState(false);
 const [clientJson,setClientJson]=useState(''),[setupError,setSetupError]=useState(''),[readingClient,setReadingClient]=useState(false);
 const setupBusy=readingClient||busy==='configure';
 const selected=templates.find(t=>t.id===recipe.template);
 async function refresh(){const [s,c]=await Promise.all([request<Script[]>('/api/automations'),request<Connection>('/api/youtube/status')]);setScripts(s);setConnection(c);setLoaded(true);
  // Without a connected channel a new workflow starts as "Prepare files only", so Save & run works straight away.
  if(!c.connected)setRecipe(r=>r===initial?{...r,posting:'prepare'}:r);}
 useEffect(()=>{refresh().catch(e=>setError(e.message));const timer=setInterval(()=>refresh().catch(()=>{}),3000);return()=>clearInterval(timer);},[]);
 function update(patch:Partial<Recipe>){setRecipe(old=>({...old,...patch}));}
 const toTop=()=>document.querySelector('.vy-main')?.scrollTo({top:0});
 // The recipe as the builder opened, so leaving it (rail, Back) asks only when something changed.
 const opened=useRef('');
 // The address decides which builder is open (#/automation/new, #/automation/<id>), so reload, Back and a second tab
 // all land in the same place. Buttons here only change the address; this effect opens or closes the builder.
 const shown=useRef<string|null>(null),asJson=useRef(false);
 useEffect(()=>{if(builder===shown.current)return;
  if(!builder){shown.current=null;setBuilding(false);setEditId(null);setRecipe(initial);setJsonMode(false);toTop();return;}
  if(!loaded)return;// wait for the workflows and the YouTube state
  if(builder==='new'){const r=connection.connected?initial:{...initial,posting:'prepare'};opened.current=JSON.stringify(r);setEditId(null);setRecipe(r);setJsonMode(false);}
  else{const s=scripts.find(x=>x.id===builder);if(!s){onBuilder(null,true);return;}// deleted, or a stale address: replace it, so Back doesn't land on it again
   opened.current=JSON.stringify(s.recipe);setEditId(s.id);setRecipe(s.recipe);setJson(JSON.stringify(s.recipe,null,2));setJsonMode(asJson.current);asJson.current=false;}
  shown.current=builder;setMessage('');setBuilding(true);toTop();
 },[builder,loaded,scripts]);
 const startNew=()=>onBuilder('new');
 // New workflow and Edit are links: a plain click opens the builder here; Ctrl, Shift or the middle button opens a second tab.
 const here=(e:{ctrlKey:boolean;metaKey:boolean;shiftKey:boolean;altKey:boolean;button:number;preventDefault:()=>void},go:()=>void)=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();go();};
 /** Script JSON back into the form: missing keys take the defaults; a key of the wrong type is named, so the form never reads a hole. */
 const fromJson=(text:string):Recipe=>{const p:unknown=JSON.parse(text),isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
  if(!isObj(p))throw new Error('The script must be one JSON object.');
  const merge=<T extends object>(base:T,o:Record<string,unknown>,at:string):T=>{for(const [k,b] of Object.entries(base)){const v=o[k];if(v!=null&&(Array.isArray(b)?!Array.isArray(v):typeof v!==typeof b||(isObj(b)&&!isObj(v))))throw new Error(`“${at}${k}” should be ${Array.isArray(b)?'a list':isObj(b)?'an object':`a ${typeof b}`}.`);}
   return {...base,...Object.fromEntries(Object.entries(o).filter(([,v])=>v!=null))};};
  const r=merge(initial,p,'');return {...r,metadata:merge(initial.metadata,isObj(p.metadata)?p.metadata:{},'metadata.'),options:merge(initial.options,isObj(p.options)?p.options:{},'options.')};};
 const startEdit=(s:Script,json=false)=>{asJson.current=json;onBuilder(s.id);};
 const closeBuilder=()=>onBuilder(null);
 const closeSetup=()=>{if(setupBusy)return;setSetupOpen(false);setClientJson('');setSetupError('');};
 async function readClientFile(file:File){
  setReadingClient(true);setSetupError('');
  try{setClientJson(await file.text());}
  catch{setSetupError('Could not read that file. Choose it again or paste its contents.');}
  finally{setReadingClient(false);}
 }
 async function configure(){
  if(setupBusy||connection.connected||!clientJson.trim())return;
  let parsed:unknown;
  try{parsed=JSON.parse(clientJson.trim());}
  catch{setSetupError('Paste the entire JSON file from your Google Desktop app client.');return;}
  setBusy('configure');setSetupError('');
  try{
   setConnection(await request<Connection>('/api/youtube/configure','POST',parsed));
   setMessage('Credentials saved. Connect your channel next.');
   setSetupOpen(false);setClientJson('');
  }catch(e){setSetupError((e as Error).message);}
  finally{setBusy('');}
 }
 async function connect(){const win=window.open('','openclip-youtube','width=620,height=760');setBusy('connect');setError('');try{const data=await request<{url:string}>('/api/youtube/connect','POST',{});if(win)win.location.href=data.url;else window.location.href=data.url;}catch(e){win?.close();setError((e as Error).message);}finally{setBusy('');}}
 async function save(run:boolean){setBusy('save');setError('');setMessage('');try{const body=jsonMode?JSON.parse(json):recipe;const script=await request<Script>(editId?`/api/automations/${editId}`:'/api/automations',editId?'PUT':'POST',body);if(run)await request(`/api/automations/${script.id}/start`,'POST',{});toast(run?'Workflow started. Its row shows each stage.':'Workflow saved');setOpen(script.id);closeBuilder();await refresh();}catch(e){setError((e as Error).message);}finally{setBusy('');}}
 async function remove(s:Script){if(!await confirmAction({title:`Delete the workflow “${s.recipe.name}”?`,body:'The projects it made stay in Projects.',action:'Delete workflow',danger:true}))return;setBusy(s.id);setError('');try{await request(`/api/automations/${s.id}`,'DELETE');if(editId===s.id)closeBuilder();await refresh();}catch(e){setError((e as Error).message);}finally{setBusy('');}}
 async function action(id:string,action:string,body={}){setBusy(id);setError('');try{await request(`/api/automations/${id}/${action}`,'POST',body);await refresh();}catch(e){setError((e as Error).message);}finally{setBusy('');}}
 const needsYouTube=!jsonMode&&recipe.posting!=='prepare'&&!connection.connected;
 const banners=<>{error&&<div role="alert" className="error-banner">{error}<button aria-label="Dismiss automation error" onClick={()=>setError('')}>×</button></div>}{message&&<p role="status" className="automation-message"><Check size={16}/>{message}</p>}</>;

 const changed=JSON.stringify(recipe)!==opened.current||(jsonMode&&json!==JSON.stringify(JSON.parse(opened.current||'{}'),null,2));
 // The builder's own ← Workflows and Cancel ask too, as the rail and Back do (App mayLeave).
 const cancelBuilder=async()=>{if(changed&&!await confirmAction({title:'Leave the workflow builder?',body:'Changes you haven’t saved will be lost.',action:'Leave',cancel:'Keep editing',danger:true}))return;closeBuilder();};
 if(building)return <section className="automation-page au au-builder" aria-labelledby="au-builder-title" data-unsaved={changed||undefined} data-leave-title="Leave the workflow builder?">
  <header className="au-head"><button type="button" className="btn-text au-back" onClick={cancelBuilder}><ArrowLeft size={15}/>Workflows</button><h1 id="au-builder-title">{editId?`Edit · ${recipe.name}`:'New workflow'}</h1></header>
  {banners}
  <div className="au-build">
   <div className="au-form">
    {jsonMode?<section className="au-sec"><h2>Script JSON</h2><label className="script-editor"><span>Declarative script · no shell commands or API keys</span><textarea aria-label="Automation script JSON" rows={24} value={json} onChange={e=>setJson(e.target.value)}/></label><button type="button" className="btn btn-sm au-json-off" onClick={()=>{try{setRecipe(fromJson(json));setJsonMode(false);setError('');}catch(e){setError(e instanceof SyntaxError?'That JSON doesn’t parse yet. Fix it, or keep editing as JSON.':`${(e as Error).message} Fix it, or keep editing as JSON.`);}}}>Back to the form</button></section>:<>
    <section className="au-sec" aria-labelledby="au-s1"><h2 id="au-s1"><span className="au-n">1</span>Source</h2>
     <label>Workflow name<input aria-label="Workflow name" value={recipe.name} maxLength={80} onChange={e=>update({name:e.target.value})}/></label>
     <label>YouTube video or stream link<div className="url-row"><Link2 size={17}/><input aria-label="Automation source URL" type="url" value={recipe.url} placeholder="A youtube.com video, live or channel link" onChange={e=>update({url:e.target.value})}/></div></label>
     <label><span className="au-lab">What’s happening <small>{recipe.contextText.length} / 140</small></span><textarea aria-label="Automation source context" maxLength={140} rows={2} value={recipe.contextText} placeholder="Who is speaking and what’s going on, used on the clips" onChange={e=>update({contextText:e.target.value})}/></label>
     <div className="settings-grid"><label>Source<select aria-label="Automation source mode" value={recipe.sourceMode} onChange={e=>update({sourceMode:e.target.value})}><option value="auto">Detect video or live stream</option><option value="vod">Recorded video</option><option value="live">Wait for this stream to go live</option></select></label><label>Speech model<select aria-label="Automation speech model" value={recipe.options.model} onChange={e=>update({options:{...recipe.options,model:e.target.value}})}><option value="small.en">Small · English</option><option value="small">Small · multilingual</option><option value="medium">Medium · multilingual</option></select></label>
      {recipe.sourceMode!=='vod'&&<><label>Live segment · seconds<input aria-label="Live segment seconds" type="number" min={60} max={900} step={60} value={recipe.segmentSeconds} onChange={e=>update({segmentSeconds:e.target.valueAsNumber})}/></label><label>Max segments<input aria-label="Maximum segments" type="number" min={1} max={288} value={recipe.maxSegments} onChange={e=>update({maxSegments:e.target.valueAsNumber})}/></label></>}</div>
     {recipe.sourceMode!=='vod'&&<small className="au-note">Live capture starts at the current live edge. Finished segments are processed while recording continues. If the CPU backlog fills, capture pauses; resuming can leave gaps.</small>}
    </section>
    <section className="au-sec" aria-labelledby="au-s2"><h2 id="au-s2"><span className="au-n">2</span>Editing</h2>
     <div className="au-edit"><div className="au-edit-fields"><label>Export format<select aria-label="Automation export format" value={recipe.options.outputFormat||'shorts'} onChange={e=>setRecipe({...recipe,options:{...recipe.options,outputFormat:e.target.value},metadata:{...recipe.metadata,descriptionTemplate:e.target.value==='video'?(recipe.metadata.descriptionTemplate||'').replace(/#Shorts\b/gi,''):recipe.metadata.descriptionTemplate}})}><option value="shorts">Shorts · 1080 × 1920</option><option value="video">Video · 1920 × 1080</option></select></label>
      <label>Edit template<select aria-label="Automation edit template" value={recipe.template} onChange={e=>update({template:e.target.value,outputMode:e.target.value==='ranked-moments'?'compilation':'clips'})}>{templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label>Suggestions per source<select aria-label="Automation clip count" value={recipe.options.count} onChange={e=>update({options:{...recipe.options,count:Number(e.target.value)}})}>{[3,4,5,6,7,8].map(n=><option key={n} value={n}>Up to {n}</option>)}</select></label>
      {selected&&<small className="au-note">{selected.description}</small>}</div>
      {selected&&<span className="template-art has-poster automation-mock"><TemplateMock template={selected}/></span>}</div>
     {recipe.outputMode==='compilation'&&<p className="setup-warning">Ranked Moments builds a real 2–5 clip countdown. It needs at least two eligible moments.</p>}
    </section>
    <section className="au-sec" aria-labelledby="au-s3"><h2 id="au-s3"><span className="au-n">3</span>Posting</h2>
     <label>Posting mode<select aria-label="Automation posting mode" value={recipe.posting} onChange={e=>update({posting:e.target.value,publishingEnabled:e.target.value!=='prepare'})}><option value="private">Upload privately for review</option><option value="prepare">Prepare files only · no account needed</option><option value="unlisted">Upload unlisted</option><option value="public">Publish publicly automatically</option><option value="schedule">Schedule public uploads</option></select></label>
     {needsYouTube&&<p className="setup-warning">Connect YouTube in Connections to run uploads, or choose Prepare files only.</p>}
     {recipe.posting!=='prepare'&&<><label>Upload title rule<input aria-label="Upload title template" value={recipe.metadata.titleTemplate||''} onChange={e=>update({metadata:{...recipe.metadata,titleTemplate:e.target.value}})}/></label>
     <label>Description rule<textarea aria-label="Upload description template" rows={5} value={recipe.metadata.descriptionTemplate||''} onChange={e=>update({metadata:{...recipe.metadata,descriptionTemplate:e.target.value}})}/></label>
     <label>Extra tags · comma separated<input aria-label="Automation extra tags" value={recipe.metadata.tags?.join(', ')||''} onChange={e=>update({metadata:{...recipe.metadata,tags:e.target.value.split(',').map(t=>t.trim())}})}/></label>
     <label className="check-option"><input type="checkbox" checked={recipe.madeForKids} onChange={e=>update({madeForKids:e.target.checked})}/>Content is made for kids</label></>}
    </section>
    <section className="au-sec" aria-labelledby="au-s4"><h2 id="au-s4"><span className="au-n">4</span>Pacing</h2>
     {recipe.posting==='schedule'&&<div className="settings-grid"><label>First publish time · {ZONE_SHORT}<input aria-label="First scheduled publish time" type="datetime-local" value={recipe.startAt?localDate(recipe.startAt):''} onChange={e=>update({startAt:e.target.value?toIso(e.target.value):''})}/></label><label>Minutes between uploads<input aria-label="Schedule interval minutes" type="number" min={15} max={10080} value={recipe.intervalMinutes} onChange={e=>update({intervalMinutes:e.target.valueAsNumber})}/></label></div>}
     {recipe.posting!=='prepare'&&<div className="settings-grid"><label>Uploads per run<input aria-label="Uploads per run" type="number" min={1} max={100} value={recipe.maxUploadsPerRun} onChange={e=>update({maxUploadsPerRun:e.target.valueAsNumber})}/></label><label>Uploads per day · {ZONE_SHORT}<input aria-label="Uploads per day" type="number" min={1} max={100} value={recipe.maxDailyUploads} onChange={e=>update({maxDailyUploads:e.target.valueAsNumber})}/></label></div>}
     <label className="check-option"><input type="checkbox" checked={recipe.autoResume} onChange={e=>update({autoResume:e.target.checked})}/>Resume this workflow after the app restarts</label>
    </section>
    <details className="au-sec au-adv"><summary>Advanced</summary>
     <label>Minimum selection score<input aria-label="Minimum selection score" type="number" min={0} max={100} value={recipe.minScore} onChange={e=>update({minScore:e.target.valueAsNumber})}/></label>
     <small className="au-note">Title and description placeholders: {'{title}, {context}, {transcript}, {sourceTitle}, {sourceUrl}, {start}, {end}'}. Local text generation is extractive; review names and claims.</small>
     <button type="button" className="btn btn-sm" onClick={()=>{setJson(JSON.stringify(recipe,null,2));setJsonMode(true);}}><FileCode2 size={14}/>Edit script JSON</button>
    </details></>}
   </div>
   <aside className="au-summary" aria-label="Summary">
    <h2>This workflow</h2>
    <p>{jsonMode?'Editing the script JSON directly. Save checks it.':describe(recipe,selected)}</p>
    {!jsonMode&&<dl><dt>Source</dt><dd>{recipe.url?host(recipe.url)||recipe.url:<span className="muted">No link yet</span>}</dd><dt>Template</dt><dd>{selected?.name||recipe.template}</dd><dt>Posting</dt><dd>{POSTING[recipe.posting]||recipe.posting}</dd></dl>}
    <div className="au-summary-actions"><button type="button" className="btn-primary" aria-disabled={!!busy||needsYouTube||undefined} title={needsYouTube?'Connect YouTube first, or set Posting mode to Prepare files only':undefined} onClick={()=>{if(!busy&&!needsYouTube)void save(true);}}>{busy==='save'?<Loader2 size={16} className="spin"/>:<Play size={16}/>}Save & run</button><button type="button" className="btn" disabled={!!busy} onClick={()=>save(false)}>Save</button><button type="button" className="btn-text" onClick={cancelBuilder}>Cancel</button></div>
   </aside>
  </div>
 </section>;

 const yt=connection.connected?'on':connection.configured?'half':'off';
 return <section className="automation-page au" aria-labelledby="au-title">
 <header className="au-head"><h1 id="au-title">Automation</h1><span className="pg-spacer"/><a href="#/automation/new" className="btn-primary" onClick={e=>here(e,startNew)}><Plus size={16}/>New workflow</a></header>
 {banners}
 <section className="au-conn" aria-label="Connections">
  <div className="au-conn-cell"><span className={`au-dot ${yt}`} aria-hidden="true"/><div className="au-conn-text"><strong>YouTube</strong><span>{connection.connected?`Connected · ${connection.channelTitle}`:connection.configured?'Set up · not connected':'Not set up'}</span></div>
   <div className="au-conn-actions"><button type="button" className="btn btn-sm" onClick={()=>setSetupOpen(true)}><BookOpen size={14}/>{connection.configured?'Setup':'Set up YouTube'}</button>
    {connection.connected?<button type="button" className="btn btn-sm" onClick={async()=>{await request('/api/youtube/disconnect','POST',{});await refresh();}}>Disconnect</button>:<button type="button" className="btn btn-sm" aria-disabled={!connection.configured||!!busy||undefined} title={!connection.configured?'Finish YouTube setup first':undefined} onClick={()=>{if(connection.configured&&!busy)void connect();}}>Connect YouTube<ExternalLink size={13}/></button>}</div></div>
  <Suspense fallback={<div className="au-conn-cell"><span className="au-dot off"/><div className="au-conn-text"><strong>TikTok</strong><span>Loading…</span></div></div>}><TikTokConnection/></Suspense>
 </section>
 <Drawer open={setupOpen} width={720} title="Set up YouTube access" onClose={closeSetup}
  footer={connection.connected?<button type="button" className="btn" onClick={closeSetup}>Close</button>:<><button type="button" className="btn-text" disabled={setupBusy} onClick={closeSetup}>Cancel</button><button type="submit" form="yt-setup-form" className="btn-primary" disabled={setupBusy||!clientJson.trim()}>{busy==='configure'&&<Loader2 size={16} className="spin"/>}Save credentials</button></>}>
  <div className="youtube-setup-dialog au-setup"><YouTubeSetupGuide connected={connection.connected} configured={connection.configured}/>
  {connection.connected?<p>To change credentials, disconnect your channel first.</p>:
   <form id="yt-setup-form" onSubmit={e=>{e.preventDefault();void configure();}}>
    <label htmlFor="youtube-client-json">OAuth client JSON</label>
    <textarea id="youtube-client-json" aria-describedby="youtube-setup-hint" rows={5} spellCheck={false} autoComplete="off" disabled={setupBusy} value={clientJson} placeholder="Paste the contents of your JSON file" onChange={e=>{setClientJson(e.target.value);setSetupError('');}}/>
    <label className="btn btn-sm file-button youtube-client-file"><Upload size={15}/>Choose JSON file<input type="file" accept=".json,application/json" aria-label="Choose YouTube OAuth client JSON file" disabled={setupBusy} onChange={e=>{
     const file=e.currentTarget.files?.[0];
     e.currentTarget.value='';
     if(file)void readClientFile(file);
    }}/></label>
    <p id="youtube-setup-hint">Vyrlo saves your credentials locally. After saving, choose Connect YouTube to authorize your channel.</p>
    {setupError&&<p className="trim-warning" role="alert">{setupError}</p>}
   </form>}</div>
 </Drawer>
 <section className="au-flows" aria-labelledby="au-flows-title"><h2 id="au-flows-title">Workflows <span className="num">{scripts.length}</span></h2>
  {!loaded?<div className="au-skel" aria-hidden="true"><i/><i/></div>:!scripts.length?<p className="au-empty">No workflows yet. <a href="#/automation/new" className="text-button" onClick={e=>here(e,startNew)}>Create one</a> to turn a link into clips on its own.</p>:
  <table className="au-table"><colgroup><col style={{width:32}}/><col/><col style={{width:150}}/><col style={{width:130}}/><col style={{width:130}}/><col style={{width:170}}/><col style={{width:84}}/><col style={{width:136}}/></colgroup>
   <thead><tr><th aria-label="Expand"/><th>Name</th><th>Source</th><th>Template</th><th>Posting</th><th>Status</th><th>Last run</th><th aria-label="Actions"/></tr></thead>
   <tbody>{scripts.map(s=>{const isOpen=open===s.id,blocked=!s.enabled&&s.recipe.posting!=='prepare'&&!connection.connected,tmpl=templates.find(t=>t.id===s.recipe.template);
    return <Fragment key={s.id}><tr className={`au-row ${isOpen?'open':''}`} onClick={e=>{if(!(e.target as HTMLElement).closest('button,a,details'))setOpen(isOpen?null:s.id);}}>
     <td><button type="button" className="icon-btn au-exp" aria-expanded={isOpen} aria-label={`${isOpen?'Hide':'Show'} details for ${s.recipe.name}`} onClick={()=>setOpen(isOpen?null:s.id)}><ChevronRight size={15}/></button></td>
     <td className="au-name"><strong title={s.recipe.name}>{s.recipe.name}</strong><small title={s.recipe.url}>{host(s.recipe.url)||'No link'}</small></td>
     <td title={SOURCE[s.recipe.sourceMode]}>{SOURCE[s.recipe.sourceMode]||s.recipe.sourceMode}</td><td title={tmpl?.name}>{tmpl?.name||s.recipe.template}</td><td>{POSTING[s.recipe.posting]||s.recipe.posting}</td>
     <td><span className={`au-status ${statusTone(s)}`} title={s.message}><i aria-hidden="true"/>{statusLabel(s.status)}{s.enabled&&s.publications.length?` · ${s.publications.length}`:''}</span></td>
     <td className="au-last">{lastRun(s)}</td>
     <td className="au-acts">{s.enabled?<button type="button" className="btn btn-sm" disabled={busy===s.id} onClick={()=>action(s.id,'stop')}><Square size={13}/>Stop</button>:<button type="button" className="btn btn-sm" aria-disabled={busy===s.id||blocked||undefined} title={blocked?'Connect YouTube first, or edit it to Prepare files only':undefined} onClick={()=>{if(busy!==s.id&&!blocked)void action(s.id,'start');}}><Play size={13}/>Run</button>}
      <Menu className="as-icon" label={<span className="sr-only">More for {s.recipe.name}</span>} icon={<MoreHorizontal size={16}/>}>
       {s.enabled?<button type="button" disabled title="Stop it first"><Pencil size={15}/>Edit</button>:<a href={`#/automation/${encodeURIComponent(s.id)}`} onClick={e=>here(e,()=>startEdit(s))}><Pencil size={15}/>Edit</a>}
       <button type="button" disabled={s.enabled} title={s.enabled?'Stop it first':undefined} onClick={()=>startEdit(s,true)}><FileCode2 size={15}/>Edit script JSON</button>
       <a href={`/api/automations/${s.id}/script`} aria-label={`Download ${s.recipe.name} script`}><Download size={15}/>Download script</a>
       <hr/><button type="button" className="danger" disabled={s.enabled||busy===s.id} title={s.enabled?'Stop it first':undefined} onClick={()=>remove(s)}><Trash2 size={15}/>Delete</button>
      </Menu></td></tr>
     {isOpen&&<tr className="au-detail"><td/><td colSpan={7}>
      {s.message&&<p className="au-msg">{s.message}</p>}
      {blocked&&<p className="run-blocked" role="status">This workflow uploads to YouTube, so it can't run until YouTube is connected. To get the clips without uploading, edit it and set Posting mode to Prepare files only.</p>}
      <div className="run-summary"><span>{s.jobs.length} source{s.jobs.length===1?'':'s'} / segments</span><span>{s.publications.length} output{s.publications.length===1?'':'s'}</span>{s.jobs.map((j,i)=><button type="button" className="text-button" key={j.id} onClick={()=>onOpenJob(j.id)}>Open clip job {i+1}<ExternalLink size={12}/></button>)}</div>
      {s.publications.map(p=><details className="publication" key={p.key}><summary><strong>{p.metadata.title}</strong><span>{p.state==='published'?(p.visibility==='private'||p.visibility==='unlisted'?'uploaded':p.visibility==='schedule'?'scheduled':'published'):p.state==='locked-private'?'kept private by YouTube':p.state}{p.visibility?` · ${p.visibility}`:''}</span></summary><p className="metadata-description">{p.metadata.description}</p><small>{p.metadata.tags.join(', ')}</small>{p.url&&<p><a href={p.url} target="_blank" rel="noreferrer">Open uploaded video</a></p>}{p.error&&<p role="alert">{p.error}</p>}{p.state==='needs-retry'&&<button className="btn btn-sm" disabled={!!busy} onClick={()=>action(s.id,'retry-upload',{key:p.key})}>Reconcile & retry upload</button>}</details>)}
      <details className="run-log" open={!s.publications.length}><summary>Activity log · {s.log.length}</summary>{s.log.slice().reverse().map((entry,i)=><p key={i}><time>{new Date(entry.time).toLocaleTimeString('en-PH',{timeZone:ZONE,hour:'numeric',minute:'2-digit',second:'2-digit'})}</time>{entry.message}</p>)}</details>
     </td></tr>}</Fragment>;})}</tbody></table>}
 </section>
 </section>;
}
