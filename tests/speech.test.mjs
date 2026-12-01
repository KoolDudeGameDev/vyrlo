import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {chooseSpeech,speechDefaults} from '../server/speech.mjs';

const folder=()=>fs.mkdtempSync(path.join(process.env.TMP||os.tmpdir(),'speech-'));

test('speech: no NVIDIA card runs small.en on the processor',()=>{
 const s=chooseSpeech({cudaOk:false});
 assert.equal(s.device,'cpu');assert.equal(s.model,'small.en');assert.equal(s.gpu,null);
});
test('speech: a 2 GB card (MX330) stays on the processor and says it is the memory',()=>{
 const s=chooseSpeech({gpuName:'NVIDIA GeForce MX330',vramMiB:2048,cudaOk:true});
 assert.equal(s.device,'cpu');assert.equal(s.model,'small.en');assert.match(s.reason,/2\.0 GB/);
});
test('speech: an RTX 4050 that passes the test runs large-v3-turbo on the graphics card',()=>{
 const s=chooseSpeech({gpuName:'NVIDIA GeForce RTX 4050 Laptop GPU',vramMiB:6141,cudaOk:true});
 assert.equal(s.device,'cuda');assert.equal(s.model,'large-v3-turbo');assert.equal(s.gpu,'NVIDIA GeForce RTX 4050 Laptop GPU');
});
test('speech: a big card that fails the CUDA test falls back to the processor',()=>{
 const s=chooseSpeech({gpuName:'NVIDIA GeForce RTX 4050 Laptop GPU',vramMiB:6141,cudaOk:false});
 assert.equal(s.device,'cpu');assert.match(s.reason,/test/);
});
test('speech: a missing or corrupt speech.json gives the processor default',()=>{
 const dir=folder();
 assert.equal(speechDefaults(path.join(dir,'missing.json')).device,'cpu');
 fs.writeFileSync(path.join(dir,'bad.json'),'{not json');
 assert.equal(speechDefaults(path.join(dir,'bad.json')).model,'small.en');
 fs.writeFileSync(path.join(dir,'ok.json'),JSON.stringify(chooseSpeech({gpuName:'RTX',vramMiB:8192,cudaOk:true})));
 assert.equal(speechDefaults(path.join(dir,'ok.json')).device,'cuda');
});
