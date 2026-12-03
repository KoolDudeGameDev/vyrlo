import path from 'node:path';
// Files inside a store's folder are saved relative to it ("<id>/source.mp4"), so moving the Vyrlo folder keeps every
// project and post working. Files elsewhere on disk keep their full path; full paths saved by older versions still load.

/** For saving: a path inside root becomes relative with forward slashes; anything else is kept as it is. */
export function toStored(root,file){
 if(typeof file!=='string'||!path.isAbsolute(file))return file;
 const rel=path.relative(root,file);
 return rel&&!rel.startsWith('..')&&!path.isAbsolute(rel)?rel.split(path.sep).join('/'):file;
}
/** For reading: a relative path is joined to root; a full path (or no path) is returned as it is. */
export const fromStored=(root,file)=>typeof file==='string'&&file&&!path.isAbsolute(file)?path.join(root,file):file;

/** Applies fn to the named top-level fields and to source.path, the places a job or post keeps file paths. */
export function mapPaths(record,fields,fn){
 const out={...record};for(const f of fields)if(f in out)out[f]=fn(out[f]);
 if(out.source&&typeof out.source==='object'&&'path' in out.source)out.source={...out.source,path:fn(out.source.path)};
 return out;
}
