import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  OAUTH_STATE_COOKIE_NAME,
  randomHex,
  sanitizeNextPath,
} from '@/lib/cfAuth';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = sanitizeNextPath(url.searchParams.get('next'));
  const env = await getAuthEnv();

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(
      new URL('/auth?error=google_not_configured', url.origin)
    );
  }

  const state = randomHex(16);
  const redirectUri = `${url.origin}/api/auth/google/callback`;

  const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  googleUrl.searchParams.set('redirect_uri', redirectUri);
  googleUrl.searchParams.set('response_type', 'code');
  googleUrl.searchParams.set('scope', 'openid email profile');
  googleUrl.searchParams.set('state', state);
  googleUrl.searchParams.set('prompt', 'select_account');

  const isSecure = url.protocol === 'https:';
  const statePayload = encodeURIComponent(JSON.stringify({ state, next }));
  const cookieParts = [
    `${OAUTH_STATE_COOKIE_NAME}=${statePayload}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=600',
  ];
  if (isSecure) cookieParts.push('Secure');

  const res = NextResponse.redirect(googleUrl.toString());
  res.headers.append('Set-Cookie', cookieParts.join('; '));
  return res;
}
