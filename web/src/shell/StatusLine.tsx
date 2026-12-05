// The status line along the bottom: where speech runs, what is rendering, whether AI is on, and the connection.
import {useEffect,useState} from 'react';
import type {Job,Health} from '../types';
import {useAi,openAiSettings} from '../ui/ai';import {speechLabel} from '../editor/controls';

const working=(j:Job)=>['running','exporting'].includes(j.status);
export default function StatusLine({jobs,health,connected}:{jobs:Job[];health:Health|null;connected:boolean}){
 const {ready,name,model,loaded}=useAi();
 const running=jobs.filter(working).length+jobs.reduce((n,j)=>n+j.clips.filter(c=>c.render).length,0),queued=jobs.filter(j=>j.status==='queued').length;
 const speech=health?.speech;
 return <footer className="vy-status" aria-label="Status">
  <button type="button" className="vy-fact" title="Open Settings → Speech" onClick={()=>dispatchEvent(new CustomEvent('vyrlo:navigate',{detail:'settings'}))}>Speech <b>{speech?`${speech.model} · ${speechLabel(speech.model)} · on ${speech.device==='cuda'?'graphics card':'processor'}`:'…'}</b></button>
  <span>Renders <b className="num">{running} running · {queued} queued</b></span>
  {loaded&&<span>AI {ready?<b title="The AI model titles, hooks and labels use">on · {name}{model?` · ${model}`:''}</b>:<button type="button" onClick={openAiSettings}>off · add a key</button>}</span>}
  <span className={`vy-conn ${connected?'':'off'}`}><i aria-hidden="true"/>{connected?'Connected':'Reconnecting…'}</span>
 </footer>;
}

/** After 10 s without the server, a banner along the bottom of the screen says so; it goes when the server answers again. */
export function ServerLost({connected}:{connected:boolean}){
 const [lost,setLost]=useState(false);
 useEffect(()=>{if(connected){setLost(false);return;}const t=setTimeout(()=>setLost(true),10000);return()=>clearTimeout(t);},[connected]);
 return lost?<div className="vy-lost" role="alert"><i aria-hidden="true"/>Vyrlo’s server stopped answering. Is the Vyrlo window still open?</div>:null;
}
