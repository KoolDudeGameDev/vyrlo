// One confirm dialog for the whole app, in place of the browser's window.confirm. confirmAction() resolves true
// when the person picks the action, false on Cancel, Escape or a click outside.
import {useEffect,useRef,useState} from 'react';
type Ask={title:string;body?:string;action:string;danger?:boolean;cancel?:string};
let ask:(a:Ask)=>Promise<boolean>=async a=>window.confirm([a.title,a.body].filter(Boolean).join('\n\n'));
export const confirmAction=(a:Ask)=>ask(a);

export function ConfirmHost(){
 type Req={a:Ask;done:(ok:boolean)=>void};
 const [req,setReq]=useState<Req|null>(null),ref=useRef<HTMLDialogElement>(null),open=useRef<Req|null>(null),cancelBtn=useRef<HTMLButtonElement>(null),actionBtn=useRef<HTMLButtonElement>(null);
 // A newer confirm replaces an open one, and the older one answers no, so its caller never waits forever.
 useEffect(()=>{ask=a=>new Promise(done=>{open.current?.done(false);open.current={a,done};setReq(open.current);});},[]);
 // Focus after showModal (autoFocus fires while the dialog is still closed): Cancel for a destructive action, else the action.
 useEffect(()=>{if(!req)return;if(!ref.current?.open)ref.current?.showModal();(req.a.danger?cancelBtn:actionBtn).current?.focus();},[req]);
 const finish=(ok:boolean)=>{if(!req)return;const {done}=req;open.current=null;setReq(null);ref.current?.close();done(ok);};
 if(!req)return null;const {a}=req;
 return <dialog ref={ref} className="vy-dialog vy-confirm" aria-labelledby="vy-confirm-title" onCancel={e=>{e.preventDefault();finish(false);}} onClick={e=>{if(e.target===e.currentTarget)finish(false);}}>
  <div className="vy-dialog-body"><h2 id="vy-confirm-title">{a.title}</h2>{a.body&&<p>{a.body}</p>}</div>
  <div className="vy-dialog-foot"><button ref={cancelBtn} type="button" className="btn" onClick={()=>finish(false)}>{a.cancel||'Cancel'}</button><button type="button" className={a.danger?'btn btn-danger':'btn-primary'} ref={actionBtn} onClick={()=>finish(true)}>{a.action}</button></div>
 </dialog>;
}
