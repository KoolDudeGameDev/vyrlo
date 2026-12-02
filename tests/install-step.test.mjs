import test from 'node:test';import assert from 'node:assert/strict';
import {reasonFrom} from '../scripts/install-step.mjs';

test('install step: shows what follows "stopped:" from a setup script',()=>{
 const out='[1/5] Python\n------\nSetup stopped: FFmpeg (ffmpeg and ffprobe) was not found.\n  Install it with: winget install Gyan.FFmpeg\n';
 assert.equal(reasonFrom(out,'x'),'FFmpeg (ffmpeg and ffprobe) was not found.\n  Install it with: winget install Gyan.FFmpeg');
});
test('install step: otherwise the last lines, or the fallback when there is no output',()=>{
 assert.equal(reasonFrom('a\nb\nc\nd\n','x'),'b\nc\nd');
 assert.equal(reasonFrom('','Setting up face tracking failed.'),'Setting up face tracking failed.');
});
