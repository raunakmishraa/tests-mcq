import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
export const hashToken=(s:string)=>createHash('sha256').update(s).digest('hex');
export function hashPassword(p:string){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(p,salt,64).toString('hex');}
export function verifyPassword(p:string,hash:string){const [salt,key]=hash.split(':');if(!salt||!key)return false;const expected=Buffer.from(key,'hex');return expected.length===64&&timingSafeEqual(expected,scryptSync(p,salt,64));}
export function token(){return randomBytes(32).toString('hex');}
