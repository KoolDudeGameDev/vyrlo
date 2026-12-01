// What the Vyrlo shortcut runs: starts the server in this window and opens the browser once it answers.
// If Vyrlo is already running it only opens the browser; if another program holds the port it says so.
import net from 'node:net';import {spawn} from 'node:child_process';import {pathToFileURL} from 'node:url';

/** 'open' (Vyrlo already answers), 'busy' (another program holds the port) or 'start'. */
export function decide({health,portBusy}){
 if(health?.name==='Vyrlo')return 'open';
 return portBusy?'busy':'start';
}

/** Polls the health URL until it answers or the time runs out. */
export async function waitForHealth(url,{timeoutMs=60000,intervalMs=400,fetchImpl=fetch}={}){
 const end=Date.now()+timeoutMs;
 while(Date.now()<end){
  try{const r=await fetchImpl(url,{signal:AbortSignal.timeout(1500)});if(r.ok&&(await r.json())?.name==='Vyrlo')return true;}catch{/* not up yet */}
  await new Promise(r=>setTimeout(r,intervalMs));
 }
 return false;
}

const portBusy=port=>new Promise(resolve=>{const s=net.createServer().once('error',()=>resolve(true)).once('listening',()=>s.close(()=>resolve(false))).listen(port,'127.0.0.1');});
const health=async url=>{try{const r=await fetch(url,{signal:AbortSignal.timeout(1500)});return r.ok?await r.json():null;}catch{return null;}};
const openBrowser=url=>spawn('rundll32',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true}).unref();
const waitForEnter=()=>new Promise(resolve=>{console.log('\nPress Enter to close this window.');process.stdin.once('data',resolve);});

async function main(){
 process.title='Vyrlo (keep this window open)';
 await import('../server/env.mjs');// reads .env, so a PORT set there counts
 const port=Number(process.env.PORT)||5173,url=`http://localhost:${port}`,healthUrl=`http://127.0.0.1:${port}/api/health`;
 const choice=decide({health:await health(healthUrl),portBusy:await portBusy(port)});
 if(choice==='open'){console.log('Vyrlo is already running. Opening it in your browser.');openBrowser(url);return;}
 if(choice==='busy'){console.log(`Another program is using port ${port}, so Vyrlo can't start.\nClose that program, or set another port (for example PORT=5174) in the .env file in the Vyrlo folder.`);await waitForEnter();process.exit(1);}
 console.log('Starting Vyrlo… your browser opens by itself. Keep this window open while you use Vyrlo; close it to stop.');
 await import('../server/index.mjs');
 if(await waitForHealth(healthUrl))openBrowser(url);
 else console.log(`Vyrlo is taking long to start. Open ${url} in your browser in a minute.`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(async e=>{console.error(`Vyrlo could not start: ${e.message}`);await waitForEnter();process.exit(1);});
