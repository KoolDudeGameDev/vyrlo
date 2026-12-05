// New project: the video and clip settings on the left, the Plan on the right (shape, kind, template, saved style,
// what will happen, Find clips). The template gallery opens in a drawer. State lives in App, which starts the job.
import {useState,type RefObject} from 'react';
import {Scissors,Film,Link2,Check,Loader2,X,Upload,SlidersHorizontal,Sparkles,Clapperboard,RectangleVertical,RectangleHorizontal,ChevronRight,LayoutTemplate} from 'lucide-react';
import type {Health,Settings,EditTemplate} from '../types';
import {Label,SpeechModelSelect,StylePicker,type Kind,TemplateGallery,MotionControls,TypographyControls} from '../editor/controls';
import TemplateMock from '../TemplateMock';import {NewProjectStyle} from '../SavedStyles';import {AiChip} from '../ui/ai';import Drawer from '../ui/Drawer';

const KINDS=[['meme','Meme','Short reveals and punchlines, edited with flashes, booms and meme endings',Sparkles],['standard','Standard','About a minute each, with the setup before the payoff',Film],['raw','Raw','No transcription and no edits: the loud moments, cut as they happened',Clapperboard]] as const;
type Props={health:Health|null;settings:Settings;setSettings:(s:Settings|((s:Settings)=>Settings))=>void;url:string;setUrl:(v:string)=>void;file:File|null;setFile:(f:File|null)=>void;
 creating:boolean;uploadProgress:number|null;inputRef:RefObject<HTMLInputElement|null>;onCancelUpload:()=>void;onStart:()=>void;
 kind:Kind;chooseKind:(k:Kind)=>void;kindTemplates:EditTemplate[];chosen?:EditTemplate;plan:string};

