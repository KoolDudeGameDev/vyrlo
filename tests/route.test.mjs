import test from 'node:test';import assert from 'node:assert/strict';
import {parseRoute,routeOf} from '../web/src/route.mjs';
test('every screen round-trips through its address',()=>{
 for(const s of [{screen:'editor',newForm:false,activeId:null},{screen:'editor',newForm:true,activeId:null},{screen:'editor',newForm:false,activeId:'a1',clipId:'clip-3'},{screen:'editor',newForm:false,activeId:'a1'},{screen:'cutter',newForm:false,activeId:'a1'},{screen:'posting',newForm:false},{screen:'settings',newForm:false}]){
  const back=parseRoute(routeOf(s));assert.equal(routeOf(back),routeOf(s));assert.equal(back.screen,s.screen);
 }
 assert.equal(parseRoute(''),null);assert.equal(parseRoute('#/nope'),null);
 assert.equal(parseRoute('#/p/a1/clip/clip-3').clipId,'clip-3');
});
