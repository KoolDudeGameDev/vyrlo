// `npm run build:installer`: builds dist\Vyrlo-Setup-<version>.exe with Inno Setup.
// 1. builds the web app  2. stages the tracked app files plus web\dist and production node_modules in dist\stage
// 3. adds the pinned portable runtimes (scripts/release-runtimes.json, SHA-256 or Microsoft signature checked)
// 4. compiles installer/vyrlo.iss. Downloads are cached in .cache\release.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import crypto from 'node:crypto';
import {ROOT,VERSION,localEnv} from '../server/config.mjs';

const STAGE=path.join(ROOT,'dist','stage'),DOWNLOADS=path.join(ROOT,'.cache','release'),env=localEnv();
// Not shipped: tests, the installer sources, the website and CI.
const SKIP=/^(tests|installer|site|\.github)\/|^\.gitignore$/;
const step=text=>console.log(`\n==> ${text}`);
function run(cmd,args,opts={}){const r=spawnSync(cmd,args,{cwd:ROOT,env,stdio:'inherit',shell:cmd==='npm',...opts});if(r.error||r.status!==0)throw new Error(`${cmd} ${args.join(' ')} failed`);}
const sha256=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function fetchPinned(name,pin){
 const file=path.join(DOWNLOADS,path.basename(new URL(pin.url).pathname));
 let why='';
 const signed=()=>{const s=signature(file);why=[s.stdout,s.detail].filter(Boolean).join(' ');const [status,subject='']=s.stdout.split('|');
  return status==='Valid'&&subject.split(/,\s*/).includes(`O=${pin.signer}`);};
 const good=()=>fs.existsSync(file)&&(pin.sha256?sha256(file)===pin.sha256:signed());
 if(!good()){
  console.log(`  downloading ${name}…`);fs.mkdirSync(DOWNLOADS,{recursive:true});
  const r=await fetch(pin.url);if(!r.ok)throw new Error(`${name}: download failed (${r.status})`);
  fs.writeFileSync(file,Buffer.from(await r.arrayBuffer()));
  if(!good())throw new Error(`${name}: the download does not match its pinned checksum or signature. Not shipping it.${why?`\n  Signature check said: ${why}`:''}`);
 }
 return file;
}
// stdout is "Status|Subject" of the file's Authenticode signature; detail is PowerShell's error, if any. Windows
// PowerShell gets no inherited PSModulePath: launched from PowerShell 7 (CI's shell) it would load 7's modules and fail
// to find the cmdlet. The signer must be an exact O= attribute of the subject, not a substring of it.
function signature(file){
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>k.toLowerCase()!=='psmodulepath'));
 const r=spawnSync('powershell',['-NoProfile','-Command',`$s=Get-AuthenticodeSignature -LiteralPath '${file.replace(/'/g,"''")}';"$($s.Status)|$($s.SignerCertificate.Subject)"`],{encoding:'utf8',windowsHide:true,env});
 return {stdout:String(r.stdout??'').trim(),detail:[String(r.stderr??'').trim(),r.error?.message].filter(Boolean).join(' ')};
}
function unpack(name,file,keep){
 const out=path.join(STAGE,'runtime');
 if(file.endsWith('.zip')){
  const tmp=path.join(DOWNLOADS,`unpacked-${name}`);fs.rmSync(tmp,{recursive:true,force:true});fs.mkdirSync(tmp,{recursive:true});
  // Windows' own bsdtar unpacks zip files; Git's GNU tar (first on PATH on some machines) can't.
  run(path.join(process.env.SystemRoot||'C:\\Windows','System32','tar.exe'),['-xf',file,'-C',tmp]);
  for(const [from,to] of Object.entries(keep)){fs.mkdirSync(path.dirname(path.join(out,to)),{recursive:true});fs.copyFileSync(path.join(tmp,from),path.join(out,to));}
  fs.rmSync(tmp,{recursive:true,force:true});
 }else for(const [,to] of Object.entries(keep)){fs.mkdirSync(path.dirname(path.join(out,to)),{recursive:true});fs.copyFileSync(file,path.join(out,to));}
}
function iscc(){
 const candidates=[process.env.ISCC,path.join(process.env.LOCALAPPDATA||'','Programs','Inno Setup 6','ISCC.exe'),'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe','C:\\Program Files\\Inno Setup 6\\ISCC.exe'].filter(Boolean);
 const found=candidates.find(f=>fs.existsSync(f));if(!found)throw new Error('Inno Setup 6 is not installed: winget install JRSoftware.InnoSetup');return found;
}

try{
 step(`Vyrlo ${VERSION}: building the web app`);run('npm',['run','build']);
 step('Staging the app files');
 fs.rmSync(STAGE,{recursive:true,force:true});
 // Committed files only, so a stray local file (a key in .env.txt, say) can never ship. Commit new files first.
 const listed=spawnSync('git',['ls-files','-z'],{cwd:ROOT,encoding:'utf8',windowsHide:true});if(listed.status!==0)throw new Error('Run this from the Git checkout');
 const untracked=spawnSync('git',['ls-files','--others','--exclude-standard'],{cwd:ROOT,encoding:'utf8',windowsHide:true}).stdout.trim();
 if(untracked)console.log(`  Not shipped (not committed yet):\n  ${untracked.split('\n').join('\n  ')}`);
 const files=listed.stdout.split('\0').filter(f=>f&&!SKIP.test(f));
 for(const f of files){if(!fs.existsSync(path.join(ROOT,f)))continue;fs.mkdirSync(path.dirname(path.join(STAGE,f)),{recursive:true});fs.copyFileSync(path.join(ROOT,f),path.join(STAGE,f));}
 fs.cpSync(path.join(ROOT,'web','dist'),path.join(STAGE,'web','dist'),{recursive:true});
 fs.copyFileSync(path.join(ROOT,'installer','vyrlo.ico'),path.join(STAGE,'vyrlo.ico'));
 console.log(`  ${files.length} files`);
 step('Installing production packages');run('npm',['ci','--omit=dev','--no-audit','--no-fund','--cache',`"${path.join(ROOT,'.cache','npm')}"`],{cwd:STAGE});// quoted: npm runs through the shell
 step('Adding the portable runtimes');
 const pins=JSON.parse(fs.readFileSync(path.join(ROOT,'scripts','release-runtimes.json'),'utf8'));
 for(const [name,pin] of Object.entries(pins)){const file=await fetchPinned(name,pin);unpack(name,file,pin.keep);console.log(`  ${name}: ok`);}
 step('Compiling the installer');
 run(iscc(),[`/DAppVersion=${VERSION}`,`/DStage=${STAGE}`,`/O${path.join(ROOT,'dist')}`,path.join(ROOT,'installer','vyrlo.iss')]);
 const exe=path.join(ROOT,'dist',`Vyrlo-Setup-${VERSION}.exe`);
 console.log(`\nDone: ${exe} (${(fs.statSync(exe).size/1e6).toFixed(0)} MB)`);
}catch(e){console.error(`\nInstaller build stopped: ${e.message}`);process.exitCode=1;}
