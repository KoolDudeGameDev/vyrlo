import test from 'node:test';import assert from 'node:assert/strict';
import {localDate,toIso} from '../web/src/zone.mjs';
test('posting times read and write Manila time, whatever the PC zone',()=>{
 assert.equal(toIso('2026-12-05T19:00'),'2026-12-05T11:00:00.000Z');
 assert.equal(localDate('2026-12-05T11:00:00.000Z'),'2026-12-05T19:00');
});
test('a half-typed or cleared release time is empty, not a crash',()=>{
 assert.equal(toIso(''),'');assert.equal(toIso('2026-12-05T'),'');
});
