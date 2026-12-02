// "Check for updates": compares this copy's version with the newest release on the public releases repo and, on
// request, downloads that release's installer and runs it. The installer replaces the app files (never work\, .cache\,
// .venv\ or .env) and starts Vyrlo again when it's done.
import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
import {ROOT,VERSION} from './config.mjs';

export const RELEASES_REPO='KoolDudeGameDev/vyrlo-releases';
export const REPO_URL=`https://github.com/${RELEASES_REPO}`;
const LATEST=`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`;
const INSTALLER=/^Vyrlo-Setup-[\w.-]+\.exe$/,DOWNLOADS=`https://github.com/${RELEASES_REPO}/releases/download/`;

/** -1, 0 or 1, comparing dotted version numbers (a leading v is ignored). */
export function compareVersions(a,b){
 const parts=v=>String(v).replace(/^v/i,'').split(/[.-]/).map(n=>Number.parseInt(n,10)||0);
 const x=parts(a),y=parts(b);
 for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d<0?-1:1;}
 return 0;
}

/** {status:'current'|'available'|'source'|'unknown', current, latest?, notes?, asset?:{name,url,size}, message?, repo} */
export async function checkUpdates({fetchImpl=fetch,version=VERSION,root=ROOT}={}){
 const base={current:version,repo:REPO_URL};
 if(fs.existsSync(path.join(root,'.git')))return {...base,status:'source',message:'This copy runs from source code. Update it with git pull, then npm run build.'};
 let response;
 try{response=await fetchImpl(LATEST,{headers:{accept:'application/vnd.github+json','user-agent':'Vyrlo'},signal:AbortSignal.timeout(15000)});}
 catch{return {...base,status:'unknown',message:'Couldn’t reach GitHub to check for updates. Check your internet connection and try again.'};}
 if(response.status===404)return {...base,status:'unknown',message:'There is no release to update to yet.'};
 if(!response.ok)return {...base,status:'unknown',message:`GitHub didn’t answer the update check (error ${response.status}). Try again in a few minutes.`};
 const release=await response.json(),latest=String(release.tag_name||'').replace(/^v/i,'');
 const found=(release.assets||[]).find(a=>INSTALLER.test(a.name));
 const asset=found&&{name:found.name,url:found.browser_download_url,size:found.size};
 if(!latest||compareVersions(latest,version)<=0)return {...base,status:'current',latest:latest||version};
 if(!asset)return {...base,status:'unknown',latest,message:`Version ${latest} is out, but its installer isn’t ready yet. Try again later.`};
 return {...base,status:'available',latest,notes:String(release.body||'').trim(),asset,page:release.html_url};
}

/** Starts the installer a few seconds after this server has exited, so no Vyrlo file is in use while it copies.
 * /DIR keeps the update in this copy's folder even if Vyrlo was also installed somewhere else. */
function startInstaller(file,root=ROOT){
 spawn('powershell',['-NoProfile','-WindowStyle','Hidden','-Command','Start-Sleep -Seconds 3; Start-Process -FilePath $env:VYRLO_SETUP -ArgumentList ("/SILENT /SUPPRESSMSGBOXES /NORESTART /DIR=`"" + $env:VYRLO_DIR + "`"")'],
  {env:{...process.env,VYRLO_SETUP:file,VYRLO_DIR:root},detached:true,stdio:'ignore',windowsHide:true}).unref();
}

let inFlight=false;
const BUSY='A job is still running. Wait for it to finish (or cancel it), then update.';
/**
 * Downloads asset into .cache\tmp, checks its size, starts it and exits. Throws (nothing started) on any problem.
 * busy: true/false or a function, asked before the download and again just before the installer starts.
 */
export async function installUpdate({asset,root=ROOT,busy,fetchImpl=fetch,spawnImpl=startInstaller,exit=()=>setTimeout(()=>process.exit(0),500),timeoutMs=30*60*1000}){
 const isBusy=()=>typeof busy==='function'?!!busy():!!busy;
 if(!asset||!INSTALLER.test(String(asset.name))||!String(asset.url).startsWith(DOWNLOADS))throw new Error('That download is not a Vyrlo installer.');
 if(isBusy())throw new Error(BUSY);
 if(inFlight)throw new Error('The update is already downloading.');
 inFlight=true;
 try{
  const response=await fetchImpl(asset.url,{headers:{'user-agent':'Vyrlo'},signal:AbortSignal.timeout(timeoutMs)});
  if(!response.ok)throw new Error(`The update didn’t download (error ${response.status}). Try again.`);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(Number.isFinite(asset.size)&&bytes.length!==asset.size)throw new Error('The update download is incomplete. Check your internet connection and try again.');
  const folder=path.join(root,'.cache','tmp'),file=path.join(folder,asset.name);
  fs.mkdirSync(folder,{recursive:true});
  // Older installers from earlier updates are no longer needed.
  for(const old of fs.readdirSync(folder))if(INSTALLER.test(old)&&old!==asset.name)fs.rmSync(path.join(folder,old),{force:true});
  fs.writeFileSync(file,bytes);
  if(isBusy())throw new Error(BUSY);
  spawnImpl(file,root);exit();
 }finally{inFlight=false;}
}