// How the user likes to watch: volume, mute and the Video cutter's speed, remembered in browser storage.
// Shared by the cutter, the clip preview and the sound picker. Exports are never affected.
export const SPEEDS=[1,1.5,2];
const KEY='vyrlo-player',DEFAULTS={volume:1,muted:false,speed:1};
const store=s=>s??globalThis.localStorage;

function clean(p){
 const v=Number(p?.volume);
 return {volume:Number.isFinite(v)?Math.min(1,Math.max(0,v)):1,muted:p?.muted===true,speed:SPEEDS.includes(p?.speed)?p.speed:1};
}

// The last change, while storage refuses writes (blocked site data, full quota): storage would read back stale.
let memory=null;

/** The saved prefs; the defaults when nothing (or nothing readable) is saved. */
export function readPlayerPrefs(storage){
 if(memory)return {...memory};
 let raw;try{raw=store(storage)?.getItem(KEY);}catch{return {...DEFAULTS};}
 try{return raw?clean(JSON.parse(raw)):{...DEFAULTS};}catch{return {...DEFAULTS};}
}

/** Merge a change into the saved prefs and return the result (kept in memory even when storage refuses it). */
export function savePlayerPrefs(patch,storage){
 const next=clean({...readPlayerPrefs(storage),...patch});
 try{store(storage)?.setItem(KEY,JSON.stringify(next));memory=null;}catch{memory=next;}
 return next;
}

/** Mute keeps the volume to come back to; unmuting a silent player brings it back at half volume. */
export function toggleMute(p){
 const silent=p.muted||p.volume===0;
 return silent?{...p,muted:false,volume:p.volume===0?.5:p.volume}:{...p,muted:true};
}
