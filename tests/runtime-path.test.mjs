import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {runtimePath} from '../server/config.mjs';

const folder=()=>fs.mkdtempSync(path.join(process.env.TMP||os.tmpdir(),'runtime-'));
test('runtime: bundled node and ffmpeg go first on PATH, only when they exist, without duplicates',()=>{
 const root=folder();fs.mkdirSync(path.join(root,'runtime','node'),{recursive:true});
 const node=path.join(root,'runtime','node'),ffmpeg=path.join(root,'runtime','ffmpeg','bin');
 assert.equal(runtimePath(root,{Path:'C:\\Windows'}),[node,'C:\\Windows'].join(path.delimiter));
 fs.mkdirSync(ffmpeg,{recursive:true});
 assert.equal(runtimePath(root,{PATH:'C:\\Windows'}),[node,ffmpeg,'C:\\Windows'].join(path.delimiter));
 const once=runtimePath(root,{PATH:'C:\\Windows'});
 assert.equal(runtimePath(root,{PATH:once}),once);
 assert.equal(runtimePath(folder(),{PATH:'C:\\Windows'}),'C:\\Windows');
});