export default function NewProject(p:Props){
 const {health,settings,setSettings,url,file,creating,kind,chosen}=p,moment=chosen?.moment,wide=settings.outputFormat==='video';
 const [dragging,setDragging]=useState(false),[advanced,setAdvanced]=useState(false),[gallery,setGallery]=useState(false),[brief,setBrief]=useState(!!String(settings.campaign||'').trim());
 const pick=(f:File)=>{p.setFile(f);p.setUrl('');};
 const ready=!!file||!!url.trim(),speechMissing=!!health&&!health.pythonReady;
 // Until /api/health answers, the speech setup and the last-used settings aren't known yet.
 const why=!health?'Connecting to Vyrlo…':speechMissing?'The speech recognizer isn’t set up. Run the Vyrlo installer again to finish setting it up.':!ready?'Add a video link or a file first':'';
 return <section className="np" aria-labelledby="np-title">
  <div className="np-form">
   <h1 id="np-title">New project</h1>
   <section className="np-section" aria-labelledby="np-video"><h2 id="np-video"><b>1</b>Video</h2>
    <form onSubmit={e=>{e.preventDefault();p.onStart();}}><label htmlFor="youtube-url" className="sr-only">Video link</label><div className="url-row"><Link2 size={18}/><input id="youtube-url" type="url" value={url} onChange={e=>{p.setUrl(e.target.value);if(e.target.value)p.setFile(null);}} placeholder="Paste a YouTube, Twitch or Kick link" disabled={creating}/>{url&&<button type="button" className="text-button" aria-label="Clear link" onClick={()=>p.setUrl('')}><X size={16}/></button>}</div></form>
    {file?<div className="chosen-file"><Film size={18}/><span><strong>{file.name}</strong><small>{(file.size/1e6).toFixed(0)} MB · ready to start</small></span><button type="button" className="text-button" disabled={creating} onClick={()=>{p.setFile(null);if(p.inputRef.current)p.inputRef.current.value='';}}>Remove</button></div>:
     <button type="button" className={`dropzone np-drop ${dragging?'dragging':''}`} disabled={creating} onClick={()=>p.inputRef.current?.click()} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);const f=e.dataTransfer.files[0];if(f)pick(f);}}><Upload size={18}/><span><strong>Or drop a video file here, or browse</strong><small>MP4, MOV, MKV, WebM or M4V · up to 4 GB</small></span></button>}
    <input ref={p.inputRef} className="hidden-input" type="file" accept=".mp4,.mov,.mkv,.webm,.m4v" onChange={e=>{const f=e.target.files?.[0];if(f)pick(f);}} aria-label="Upload video"/>
    <label className="np-field"><span className="field-head"><Label>Source context</Label><span className="num muted">{String(settings.contextText||'').length} / 140</span></span><input aria-label="Source context" maxLength={140} value={String(settings.contextText||'')} placeholder="Who, what and why, in a few words" onChange={e=>{const v=e.target.value;if(/^\s*(?:https?:\/\/|www\.)\S+\s*$/i.test(v)){if(!url.trim()&&!file)p.setUrl(v.trim());setSettings({...settings,contextText:''});return;}setSettings({...settings,contextText:v});}}/></label>
    {kind!=='raw'&&<details className="np-disclosure" open={brief} onToggle={e=>setBrief((e.target as HTMLDetailsElement).open)}><summary><ChevronRight size={15}/>Campaign brief<AiChip/></summary>
     {health?.campaigns?<label className="np-field"><span className="field-head"><Label>Campaign requirements</Label><span className="num muted">{String(settings.campaign||'').length} / 6000</span></span><textarea aria-label="Campaign requirements" rows={4} maxLength={6000} value={String(settings.campaign||'')} placeholder="Paste the brief: what to clip, length, shape, required tags and what not to post" onChange={e=>setSettings({...settings,campaign:e.target.value})}/></label>:<p className="np-hint">Vyrlo can follow a clipping campaign’s brief, such as one from Whop, once AI is on.</p>}
    </details>}
   </section>
   <section className="np-section" aria-labelledby="np-clips"><h2 id="np-clips"><b>2</b>{moment?'Moments':'Clips'}</h2>
    <div className="np-grid">
     <label><Label>{moment?'How many moments':'How many clips'}</Label><select aria-label="Clip suggestions" value={String(settings.count)} onChange={e=>setSettings({...settings,count:e.target.value==='auto'?'auto':Number(e.target.value)})}><option value="auto">Auto · based on video length</option>{[3,5,8,10,12,15,20,24].map(n=><option key={n} value={n}>Up to {n} {moment?'moments':'clips'}</option>)}</select></label>
     {kind!=='raw'&&<><label><Label>Transcription</Label><SpeechModelSelect value={settings.model} cached={health?.cachedModels||[]} onChange={model=>setSettings({...settings,model})}/></label>
     <label><Label>Long streams</Label><select aria-label="Long stream scan" value={String(settings.scan||'auto')} onChange={e=>setSettings({...settings,scan:e.target.value})}><option value="auto">Fast scan for streams over 2 hours</option><option value="fast">Always fast scan</option><option value="full">Full transcript · slower</option></select></label>
     <label><Label>Captions</Label><StylePicker off value={settings.captionsEnabled===false?'off':settings.style} styles={health?.styles||['clean']} onChange={style=>setSettings(style==='off'?{...settings,captionsEnabled:false}:{...settings,style,captionsEnabled:true})}/></label>
     <label><Label>Hook</Label><select aria-label="On-screen hook" value={settings.hookEnabled===false?'off':'on'} onChange={e=>setSettings({...settings,hookEnabled:e.target.value==='on'})}><option value="on">On · title on the video</option><option value="off">Off · no hook</option></select></label></>}
    </div>
    <details className="np-disclosure" open={advanced} onToggle={e=>setAdvanced((e.target as HTMLDetailsElement).open)}><summary><SlidersHorizontal size={15}/>More settings<span className="muted">typography, motion, language, clip picking</span></summary>
     {advanced&&<><TypographyControls value={settings} fonts={health?.fonts||[]} onChange={v=>setSettings({...settings,...v})}/><MotionControls value={settings} onChange={v=>setSettings({...settings,...v})}/>
     <div className="advanced-settings"><label><Label>Spoken language</Label><select aria-label="Spoken language" value={settings.language} onChange={e=>setSettings({...settings,language:e.target.value})}><option value="auto">Detect automatically</option><option value="en">English</option><option value="tl">Tagalog</option><option value="es">Spanish</option></select></label>
      <label><Label>Clip selection</Label><select aria-label="Clip selection" value={settings.picker} onChange={e=>setSettings({...settings,picker:e.target.value})}><option value="heuristic">Local · no key needed</option><option value="openai" disabled={!health?.providers.openai}>OpenAI · own API key{health?.providers.openai?'':' (add a key in Settings)'}</option><option value="anthropic" disabled={!health?.providers.anthropic}>Claude · own API key{health?.providers.anthropic?'':' (add a key in Settings)'}</option></select></label>
      <p>{settings.picker==='heuristic'?'Local picks use transcript and speech signals. Review every suggestion.':'AI selection sends the transcript to your chosen provider and uses your API credits.'}</p></div></>}
    </details>
   </section>
  </div>

  <aside className="np-plan" aria-label="Plan">
   <div className="np-plan-body">
    <div className="np-row"><span className="label">Shape</span><div className="live-mode" role="radiogroup" aria-label="Video shape">{([['shorts','9:16',RectangleVertical,'Shorts, TikTok and Reels · 1080 × 1920'],['video','16:9',RectangleHorizontal,'YouTube videos · 1920 × 1080']] as const).map(([v,name,Icon,about])=>{const on=(wide?'video':'shorts')===v;return <button type="button" role="radio" key={v} aria-checked={on} title={about} className={on?'chosen':''} onClick={()=>setSettings({...settings,outputFormat:v})}><Icon size={15}/>{name}</button>;})}</div></div>
    {wide&&<p className="np-hint">Landscape keeps the whole picture. The facecam, letterbox and white-canvas layouts apply to portrait only.</p>}
    <div className="np-row"><span className="label">Kind</span><div className="live-mode" role="radiogroup" aria-label="Kind of edit">{KINDS.map(([k,name,about,Icon])=><button type="button" role="radio" key={k} aria-checked={kind===k} title={about} className={kind===k?'chosen':''} onClick={()=>p.chooseKind(k)}><Icon size={14}/>{name}</button>)}</div></div>
    <p className="np-hint">{KINDS.find(k=>k[0]===kind)?.[2]}</p>
    <div className="np-template">
     <span className="np-template-art">{chosen?<TemplateMock template={chosen}/>:<LayoutTemplate size={22}/>}</span>
     <div><span className="label">Template</span><strong>{chosen?.name||'Custom edit'}</strong><small>{chosen?.description.split(/(?<=\.)\s/)[0]||'Your own settings, no template'}</small>
      <button type="button" className="btn btn-sm" onClick={()=>setGallery(true)}><LayoutTemplate size={14}/>Change template</button></div>
    </div>
    {/* After health: the last-used template is loaded first, so the default style lands on top of it. */}
    {health&&<NewProjectStyle onPick={look=>setSettings(s=>({...s,...look}))}/>}
   </div>
   <div className="np-go">
    <p className="np-plan-text">{ready?p.plan:'Add a video to start'}</p>
    <ol className="start-steps"><li>{file?'Upload':'Download'}</li><li>{kind==='raw'?'Measure loudness':'Transcribe'}</li><li>{moment?`Find ${moment.label.toLowerCase()}s`:'Find moments'}</li><li>{kind==='raw'?'Cut, no edits':`Edit as ${chosen?.name||'your style'}`}</li></ol>
    {speechMissing&&<p className="np-warn" id="np-why">{why}</p>}
    {p.uploadProgress!==null?<div className="np-upload"><span className="pj-bar"><i style={{width:p.uploadProgress+'%'}}/></span><span className="num">Uploading · {p.uploadProgress}%</span><button type="button" className="btn-text btn-sm" onClick={p.onCancelUpload}>Cancel upload</button></div>:
     <button type="button" className="btn-primary np-start" onClick={()=>{if(!why&&!creating)p.onStart();}} aria-disabled={!!why||creating||undefined} aria-describedby={speechMissing?'np-why':undefined} title={why||undefined}>{creating?<Loader2 className="spin" size={17}/>:<Scissors size={17}/>}{creating?'Starting…':moment?`Find ${moment.label.toLowerCase()}s`:'Find clips'}</button>}
   </div>
  </aside>

  <Drawer open={gallery} title={`${kind==='meme'?'Meme':kind==='raw'?'Raw':'Standard'} templates`} onClose={()=>setGallery(false)} footer={<button type="button" className="btn-primary" onClick={()=>setGallery(false)}><Check size={15}/>Use {chosen?.name||'these settings'}</button>}>
   <TemplateGallery value={settings} heading={false} templates={p.kindTemplates} onChange={v=>setSettings({...settings,...v})}/>
  </Drawer>
 </section>;
}
