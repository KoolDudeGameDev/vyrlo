// Speaker button and volume slider for the Video cutter and the clip preview. One volume for both, remembered
// (playerPrefs.mjs). Changes are announced on window so the cutter's M key and this control stay in step.
import {useEffect,useState,type RefObject} from 'react';
import {Volume1,Volume2,VolumeX} from 'lucide-react';
import {readPlayerPrefs,savePlayerPrefs,toggleMute} from '../playerPrefs.mjs';

type Prefs={volume:number,muted:boolean,speed:number};
const EVENT='vyrlo-player';

/** Save a change to the player prefs and tell every open control about it. */
export function setPlayerPrefs(patch:Partial<Prefs>):Prefs{const next=savePlayerPrefs(patch) as Prefs;window.dispatchEvent(new CustomEvent(EVENT,{detail:next}));return next;}
export const muteToggle=()=>setPlayerPrefs(toggleMute(readPlayerPrefs()));

/** Put the saved volume (and, in the cutter, the speed) on a video element. */
export function applyPlayerPrefs(v:HTMLVideoElement,withSpeed=false){
 const p=readPlayerPrefs() as Prefs;v.volume=p.volume;v.muted=p.muted;
 if(withSpeed){v.defaultPlaybackRate=p.speed;v.playbackRate=p.speed;}
}

/** The prefs as React state, updated whenever any control changes them. */
export function usePlayerPrefs():Prefs{
 const [p,setP]=useState<Prefs>(()=>readPlayerPrefs() as Prefs);
 useEffect(()=>{const on=(e:Event)=>setP((e as CustomEvent<Prefs>).detail);window.addEventListener(EVENT,on);return()=>window.removeEventListener(EVENT,on);},[]);
 return p;
}

export default function VolumeControl({video}:{video:RefObject<HTMLVideoElement|null>}){
 const p=usePlayerPrefs();
 useEffect(()=>{const v=video.current;if(v){v.volume=p.volume;v.muted=p.muted;}},[p.volume,p.muted,video]);
 const silent=p.muted||p.volume===0,shown=silent?0:p.volume;
 const Icon=silent?VolumeX:p.volume<.5?Volume1:Volume2;
 return <span className="vol-control">
  <button type="button" className="icon-button" onClick={muteToggle} aria-label={silent?'Unmute':'Mute'} title={silent?'Unmute':'Mute'}><Icon size={18}/></button>
  <input type="range" className="scrub" aria-label="Volume" min={0} max={1} step={.05} value={shown} style={{'--p':shown} as React.CSSProperties} onChange={e=>setPlayerPrefs({volume:e.target.valueAsNumber,muted:false})}/>
 </span>;
}
