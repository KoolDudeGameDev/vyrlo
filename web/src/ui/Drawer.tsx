// A right-hand drawer on native <dialog>: Escape or a click outside closes it, focus returns to what opened it.
import {useEffect,useId,useRef,type ReactNode,type CSSProperties} from 'react';
import {X} from 'lucide-react';
export default function Drawer({open,title,onClose,children,footer,width=760}:{open:boolean;title:ReactNode;onClose:()=>void;children:ReactNode;footer?:ReactNode;width?:number}){
 const ref=useRef<HTMLDialogElement>(null),id=useId();
 useEffect(()=>{const d=ref.current;if(!d)return;if(open&&!d.open)d.showModal();if(!open&&d.open)d.close();},[open]);
 return <dialog ref={ref} className="vy-drawer" style={{'--drawer-w':`${width}px`} as CSSProperties} aria-labelledby={id} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  {open&&<><header className="vy-drawer-head"><h2 id={id}>{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X size={18}/></button></header>
  <div className="vy-drawer-body">{children}</div>{footer&&<footer className="vy-drawer-foot">{footer}</footer>}</>}
 </dialog>;
}
