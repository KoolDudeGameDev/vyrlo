// A small menu or popover on <details>: opens below (or above) its button, closes on Escape, outside click or a pick.
import {useEffect,useRef,type ReactNode} from 'react';
export default function Menu({label,icon,children,className='',up=false,title,disabled=false}:{label:ReactNode;icon?:ReactNode;children:ReactNode;className?:string;up?:boolean;title?:string;disabled?:boolean}){
 const ref=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{const close=(e:Event)=>{const d=ref.current;if(!d?.open)return;if(e instanceof KeyboardEvent){if(e.key==='Escape'){e.preventDefault();/* handled: screens that go back on Esc skip it */d.open=false;d.querySelector('summary')?.focus();}return;}if(!d.contains(e.target as Node))d.open=false;};
  addEventListener('pointerdown',close);addEventListener('keydown',close);return()=>{removeEventListener('pointerdown',close);removeEventListener('keydown',close);};},[]);
 return <details ref={ref} className={`vy-menu ${up?'up':''} ${className}`} onClick={e=>{const t=e.target as HTMLElement;if(t.closest('.vy-menu-panel a, .vy-menu-panel button:not([data-keep])')&&ref.current)ref.current.open=false;}}>
  <summary className={disabled?'is-disabled':''} title={title} aria-disabled={disabled||undefined} onClick={e=>{if(disabled)e.preventDefault();}}>{icon}{label}</summary>
  {/* No role="menu": panels hold plain buttons, links and form fields, so this is a disclosure, not an ARIA menu. */}
  <div className="vy-menu-panel">{children}</div>
 </details>;
}
