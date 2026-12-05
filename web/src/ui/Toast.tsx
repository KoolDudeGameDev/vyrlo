// Toasts: short successes ("Title copied", "Post saved") bottom right for 4 s. Errors that need action stay as banners
// where they happened. The live region is always mounted, so screen readers announce each new toast.
import {useEffect,useState} from 'react';

type Item={id:number;text:string};
let next=0;
/** Shows a short success message for 4 s. */
export const toast=(text:string)=>window.dispatchEvent(new CustomEvent('vyrlo:toast',{detail:{id:++next,text}}));

export default function Toasts(){
 const [items,setItems]=useState<Item[]>([]);
 useEffect(()=>{const add=(e:Event)=>{const t=(e as CustomEvent<Item>).detail;setItems(old=>[...old.filter(o=>o.text!==t.text),t].slice(-3));setTimeout(()=>setItems(old=>old.filter(o=>o.id!==t.id)),4000);};
  addEventListener('vyrlo:toast',add);return()=>removeEventListener('vyrlo:toast',add);},[]);
 return <div className="vy-toasts" role="status" aria-live="polite">{items.map(t=><p key={t.id} className="vy-toast">{t.text}</p>)}</div>;
}
