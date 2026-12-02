import type {CSSProperties} from 'react';
import type {EditTemplate} from './types';
import {HookTitle} from './LivePreview';

const FONT:Record<string,string>={anton:'Anton',barlow:"'Barlow Condensed'",work:"'Work Sans'"};
const CAPTION:Record<string,string>={impact:'NO WAY HE DID',gaming:'WAIT FOR IT','meme-word':'NO WAY BRO','comic-word':'WAIT WHAT',editorial:'the full context',reaction:'watch his face',lowercase:'he really did that',facecam:'look at the chat'};

/**
 * Card art: a small 9:16 animation of the template's own layout, read from its settings (framing, font, accent colour,
 * hook on or off and where, caption spot and reveal). The hook pops, then the caption words come in on the beat. It plays
 * on hover and focus and loops on the chosen card (styles/screens.css); with reduced motion it is one still frame.
 */
export default function TemplateMock({template}:{template:EditTemplate}){
 const s=template.settings,font=FONT[String(s.font)]||template.fontFamily,framing=String(s.framing||'center'),caption=CAPTION[String(s.style)]||'the best part';
 const words=caption.split(' '),hit=Math.min(words.length-1,1);
 return <span className={`template-mock mock-${framing} caption-${String(s.captionPosition||'lower')} reveal-${String(s.captionReveal||'progressive')} hook-${String(s.hookPosition||'top')}`} style={{'--mock-accent':template.accent,fontFamily:font} as CSSProperties} aria-hidden="true">
  {framing==='stack'?<span className="mock-scene"><span className="mock-cam"><span className="mock-person"/></span><span className="mock-game"/></span>:<span className="mock-scene"><span className="mock-person"/></span>}
  {/* Raw clips have no title or captions: just the picture. */}
  {!s.rawClip&&<>{s.hookEnabled!==false&&<span className="mock-hook"><HookTitle text={template.sample} accent={template.accent} fontFamily={font}/></span>}
  <span className="mock-caption">{words.map((w,i)=><span key={i} style={{'--i':i} as CSSProperties} className={i===hit?'accent':undefined}>{w}</span>)}</span></>}
 </span>;
}
