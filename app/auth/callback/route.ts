import {NextRequest,NextResponse} from 'next/server';
import {authClient} from '../../../lib/supabase-auth';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
  const origin=process.env.APP_ORIGIN||req.nextUrl.origin;
  const code=req.nextUrl.searchParams.get('code');
  let destination='/sign-in?confirmation=failed';
  if(code){try{const client=await authClient();const {error}=await client.auth.exchangeCodeForSession(code);if(!error)destination='/app';}catch{}}
  return NextResponse.redirect(new URL(destination,origin),{headers:{'Cache-Control':'private, no-store'}});
}
