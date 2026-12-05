import {useRef,useState} from 'react';
import {RefreshCw,Loader2,Check,X,ArrowUpRight,CircleAlert,Download} from 'lucide-react';

type Result={status:'current'|'available'|'source'|'unknown';current:string;latest?:string;notes?:string;message?:string;page?:string;repo:string};
const RELEASES='https://github.com/KoolDudeGameDev/vyrlo-releases/releases';

/** Top-bar "Check for updates": compares this copy with the newest Vyrlo release and installs it with one click. */
export default function UpdateCheck(){
 const dialog=useRef<HTMLDialogElement>(null),[busy,setBusy]=useState(false),[result,setResult]=useState<Result|null>(null),[installing,setInstalling]=useState<'no'|'yes'|'done'>('no'),[error,setError]=useState('');
 async function check(){setBusy(true);setResult(null);setError('');setInstalling('no');dialog.current?.showModal();
  try{const r=await fetch('/api/update');if(!r.headers.get('content-type')?.includes('json'))throw new Error('Restart Vyrlo to use the update check.');setResult(await r.json());}
  catch(e){setResult({status:'unknown',current:'',message:(e as Error).message,repo:RELEASES});}finally{setBusy(false);}}
 async function install(){setInstalling('yes');setError('');
  try{const r=await fetch('/api/update/install',{method:'POST'});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||'The update did not start.');setInstalling('done');}
  catch(e){setError((e as Error).message);setInstalling('no');}}
 const close=()=>dialog.current?.close();
 return <>
  <button type="button" className="update-button" onClick={check} disabled={busy} title="Check for a newer version of Vyrlo">{busy?<Loader2 className="spin" size={14}/>:<RefreshCw size={14}/>}<span className="vy-label">Check for updates</span></button>
  <dialog ref={dialog} className="update-dialog" aria-labelledby="update-title" onClick={e=>{if(e.target===e.currentTarget&&installing==='no')close();}}>
   {installing==='no'&&<button type="button" className="tip-close" aria-label="Close" onClick={close}><X size={18}/></button>}
   <h2 id="update-title"><RefreshCw size={20}/>Updates</h2>
   {!result?<p className="update-status"><Loader2 className="spin" size={16}/>Checking for updates…</p>:
    result.status==='current'?<p className="update-status ok"><Check size={18}/>You’re on the newest version ({result.current}).</p>:
    result.status==='source'?<p className="update-status ok"><Check size={18}/>{result.message}</p>:
    result.status==='unknown'?<><p className="update-status warn"><CircleAlert size={18}/>{result.message}</p><a className="secondary" href={RELEASES} target="_blank" rel="noopener noreferrer"><ArrowUpRight size={15}/>Open Vyrlo releases</a></>:
    installing==='done'?<p className="update-status new"><Loader2 className="spin" size={18}/>Updating to {result.latest}… Vyrlo closes, installs the update and opens again by itself in a minute or two. Your projects and settings stay as they are.</p>:
    <>
     <p className="update-status new"><RefreshCw size={18}/>Version {result.latest} is available (you have {result.current}).</p>
     {!!result.notes&&<pre className="update-steps">{result.notes}</pre>}
     <p className="update-help">Vyrlo closes while it updates and opens again by itself. Your projects, settings and connected accounts are kept.</p>
     {error&&<p className="update-help warn">{error}</p>}
     <button type="button" className="primary" onClick={install} disabled={installing==='yes'}>{installing==='yes'?<Loader2 className="spin" size={15}/>:<Download size={15}/>}{installing==='yes'?'Downloading the update…':'Update now'}</button>
    </>}
   <p className="tip-by"><a href={result?.page||RELEASES} target="_blank" rel="noopener noreferrer">What’s new in Vyrlo</a></p>
  </dialog>
 </>;
}
