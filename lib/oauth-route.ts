import {createServerClient} from '@supabase/ssr';
import {NextRequest, NextResponse} from 'next/server';
import {isSecureCookie} from './supabase-auth';

const pending = new WeakMap<NextRequest, (response:NextResponse)=>NextResponse>();
export function applyAuthCookies(req:NextRequest,response:NextResponse){return pending.get(req)?.(response)??response;}

/**
 * Route handlers must explicitly attach Supabase PKCE/session cookies to their
 * returned response. Mutating next/headers cookies alone can lose Set-Cookie
 * headers when a separate NextResponse.redirect/json is returned.
 */
export function oauthRouteClient(req: NextRequest, origin: string) {
  const changes: Array<{name: string; value: string; options: any}> = [];
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw Error('Supabase is not configured');
  const secure = isSecureCookie(origin);
  const client = createServerClient(url, key, {
    auth: {flowType: 'pkce'},
    cookieOptions: {httpOnly: true, sameSite: 'lax', secure},
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: cookies => {
        for (const cookie of cookies) {
          changes.push(cookie);
          // Ensure subsequent getUser() reads the refreshed cookies too.
          req.cookies.set(cookie.name, cookie.value);
        }
      },
    },
  });
  const apply = (response: NextResponse) => {
    for (const {name, value, options} of changes) {
      response.cookies.set(name, value, {...options, httpOnly: true, sameSite: 'lax', secure});
    }
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  };
  pending.set(req,apply);
  return {client, apply};
}
