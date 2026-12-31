import {NextRequest, NextResponse} from 'next/server';
import {authClient, linkedProfile} from '../../../lib/supabase-auth';
import {appOrigin, authDestination} from '../../../lib/auth-policy';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  let origin:string;
  try { origin=appOrigin(req.nextUrl.origin); } catch { return NextResponse.json({error:'Authentication origin is not configured'},{status:503}); }
  const code=req.nextUrl.searchParams.get('code');
  let destination='/sign-in?confirmation=failed';
  if(code){
    try {
      const client=await authClient();
      const {error}=await client.auth.exchangeCodeForSession(code);
      if(!error){
        const {data,error:authError}=await client.auth.getUser();
        if(!authError && data.user?.email_confirmed_at && !data.user.is_anonymous){
          const profile=await linkedProfile(data.user);
          if(profile) destination=authDestination(profile.role,req.cookies.get('mcq_auth_next')?.value);
          else { await client.auth.signOut({scope:'local'}); destination='/sign-in?confirmation=disabled'; }
        }
      }
    }catch { /* A failed callback must not redirect into the protected workspace. */ }
  }
  const response=NextResponse.redirect(new URL(destination,origin),{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
  response.cookies.set('mcq_auth_next','',{path:'/auth/callback',maxAge:0});
  return response;
}
