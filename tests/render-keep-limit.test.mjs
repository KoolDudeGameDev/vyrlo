import test from 'node:test';import assert from 'node:assert/strict';import {keepLimit} from '../server/render.mjs';
test('game-action keeps may run to the clip’s own limit',()=>{
 assert.equal(keepLimit({},{},55),60,'a finder clip stays within a minute');
 assert.equal(keepLimit({},{},75),90,'a clipper’s 75 s edit keeps its action pauses up to 90 s');
 assert.equal(keepLimit({allowLong:true},{},75),180,'kept longer: up to 3 minutes');
 assert.equal(keepLimit({},{outputFormat:'video'},40),180,'16:9 video: up to 3 minutes');
});
