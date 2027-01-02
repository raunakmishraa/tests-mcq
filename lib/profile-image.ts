import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';

/** No arbitrary local-network requests, redirects, or user-controlled ports.
 * Resolve once and pin the public IPv4 result to the TLS request, preventing DNS rebinding.
 * A public IPv6-only origin is not supported by this validator.
 */
export function profileImageUrl(raw: string): URL {
  if (raw.length > 2048) throw Error('Image URL is too long');
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
      isIP(url.hostname) || !url.hostname.includes('.') || url.hostname.endsWith('.') ||
      /(?:^|\.)(?:localhost|local|internal|home|lan|test|invalid|example)$/.test(url.hostname)) {
    throw Error('Enter a public HTTPS image URL');
  }
  return url;
}
export function publicIPv4(address: string): boolean {
  if (isIP(address) !== 4) return false;
  const [a,b,c] = address.split('.').map(Number);
  return !(a===0||a===10||a===127||a>=224||
    a===100&&b>=64&&b<=127||a===169&&b===254||
    a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===88&&c===99)||
    a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
export function supportedImagePrefix(type:string, bytes:Buffer):boolean {
  return type==='image/png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ||
    type==='image/jpeg' && bytes.subarray(0,3).equals(Buffer.from([255,216,255])) ||
    type==='image/gif' && ['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString()) ||
    type==='image/webp' && bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WEBP' ||
    type==='image/avif' && bytes.subarray(4,8).toString()==='ftyp' && ['avif','avis'].includes(bytes.subarray(8,12).toString());
}
export async function validatePublicProfileImage(raw:string):Promise<string>{
  const url=profileImageUrl(raw);
  const signal=AbortSignal.timeout(5000);
  const addresses=await Promise.race([
    lookup(url.hostname,{all:true,family:4}),
    new Promise<never>((_,reject)=>signal.addEventListener('abort',()=>reject(Error('Image check timed out')),{once:true}))
  ]);
  if(!addresses.length||addresses.some(({address})=>!publicIPv4(address)))throw Error('Image host is not publicly reachable');
  return new Promise((resolve,reject)=>{
    const req=request(url,{method:'GET',agent:false,family:4,signal,
      lookup:(_hostname,_options,callback)=>callback(null,addresses[0].address,4),
      headers:{Accept:'image/png,image/jpeg,image/gif,image/webp,image/avif',Range:'bytes=0-31','User-Agent':'MCQ-profile-image-check'}
    },res=>{
      const type=String(res.headers['content-type']??'').split(';')[0].trim().toLowerCase();
      if(![200,206].includes(res.statusCode??0)){res.destroy();reject(Error('Image must be available without sign-in or redirects'));return;}
      let prefix=Buffer.alloc(0);
      const check=()=>{const valid=supportedImagePrefix(type,prefix);res.destroy();if(valid)resolve(url.href);else reject(Error('URL must point to a PNG, JPEG, GIF, WebP or AVIF image'));};
      res.on('data',(chunk:Buffer)=>{prefix=Buffer.concat([prefix,chunk.subarray(0,Math.max(0,16-prefix.length))]);if(prefix.length>=12)check();});
      res.on('end',check);
      res.on('error',reject);
    });
    req.on('error',reject);req.end();
  });
}
