// The status line along the bottom: where speech runs, what is rendering, whether AI is on, and the connection.
import type {Job,Health} from '../types';
import {useAi,openAiSettings} from '../ui/ai';

const working=(j:Job)=>['running','exporting'].includes(j.status);
export default function StatusLine({jobs,health,connected}:{jobs:Job[];health:Health|null;connected:boolean}){
 const {ready,name,loaded}=useAi();
 const running=jobs.filter(working).length+jobs.reduce((n,j)=>n+j.clips.filter(c=>c.render).length,0),queued=jobs.filter(j=>j.status==='queued').length;
 const speech=health?.speech;
 return <footer className="vy-status" aria-label="Status">
  <span>Speech <b>{speech?`${speech.device==='cuda'?'graphics card':'processor'} · ${speech.model}`:'…'}</b></span>
  <span>Renders <b className="num">{running} running · {queued} queued</b></span>
  {loaded&&<span>AI {ready?<b>on · {name}</b>:<button type="button" onClick={openAiSettings}>off · add a key</button>}</span>}
  <span className={`vy-conn ${connected?'':'off'}`}><i aria-hidden="true"/>{connected?'Connected':'Reconnecting…'}</span>
 </footer>;
}
