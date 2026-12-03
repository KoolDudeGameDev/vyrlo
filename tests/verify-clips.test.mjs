import test from 'node:test';import assert from 'node:assert/strict';
import {syncWindow,expectedSize,sectionNotes,syncNote,findProject,framingProblem} from '../scripts/verify-clips.mjs';

test('sync is measured on the longest plain stretch, mapped from export time to stream time',()=>{
 const edl=[{kind:'cold',start:45,end:46.6,outputStart:0,outputEnd:1.6},{kind:'main',start:100,end:107.7,outputStart:1.6,outputEnd:9.3},
  {kind:'replay',start:110,end:120,speed:.6,outputStart:9.3,outputEnd:26},{kind:'main',start:130,end:134,outputStart:26,outputEnd:30}];
 const w=syncWindow(edl);
 assert.equal(w.skip,1.9,'starts 0.3 s into the stretch');assert.equal(w.expected,98.4,'export time 0 sits at stream time 98.4 for this stretch');
 assert.ok(Math.abs(w.probe-7.1)<1e-9,'the stretch less 0.3 s each side');
 assert.equal(syncWindow([{kind:'main',start:0,end:2,outputStart:0,outputEnd:2}]),null,'too short to measure');
 assert.equal(syncWindow([{kind:'main',start:0,end:60,outputStart:0,outputEnd:60}]).probe,12,'at most 12 s is decoded');
});

test('size, sync and full-quality sections are judged by the rules in the verify-clips skill',()=>{
 assert.deepEqual(expectedSize('shorts'),[1080,1920]);assert.deepEqual(expectedSize('video'),[1920,1080]);
 assert.deepEqual(expectedSize(undefined,{width:1920,height:1080}),[1920,1080],'an older export goes by its recorded orientation');
 assert.equal(syncNote({delay:.012,confidence:.9}),null);
 assert.match(syncNote({delay:.12,confidence:.9}),/0\.120 s late/);assert.match(syncNote({delay:-.12,confidence:.9}),/early/);
 assert.match(syncNote({delay:0,confidence:.3}),/match/);
 const sections=[{file:'a.mp4',start:0,end:100,confidence:.97,aligned:true},{file:'b.mp4',start:200,end:300,confidence:.2,aligned:false},{file:'c.mp4',start:400,end:500,confidence:.1,aligned:false}];
 assert.deepEqual(sectionNotes(sections,{start:50,end:250}).length,1,'only sections the clip uses, and only the bad one');
 assert.deepEqual(sectionNotes(sections,{start:0,end:90}),[]);
 assert.equal(sectionNotes([{file:'d.mp4',start:0,end:100,confidence:.9,aligned:false}],{start:0,end:50}).length,1,'a confident match too far off is not used either');
 assert.match(framingProblem('Center fallback · face tracking unavailable'),/render it again/);
 assert.match(framingProblem('Face tools are not installed: run npm run setup:faces, then render again · center crop for now'),/failed/);
 assert.equal(framingProblem('Center fallback · no face detected'),null,'footage without a face is not a failure');
 assert.equal(framingProblem('Face follow · 46 detected samples'),null);
});

test('a project is found by an id prefix of 4 or more characters',()=>{
 const ids=['06bf314d-e3f2-421d-b129-0b2dd7d17013','06bfaaaa-e3f2-421d-b129-0b2dd7d17013','bd3eb2e7-8a96-4a09-bde1-c6fadc5c746b'];
 assert.equal(findProject(ids,'bd3e'),ids[2]);
 assert.throws(()=>findProject(ids,'06bf'),/more than one/);assert.throws(()=>findProject(ids,'bd3'),/4/);assert.throws(()=>findProject(ids,'ffff'),/No project/);
});
