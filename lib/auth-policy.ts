/** Auth return paths are internal, and never contain a query or URL scheme. */
export function safeReturnPath(value: string | null | undefined): string {
  return value && /^\/app(?:\/[a-z0-9-]+){0,5}$/.test(value) ? value : '/app';
}

export function authDestination(role: string, next?: string | null): string {
  return role === 'student' ? safeReturnPath(next) : '/admin';
}

export function appOrigin(fallback: string): string {
  const configured = process.env.APP_ORIGIN;
  if (process.env.NODE_ENV === 'production' && !configured) throw Error('APP_ORIGIN is required');
  const url = new URL(configured || fallback);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Invalid APP_ORIGIN');
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error('HTTPS required');
  return url.origin;
}

/** Client navigation mirrors the server's role checks, never replaces them. */
export function staffPageAllowed(role: string, page?: string): boolean {
  if (!['admin','editor','reviewer'].includes(role)) return false;
  if (page === 'access') return role === 'admin';
  if (page === 'import' || page === 'sheets') return role === 'admin' || role === 'editor';
  return true;
}
