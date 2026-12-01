// `npm run prefetch-models`: downloads the speech models before the first project, so nobody waits on a download
// mid-job. base.en drafts long streams; the default model is the one setup:gpu chose for this PC (server/speech.mjs).
// They go to .cache/models/<name>, where workers/transcribe.py and the model menu ("ready") look first.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {ROOT,PYTHON,CACHE,localEnv} from '../server/config.mjs';import {speechDefaults} from '../server/speech.mjs';

const models=[...new Set(['base.en',speechDefaults().model])];
const SCRIPT='import sys\nfrom faster_whisper import download_model\ndownload_model(sys.argv[1],output_dir=sys.argv[2])';
try{
 if(!fs.existsSync(PYTHON))throw new Error('Run npm run setup first: it installs the speech recognizer.');
 for(const name of models){
  const folder=path.join(CACHE,'models',name);
  if(fs.existsSync(path.join(folder,'model.bin'))){console.log(`  ${name}: already here`);continue;}
  console.log(`  ${name}: downloading…`);
  const r=spawnSync(PYTHON,['-I','-W','ignore','-c',SCRIPT,name,folder],{cwd:ROOT,env:localEnv({HF_HUB_VERBOSITY:'error'}),windowsHide:true,stdio:'inherit'});
  if(r.error||r.status!==0||!fs.existsSync(path.join(folder,'model.bin')))throw new Error(`The ${name} speech model did not download. Check the internet connection and try again.`);
  console.log(`  ${name}: done`);
 }
 console.log('Speech models ready.');
}catch(e){console.error(`\nSpeech model download stopped: ${e.message}`);process.exitCode=1;}
