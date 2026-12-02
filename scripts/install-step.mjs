// One step of the Windows installer (installer/vyrlo.iss runs them in order after copying the files):
//   node scripts/install-step.mjs vcredist|setup|faces|gpu|models
// Output goes to install.log; on failure the reason in plain words goes to install-step.txt, which the installer
// shows with Try again / Open the log. Exit code 0 = done.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {ROOT,localEnv} from '../server/config.mjs';

const LOG=path.join(ROOT,'install.log'),REASON=path.join(ROOT,'install-step.txt');
// The installer reads install-step.txt as ANSI text: keep it plain ASCII.
const ascii=text=>String(text).replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/…/g,'...').replace(/[–—]/g,'-').replace(/[^\x09\x0a\x0d\x20-\x7e]/g,'');
const log=text=>fs.appendFileSync(LOG,text.endsWith('\n')?text:text+'\n');
const SCRIPTS={setup:'setup.mjs',faces:'setup-faces.mjs',gpu:'setup-gpu.mjs',models:'prefetch-models.mjs'};
const FALLBACK={setup:'Setting up the speech recognizer and video downloader failed.',faces:'Setting up face tracking failed.',gpu:'Setting up the graphics card failed.',models:'Downloading the speech models failed.'};

/** The plain-language reason from a script's output: what follows "stopped:", else its last lines. */
export function reasonFrom(output,fallback){
 const text=String(output||'').replace(/\r/g,'');
 const stopped=text.match(/stopped:\s*([\s\S]+)$/i);
 const reason=(stopped?stopped[1]:text.trim().split('\n').slice(-3).join('\n')).trim();
 return reason||fallback;
}

function runScript(step){
 const r=spawnSync(process.execPath,[path.join(ROOT,'scripts',SCRIPTS[step])],{cwd:ROOT,env:localEnv(),encoding:'utf8',windowsHide:true,maxBuffer:64*1024*1024});
 log(String(r.stdout||'')+String(r.stderr||''));
 if(r.error||r.status!==0)throw new Error(reasonFrom(String(r.stderr||'').trim()?r.stderr:r.stdout,FALLBACK[step]));
}

/** Windows' msvcp140.dll version as [major, minor], or null when it is missing. */
function vcVersion(){
 const dll=path.join(process.env.SystemRoot||'C:\\Windows','System32','msvcp140.dll');
 if(!fs.existsSync(dll))return null;
 const r=spawnSync('powershell',['-NoProfile','-Command',`(Get-Item -LiteralPath '${dll}').VersionInfo.FileVersion`],{encoding:'utf8',windowsHide:true});
 const [major,minor]=String(r.stdout||'').trim().split('.').map(Number);return Number.isFinite(major)?[major,minor||0]:null;
}
function vcredist(){
 const v=vcVersion();
 if(v&&(v[0]>14||(v[0]===14&&v[1]>=40))){log(`Visual C++ Runtime ${v.join('.')} is new enough.`);return;}
 const exe=path.join(ROOT,'runtime','vc_redist.x64.exe');
 if(!fs.existsSync(exe))throw new Error('The Microsoft Visual C++ Runtime installer is missing from this download. Download the Vyrlo installer again.');
 log(`Visual C++ Runtime ${v?v.join('.'):'missing'}: installing the bundled one (Windows asks for permission).`);
 // Needs administrator rights: Windows shows one permission prompt.
 const r=spawnSync('powershell',['-NoProfile','-Command',`$p=Start-Process -FilePath '${exe.replace(/'/g,"''")}' -ArgumentList '/install','/quiet','/norestart' -Verb RunAs -Wait -PassThru; exit $p.ExitCode`],{encoding:'utf8',windowsHide:true});
 log(String(r.stdout||'')+String(r.stderr||''));
 if(![0,1638,3010].includes(r.status))throw new Error(/canceled|cancelled/i.test(String(r.stderr))?'Windows asked for permission to install the Microsoft Visual C++ Runtime and it was not given. Speech recognition needs it: click Try again and choose Yes.':`The Microsoft Visual C++ Runtime did not install (code ${r.status}). Click Try again; if it keeps failing, restart the computer first.`);
}

async function main(){
 const step=process.argv[2];
 if(step!=='vcredist'&&!SCRIPTS[step]){console.error(`Unknown step: ${step}`);process.exit(2);}
 fs.rmSync(REASON,{force:true});
 log(`\n=== ${new Date().toISOString()} · ${step} ===`);
 try{if(step==='vcredist')vcredist();else runScript(step);log(`--- ${step}: OK`);}
 catch(e){log(`--- ${step}: FAILED: ${e.message}`);fs.writeFileSync(REASON,ascii(e.message));process.exit(1);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.join(ROOT,'scripts','install-step.mjs'))await main();
