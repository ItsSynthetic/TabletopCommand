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

  if (!env.APPLE_CLIENT_ID || !env.APPLE_TEAM_ID || !env.APPLE_KEY_ID || !env.APPLE_PRIVATE_KEY) {
    return NextResponse.redirect(
      new URL('/auth?error=apple_not_configured', url.origin)
    );
  }

  const state = randomHex(16);
  const redirectUri = `${url.origin}/api/auth/apple/callback`;

  const appleUrl = new URL('https://appleid.apple.com/auth/authorize');
  appleUrl.searchParams.set('client_id', env.APPLE_CLIENT_ID);
  appleUrl.searchParams.set('redirect_uri', redirectUri);
  appleUrl.searchParams.set('response_type', 'code');
  appleUrl.searchParams.set('response_mode', 'form_post');
  appleUrl.searchParams.set('scope', 'name email');
  appleUrl.searchParams.set('state', state);

  const isSecure = url.protocol === 'https:';
  const statePayload = encodeURIComponent(JSON.stringify({ state, next }));
  const cookieParts = [
    `${OAUTH_STATE_COOKIE_NAME}=${statePayload}`,
    'Path=/',
    'HttpOnly',
    // Apple posts back cross-site via form_post, so SameSite=None; Secure is required
    isSecure ? 'SameSite=None; Secure' : 'SameSite=Lax',
    'Max-Age=600',
  ];

  const res = NextResponse.redirect(appleUrl.toString());
  res.headers.append('Set-Cookie', cookieParts.join('; '));
  return res;
}
