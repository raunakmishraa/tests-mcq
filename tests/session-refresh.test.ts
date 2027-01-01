import {describe,it,expect,vi} from 'vitest';
import {NextRequest,NextResponse} from 'next/server';
vi.mock('@supabase/ssr',()=>({createServerClient:(_url:unknown,_key:unknown,settings:any)=>({auth:{getUser:async()=>{settings.cookies.setAll([{name:'sb-test-auth-token',value:'refreshed-session',options:{maxAge:3600,path:'/'}}]);return {data:{user:{id:'test-user'}}};}}})}));
import {oauthRouteClient,applyAuthCookies} from '../lib/oauth-route';
describe('session refresh response cookies',()=>{
 it('attaches refreshed cookies to protected route responses, including errors',async()=>{
  vi.stubEnv('SUPABASE_URL','https://example.supabase.co');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','test-public-key');
  try{
   const req=new NextRequest('https://mcq.example.com/api/v1/me');
   const {client}=oauthRouteClient(req,'https://mcq.example.com');
   await client.auth.getUser();
   const response=applyAuthCookies(req,NextResponse.json({error:'example'},{status:403}));
   expect(response.cookies.get('sb-test-auth-token')?.value).toBe('refreshed-session');
   expect(response.cookies.get('sb-test-auth-token')?.httpOnly).toBe(true);
   expect(response.cookies.get('sb-test-auth-token')?.secure).toBe(true);
   expect(response.cookies.get('sb-test-auth-token')?.maxAge).toBe(3600);
   expect(response.headers.get('Cache-Control')).toBe('private, no-store');
   const different=new NextRequest('https://mcq.example.com/api/v1/me');
   expect(applyAuthCookies(different,NextResponse.json({})).cookies.get('sb-test-auth-token')).toBeUndefined();
  }finally{vi.unstubAllEnvs();}
 });
});
