// Types for clip-core.mjs (plain JS so node tests can import it).
export const SNAPSHOT_LIMIT:number;
export function pkce():Promise<{verifier:string;challenge:string}>;
export function randomState():string;
export function parseTags(value:string):string[];
export function clippable(url:string):boolean;
export function snapshotOrNull(article:any):any;
export function clipArgs(input:{url:string;title:string;kind:'page'|'selection'|'link';selection?:string;note?:string;tags?:string|string[];article?:any;keepCopy?:boolean;key?:string}):Record<string,any>;
export function saveError(status:number,body:any):string;
