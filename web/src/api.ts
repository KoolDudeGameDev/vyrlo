// The app's calls to its own server.
import type {Job,Clip} from './types';
export const onScreen=(text:string,title?:string)=>{const t=text.replace(/\b(?:https?:\/\/|www\.)\S+/gi,' ').replace(/\s{2,}/g,' ').trim(),n=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();return title&&n(t)===n(title)?'':t;};
export const busy=(j:Job)=>['queued','running','exporting'].includes(j.status);
export const exportUrl=(j:Job,c:Clip)=>`/api/jobs/${j.id}/export/${c.id}?v=${encodeURIComponent(j.exports.find(e=>e.clipId===c.id)?.createdAt||'')}`;
export async function api<T>(url:string,init?:RequestInit):Promise<T>{const r=await fetch(url,{...init,headers:{'Content-Type':'application/json',...init?.headers}});const text=await r.text();let d;try{d=JSON.parse(text);}catch{throw new Error(r.status===404?'The app server is running an older version without this feature. Restart it (stop it and run npm start), then try again.':`The app server sent an unexpected reply (HTTP ${r.status}).`);}if(!r.ok)throw new Error(d.error||`Request failed (${r.status})`);return d;}
export const upsert=(items:Job[],job:Job)=>[job,...items.filter(j=>j.id!==job.id)].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
