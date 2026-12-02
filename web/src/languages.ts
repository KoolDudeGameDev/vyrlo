// Languages captions can be translated into (any the AI can do). Native names come from Intl.
export const LANGUAGES=['es','pt','fr','de','it','nl','pl','tr','ru','uk','ar','he','hi','bn','mr','ta','te','kn','id','ms','fil','vi','th','ja','ko','zh','zh-Hant','sv','da','no','fi','cs','sk','ro','hu','el','bg','hr','sl','lt'];
export function languageName(code:string,inLanguage=code):string{try{const n=new Intl.DisplayNames([inLanguage],{type:'language'}).of(code);return n?n.charAt(0).toLocaleUpperCase(inLanguage)+n.slice(1):code;}catch{return code;}}
