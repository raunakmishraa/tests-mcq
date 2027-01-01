import {NextRequest, NextResponse} from 'next/server';
import {isSecureCookie, linkedProfile, ProfileConflictError} from '../../../lib/supabase-auth';
import {appOrigin, authDestination} from '../../../lib/auth-policy';
import {oauthRouteClient} from '../../../lib/oauth-route';

export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  let origin: string;
  try { origin = appOrigin(req.nextUrl.origin); }
  catch { return NextResponse.json({error: 'Authentication origin is not configured'}, {status: 503}); }

  const {client, apply} = oauthRouteClient(req, origin);
  const oauthError = req.nextUrl.searchParams.get('error');
  const code = req.nextUrl.searchParams.get('code');
  let destination = '/sign-in?confirmation=failed';

  if (oauthError) {
    console.error('OAuth callback returned error:', oauthError.slice(0, 64));
    destination = oauthError === 'access_denied' ? '/sign-in?confirmation=cancelled' : destination;
  } else if (code) {
    try {
      const {error} = await client.auth.exchangeCodeForSession(code);
      if (error) {
        console.error('OAuth code exchange failed:', error.name, error.code ?? error.status ?? 'unknown');
      } else {
        const {data, error: authError} = await client.auth.getUser();
        if (authError || !data.user) {
          console.error('OAuth user lookup failed:', authError?.name ?? 'missing_user');
          await client.auth.signOut({scope: 'local'});
        } else if (!data.user.email_confirmed_at || data.user.is_anonymous) {
          await client.auth.signOut({scope: 'local'});
          destination = '/sign-in?confirmation=unverified';
        } else {
          const profile = await linkedProfile(data.user);
          if (profile) destination = authDestination(profile.role, req.cookies.get('mcq_auth_next')?.value);
          else {
            await client.auth.signOut({scope: 'local'});
            destination = '/sign-in?confirmation=disabled';
          }
        }
      }
    } catch (error) {
      try { await client.auth.signOut({scope: 'local'}); } catch { /* ignore cleanup error */ }
      if (error instanceof ProfileConflictError) {
        destination = '/sign-in?confirmation=email-exists';
      } else {
        console.error('OAuth callback failed:', error instanceof Error ? error.name : 'unknown');
        destination = '/sign-in?confirmation=unavailable';
      }
    }
  }
  const response = NextResponse.redirect(new URL(destination, origin));
  response.cookies.set('mcq_auth_next', '', {
    httpOnly: true, secure: isSecureCookie(origin), sameSite: 'lax',
    path: '/auth/callback', maxAge: 0,
  });
  return apply(response);
}
