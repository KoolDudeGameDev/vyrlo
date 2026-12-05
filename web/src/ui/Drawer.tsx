// A right-hand drawer on native <dialog>: Escape or a click outside closes it, focus returns to what opened it.
import {useEffect,useId,useRef,type ReactNode,type CSSProperties} from 'react';
import {X} from 'lucide-react';
export default function Drawer({open,title,onClose,children,footer,width=760}:{open:boolean;title:ReactNode;onClose:()=>void;children:ReactNode;footer?:ReactNode;width?:number}){
 const ref=useRef<HTMLDialogElement>(null),id=useId(),opener=useRef<HTMLElement|null>(null),downOutside=useRef(false);
 useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!d.open){opener.current=document.activeElement as HTMLElement|null;d.showModal();}if(!open&&d.open)d.close();},[open]);
 // Removed while open (Edit post, Upload log), the dialog never closes, so the browser can't return focus: do it here.
 // Opened from a menu item (now hidden in its closed menu), focus goes to the menu's button.
 useEffect(()=>()=>{const o=opener.current;if(!o?.isConnected||(document.activeElement&&document.activeElement!==document.body))return;
  ((o.closest('details:not([open])')?.querySelector('summary') as HTMLElement|null)||o).focus();},[]);
 return <dialog ref={ref} className="vy-drawer" style={{'--drawer-w':`${width}px`} as CSSProperties} aria-labelledby={id} onCancel={e=>{e.preventDefault();onClose();}} 
  // Outside means pressed and released outside: a text selection dragged past the edge lands its click here too.
  onPointerDown={e=>{downOutside.current=e.target===e.currentTarget;}} onClick={e=>{if(e.target===e.currentTarget&&downOutside.current)onClose();downOutside.current=false;}}>
  {open&&<><header className="vy-drawer-head"><h2 id={id}>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18}/></button></header>
  <div className="vy-drawer-body">{children}</div>{footer&&<footer className="vy-drawer-foot">{footer}</footer>}</>}
 </dialog>;
}
