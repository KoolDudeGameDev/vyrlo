import {useEffect,useRef,useState} from 'react';
import {Coffee,X,ExternalLink} from 'lucide-react';
import qr from './assets/tip-qr-code.png';import kofiQr from './assets/tip-kofi-qr.png';

// "Buy me a coffee": the author's InstaPay (GCash) QR and Ko-fi. It opens from the coffee button in the rail and, at most
// once a day, after an export succeeds. It never blocks the work itself.
export const KOFI_URL='https://ko-fi.com/kooldudedev',AUTHOR='KoolDudeDev',AUTHOR_URL=KOFI_URL;
const EVENT='openclip:tip';
/** Show the tip popup (the action that triggered it carries on in the background). */
export function askTip(){window.dispatchEvent(new Event(EVENT));}
/** After a successful export: show the popup unless it already showed today. */
export function askTipAfterExport(){const day=new Date().toDateString();try{if(localStorage.getItem('openclip-tip-day')===day)return;localStorage.setItem('openclip-tip-day',day);}catch{return;}askTip();}

export function TipButton({compact=false}:{compact?:boolean}){
 return <button type="button" className={`tip-button ${compact?'compact':''}`} onClick={askTip}><Coffee size={compact?15:17}/>{compact?'Tip me':'Buy me a coffee'}</button>;
}

/** The Vyrlo mark, as in the rail and favicon.svg: a V with a cut, on the sync tile. */
const Mark=()=><svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#F2C230"/><path d="M13 14h10.5L32 39.5 40.5 14H51L37.5 51h-11z" fill="#17191C"/><path d="M11 42.5 53 31" stroke="#F2C230" strokeWidth="4"/></svg>;

function TipCard({qr,size,alt,tag,note,badge=false,link}:{qr:string;size:number;alt:string;tag:string;note:string;badge?:boolean;link?:React.ReactNode}){
 return <figure className="tip-card">
  <figcaption className="tip-card-name" translate="no"><Mark/>Vyrlo</figcaption>
  <div className="tip-card-qr"><img src={qr} alt={alt} width={size} height={size} style={{width:size}}/>{badge&&<span className="tip-qr-badge" aria-hidden="true"><Coffee size={26}/></span>}</div>
  <span className="tip-tag">{tag}</span><small className="tip-note">{note}</small>{link}
 </figure>;
}

export default function TipJar(){
 const dialog=useRef<HTMLDialogElement>(null),[open,setOpen]=useState(false);
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener(EVENT,show);return()=>window.removeEventListener(EVENT,show);},[]);
 useEffect(()=>{const d=dialog.current;if(!d)return;if(open&&!d.open)d.showModal();if(!open&&d.open)d.close();},[open]);
 return <dialog ref={dialog} className="tip-dialog" aria-labelledby="tip-title" onCancel={e=>{e.preventDefault();setOpen(false);}} onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}}>
  <header className="tip-head"><Coffee size={20} aria-hidden="true"/><h2 id="tip-title">Support Vyrlo</h2><button type="button" className="tip-close" aria-label="Close" onClick={()=>setOpen(false)}><X size={18}/></button></header>
  <p className="tip-lead">Vyrlo is built and looked after by one person. If it saved you time, a coffee keeps it going. Thank you!</p>
  {/* InstaPay: cut pixel for pixel from the bank's code (same payload). Ko-fi: made from KOFI_URL with the highest
      error correction, so the coffee badge in the middle never stops it scanning. Both show at full size: don't shrink. */}
  <div className="tip-cards">
   <TipCard qr={qr} size={325} alt="InstaPay QR code to tip Vyrlo" tag="InstaPay · Philippines" note="GCash, Maya, BPI, BDO or any InstaPay bank"/>
   <TipCard qr={kofiQr} size={328} alt="Ko-fi QR code to tip Vyrlo" tag="Ko-fi · Worldwide" note="Card or PayPal, from any country" badge
    link={<a className="tip-link" href={KOFI_URL} target="_blank" rel="noopener noreferrer">ko-fi.com/kooldudedev<ExternalLink size={14}/></a>}/>
  </div>
  <div className="tip-actions"><button type="button" className="primary" onClick={()=>setOpen(false)}>Maybe later</button></div>
  <p className="tip-by">Vyrlo · by <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">{AUTHOR}</a></p>
 </dialog>;
}
