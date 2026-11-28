import { NextResponse } from 'next/server';
import {
  buildSessionCookie,
  decodeJwtPayloadUnverified,
  generateAppleClientSecret,
  getAuthEnv,
  getCookieFromRequest,
  OAUTH_STATE_COOKIE_NAME,
  sanitizeNextPath,
  signSessionToken,
  upsertOAuthUser,
} from '@/lib/cfAuth';

export async function POST(req: Request) {
  const url = new URL(req.url);
  const form = await req.formData();
  const code = String(form.get('code') || '');
  const state = String(form.get('state') || '');
  const oauthError = String(form.get('error') || '');
  const rawUserJson = form.get('user') ? String(form.get('user')) : null;

  if (oauthError || !code || !state) {
    return NextResponse.redirect(new URL('/auth?error=apple_cancelled', url.origin), 303);
  }

  const rawCookie = getCookieFromRequest(req, OAUTH_STATE_COOKIE_NAME);
  let savedState = '';
  let nextPath = '/auth';
  try {
    if (rawCookie) {
      const parsed = JSON.parse(rawCookie);
      savedState = parsed.state || '';
      nextPath = sanitizeNextPath(parsed.next);
    }
  } catch {
    return NextResponse.redirect(new URL('/auth?error=invalid_state', url.origin), 303);
  }

  if (!savedState || savedState !== state) {
    return NextResponse.redirect(new URL('/auth?error=invalid_state', url.origin), 303);
  }

  const env = await getAuthEnv();
  if (!env.APPLE_CLIENT_ID || !env.APPLE_TEAM_ID || !env.APPLE_KEY_ID || !env.APPLE_PRIVATE_KEY) {
    return NextResponse.redirect(new URL('/auth?error=apple_not_configured', url.origin), 303);
  }

  try {
    const clientSecret = await generateAppleClientSecret(env);
    const redirectUri = `${url.origin}/api/auth/apple/callback`;

    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.APPLE_CLIENT_ID,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      console.error('[auth/apple/callback] token exchange failed:', await tokenRes.text());
      return NextResponse.redirect(new URL('/auth?error=apple_token_failed', url.origin), 303);
    }

    const tokenJson = (await tokenRes.json()) as { id_token?: string };
    const claims = tokenJson.id_token
      ? decodeJwtPayloadUnverified<{ sub: string; email?: string }>(tokenJson.id_token)
      : null;

    if (!claims?.sub) {
      return NextResponse.redirect(new URL('/auth?error=apple_token_failed', url.origin), 303);
    }

    let appleDisplayName = '';
    if (rawUserJson) {
      try {
        const parsedUser = JSON.parse(rawUserJson);
        const first = parsedUser?.name?.firstName || '';
        const last = parsedUser?.name?.lastName || '';
        appleDisplayName = `${first} ${last}`.trim();
      } catch {
        // ignore optional Apple user name JSON
      }
    }

    const email = claims.email || `${claims.sub.slice(0, 12)}@privaterelay.appleid.com`;
    const user = await upsertOAuthUser(env, {
      email,
      displayName: appleDisplayName || email.split('@')[0],
      username: email.split('@')[0],
      provider: 'apple',
      providerSub: claims.sub,
    });

    const sessionToken = await signSessionToken(
      {
        sub: user.id,
        email: user.email,
        username: user.username,
        displayName: user.username,
        realName: user.real_name || null,
        usernameSet: Boolean(user.username_set),
        provider: 'apple',
        role: user.role,
        tier: user.tier,
        isTo: Boolean(user.is_to),
        location: user.location,
      },
      env
    );

    const isSecure = url.protocol === 'https:';
    const res = NextResponse.redirect(new URL(nextPath, url.origin), 303);
    res.headers.append('Set-Cookie', buildSessionCookie(sessionToken, isSecure));
    res.headers.append(
      'Set-Cookie',
      `${OAUTH_STATE_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`
    );
    return res;
  } catch (err) {
    console.error('[auth/apple/callback]', err);
    return NextResponse.redirect(new URL('/auth?error=apple_failed', url.origin), 303);
  }
}
