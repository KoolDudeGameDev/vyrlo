// When a screen throws while drawing, show what happened and a way out instead of a blank window. Keyed by screen, so
// moving elsewhere starts clean.
import {Component,type ReactNode} from 'react';
import {CircleAlert,RotateCcw} from 'lucide-react';

export default class ErrorBoundary extends Component<{children:ReactNode;onLeave:()=>void},{error:Error|null}>{
 state={error:null as Error|null};
 static getDerivedStateFromError(error:Error){return {error};}
 componentDidCatch(error:Error){console.error('Screen error:',error);}
 render(){
  const {error}=this.state;if(!error)return this.props.children;
  return <div className="screen-error" role="alert"><CircleAlert size={22}/><h2>This screen hit a problem</h2>
   <p>Your projects and edits saved so far are safe. If Vyrlo was just updated, reloading usually fixes it.</p><code>{error.message}</code>
   <div className="screen-error-actions"><button type="button" className="btn-primary btn-sm" onClick={()=>location.reload()}><RotateCcw size={14}/>Reload</button><button type="button" className="btn btn-sm" onClick={()=>{this.setState({error:null});this.props.onLeave();}}>Back to projects</button></div></div>;
 }
}
