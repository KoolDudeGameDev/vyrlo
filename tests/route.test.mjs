import test from 'node:test';import assert from 'node:assert/strict';
import {parseRoute,routeOf} from '../web/src/route.mjs';
test('every screen round-trips through its address',()=>{
 for(const s of [{screen:'editor',newForm:false,activeId:null},{screen:'editor',newForm:true,activeId:null},{screen:'editor',newForm:false,activeId:'a1',clipId:'clip-3'},{screen:'editor',newForm:false,activeId:'a1'},{screen:'cutter',newForm:false,activeId:'a1'},{screen:'posting',newForm:false},{screen:'settings',newForm:false},{screen:'automation',newForm:false},{screen:'automation',newForm:false,builder:'new'},{screen:'automation',newForm:false,builder:'wf-7'}]){
  const back=parseRoute(routeOf(s));assert.equal(routeOf(back),routeOf(s));assert.equal(back.screen,s.screen);
 }
 assert.equal(parseRoute(''),null);assert.equal(parseRoute('#/nope'),null);
 assert.equal(parseRoute('#/p/a1/clip/clip-3').clipId,'clip-3');
 assert.equal(routeOf({screen:'automation',builder:'new'}),'#/automation/new');
 assert.equal(parseRoute('#/automation/wf-7').builder,'wf-7');assert.equal(parseRoute('#/automation').builder,null);
 // A broken escape names nothing instead of throwing (the app would render blank).
 assert.equal(parseRoute('#/p/%E0%A4%A'),null);assert.equal(parseRoute('#/automation/%'),null);
});
