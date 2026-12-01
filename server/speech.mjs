// Where speech recognition runs on this PC. `npm run setup:gpu` (the installer runs it) tests the NVIDIA card and
// saves its choice to .cache/speech.json; workers/transcribe.py reads the device, the app uses the model as default.
import fs from 'node:fs';import path from 'node:path';import {CACHE} from './config.mjs';

export const SPEECH_FILE=path.join(CACHE,'speech.json');
/** large-v3-turbo in float16 needs about 2.5 GB of graphics memory while it runs; 4 GB leaves room for the desktop. */
export const MIN_VRAM_MIB=4096;
const CPU={device:'cpu',model:'small.en',gpu:null};

/** {device:'cuda'|'cpu', model, gpu, reason} for a card name, its memory in MiB and whether the CUDA test passed. */
export function chooseSpeech({gpuName=null,vramMiB=0,cudaOk=false}={}){
 if(!gpuName)return {...CPU,reason:'No NVIDIA graphics card found, so speech runs on the processor.'};
 if(!(vramMiB>=MIN_VRAM_MIB))return {...CPU,gpu:gpuName,reason:`${gpuName} has ${(vramMiB/1024).toFixed(1)} GB of graphics memory and the graphics card speech model needs 4 GB, so speech runs on the processor.`};
 if(!cudaOk)return {...CPU,gpu:gpuName,reason:`${gpuName} did not pass the graphics card speech test, so speech runs on the processor.`};
 return {device:'cuda',model:'large-v3-turbo',gpu:gpuName,reason:`Speech runs on ${gpuName}.`};
}

/** The saved choice, or the processor default when setup:gpu never ran or its file is damaged. */
export function speechDefaults(file=SPEECH_FILE){
 try{const v=JSON.parse(fs.readFileSync(file,'utf8'));if(v&&(v.device==='cuda'||v.device==='cpu')&&typeof v.model==='string')return v;}catch{/* fall through */}
 return chooseSpeech();
}
