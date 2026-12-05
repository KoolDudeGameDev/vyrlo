// The status line along the bottom: where speech runs, what is rendering, whether AI is on, and the connection.
// Each fact opens what it describes: Speech and AI their Settings section, Renders the clip rendering in the open project.
import {useEffect,useState} from 'react';
import type {Job,Health} from '../types';
import {useAi,openAiSettings,openSettings} from '../ui/ai';import {speechLabel} from '../editor/controls';

const working=(j:Job)=>['running','exporting'].includes(j.status);
/** `project` is the open project when its clip list is on screen. */
export default function StatusLine({jobs,health,connected,project}:{jobs:Job[];health:Health|null;connected:boolean;project?:Job|null}){
 const {ready,name,model,loaded}=useAi();
 const running=jobs.filter(working).length+jobs.reduce((n,j)=>n+j.clips.filter(c=>c.render).length,0),queued=jobs.filter(j=>j.status==='queued').length;
 const speech=health?.speech,rendering=project&&(project.clips.find(c=>c.render?.state==='rendering')||project.clips.find(c=>c.render));
 const renders=<>Renders <b className="num">{running} running · {queued} queued</b></>;
 return <footer className="vy-status" aria-label="Status">
  <button type="button" className="vy-fact" title="Open Settings → Speech" onClick={()=>openSettings('st-speech','Speech')}>Speech <b>{speech?`${speech.model} · ${speechLabel(speech.model)} · on ${speech.device==='cuda'?'graphics card':'processor'}`:'…'}</b></button>
  {rendering?<button type="button" className="vy-fact" title="Show the clip that is rendering" onClick={()=>document.querySelector(`[data-clip="${CSS.escape(rendering.id)}"]`)?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}>{renders}</button>:<span>{renders}</span>}
  {loaded&&(ready?<button type="button" className="vy-fact" title="Open Settings → AI" onClick={openAiSettings}>AI <b>on · {name}{model?` · ${model}`:''}</b></button>:<span>AI <button type="button" onClick={openAiSettings}>off · add a key</button></span>)}
  <span className={`vy-conn ${connected?'':'off'}`}><i aria-hidden="true"/>{connected?'Connected':'Reconnecting…'}</span>
 </footer>;
}

/** After 10 s without the server, a banner along the bottom of the screen says so; it goes when the server answers again. */
export function ServerLost({connected}:{connected:boolean}){
 const [lost,setLost]=useState(false);
 useEffect(()=>{if(connected){setLost(false);return;}const t=setTimeout(()=>setLost(true),10000);return()=>clearTimeout(t);},[connected]);
 return lost?<div className="vy-lost" role="alert"><i aria-hidden="true"/>Vyrlo’s server stopped answering. Is the Vyrlo window still open?</div>:null;
}
