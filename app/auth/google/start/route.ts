import {NextRequest, NextResponse} from 'next/server';
import {appOrigin, safeReturnPath} from '../../../../lib/auth-policy';
import {isGoogleAuthEnabled, isSecureCookie} from '../../../../lib/supabase-auth';
import {oauthRouteClient} from '../../../../lib/oauth-route';

export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  let origin: string;
  try {
    origin = appOrigin(req.nextUrl.origin);
  } catch {
    return NextResponse.json({error: 'Authentication origin is not configured'}, {status: 503});
  }
  if (!(await isGoogleAuthEnabled())) {
    return NextResponse.redirect(new URL('/sign-in?confirmation=google-unavailable', origin));
  }
  try {
    const {client, apply} = oauthRouteClient(req, origin);
    const {data, error} = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {redirectTo: new URL('/auth/callback', origin).toString(), skipBrowserRedirect: true},
    });
    if (error || !data.url) throw error ?? Error('OAuth URL missing');
    const response = NextResponse.redirect(data.url, {status: 302});
    response.cookies.set('mcq_auth_next', safeReturnPath(req.nextUrl.searchParams.get('next')), {
      httpOnly: true, secure: isSecureCookie(origin), sameSite: 'lax',
      path: '/auth/callback', maxAge: 900,
    });
    return apply(response);
  } catch (error) {
    console.error('Google OAuth initiation failed:', error instanceof Error ? error.name : 'unknown');
    return NextResponse.redirect(new URL('/sign-in?confirmation=failed', origin));
  }
}
