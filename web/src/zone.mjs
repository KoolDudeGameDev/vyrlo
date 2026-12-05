// Posting runs on one time zone app-wide: Manila (UTC+8), the same fixed offset server/posting.mjs and autopost.mjs use.
export const ZONE='Asia/Manila';
export const ZONE_LABEL='Manila time (UTC+8)';
export const ZONE_SHORT='UTC+8';
/** An instant as the value of a datetime-local input, in Manila time: "2026-12-05T19:00". */
export const localDate=iso=>new Date(iso).toLocaleString('sv-SE',{timeZone:ZONE}).replace(' ','T').slice(0,16);
/** A datetime-local value read as Manila time, as an ISO instant; '' when the field is empty or half typed. */
export const toIso=local=>{const d=new Date(local+':00+08:00');return Number.isNaN(d.getTime())?'':d.toISOString();};
