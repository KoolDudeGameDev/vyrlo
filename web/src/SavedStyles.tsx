// Saved styles: a look saved once, then applied to a clip, to every kept clip, or used for new projects (server/styles.mjs).
import {useEffect,useState} from 'react';
import {Bookmark,Check,Star,Trash2} from 'lucide-react';
import {api} from './api';
import {confirmAction} from './ui/Confirm';

export type SavedStyle={id:string;name:string;settings:Record<string,unknown>;createdAt:string};
type Book={styles:SavedStyle[];defaultId:string|null};
// One list for every screen: saving in the editor shows up in the project and the New project form at once.
let cache:Book|null=null;const listeners=new Set<(b:Book)=>void>();
const publish=(b:Book)=>{cache=b;listeners.forEach(f=>f(b));return b;};

export function useStyles(){
 const [book,setBook]=useState<Book|null>(cache);
 useEffect(()=>{listeners.add(setBook);if(!cache)api<Book>('/api/styles').then(publish).catch(()=>{});return()=>{listeners.delete(setBook);};},[]);
 return {loaded:!!book,styles:book?.styles||[],defaultId:book?.defaultId||null,
  save:async(name:string,settings:Record<string,unknown>)=>{const s=await api<SavedStyle>('/api/styles',{method:'POST',body:JSON.stringify({name,settings})});publish(await api<Book>('/api/styles'));return s;},
  remove:async(id:string)=>publish(await api<Book>(`/api/styles/${id}`,{method:'DELETE'})),
  setDefault:async(id:string|null)=>publish(await api<Book>('/api/styles/default',{method:'PUT',body:JSON.stringify({id})}))};
}

function Picker({styles,value,onChange,label}:{styles:SavedStyle[];value:string;onChange:(id:string)=>void;label:string}){
 return <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="">{styles.length?'Choose a saved style':'No saved styles yet'}</option>{styles.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>;
}

/** "Save as style…": names this clip's look and adds it to the list. */
function useSaveStyle(look:Record<string,unknown>,onSaved:(id:string)=>void,onError:(m:string)=>void){
 const book=useStyles(),[naming,setNaming]=useState(false),[name,setName]=useState(''),[busy,setBusy]=useState(false);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);try{const s=await book.save(name.trim(),look);onSaved(s.id);setNaming(false);setName('');}catch(err){onError((err as Error).message);}finally{setBusy(false);}}
 const button=<button type="button" className="btn-text btn-sm" onClick={()=>{setNaming(!naming);setName(`My style ${book.styles.length+1}`);}}>Save as style…</button>;
 const form=naming&&<><form className="style-shelf-row" onSubmit={save}><input aria-label="Style name" autoFocus maxLength={40} value={name} onChange={e=>setName(e.target.value)}/><button className="btn btn-sm" disabled={busy||!name.trim()}><Check size={14}/>Save style</button><button type="button" className="btn-text btn-sm" onClick={()=>setNaming(false)}>Cancel</button></form>
  <small className="style-shelf-note">Saves the template, captions, hook display, look and sound. Hook text, trims and boxes stay with each clip.</small></>;
 return {button,form};
}

/** Editor: apply a saved style to this clip, or save this clip's look as a new one. */
export function StyleShelf({look,onApply,onError}:{look:Record<string,unknown>;onApply:(settings:Record<string,unknown>)=>void;onError:(m:string)=>void}){
 const book=useStyles(),[id,setId]=useState(''),saving=useSaveStyle(look,setId,onError);
 const chosen=book.styles.find(s=>s.id===id);
 async function remove(){if(!chosen||!await confirmAction({title:`Delete the style “${chosen.name}”?`,body:'Clips that use it keep their look.',action:'Delete style',danger:true}))return;try{await book.remove(chosen.id);setId('');}catch(err){onError((err as Error).message);}}
 return <div className="style-shelf">
  <div className="style-shelf-row"><Bookmark size={15} aria-hidden="true"/><Picker label="My styles" styles={book.styles} value={id} onChange={setId}/>
   <button type="button" className="btn btn-sm" disabled={!chosen} title="Use this style's template, captions, hook display, look and sound on this clip" onClick={()=>chosen&&onApply(chosen.settings)}>Apply</button>
   {chosen&&<button type="button" className="icon-btn" aria-label={`Delete the style ${chosen.name}`} title="Delete this style" onClick={remove}><Trash2 size={14}/></button>}
   {saving.button}</div>
  {saving.form}
 </div>;
}

/** Project: apply a saved style to the selected clip or every kept clip, or save the selected clip's look as one. */
export function ApplyStyle({disabled,keptCount,look,onApply,onError}:{disabled:boolean;keptCount:number;look:Record<string,unknown>;onApply:(styleId:string,all:boolean)=>void;onError:(m:string)=>void}){
 const book=useStyles(),[id,setId]=useState(''),saving=useSaveStyle(look,setId,onError);
 return <><Picker label="Saved style" styles={book.styles} value={id} onChange={setId}/>
  <div className="pj-edit-row"><button className="btn btn-sm" aria-label="Apply the style to this clip" disabled={disabled||!id} onClick={()=>onApply(id,false)}>This clip</button><button className="btn btn-sm" aria-label={`Apply the style to all ${keptCount} kept clips`} disabled={disabled||!id||!keptCount} onClick={()=>onApply(id,true)}>All kept ({keptCount})</button>{saving.button}</div>
  {saving.form}</>;
}

/** New project: start from a saved style; the default one is chosen for you. */
export function NewProjectStyle({onPick}:{onPick:(settings:Record<string,unknown>)=>void}){
 const book=useStyles(),[id,setId]=useState<string|null>(null),[error,setError]=useState('');
 // The default style fills the form once, when the list arrives.
 useEffect(()=>{if(id!==null||!book.loaded)return;const d=book.styles.find(s=>s.id===book.defaultId);setId(d?.id||'');if(d)onPick(d.settings);},[book.loaded]);
 if(!book.styles.length)return null;
 const chosen=book.styles.find(s=>s.id===id),isDefault=!!chosen&&chosen.id===book.defaultId;
 return <div className="style-shelf new-style"><div className="style-shelf-row"><Bookmark size={15} aria-hidden="true"/><Picker label="My styles" styles={book.styles} value={id||''} onChange={v=>{setId(v);const s=book.styles.find(x=>x.id===v);if(s)onPick(s.settings);}}/>
  {chosen&&<button type="button" className={`btn-text btn-sm ${isDefault?'on':''}`} aria-pressed={isDefault} title="Choose this style for every new project" onClick={()=>book.setDefault(isDefault?null:chosen.id).catch(e=>setError(e.message))}><Star size={14} fill={isDefault?'currentColor':'none'}/>{isDefault?'Default for new projects':'Make default'}</button>}</div>
  {error&&<small className="style-shelf-note" role="alert">{error}</small>}</div>;
}
