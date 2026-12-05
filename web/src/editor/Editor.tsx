// The clip editor: trim, captions, style, effects and metadata for one clip.
import {AiChip,useAi,aiOffReason} from '../ui/ai';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Scissors,Plus,Check,Loader2,X,Captions,Sparkles,Minus,RotateCcw,ArrowLeft,Crosshair} from 'lucide-react';
import LivePreview from '../LivePreview';
import {StackEditor,stackLayout,type Facecam,type StackLayout} from '../StackEditor';
import {EffectsLane,EngagementControls,MusicLibrary,TitleChips,UndoBar,ShortcutsHelp,CutsAndParts,useUndo,newEffect} from '../EffectsLane';
import ReadyCheck from '../ReadyCheck';
import CaptionTranslate from '../CaptionTranslate';
import {StyleShelf} from '../SavedStyles';
import type {Job,Clip,Word,Health,Settings,UploadMetadata,Range,Effect,EffectType,Sound,EngagementSettings} from '../types';
import {formatTime,trimError,clock,parseClock,playSegments,outputLength,normalizeCuts,inCut,autoBeats,tightLength,effectsInside,fitEffects} from '../logic.mjs';
import {onScreen,busy,api} from '../api';
import {Label,StylePicker,TemplateGallery,MotionControls,TypographyControls} from './controls';
import {confirmAction} from '../ui/Confirm';
const withZooms=(layout:StackLayout|null,zooms:[number,number][])=>layout?{...layout,zooms}:null;
const overlaps=(a:Range,b:Range)=>Math.min(a.end,b.end)-Math.max(a.start,b.start)>1e-6;
function ClockInput({label,value,onChange,onPlayhead}:{label:string;value:number;onChange:(v:number)=>void;onPlayhead:()=>void}){
 const [text,setText]=useState(clock(value));useEffect(()=>setText(clock(value)),[value]);
 const commit=()=>{const t=parseClock(text);if(Number.isFinite(t))onChange(Number(t.toFixed(2)));else setText(clock(value));};const nudge=(d:number)=>onChange(Number(Math.max(0,value+d).toFixed(2)));
 return <div className="clock-field"><span className="clock-name">{label}</span><div className="clock-row"><button type="button" aria-label={`${label} half a second earlier`} title="Half a second earlier" onClick={()=>nudge(-.5)}><Minus size={14}/></button><input aria-label={`${label} time`} inputMode="decimal" value={text} onChange={e=>setText(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit();}}}/><button type="button" aria-label={`${label} half a second later`} title="Half a second later" onClick={()=>nudge(.5)}><Plus size={14}/></button><button type="button" className="clock-here" aria-label={`Set ${label.toLowerCase()} to the playhead`} title="Set to playhead" onClick={onPlayhead}><Crosshair size={14}/></button></div></div>;
}
function TrimBar({start,end,clipStart,clipEnd,duration,onSeek}:{start:number;end:number;clipStart:number;clipEnd:number;duration:number;onSeek:(t:number)=>void}){
 const lo=Math.max(0,Math.min(start,clipStart)-30),hi=Math.min(duration,Math.max(end,clipEnd)+30),span=Math.max(1,hi-lo),pct=(t:number)=>`${Math.min(100,Math.max(0,(t-lo)/span*100))}%`;
 return <div className="trim-bar" role="presentation" title="Click to jump the preview here" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();onSeek(lo+(e.clientX-r.left)/r.width*span);}}><i className="trim-range" style={{left:pct(start),width:`calc(${pct(end)} - ${pct(start)})`}}/><span className="trim-label start">{clock(lo)}</span><span className="trim-label end">{clock(hi)}</span></div>;
}
type EditorDoc={start:number;end:number;title:string;edits:Record<string,string>;style:string;settings:Partial<Settings>&EngagementSettings;cuts:Range[];parts:Range[];fx:Effect[]};
const isTyping=(el:EventTarget|null)=>{const e=el as HTMLElement|null;if(!e)return false;if(e.isContentEditable||e.tagName==='TEXTAREA'||e.tagName==='SELECT')return true;return e.tagName==='INPUT'&&!/^(checkbox|radio|range|button|file|color)$/.test((e as HTMLInputElement).type);};
const LENGTH_KEYS=['editTemplate','coldOpen','coldOpenSeconds','coldOpenAt','skullEnding','revealFx','loopEnding','keepPauses','threshold'];
const FX_KEYS:Record<string,EffectType>={z:'zoom',s:'shake',f:'flash',r:'replay',p:'pop'};
const WORD_MODES:[string,string][]=[['preview','Preview'],['start','Set start'],['end','Set end'],['cut','Cut'],['pop','Pop word'],['edit','Edit captions']];
const MODE_HELP:Record<string,string>={preview:'Click a word to hear it in the original video.',start:'Click the first word you want in this clip.',end:'Click the last word you want in this clip.',cut:'Click the first and last word to remove (or drag across them). Click a struck-out word to restore it.',pop:'Click a word to pop it on screen as big text.',edit:'Choose a word and correct its text. The original audio stays the same.'};
export default function Editor({job,clip,health,saving,onClose,onSave}:{job:Job;clip:Clip;health:Health|null;saving:boolean;onClose:()=>void;onSave:(patch:unknown,exportNow:boolean)=>Promise<void>}){
 const aiReady=useAi().ready;
 const video=useRef<HTMLVideoElement>(null);
 const {doc,set,undo,redo,canUndo,canRedo}=useUndo<EditorDoc>({start:Number(clip.start.toFixed(2)),end:Number(clip.end.toFixed(2)),title:clip.title,edits:clip.wordEdits||{},style:String(clip.settings.style||job.options.style),settings:{...job.options,...clip.settings,contextText:onScreen(String(clip.settings.contextText??job.options.contextText??''),job.title)},cuts:clip.cuts||[],parts:clip.parts||[],fx:clip.effects||[]});
 const {start,end,title,edits,style,cuts,parts,fx}=doc,effects=doc.settings;
 const docNow=useRef(doc);docNow.current=doc;
 const setStart=(v:number)=>set({start:v},'start'),setEnd=(v:number)=>set({end:v},'end'),setTitle=(v:string)=>set({title:v},'title'),setEffects=(v:Partial<Settings>&EngagementSettings)=>set({settings:v},'settings'),setStyle=(v:string)=>set({style:v}),setEdits=(v:Record<string,string>)=>set({edits:v},'edits'),setFx=(v:Effect[],key='')=>set({fx:v},key);
 const [words,setWords]=useState<Word[]>([]),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState('preview'),[editing,setEditing]=useState<number|null>(null),[span,setSpan]=useState(12),[musicName,setMusicName]=useState(job.musicName||''),[uploadingMusic,setUploadingMusic]=useState(false),[tab,setTab]=useState('style'),[uploadMetadata,setUploadMetadata]=useState<UploadMetadata>(clip.metadata||{title:clip.title,description:clip.contextText||'',tags:[]}),[metadataEdited,setMetadataEdited]=useState(false);
 const [faces,setFaces]=useState<{time:number;centerX:number}[]>([]),[sounds,setSounds]=useState<Sound[]>([]),[selectedFx,setSelectedFx]=useState<string|null>(null),[pick,setPick]=useState<{a:number;b:number}|null>(null),[titleOptions,setTitleOptions]=useState<string[]>(clip.titleOptions||[]),[hookBusy,setHookBusy]=useState(false),[labelBusy,setLabelBusy]=useState(false);
 const anchor=useRef<number|null>(null),dragging=useRef(false),secondClick=useRef(false);
 // Facecam layout: the detected cam box (found on export, or now on request) and whether a search is running.
 const [facecam,setFacecam]=useState<Facecam>(null),[camBusy,setCamBusy]=useState(false);
 // Cam Split's reaction zooms from the last export (source time), so the preview cuts in where the export does.
 const [camZooms,setCamZooms]=useState<[number,number][]>([]);
 useEffect(()=>{api<{words:Word[]}>(`/api/jobs/${job.id}/transcript`).then(t=>{setWords(t.words||[]);setLoaded(true);}).catch(e=>setError(e.message));fetch(`/api/jobs/${job.id}/clips/${clip.id}/framing`).then(r=>r.ok?r.json():null).then(d=>{if(Array.isArray(d?.samples))setFaces(d.samples);setFacecam(d?.facecam||null);setCamZooms(Array.isArray(d?.camZooms)?d.camZooms:[]);}).catch(()=>{});fetch('/api/sounds').then(r=>r.ok?r.json():[]).then(d=>setSounds(Array.isArray(d)?d:d?.sounds||[])).catch(()=>{});const up=()=>{dragging.current=false;};window.addEventListener('pointerup',up);return()=>window.removeEventListener('pointerup',up);},[]);
 const template=health?.templates.find(t=>t.id===effects.editTemplate),fontFamily=health?.fonts.find(f=>f.id===effects.font)?.family||template?.fontFamily,accent=effects.accentColor&&effects.accentColor!=='auto'?String(effects.accentColor):template?.accent||'#ffe36c';
 const safeStart=Number.isFinite(start)?start:clip.start,safeEnd=Number.isFinite(end)?end:clip.end;
 const sourceAspect=(job.metadata?.width||16)/(job.metadata?.height||9),stacked=effects.framing==='stack'&&effects.outputFormat!=='video';
 async function findFacecam(){setCamBusy(true);try{const r=await api<{facecam:Facecam}>(`/api/jobs/${job.id}/clips/${clip.id}/facecam`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({start:safeStart,end:safeEnd})});setFacecam(r.facecam);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setCamBusy(false);}}
 // Choosing the facecam layout looks for the cam right away, once.
 const looked=useRef(false);useEffect(()=>{if(stacked&&!facecam&&!camBusy&&!looked.current){looked.current=true;findFacecam();}},[stacked,facecam]);
 const segments=useMemo(()=>playSegments(safeStart,safeEnd,cuts,parts),[safeStart,safeEnd,cuts,parts]),total=outputLength(segments),cutSeconds=normalizeCuts(cuts,safeStart,safeEnd).reduce((n:number,c:Range)=>n+c.end-c.start,0);
 const played=useMemo(()=>segments.reduce((n:number,s:Range)=>n+(tightLength(words,s.start,s.end,{threshold:Number(effects.threshold??.6)})||s.end-s.start),0),[segments,words,effects.threshold]);
 const textWords=useMemo(()=>words.map((w,i)=>({...w,text:edits[i]??w.text})),[words,edits]),shownWords=useMemo(()=>textWords.filter(w=>!inCut(w.start+.01,cuts)),[textWords,cuts]);const captionWords=useMemo(()=>shownWords.filter(w=>String(w.text).trim()),[shownWords]);
 const beats=useMemo(()=>autoBeats(shownWords.filter(w=>segments.some((s:Range)=>w.start>=s.start&&w.start<s.end)),segments),[shownWords,segments]);
 const coldAt=effects.coldOpenAt!=null?Number(effects.coldOpenAt):fx.find(e=>e.type==='replay')?.at??(Number.isFinite(clip.peakAt)?clip.start+Number(clip.peakAt):safeStart+(safeEnd-safeStart)*.65);
 const hookPreview=String(effects.hookText||'')||(title.split(/\s+/).length>3?title:words.filter(w=>w.start>=start&&w.start<end).slice(0,9).map(w=>w.text).join(' '));
 const playhead=()=>video.current?.currentTime??safeStart;
 async function uploadMusic(file?:File){if(!file)return;setUploadingMusic(true);setError('');try{const f=new FormData();f.append('music',file);const r=await fetch(`/api/jobs/${job.id}/music`,{method:'POST',body:f});const d=await r.json();if(!r.ok)throw new Error(d.error);setMusicName(d.musicName);setEffects({...effects,musicEnabled:true,musicTrack:''});}catch(e){setError((e as Error).message);}finally{setUploadingMusic(false);}}
 function editMetadata(patch:Partial<UploadMetadata>){setMetadataEdited(true);setUploadMetadata(old=>({...old,...patch}));}
 async function submit(exportNow:boolean){setError('');try{await onSave({start,end,title,wordEdits:{...Object.fromEntries(Object.keys(clip.wordEdits||{}).filter(k=>!(k in edits)).map(k=>[k,null])),...edits},settings:{...effects,style},cuts:normalizeCuts(cuts,start,end),parts,effects:effectsInside(fx,start,end,parts),allowLong:long,metadata:metadataEdited?{...uploadMetadata,tags:uploadMetadata.tags.map(t=>t.trim()).filter(Boolean)}:undefined},exportNow);}catch(e){setError((e as Error).message);}}
 async function autoLabels(){setLabelBusy(true);setError('');try{const r=await api<{labels:Effect[];effects:Effect[]}>(`/api/jobs/${job.id}/clips/${clip.id}/labels/ai`,{method:'POST',body:JSON.stringify({start,end,effects:fx})});setFx(r.effects);if(!r.labels.length)setError('The AI found no physical action to label in this clip.');}catch(e){setError((e as Error).message);}finally{setLabelBusy(false);}}
 async function newHook(){setHookBusy(true);setError('');try{const r=await api<{hook:string;titleOptions?:string[]}>(`/api/jobs/${job.id}/clips/${clip.id}/hook/ai`,{method:'POST',body:JSON.stringify({start,end,title})});setEffects({...effects,hookEnabled:true,hookText:r.hook});if(r.titleOptions?.length)setTitleOptions(o=>[...new Set([...r.titleOptions!,...o])]);}catch(e){setError((e as Error).message);}finally{setHookBusy(false);}}
 // Shorts: a clipper's edit plays up to 90 s as it is (Reels, 90 s clips); nothing is shortened on its own. Past 90 s the
 // footer offers "Fit to 90 s" (the clip finder's rule: drop setup, keep the payoff; one undo step) or "Keep it longer"
 // (allowLong, up to 3 minutes).
 const wide=effects.outputFormat==='video',[long,setLong]=useState(clip.allowLong===true),[fitNote,setFitNote]=useState<{to:number;key:string}|null>(null);
 // The server's played length for a range, once asked, wins over the editor's looser estimate.
 // Keyed on everything that changes how long the edit plays: the range, cuts, parts, freezes and replays, and the settings
 // that add time (cold open, skull ending, reveal hold) or trim it (pauses, loop ending).
 const lengthKey=(s:number,e:number,c:Range[],f:Effect[])=>JSON.stringify([s,e,c,parts,f.filter(x=>x.type==='freeze'||x.type==='replay').map(x=>[x.at,x.duration]),LENGTH_KEYS.map(k=>(effects as Record<string,unknown>)[k])]);
 const [measured,setMeasured]=useState<{key:string;played:number}|null>(null),rangeKey=lengthKey(start,end,cuts,fx),plays=measured?.key===rangeKey?measured.played:played,overShorts=!wide&&plays>90.05,overMinute=!wide&&plays>60.05,fitLive=useRef(0),[fitStuck,setFitStuck]=useState('');
 type Fit={start:number;end:number;played:number;measured?:number;fitted:boolean;cuts:Range[];effects:Effect[]};
 const lengthOf=(r:Fit)=>Number.isFinite(r.measured)?Number(r.measured):!r.fitted&&Number.isFinite(r.played)?r.played:null;
 const askFit=(sent:unknown[])=>api<Fit>(`/api/jobs/${job.id}/clips/${clip.id}/fit`,{method:'POST',body:JSON.stringify({start,end,cuts:normalizeCuts(cuts,start,end),parts,effects:sent,settings:{...effects,style}})});
 // Fit to 90 s: shortens the edit, or says why it can't.
 async function fitNow(){const id=++fitLive.current,key=rangeKey,sent=effectsInside(fx,start,end,parts),trim=JSON.stringify([start,end,cuts]);setFitStuck('');try{const r=await askFit(sent);
  // A trim or cut made while the fit was on its way wins: the fit is dropped, and Fit can be pressed again.
  if(id!==fitLive.current||JSON.stringify([docNow.current.start,docNow.current.end,docNow.current.cuts])!==trim)return;if(!r.fitted){const m=lengthOf(r);if(m!==null){setMeasured({key,played:m});if(m>90.05)setFitStuck(key);}return;}const next=lengthKey(r.start,r.end,r.cuts,r.effects);setLong(false);setMeasured({key:next,played:r.played});setFitNote({to:r.played,key:next});// Effects added or moved while the request ran are kept (fitEffects).
  set(d=>({start:r.start,end:r.end,cuts:r.cuts,fx:fitEffects(d.fx,sent,r.effects,r.start,r.end,parts)}));}catch(e){setError((e as Error).message);}}
 // The editor's own estimate leaves out freezes, replays, the cold open and the skull ending, so the server measures any edit
 // past 50 s (or past 90 s of source), kept-longer ones too, so the length shown is the length it plays. Measuring changes nothing.
 const measureLive=useRef(0);
 async function measure(){const id=++measureLive.current,key=rangeKey;try{const r=await askFit(effectsInside(fx,start,end,parts));const len=lengthOf(r);if(id===measureLive.current&&len!==null)setMeasured(m=>m?.key===key?m:{key,played:len});}catch{/* the estimate stands */}}
 useEffect(()=>{if(wide||!loaded||!words.length||(played<=50&&end-start<=90)||measured?.key===rangeKey)return;const timer=setTimeout(measure,500);return()=>{clearTimeout(timer);measureLive.current++;};},[rangeKey,loaded,wide,played>50]);
 const keepLonger=()=>{if(fitNote?.key===rangeKey)undo();setLong(true);setFitNote(null);};
 // The play length decides (up to 90 s, or 3 minutes kept longer), not the source span: pauses are trimmed, so a Short's
 // range may run to 3 minutes of the stream. Fit to 90 s also brings the range back within 90 s.
 const trimProblem=trimError(start,end,job.metadata?.duration||0,Math.min(20,job.moments?.[String(effects.editTemplate)]?.min??20),180);
 const problem=trimProblem||(overShorts&&!long?`Plays about ${plays.toFixed(0)} s after pauses are trimmed, over 90 s. Fit it, or keep it longer.`:'')||(plays>180.05?`Plays about ${plays.toFixed(0)} s; keep it under 3 minutes.`:'')||(parts.some(p=>p.end-p.start<2||p.end-p.start>30)?'Each extra part must be 2–30 seconds.':'')
  // The same overlap rules the server applies on save (server/clip-edits.mjs), shown before Save instead of after.
  ||(parts.some(p=>overlaps(p,{start,end}))?'An extra part overlaps the clip. Move it or remove it in Transcript & cuts.':'')
  ||(parts.some((p,i)=>parts.some((q,k)=>k>i&&overlaps(p,q)))?'Two extra parts overlap. Move one or remove it in Transcript & cuts.':'');
 const pickRange=pick&&words[pick.a]&&words[pick.b]?{start:words[pick.a].start,end:words[pick.b].end}:null,pickInside=!!pickRange&&pickRange.start>=start-.01&&pickRange.end<=end+.01,pickOutside=!!pickRange&&(pickRange.end<=start||pickRange.start>=end);
 function cutPicked(){if(!pickRange||!pickInside)return;set({cuts:normalizeCuts([...cuts,pickRange],start,end)});setPick(null);secondClick.current=false;}
 function partFromPick(){if(!pickRange||!pickOutside||parts.length>=3)return;set({parts:[...parts,{start:Number(pickRange.start.toFixed(2)),end:Number(pickRange.end.toFixed(2))}]});setPick(null);secondClick.current=false;}
 const popText=(t:string)=>t.replace(/[^\p{L}\p{N}'’!?]/gu,'').toUpperCase().slice(0,24);
 function addFx(type:EffectType,extra:Partial<Effect>={},at=playhead()){if(type==='pop'&&extra.text===undefined){const w=textWords.find(w=>at>=w.start-.15&&at<=w.end+.25);if(w)extra={...extra,text:popText(w.text)};}const e=newEffect(type,at,sounds,extra);setFx([...fx,e]);setSelectedFx(e.id);}
 function wordDown(i:number){if(mode!=='cut')return;const w=words[i],c=cuts.findIndex(c=>w.start+.01>=c.start&&w.start+.01<c.end);if(c>=0){set({cuts:cuts.filter((_,k)=>k!==c)});return;}
  if(secondClick.current&&anchor.current!==null){setPick({a:Math.min(anchor.current,i),b:Math.max(anchor.current,i)});secondClick.current=false;}else{anchor.current=i;setPick({a:i,b:i});secondClick.current=true;}dragging.current=true;}
 function wordEnter(i:number){if(mode!=='cut'||!dragging.current||anchor.current===null||anchor.current===i)return;secondClick.current=false;setPick({a:Math.min(anchor.current,i),b:Math.max(anchor.current,i)});}
 function clickWord(w:Word,i:number){if(mode==='start')setStart(w.start);else if(mode==='end')setEnd(w.end);else if(mode==='edit')setEditing(i);else if(mode==='pop')addFx('pop',{text:String(edits[i]??w.text).replace(/[^\p{L}\p{N}'’!?]/gu,'').toUpperCase().slice(0,24)},w.start);if(mode==='cut')return;if(video.current){video.current.currentTime=w.start;if(mode==='preview')video.current.play().catch(()=>{});}}
 // Leaving with unsaved changes asks first (the rail checks data-unsaved on the page too).
 // "Keep it longer" lives outside the undo history (and can undo the fit it answers), so it counts on its own.
 const unsaved=canUndo||metadataEdited||long!==(clip.allowLong===true),number=String(job.clips.findIndex(c=>c.id===clip.id)+1).padStart(2,'0');
 const leave=async()=>{if(unsaved&&!await confirmAction({title:'Leave the clip editor?',body:'Changes you haven’t saved will be lost.',action:'Leave',cancel:'Keep editing',danger:true}))return;onClose();};
 // The page's keys work wherever focus is: Space plays, I/O set the trim, X cuts, Z/S/F/R/P add effects, Esc goes back.
 useEffect(()=>{addEventListener('keydown',onKey);return()=>removeEventListener('keydown',onKey);});
 // Whether focus arrived by a click (a clicked checkbox keeps focus) or by the keyboard. Chrome's :focus-visible can't tell
 // inside keydown: any key press turns it on.
 const pointerFocus=useRef(false);
 useEffect(()=>{let pointer=false;const down=()=>{pointer=true;},key=()=>{pointer=false;},focus=()=>{pointerFocus.current=pointer;};
  addEventListener('pointerdown',down,true);addEventListener('keydown',key,true);addEventListener('focusin',focus,true);
  return()=>{removeEventListener('pointerdown',down,true);removeEventListener('keydown',key,true);removeEventListener('focusin',focus,true);};},[]);
 function onKey(e:KeyboardEvent){const k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey,typing=isTyping(e.target),el=e.target instanceof Element?e.target:null,keyboardFocus=!!el&&!pointerFocus.current;
  // Only keys pressed in the editor (or with nothing focused): the rail beside it has buttons and confirms of its own.
  if(el&&el!==document.body&&!el.closest('.ed'))return;
  if(e.key==='Escape'&&e.defaultPrevented)return;// a menu (ui/Menu) just closed on this Esc
  // Esc closes the open section keyboard focus is in first; the next Esc goes back. After a mouse click it goes back at once.
  if(e.key==='Escape'&&!typing&&!document.querySelector('dialog[open]')){e.preventDefault();const open=keyboardFocus?el?.closest('details[open]'):null;if(open instanceof HTMLDetailsElement){open.open=false;open.querySelector('summary')?.focus();return;}leave();return;}
  if(mod&&!typing&&(k==='z'||k==='y')){e.preventDefault();if(k==='y'||e.shiftKey)redo();else undo();return;}
  if(typing||mod||e.altKey)return;const v=video.current;
  // Space ticks a checkbox or opens a section reached with the keyboard, as it does everywhere else; otherwise it plays
  // (a box just clicked with the mouse keeps focus, and Space should still play).
  if(e.key===' '&&keyboardFocus&&el?.closest('input[type=checkbox],input[type=radio],summary,[role=checkbox],[role=switch]'))return;
  if(e.key===' '){e.preventDefault();if(v){if(v.paused)v.play().catch(()=>{});else v.pause();}}
  else if(k==='i'&&v)setStart(Number(v.currentTime.toFixed(2)));else if(k==='o'&&v)setEnd(Number(v.currentTime.toFixed(2)));
  else if(k==='x'){if(pickInside)cutPicked();}
  else if(FX_KEYS[k])addFx(FX_KEYS[k]);
  else if((e.key==='Delete'||e.key==='Backspace')&&selectedFx){e.preventDefault();setFx(fx.filter(x=>x.id!==selectedFx));setSelectedFx(null);}
  else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&v&&!(e.target as HTMLElement).closest('[role=tablist]')){e.preventDefault();v.currentTime=Math.max(0,v.currentTime+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?1:.1));}}
 const draft:Clip={...clip,start,end,title,settings:{...effects,style},cuts,parts,effects:fx,wordEdits:edits,allowLong:long,dirty:clip.dirty||canUndo};
 // "Reset style": the project's own look (what new clips in it get), keeping this clip's trims, cuts and words.
 const projectLook={...job.options,hookText:'',contextText:onScreen(String(job.options.contextText??''),job.title)} as Partial<Settings>&EngagementSettings,projectStyle=String(job.options.style);
 const styleChanged=style!==projectStyle||[...new Set([...Object.keys(projectLook),'hookEnabled','editTemplate'])].some(k=>JSON.stringify((effects as Record<string,unknown>)[k]??null)!==JSON.stringify((projectLook as Record<string,unknown>)[k]??null));
 const resetStyle=async()=>{if(await confirmAction({title:'Reset this clip’s style?',body:'Its template, captions, hook and look go back to the project defaults. Trims and cuts stay.',action:'Reset style',danger:true}))set({settings:projectLook,style:projectStyle},'reset-style');};
 const playsText=`Plays about ${plays.toFixed(0)} s`,hookSummary=effects.hookEnabled?`“${hookPreview.length>34?hookPreview.slice(0,33)+'…':hookPreview}”`:'Off';
 const blocked=saving||uploadingMusic||!!problem||!loaded;
 /** One collapsible part of Style & hook, with its current value in the summary line. */
 const section=(name:string,summary:string,body:React.ReactNode,open=false)=><details className="ed-section" open={open}><summary><span className="ed-section-name">{name}</span><span className="ed-section-value">{summary}</span></summary><div className="ed-section-body">{body}</div></details>;
 const styleTools=<>
  <StyleShelf look={{...effects,style}} onError={setError} onApply={s=>set({settings:{...effects,...s} as typeof effects,style:String(s.style??style)},'apply-style')}/>
  {section('Template',template?.name||'Custom edit',<><TemplateGallery heading={false} value={effects} templates={health?.templates||[]} onChange={v=>{set({settings:v,style:String(v.style||style)});}}/>
   {!!effects.watermark&&<button type="button" className="secondary small" onClick={()=>setEffects({...effects,watermark:''})}>Remove watermark</button>}</>)}
  {section('Captions',effects.captionsEnabled===false?'Off':`${style} · ${String(effects.captionReveal||'progressive')}`,<>
   <div className="quick-grid"><label><Label>Caption style</Label><StylePicker value={style} styles={health?.styles||['clean']} onChange={setStyle}/></label><label className="check-option"><input type="checkbox" checked={effects.captionsEnabled!==false} onChange={e=>setEffects({...effects,captionsEnabled:e.target.checked})}/>Show synchronized speech captions</label></div>
   <TypographyControls part="captions" value={effects} onChange={setEffects} fonts={health?.fonts||[]}/>
   {loaded&&words.length>0&&<CaptionTranslate jobId={job.id} words={words} edits={edits} setEdits={v=>set({edits:v},'translate')} ranges={[{start:safeStart,end:safeEnd},...parts]} spoken={job.transcriptSummary?.language||'en'}/>}</>)}
  {section('Hook',hookSummary,<>
   <label className="check-option"><input type="checkbox" checked={!!effects.hookEnabled} onChange={e=>setEffects({...effects,hookEnabled:e.target.checked})}/>On-screen hook</label>
   <label className={`hook-field ${effects.hookEnabled?'':'hook-off'}`}><Label>On-screen hook · who did what · {String(effects.hookText||'').length} / 80</Label>{!effects.hookEnabled&&<small className="hook-off-note">This clip doesn’t show a hook. Type one (or tick On-screen hook) to add it.</small>}<textarea aria-label="Opening hook text" maxLength={80} rows={2} value={String(effects.hookText||'')} placeholder={title.split(/\s+/).length>3?title:words.filter(w=>w.start>=start&&w.start<end).slice(0,9).map(w=>w.text).join(' ')} onChange={e=>setEffects({...effects,hookText:e.target.value,...(e.target.value.trim()?{hookEnabled:true}:{})})}/><span className="hook-actions"><button type="button" className="secondary small" disabled={hookBusy||!aiReady} title={aiReady?'Write a new hook with AI':aiOffReason} onClick={newHook}>{hookBusy?<Loader2 className="spin" size={14}/>:<Sparkles size={14}/>}New hook</button><AiChip/><small>Keep it to about 6 words that match the payoff. Blank uses the clip title.</small></span></label>
   <label className="hook-field"><Label>Second line on the video · {String(effects.contextText||'').length} / 140</Label><textarea aria-label="On-video context" rows={2} maxLength={140} value={String(effects.contextText||'')} placeholder="Who and what, shown under the hook for the whole clip" onChange={e=>setEffects({...effects,contextText:e.target.value})}/></label>
   <TypographyControls part="hook" value={effects} onChange={setEffects} fonts={health?.fonts||[]}/>
   <label className="hook-field"><Label>Series / part badge</Label><input aria-label="Series label" maxLength={24} value={String(effects.seriesLabel||'')} onChange={e=>setEffects({...effects,seriesLabel:e.target.value})}/></label></>,true)}
  {section('Look',`${String(effects.framing||'center')} framing · ${String(effects.motionIntensity||'balanced')} motion`,<>
   <MotionControls part="look" value={effects} onChange={setEffects}/>
   {stacked&&<StackEditor video={video} sourceAspect={sourceAspect} value={effects} onChange={setEffects} facecam={facecam} busy={camBusy} onDetect={findFacecam}/>}
   <EngagementControls show="quick" value={effects} onChange={setEffects} playhead={playhead}/>
   <EngagementControls show="advanced" part="look" value={effects} onChange={setEffects} playhead={playhead}/></>)}
  {section('Sound',`${effects.musicEnabled?'Music':'No music'} · accents ${String(effects.soundEffects||'off')}`,<>
   <MusicLibrary value={effects} onChange={setEffects} musicName={musicName} uploading={uploadingMusic} onUpload={uploadMusic}/>
   <MotionControls part="sound" value={effects} onChange={setEffects}/>
   <EngagementControls show="advanced" part="sound" value={effects} onChange={setEffects} playhead={playhead}/></>)}</>;
 const TABS=[['style','Style & hook'],['transcript','Transcript & cuts'],['metadata','Upload details']] as const;
 return <section className="ed" aria-labelledby="editor-title" data-unsaved={unsaved||undefined}>
  <header className="ed-head">
   <button type="button" className="btn-text" onClick={leave} title="Back to the clips (Esc)"><ArrowLeft size={16}/>Clips</button>
   <div className="ed-title"><span className="num">Clip {number}</span><h1 id="editor-title" title={title}>{title||'Untitled clip'}</h1></div>
   <UndoBar canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo}/>
   <button type="button" className="btn" disabled={blocked} title="Keeps your changes without making a new video yet; the clip shows Update video" onClick={()=>submit(false)}>Save without updating</button>
   <button type="button" className="btn-primary" disabled={blocked} title="Saves your changes and makes the new video in the background" onClick={()=>submit(true)}>{saving?<Loader2 className="spin" size={16}/>:<Check size={16}/>}Save</button>
  </header>
  {error&&<p role="alert" className="ed-error">{error}<button type="button" className="icon-btn" aria-label="Dismiss" onClick={()=>setError('')}><X size={14}/></button></p>}
  <div className="ed-body">
   <div className="ed-stage">
    <LivePreview onCaptionMove={p=>setEffects({...effects,captionX:p?p.x:null,captionY:p?p.y:null})} video={video} src={job.sourceUrl||''} segments={segments} words={captionWords} settings={{...effects,style}} hook={hookPreview} sourceAspect={(job.metadata?.width||16)/(job.metadata?.height||9)} samples={faces} stack={stacked?withZooms(stackLayout(effects,facecam,sourceAspect),effects.camTakeover==='zoom'?camZooms:[]):null} fontFamily={fontFamily} accent={accent} effects={fx} coldOpenAt={coldAt}/>
    <div className="trim-fields clock-fields"><ClockInput label="Start" value={start} onChange={setStart} onPlayhead={()=>setStart(Number(playhead().toFixed(2)))}/><ClockInput label="End" value={end} onChange={setEnd} onPlayhead={()=>setEnd(Number(playhead().toFixed(2)))}/></div>
    <TrimBar start={start} end={end} clipStart={clip.start} clipEnd={clip.end} duration={job.metadata?.duration||clip.end+30} onSeek={t=>{if(video.current)video.current.currentTime=t;}}/>
    <details className="exact-trim"><summary>Exact seconds</summary><div className="trim-fields"><label><Label>Start (seconds)</Label><input aria-label="Start seconds" type="number" min="0" step="0.01" value={Number.isFinite(start)?start:''} onChange={e=>setStart(e.target.valueAsNumber)}/></label><label><Label>End (seconds)</Label><input aria-label="End seconds" type="number" min="0" step="0.01" value={Number.isFinite(end)?end:''} onChange={e=>setEnd(e.target.valueAsNumber)}/></label></div></details>
    <EffectsLane video={video} segments={segments} effects={fx} beats={beats} autoOn={effects.autoEffects!==false} selected={selectedFx} sounds={sounds} onSelect={setSelectedFx} onChange={setFx}/>
    {!!effects.actionLabels&&<button type="button" className="secondary small-action" disabled={labelBusy||!aiReady} onClick={autoLabels} title={aiReady?'Write *ACTION* labels from what is said in this clip':aiOffReason}>{labelBusy?'Writing labels…':fx.some(e=>e.type==='label'&&e.auto)?'Rewrite action labels':'Auto action labels'}</button>}
    <label className="ed-field"><Label>Clip title</Label><input aria-label="Clip title" value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label><TitleChips options={titleOptions} current={title} onPick={setTitle}/>
    <ShortcutsHelp/>
   </div>
   <div className="ed-tools">
    <div className="tabs" role="tablist" aria-label="Clip editing tools" onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();const ids:string[]=TABS.map(t=>t[0]);const next=e.key==='Home'?ids[0]:e.key==='End'?ids[2]:ids[(ids.indexOf(tab)+(e.key==='ArrowRight'?1:2))%3];setTab(next);document.getElementById(next+'-tab')?.focus();}}}>{TABS.map(([id,name])=><button key={id} type="button" role="tab" id={id+'-tab'} tabIndex={tab===id?0:-1} aria-controls={id+'-panel'} aria-selected={tab===id} onClick={()=>setTab(id)}>{name}</button>)}</div>
    <div role="tabpanel" id="style-panel" aria-labelledby="style-tab" className="ed-panel ed-style" hidden={tab!=='style'}>{styleTools}</div>
    <div role="tabpanel" id="transcript-panel" aria-labelledby="transcript-tab" className="ed-panel" hidden={tab!=='transcript'}><div className="transcript-panel">
     <details className="source-context-review"><summary>Surrounding source context</summary><p><strong>Before:</strong> {clip.sourceContext?.before||'Generate context & metadata to load surrounding transcript.'}</p><p><strong>After:</strong> {clip.sourceContext?.after||'No following context loaded.'}</p></details>
     <div className="transcript-heading"><div><Captions size={19}/><h3>Transcript</h3></div><span>Click a word</span></div>
     <div className="word-tools">{WORD_MODES.map(([id,name])=><button key={id} className={`${mode===id?'chosen':''} mode-${id}`} onClick={()=>{setMode(id);setEditing(null);setPick(null);secondClick.current=false;}}>{id==='cut'&&<Scissors size={13}/>}{name}</button>)}</div>
     <p className="transcript-help">{MODE_HELP[mode]}</p>
     {mode==='cut'&&pickRange&&<div className="pick-bar" role="status"><span>{pick!.b-pick!.a+1} word{pick!.b===pick!.a?'':'s'} · {(pickRange.end-pickRange.start).toFixed(1)} s selected</span>{pickInside&&<button type="button" className="primary small" onClick={cutPicked}><Scissors size={14}/>Cut them (X)</button>}{pickOutside&&<button type="button" className="secondary small" disabled={parts.length>=3} onClick={partFromPick}><Plus size={14}/>Add as a part</button>}{!pickInside&&!pickOutside&&<small>Select words fully inside or fully outside the clip.</small>}<button type="button" className="text-button" onClick={()=>{setPick(null);secondClick.current=false;}}>Clear</button></div>}
     <div className={`transcript-words mode-${mode}`}>{words.map((w,i)=>{if(w.end<clip.start-span||w.start>clip.end+span)return null;const selected=w.end>start&&w.start<end,cut=inCut(w.start+.01,cuts),inPart=parts.some(p=>w.end>p.start&&w.start<p.end),picked=!!pick&&i>=pick.a&&i<=pick.b;return editing===i?<input key={i} className="word-edit" autoFocus aria-label="Correct caption word" value={edits[i]??w.text} maxLength={120} onChange={e=>setEdits({...edits,[i]:e.target.value})} onKeyDown={e=>{if(e.key==='Enter')setEditing(null);}} onBlur={()=>setEditing(null)}/>:<button key={i} className={`word ${selected?'selected':''} ${cut?'cut':''} ${inPart?'in-part':''} ${picked?'picked':''} ${edits[i]!==undefined?'corrected':''}`} title={`${formatTime(w.start)} – ${formatTime(w.end)}${cut?' · cut — click in Cut mode to restore':''}`} onPointerDown={()=>wordDown(i)} onPointerEnter={()=>wordEnter(i)} onClick={()=>clickWord(w,i)}>{edits[i]===''?'·':edits[i]??w.text}</button>;})}{!words.length&&!error&&(loaded?<span className="raw-note">No transcript: this is a raw clip, cut as it happened. Set the start and end under the preview, or press I and O to mark the playhead.</span>:<span className="loading-words"><Loader2 className="spin" size={18}/>Loading transcript</span>)}</div>
     <button className="text-button" onClick={()=>setSpan(span+30)}>Show more surrounding words</button>
     <CutsAndParts cuts={normalizeCuts(cuts,safeStart,safeEnd)} parts={parts} words={textWords} onRestore={i=>set({cuts:normalizeCuts(cuts,safeStart,safeEnd).filter((_:Range,k:number)=>k!==i)})} onParts={(p,key)=>set({parts:p},key)} playhead={playhead} ClockInput={ClockInput}/>
     <div className="editor-tip"><Check size={17}/><p>Trim points follow source time. Captions are retimed automatically after cuts and silence removal.</p></div>
    </div></div>
    <div role="tabpanel" id="metadata-panel" aria-labelledby="metadata-tab" className="ed-panel metadata-panel" hidden={tab!=='metadata'}><h3>Upload details</h3><p>These fields are used by automation and saved in the metadata download.</p><label>Upload title<input aria-label="Upload title" maxLength={100} value={uploadMetadata.title} onChange={e=>editMetadata({title:e.target.value})}/></label><label>Description<textarea aria-label="Upload description" rows={9} value={uploadMetadata.description} onChange={e=>editMetadata({description:e.target.value})}/></label><label>Tags · comma separated<input aria-label="Upload tags" value={uploadMetadata.tags.join(', ')} onChange={e=>editMetadata({tags:e.target.value.split(',').map(t=>t.trim())})}/></label><label>Category ID<input aria-label="YouTube category ID" value={uploadMetadata.categoryId||'22'} onChange={e=>editMetadata({categoryId:e.target.value})}/></label><small>Review names, context and claims. No upload occurs when saving this editor.</small></div>
   </div>
  </div>
  <footer className="ed-foot">
   <span className={problem?'ed-status bad':overMinute?'ed-status warn':'ed-status'} role="status">{problem||(`${playsText}${wide?'':overShorts?' · kept longer than 90 s':overMinute?' · over 1 min: YouTube blocks a Short this long if it gets a copyright claim':' · fits Shorts'}${cutSeconds?` · ${cutSeconds.toFixed(1)} s cut`:''}${parts.length?` · ${parts.length} extra part${parts.length===1?'':'s'}`:''}`)}</span>
   {fitNote?.key===rangeKey&&<span className="fit-note"><span>Shortened to {Math.round(fitNote.to)} s</span><button type="button" className="btn-text btn-sm" onClick={undo}>Undo</button><button type="button" className="btn-text btn-sm" onClick={keepLonger}>Keep it longer</button></span>}
   {fitStuck===rangeKey&&overShorts&&<span className="fit-note" role="status">Can’t get this under 90 s without cutting into the payoff. Trim it by hand, or keep it longer.</span>}
   {overShorts&&!trimProblem&&plays<=180.05&&<span className="fit-actions"><button type="button" className="btn btn-sm" onClick={()=>{setLong(false);fitNow();}}>Fit to 90 s</button>{!long&&<button type="button" className="btn-text btn-sm" title="Keep it up to 3 minutes; YouTube allows longer Shorts" onClick={keepLonger}>Keep it longer</button>}</span>}
   <span className="ed-foot-gap"/>
   <details className="footer-ready"><summary><ReadyCheck clip={draft} job={job} compact/><span>Checklist</span></summary><div className="footer-ready-panel"><ReadyCheck clip={draft} job={job}/></div></details>
   {styleChanged&&<button type="button" className="btn-text btn-sm" title="Template, captions, hook and look go back to this project's defaults. Trims and cuts stay." onClick={resetStyle}><RotateCcw size={14}/>Reset style</button>}
  </footer>
 </section>;
}
