// Password masks for Pinboard cards.
// A mask is a privacy screen: it hides a pinned note on the Pinboard, the Dashboard pins widget and the
// sidebar shortcut until the Pinboard password is entered. The note text itself is not encrypted; it stays
// an ordinary note in the outline, in search and in sync. Only a salted PBKDF2 hash of the password is stored.
import {pinPresentation} from './pinboard.mjs';

export const PIN_PASSWORD_MIN=4;
export const PIN_LOCK_ITERATIONS=310000;
export const PIN_UNLOCK_TRIES=5;
export const PIN_UNLOCK_WAIT_MS=30000;

const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
// The lock is one string ("pbkdf2-sha256:iterations:salt:hash") so sync replaces it whole and two devices
// setting a password at once can never merge into a lock that matches neither password.
const LOCK_PREFIX='pbkdf2-sha256';
const parseLock=lock=>{
 if(typeof lock!=='string'||lock.length>300)return null;
 const [kind,count,salt,hash,...extra]=lock.split(':'),iterations=Number(count);
 if(kind!==LOCK_PREFIX||extra.length||!Number.isInteger(iterations)||iterations<100000||iterations>5e6||!/^[A-Za-z0-9+/]+=*$/.test(salt||'')||!/^[A-Za-z0-9+/]+=*$/.test(hash||''))return null;
 return {iterations,salt,hash};
};
const validLock=lock=>!!parseLock(lock);

export const pinLock=doc=>{const lock=doc?.web?.pinboard?.lock;return validLock(lock)?lock:null;};
export const hasPinLock=doc=>!!pinLock(doc);
// A card counts as masked only while a password exists, so a mask can always be opened again.
export const isMaskedPin=(doc,id)=>hasPinLock(doc)&&pinPresentation(doc,id).masked;

async function derive(password,salt,iterations){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,256);
}
export function checkNewPinPassword(password,confirm){
 if(typeof password!=='string'||password.length<PIN_PASSWORD_MIN)return `Use at least ${PIN_PASSWORD_MIN} characters.`;
 if(password!==confirm)return 'The two passwords do not match.';
 return '';
}
export async function createPinLock(password,iterations=PIN_LOCK_ITERATIONS){
 if(typeof password!=='string'||password.length<PIN_PASSWORD_MIN)throw Error(`Use at least ${PIN_PASSWORD_MIN} characters.`);
 const salt=crypto.getRandomValues(new Uint8Array(16));
 return [LOCK_PREFIX,iterations,b64(salt),b64(await derive(password,salt,iterations))].join(':');
}
export async function verifyPinLock(lock,password){
 const parsed=parseLock(lock);if(!parsed||typeof password!=='string'||!password)return false;
 const actual=new Uint8Array(await derive(password,unb64(parsed.salt),parsed.iterations)),expected=unb64(parsed.hash);
 if(actual.length!==expected.length)return false;
 let diff=0;for(let i=0;i<actual.length;i++)diff|=actual[i]^expected[i];
 return diff===0;
}
export function setPinLock(doc,lock){
 if(!validLock(lock))throw Error('This password could not be saved.');
 const prior=doc.web.pinboard||{};
 return {...doc,web:{...doc.web,pinboard:{...prior,version:1,cards:prior.cards||{},lock}}};
}
// Forgetting the password: drop it and show every masked card again. Note text is never touched.
export function removePinLock(doc){
 const prior=doc.web.pinboard||{},cards={};
 for(const [id,card] of Object.entries(prior.cards||{})){const {masked,...rest}=card||{};cards[id]=rest;}
 const {lock,...rest}=prior;
 return {...doc,web:{...doc.web,pinboard:{...rest,version:1,cards}}};
}
export const maskedCount=doc=>Object.values(doc?.web?.pinboard?.cards||{}).filter(c=>c?.masked===true).length;
