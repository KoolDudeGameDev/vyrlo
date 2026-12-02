// The left rail on every screen: the one primary action, the screens, recent projects, coffee and version.
import type {ReactNode} from 'react';
import {Plus,FolderOpen,ScissorsLineDashed,CalendarClock,Workflow,Settings,Coffee} from 'lucide-react';
import {askTip} from '../TipJar';import UpdateCheck from '../UpdateCheck';

export type Screen='projects'|'project'|'new'|'cutter'|'posting'|'automation'|'settings';
const NAV:[Screen,string,typeof FolderOpen][]=[['projects','Projects',FolderOpen],['cutter','Video cutter',ScissorsLineDashed],['posting','Posting',CalendarClock],['automation','Automation',Workflow],['settings','Settings',Settings]];

export default function Rail({screen,onNavigate,onNewProject,recent,version}:{screen:Screen;onNavigate:(s:Screen)=>void;onNewProject:()=>void;recent:ReactNode;version?:string}){
 return <aside className="vy-rail" aria-label="Vyrlo">
  <a className="vy-brand" href="/" onClick={e=>{e.preventDefault();onNavigate('projects');}}><svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#F2C230"/><path d="M13 14h10.5L32 39.5 40.5 14H51L37.5 51h-11z" fill="#17191C"/><path d="M11 42.5 53 31" stroke="#F2C230" strokeWidth="4"/></svg>Vyrlo</a>
  <button type="button" className="btn-primary vy-new" aria-current={screen==='new'?'page':undefined} onClick={onNewProject}><Plus size={16} strokeWidth={2.5}/>New project</button>
  <nav className="vy-nav" aria-label="Screens">
   {NAV.map(([id,label,Icon])=><button type="button" key={id} aria-current={screen===id||(id==='projects'&&screen==='project')?'page':undefined} onClick={()=>onNavigate(id)}><Icon size={16}/>{label}</button>)}
  </nav>
  <div className="vy-recent">{recent}</div>
  <div className="vy-rail-foot">
   <button type="button" className="btn vy-coffee" onClick={askTip}><Coffee size={15}/>Buy me a coffee</button>
   <div className="vy-version"><span className="num">v{version||'—'}</span><UpdateCheck/></div>
  </div>
 </aside>;
}
