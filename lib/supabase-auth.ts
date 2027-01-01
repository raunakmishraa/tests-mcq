import {createServerClient} from '@supabase/ssr';
import {createClient} from '@supabase/supabase-js';
import {cookies} from 'next/headers';
import {db} from './db';
import type {User as AuthUser} from '@supabase/supabase-js';
export function localDemoAuth(){return process.env.AUTH_MODE==='local-demo' && process.env.DEMO_MODE==='true'}
export function supabaseConfigured(){return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY)}
export function googleAuthEnabled(){return !localDemoAuth() && supabaseConfigured() && process.env.GOOGLE_AUTH_ENABLED==='true'}
let googleSettingsCache:{value:boolean;expiresAt:number}|null=null;
export async function isGoogleAuthEnabled():Promise<boolean>{
  if(localDemoAuth()||!supabaseConfigured())return false;
  if(process.env.GOOGLE_AUTH_ENABLED==='true')return true;
  if(process.env.GOOGLE_AUTH_ENABLED==='false')return false;
  const now=Date.now();
  if(googleSettingsCache&&googleSettingsCache.expiresAt>now)return googleSettingsCache.value;
  try{
    const base=process.env.SUPABASE_URL!.replace(/\/+$/,'');
    const res=await fetch(base+'/auth/v1/settings',{
      headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY!},
      cache:'no-store',
      signal:AbortSignal.timeout(3000),
    });
    const enabled=res.ok && Boolean((await res.json())?.external?.google);
    googleSettingsCache={value:enabled,expiresAt:now+(enabled?60_000:15_000)};
    return enabled;
  }catch{
    googleSettingsCache={value:false,expiresAt:now+15_000};
    return false;
  }
}
export async function authClient(){
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key)throw Error('Configure Supabase Auth');
  const jar=await cookies();
  return createServerClient(url,key,{auth:{flowType:'pkce'},cookieOptions:{httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true'||process.env.APP_ORIGIN?.startsWith('https://')===true},cookies:{
    getAll:()=>jar.getAll(),setAll:values=>{for(const {name,value,options} of values)jar.set(name,value,{...options,httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true'||process.env.APP_ORIGIN?.startsWith('https://')===true});}
  }});
}
export function supabaseAdminClient(){
  if(typeof window!=='undefined')throw Error('Server-only Supabase client');
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;
  if(!url||!key)throw Error('Configure Supabase server secret key');
  return createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
}
export async function linkedProfile(auth:AuthUser){
  if(!auth.email || !auth.email_confirmed_at || auth.is_anonymous)throw Error('Confirmed email required');
  const existing=await db().query('SELECT id,email,name,role,goal,disabled FROM users WHERE auth_user_id=$1',[auth.id]);
  if(existing.rows[0]){const {disabled,...profile}=existing.rows[0];return disabled?null:profile;}
  const name=typeof auth.user_metadata?.name==='string'?auth.user_metadata.name.trim().slice(0,80):auth.email.split('@')[0];
  const r=await db().query(`INSERT INTO users(auth_user_id,email,name,password_hash) VALUES($1,$2,$3,NULL)
    ON CONFLICT(auth_user_id) DO NOTHING RETURNING id,email,name,role,goal`,[auth.id,auth.email.toLowerCase(),name||'Student']);
  if(r.rows[0])return r.rows[0];
  const fresh=await db().query('SELECT id,email,name,role,goal FROM users WHERE auth_user_id=$1 AND NOT disabled',[auth.id]);
  return fresh.rows[0]??null;
}
