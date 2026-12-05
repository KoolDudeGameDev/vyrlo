import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {formatLength,stageLabel,STAGE_NAMES,failedStep} from '../web/src/logic.mjs';

test('project lengths show whole seconds',()=>{
 assert.equal(formatLength(600),'10:00');assert.equal(formatLength(10840),'3:00:40');assert.equal(formatLength(59.6),'1:00');assert.equal(formatLength(NaN),'0:00');
});

test('every pipeline stage has a plain name',()=>{
 const ids=new Set();for(const f of fs.readdirSync('server'))if(f.endsWith('.mjs'))for(const m of fs.readFileSync(`server/${f}`,'utf8').matchAll(/\bupdate\('([a-z-]+)'|stage:'([a-z-]+)'/g))ids.add(m[1]||m[2]);
 assert.ok(ids.has('transcribe'));
 for(const id of ids)assert.ok(Object.hasOwn(STAGE_NAMES,id),`stage ${id} has no plain name`);
 assert.equal(stageLabel('transcribe'),'Transcribing');
});

test('every caption style has a name in the picker',()=>{
 const presets=Object.keys(JSON.parse(fs.readFileSync('presets/captions.json','utf8')));
 const line=fs.readFileSync('web/src/editor/controls.tsx','utf8').split('\n').find(l=>l.startsWith('export const CAPTION_NAMES'));
 for(const id of presets)assert.match(line,new RegExp(`(^|[{,])'?${id}'?:`),`caption style ${id} has no name`);
});

test('a failed project names the step that failed, from where its progress stopped', ()=>{
 assert.equal(failedStep({progress:.02}),'Download failed');
 assert.equal(failedStep({progress:.16}),'Download failed');assert.equal(failedStep({progress:.18}),'Audio failed');
 assert.equal(failedStep({progress:.31}),'Transcription failed');
 assert.equal(failedStep({progress:.56}),'Finding clips failed');
 assert.equal(failedStep({progress:.8}),'Editing failed');
 assert.equal(failedStep({}),'Failed');
 // Titles come after the clips are found; an uploaded file is opened, not downloaded.
 assert.equal(failedStep({progress:.57}),'Editing failed');
 assert.equal(failedStep({progress:.05,source:{type:'upload'}}),'Import failed');
 // A summary or compilation export reports its own 0..1 progress on a project that already has clips.
 assert.equal(failedStep({progress:.1,clips:[{}]}),'Failed');
 assert.equal(failedStep({progress:.8,clips:[{}]}),'Editing failed');
});
