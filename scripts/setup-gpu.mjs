// `npm run setup:gpu`: on a PC with an NVIDIA card of 4 GB or more, installs the CUDA speech libraries (cuBLAS and
// cuDNN 9 wheels, as faster-whisper documents) and runs a real transcription on the card. Saves where speech should
// run to .cache/speech.json (see server/speech.mjs). Never fails the install: any problem means the processor.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {ROOT,PYTHON,localEnv} from '../server/config.mjs';import {chooseSpeech,SPEECH_FILE,MIN_VRAM_MIB} from '../server/speech.mjs';
const env=localEnv();

/** The NVIDIA card with the most memory, from nvidia-smi (comes with the driver), or null. */
function findGpu(){
 const r=spawnSync('nvidia-smi',['--query-gpu=name,memory.total','--format=csv,noheader,nounits'],{env,encoding:'utf8',windowsHide:true});
 if(r.error||r.status!==0)return null;
 const cards=String(r.stdout).trim().split(/\r?\n/).map(l=>{const i=l.lastIndexOf(',');return {gpuName:l.slice(0,i).trim(),vramMiB:Number(l.slice(i+1))};}).filter(c=>c.gpuName&&Number.isFinite(c.vramMiB));
 return cards.sort((a,b)=>b.vramMiB-a.vramMiB)[0]||null;
}
const uv=spawnSync('uv',['--version'],{env,windowsHide:true}).status===0;
const pipInstall=pkgs=>spawnSync(uv?'uv':PYTHON,uv?['pip','install','--python',PYTHON,...pkgs]:['-m','pip','install',...pkgs],{cwd:ROOT,env,windowsHide:true,stdio:'inherit'});

// The same model setup workers/transcribe.py uses, on two seconds of silence. base.en is prefetched anyway.
const TEST=`
import sys,json
sys.path.insert(0,sys.argv[1])
import numpy as np,transcribe
try:
    transcribe.add_cuda_dlls()
    from faster_whisper import WhisperModel
    m=WhisperModel('base.en',device='cuda',compute_type='float16',download_root=str(transcribe.ROOT/'.cache/huggingface/hub'))
    list(m.transcribe(np.zeros(32000,np.float32),language='en')[0])
    print(json.dumps({'ok':True}))
except Exception as e:
    print(json.dumps({'ok':False,'error':type(e).__name__+': '+str(e)[:300]}))
`;
function cudaTest(){
 const r=spawnSync(PYTHON,['-I','-c',TEST,path.join(ROOT,'workers')],{cwd:ROOT,env,windowsHide:true,encoding:'utf8'});
 try{return JSON.parse(String(r.stdout).trim().split('\n').at(-1));}catch{return {ok:false,error:(r.stderr||r.error?.message||'Python did not start').trim().split('\n').slice(-2).join(' ')};}
}

function save(choice){fs.mkdirSync(path.dirname(SPEECH_FILE),{recursive:true});fs.writeFileSync(SPEECH_FILE,JSON.stringify(choice,null,1));console.log(`  ${choice.reason}\n  Default speech model: ${choice.model}`);}

try{
 if(!fs.existsSync(PYTHON))throw new Error('Run npm run setup first: it creates the Python environment this step adds to.');
 console.log('[1/3] Looking for an NVIDIA graphics card…');
 const gpu=findGpu();
 if(!gpu||gpu.vramMiB<MIN_VRAM_MIB){save(chooseSpeech({...gpu,cudaOk:false}));process.exit(0);}
 console.log(`  Found ${gpu.gpuName} (${(gpu.vramMiB/1024).toFixed(1)} GB).`);
 console.log('[2/3] Installing the graphics card speech libraries (about 1 GB)…');
 const r=pipInstall(['nvidia-cublas-cu12','nvidia-cudnn-cu12==9.*']);
 let test={ok:false,error:'the libraries did not install'};
 if(!r.error&&r.status===0){console.log('[3/3] Testing speech on the graphics card…');test=cudaTest();}
 if(!test.ok)console.log(`  The graphics card test failed: ${test.error}`);
 save(chooseSpeech({...gpu,cudaOk:test.ok}));
}catch(e){
 console.log(`  ${e.message}`);save(chooseSpeech());
}
