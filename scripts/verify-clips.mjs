// `node scripts/verify-clips.mjs <project id> [--frames]`: checks a project's finished clips the way the media shows them,
// since tests passing has not been enough (silent exports, captions off the voice, letterboxed streams). Read-only: it
// writes nothing but --frames stills in .cache/tmp/verify/<id>/. Exit 1: a clip needs attention; 2: the check could not run.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {WORK,CACHE,PYTHON,ROOT} from '../server/config.mjs';import {fromStored,mapPaths} from '../server/stored-paths.mjs';import {run,probe} from '../server/process.mjs';
import {measureExport,warningsFor} from '../server/qc.mjs';import {readSections} from '../server/remote.mjs';

const SYNC_OK=.04,MATCH_OK=.5,SECTION_OK=.35,ms=x=>Math.round(x*1000)/1000;
const isMain=s=>!s.kind||s.kind==='main';

/** The longest plain stretch of the export (no replay or freeze), as align.py arguments: where to start reading the
 * export (skip), how much (probe) and the stream time of export time 0 for that stretch (expected). Null if under 3 s. */
export function syncWindow(edl){
 const best=edl.filter(s=>isMain(s)&&(s.speed??1)===1).sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0];if(!best)return null;
 const len=Math.min(best.end-best.start,best.outputEnd-best.outputStart)-.6;if(len<3)return null;
 return {skip:ms(best.outputStart+.3),probe:ms(Math.min(12,len)),expected:ms(best.start-best.outputStart)};
}
/** [width,height] a finished clip should have. Exports older than editSettings go by their recorded orientation. */
export const expectedSize=(format,{width,height}={})=>(format?format==='video':width>height)?[1920,1080]:[1080,1920];
/** A problem with caption/sound sync, or null when the sound sits where the captions expect it. delay > 0: the sound comes late. */
export function syncNote({delay,confidence}){
 if(!(confidence>MATCH_OK))return `Sync not confirmed: the sound matched the stream poorly (match ${Number(confidence||0).toFixed(2)}); listen to it`;
 if(Math.abs(delay)>SYNC_OK)return `Sound is ${Math.abs(delay).toFixed(3)} s ${delay>0?'late':'early'} against the captions and cuts`;
 return null;
}
/** Full-quality sections this clip plays from that were not matched to the stream's sound. */
export const sectionNotes=(sections,{start,end})=>sections.filter(s=>s.end>start&&s.start<end&&!(s.aligned&&s.confidence>=SECTION_OK))
 .map(s=>`Full-quality part at ${clock(s.start)} not matched to the stream (confidence ${Number(s.confidence||0).toFixed(2)}): picture may be off from the sound`);
/** A framing note that means the face tools broke during the render (not "no face in this footage"), else null. */
export const framingProblem=note=>/face tracking unavailable|not installed|search failed|couldn.t load/i.test(note||'')?`Framing fell back to a center crop because the face tools failed: render it again (${note})`:null;
export function findProject(ids,prefix){
 if(!/^[a-f0-9-]{4,36}$/.test(prefix||''))throw new Error('Give the project id, or its first 4 or more characters (see work/)');
 const hits=ids.filter(id=>id.startsWith(prefix));if(!hits.length)throw new Error(`No project starts with ${prefix}`);
 if(hits.length>1)throw new Error(`${prefix} matches more than one project: ${hits.join(', ')}`);return hits[0];
}
const clock=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

async function measureSync(folder,file,edl){
 const w=syncWindow(edl);if(!w)return {note:'Sync not checked: no stretch of 3 s without cuts'};
 if(!fs.existsSync(path.join(folder,'audio.wav')))return {note:'Sync not checked: the project has no audio.wav'};
 try{const r=await run(PYTHON,['-I',path.join(ROOT,'workers/align.py'),path.join(folder,'audio.wav'),file,String(w.expected),'--skip',String(w.skip),'--probe',String(w.probe),'--radius','1'],{timeout:120000});
  const out=JSON.parse(r.stdout.trim().split(/\r?\n/).at(-1));if(out.error)throw new Error(out.error);
  // align.py gives where export time 0 sits in the stream: sound that comes late puts it earlier, so the delay is -shift.
  const found={delay:ms(-out.shift),confidence:out.confidence};return {...found,note:syncNote(found)};}
 catch(e){return {note:`Sync not checked: ${e.message.split('\n')[0]}`};}
}
async function saveFrames(file,duration,out){
 fs.mkdirSync(path.dirname(out),{recursive:true});const saved=[];
 for(const [name,at] of [['start',.5],['middle',duration/2],['end',Math.max(0,duration-.5)]]){const f=`${out}-${name}.jpg`;
  await run('ffmpeg',['-v','error','-y','-ss',at.toFixed(2),'-i',file,'-frames:v','1','-q:v','3',f],{timeout:60000});saved.push(f);}
 return saved;
}

