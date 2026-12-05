// Each screen has its own address (#/projects, #/new, #/p/<id>, #/p/<id>/clip/<clipId>, #/cutter/<id>, #/posting,
// #/automation, #/automation/new, #/automation/<workflowId>, #/settings), so a reload keeps your place and Back works. App state is the truth; the hash follows it.
const SCREENS=['posting','settings'];
/** What a hash asks for, or null when it names nothing (the app then opens as before). */
export function parseRoute(hash){
 let a,b,c,d;
 // A broken escape (a cut-off or hand-edited link) names nothing, instead of throwing during the first render.
 try{[a,b,c,d]=String(hash||'').replace(/^#\/?/,'').split('/').map(decodeURIComponent);}catch{return null;}
 if(a==='projects')return {screen:'editor',newForm:false,activeId:null};
 if(a==='new')return {screen:'editor',newForm:true,activeId:null};
 if(a==='p'&&b)return {screen:'editor',newForm:false,activeId:b,clipId:c==='clip'&&d?d:undefined};
 if(a==='cutter')return {screen:'cutter',newForm:false,...(b?{activeId:b}:{})};
 // The workflow builder: 'new' or the id of the workflow being edited; null is the workflows list.
 if(a==='automation')return {screen:'automation',newForm:false,builder:b||null};
 if(SCREENS.includes(a))return {screen:a,newForm:false};
 return null;
}
/** The hash for the current state. */
export function routeOf({screen,newForm,activeId,clipId,builder}){
 const id=activeId&&encodeURIComponent(activeId);
 if(screen==='editor')return id?(clipId?`#/p/${id}/clip/${encodeURIComponent(clipId)}`:`#/p/${id}`):newForm?'#/new':'#/projects';
 if(screen==='cutter')return id?`#/cutter/${id}`:'#/cutter';
 if(screen==='automation'&&builder)return `#/automation/${encodeURIComponent(builder)}`;
 return `#/${screen}`;
}
