// The Vyrlo mark: a play triangle with a V cut through it (web/public/favicon.svg, installer/vyrlo.ico).
// tile draws the dark rounded square behind it, for light backgrounds and the app icon.
import {useId} from 'react';
export default function Logo({tile=false}:{tile?:boolean}){
 const id=useId();
 return <svg className="vy-logo" viewBox="0 0 64 64" aria-hidden="true">
  <defs><mask id={id}><rect width="64" height="64" fill="#fff"/><path d="M11 15.5 27 39 40.5 22" fill="none" stroke="#000" strokeWidth="6.5"/></mask></defs>
  {tile&&<rect width="64" height="64" rx="15" fill="#17191C"/>}
  <path d="M17 11.4 52.6 30.6c1.4.8 1.4 2.8 0 3.6L17 53.6c-1.3.7-2.8-.2-2.8-1.7V13.1c0-1.5 1.5-2.4 2.8-1.7z" fill="#F2C230" mask={`url(#${id})`}/>
 </svg>;
}