async function main(argv){
 const prefix=argv.find(a=>!a.startsWith('--')),frames=argv.includes('--frames');
 const ids=fs.existsSync(WORK)?fs.readdirSync(WORK).filter(n=>/^[a-f0-9-]{36}$/.test(n)):[];const id=findProject(ids,prefix);
 // Read job.json directly: a JobStore would purge work/.deleted-* folders, and this check must change nothing.
 const folder=path.join(WORK,id),job=mapPaths(JSON.parse(fs.readFileSync(path.join(folder,'job.json'),'utf8')),['sourcePath','musicPath'],p=>fromStored(WORK,p)),sections=job.remote?.proxy?readSections(folder).map(s=>({...s,file:path.join(folder,'hires',s.file)})):[];
 // The newest export of each clip whose file is still there.
 const latest=new Map();for(const e of job.exports||[])if(fs.existsSync(path.join(folder,'exports',e.filename)))latest.set(e.clipId,e);
 console.log(`${job.title||id} · ${latest.size} finished clip${latest.size===1?'':'s'}${sections.length?` · ${sections.length} full-quality parts`:''}`);
 if(!latest.size){console.log('Nothing to check: no finished clips yet.');return 2;}
 let bad=0,n=0;
 for(const e of latest.values()){n++;const clip=(job.clips||[]).find(c=>c.id===e.clipId)||{},file=path.join(folder,'exports',e.filename),notes=[];
  // render.mjs writes the timeline when a render starts: one newer than the export belongs to a later render that did not finish.
  const edlFile=path.join(folder,'clips',`${e.clipId}.edl.json`),stale=fs.existsSync(edlFile)&&fs.statSync(edlFile).mtimeMs>fs.statSync(file).mtimeMs;
  const timeline=stale?null:(()=>{try{return JSON.parse(fs.readFileSync(edlFile,'utf8'));}catch{return null;}})();
  let meta;try{meta=await probe(file);}catch(err){console.log(`\n${n}. ${clip.title||e.clipId} (${e.clipId.slice(0,8)})\n   ! Can't read this export (${err.message.split('\n')[0].replace('The source','it')}): render it again`);bad++;continue;}
  const [w,h]=expectedSize(e.editSettings?.outputFormat,e);
  if(meta.width!==w||meta.height!==h)notes.push(`Size ${meta.width}x${meta.height}, expected ${w}x${h}`);
  if(timeline&&Math.abs(meta.duration-timeline.duration)>.5)notes.push(`Plays ${meta.duration.toFixed(1)} s but the edit is ${timeline.duration.toFixed(1)} s: the render may have stopped early`);
  const held=(timeline?.edl||[]).filter(x=>x.kind==='freeze'||x.kind==='skull').reduce((t,x)=>t+x.outputEnd-x.outputStart,0);
  let qc=null;try{qc=await measureExport(file);notes.push(...warningsFor(qc,{duration:meta.duration,held}));}catch(err){notes.push(`Sound and picture not checked: ${err.message.split('\n')[0]}`);}
  const sync=timeline?await measureSync(folder,file,timeline.edl):stale?{}:{note:'Sync not checked: no saved edit timeline (render it again)'};if(sync.note)notes.push(sync.note);
  // Every stretch the clip plays (extra parts and the cold open too), else the clip's own range.
  const ranges=timeline?timeline.edl.filter(x=>x.end>x.start):Number.isFinite(e.sourceStart)?[{start:e.sourceStart,end:e.sourceEnd}]:[];
  if(sections.length)notes.push(...new Set(ranges.flatMap(r=>sectionNotes(sections,r))));
  const framing=framingProblem(e.framing);if(framing)notes.push(framing);
  if(/preview copy/i.test(e.framing||''))notes.push('Made from the low-quality preview copy, not the full-quality stream');
  console.log(`\n${n}. ${clip.title||e.clipId} (${e.clipId.slice(0,8)})`);
  console.log(`   ${meta.width}x${meta.height} · ${meta.duration.toFixed(1)} s · loudness ${qc?.lufs==null?'?':qc.lufs.toFixed(1)} LUFS, peak ${qc?.peak==null?'?':qc.peak.toFixed(1)} dB · sound delay ${Number.isFinite(sync.delay)?`${sync.delay>=0?'+':''}${sync.delay.toFixed(3)} s (match ${sync.confidence.toFixed(2)})`:'not measured'}`);
  if(e.framing)console.log(`   framing: ${e.framing}`);
  if(stale)console.log('   the edit changed after this export (a later render did not finish): length and sync not checked');
  if(e.editSettings?.captionOffsetMs)console.log(`   captions shifted ${e.editSettings.captionOffsetMs} ms on purpose (Caption timing setting)`);
  if(frames)console.log(`   frames: ${(await saveFrames(file,meta.duration,path.join(CACHE,'tmp','verify',id.slice(0,8),e.clipId.slice(0,8)))).map(f=>path.relative(ROOT,f)).join(', ')}`);
  for(const note of notes)console.log(`   ! ${note}`);if(notes.length)bad++;
 }
 console.log(`\n${bad?`${bad} of ${n} clips need attention.`:`All ${n} clips look right by the numbers. Look at the frames too.`}`);
 return bad?1:0;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main(process.argv.slice(2)).then(code=>process.exit(code),e=>{console.error(e.message);process.exit(2);});
