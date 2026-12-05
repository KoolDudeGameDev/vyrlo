// The left rail on every screen: the one primary action, the screens, recent projects, coffee and version.
import type {ReactNode} from 'react';
import {Plus,FolderOpen,ScissorsLineDashed,CalendarClock,Workflow,Settings,Coffee} from 'lucide-react';
import {askTip} from '../TipJar';import UpdateCheck from '../UpdateCheck';import Logo from '../ui/Logo';

export type Screen='projects'|'project'|'new'|'cutter'|'posting'|'automation'|'settings';
const NAV:[Screen,string,typeof FolderOpen][]=[['projects','Projects',FolderOpen],['cutter','Video cutter',ScissorsLineDashed],['posting','Posting',CalendarClock],['automation','Automation',Workflow],['settings','Settings',Settings]];

export default function Rail({screen,onNavigate,onNewProject,recent,version}:{screen:Screen;onNavigate:(s:Screen)=>void;onNewProject:()=>void;recent:ReactNode;version?:string}){
 return <aside className="vy-rail" aria-label="Vyrlo">
  <a className="vy-brand" href="/" onClick={e=>{e.preventDefault();onNavigate('projects');}}><Logo/><span className="vy-label">Vyrlo</span></a>
  <button type="button" className="btn-primary vy-new" data-label="New project" aria-current={screen==='new'?'page':undefined} onClick={onNewProject}><Plus size={16} strokeWidth={2.5}/><span className="vy-label">New project</span></button>
  <nav className="vy-nav" aria-label="Screens">
   {NAV.map(([id,label,Icon])=><button type="button" key={id} aria-current={screen===id||(id==='projects'&&screen==='project')?'page':undefined} data-label={label} onClick={()=>onNavigate(id)}><Icon size={16}/><span className="vy-label">{label}</span></button>)}
  </nav>
  <div className="vy-recent">{recent}</div>
  <div className="vy-rail-foot">
   <button type="button" className="btn vy-coffee" data-label="Buy me a coffee" onClick={askTip}><Coffee size={15}/><span className="vy-label">Buy me a coffee</span></button>
   <div className="vy-version"><span className="num">v{version||'—'}</span><UpdateCheck/></div>
  </div>
 </aside>;
}
