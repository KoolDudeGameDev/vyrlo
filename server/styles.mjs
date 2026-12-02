// Saved styles: a clipper's look (template, captions, hook display, motion, framing, sound) saved once and applied to
// clips or used for new projects. Kept in work/styles.json, user data that installs and updates never touch.
import fs from 'node:fs';import path from 'node:path';import {randomUUID} from 'node:crypto';
import {writeJsonAtomic} from './atomic.mjs';import {validateOptions} from './options.mjs';import {SETTING_KEYS} from './render.mjs';

/** Settings that belong to one clip (its words, boxes, positions, source times, series badge, whether pauses play) or to
 * the project (its kind and shape), never to a look. */
const CLIP_ONLY=new Set(['hookText','contextText','camBox','gameBox','stackSplit','captionX','captionY','coldOpenAt','cropX','rawClip','outputFormat','seriesLabel','keepPauses']);
export const LOOK_KEYS=[...SETTING_KEYS.filter(k=>!CLIP_ONLY.has(k)),'musicEnabled','faceTrack'];
const MAX_STYLES=50,EMPTY=()=>({styles:[],defaultId:null});
const fail=(message,status=400)=>Object.assign(new Error(message),{status});

/** The look keys of a settings object, checked with the same rules as a clip's options. */
export function lookOf(settings,style){
 if(!settings||typeof settings!=='object'||Array.isArray(settings))throw fail('Invalid style settings');
 const look=Object.fromEntries(LOOK_KEYS.filter(k=>settings[k]!==undefined).map(k=>[k,settings[k]]));if(style!==undefined)look.style=style;
 const valid=validateOptions(look);return Object.fromEntries(Object.keys(look).map(k=>[k,valid[k]]));
}

export function styleBook(file){
 function read(){
  if(!fs.existsSync(file))return EMPTY();
  // A read error (Windows Defender or Search holding the file for a moment) is not corruption: it fails this request only.
  const text=fs.readFileSync(file,'utf8');let data;try{data=JSON.parse(text);}catch{data=null;}
  if(Array.isArray(data?.styles))return {styles:data.styles,defaultId:data.styles.some(s=>s.id===data.defaultId)?data.defaultId:null};
  // A broken file is kept beside it under its own name, never over an earlier one, and the list starts again.
  fs.renameSync(file,`${file}.bad-${Date.now()}-${randomUUID().slice(0,8)}`);return EMPTY();
 }
 const write=book=>{fs.mkdirSync(path.dirname(file),{recursive:true});writeJsonAtomic(file,book);return book;};
 const find=(book,id)=>{const s=book.styles.find(s=>s.id===id);if(!s)throw fail('Style not found',404);return s;};
 return {
  list:read,
  get:id=>find(read(),id),
  save({name,style,settings}={}){
   const clean=typeof name==='string'?name.trim():'';if(!clean||clean.length>40)throw fail('Give the style a name of 1–40 characters');
   const book=read();if(book.styles.length>=MAX_STYLES)throw fail(`You can keep up to ${MAX_STYLES} styles; delete one first`);
   const entry={id:randomUUID(),name:clean,settings:lookOf(settings,style),createdAt:new Date().toISOString()};
   write({...book,styles:[...book.styles,entry]});return entry;
  },
  remove(id){const book=read();find(book,id);return write({styles:book.styles.filter(s=>s.id!==id),defaultId:book.defaultId===id?null:book.defaultId});},
  setDefault(id){const book=read();if(id!==null)find(book,id);return write({...book,defaultId:id});},
 };
}
