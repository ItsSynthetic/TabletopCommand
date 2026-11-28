import { NextResponse } from 'next/server';
import {
  buildSessionCookie,
  getAuthEnv,
  getCookieFromRequest,
  OAUTH_STATE_COOKIE_NAME,
  sanitizeNextPath,
  signSessionToken,
  upsertOAuthUser,
} from '@/lib/cfAuth';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (oauthError || !code || !state) {
    return NextResponse.redirect(new URL('/auth?error=google_cancelled', url.origin));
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
    return NextResponse.redirect(new URL('/auth?error=invalid_state', url.origin));
  }

  if (!savedState || savedState !== state) {
    return NextResponse.redirect(new URL('/auth?error=invalid_state', url.origin));
  }

  const env = await getAuthEnv();
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL('/auth?error=google_not_configured', url.origin));
  }

  try {
    const redirectUri = `${url.origin}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      console.error('[auth/google/callback] token exchange failed:', await tokenRes.text());
      return NextResponse.redirect(new URL('/auth?error=google_token_failed', url.origin));
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL('/auth?error=google_token_failed', url.origin));
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      return NextResponse.redirect(new URL('/auth?error=google_profile_failed', url.origin));
    }

    const profile = (await profileRes.json()) as {
      sub: string;
      email: string;
      name?: string;
      picture?: string;
    };

    const user = await upsertOAuthUser(env, {
      email: profile.email,
      displayName: profile.name || profile.email.split('@')[0],
      username: profile.email.split('@')[0],
      provider: 'google',
      providerSub: profile.sub,
      avatarUrl: profile.picture || null,
    });

    const sessionToken = await signSessionToken(
      {
        sub: user.id,
        email: user.email,
        username: user.username,
        displayName: user.username,
        realName: user.real_name || null,
        usernameSet: Boolean(user.username_set),
        provider: 'google',
        role: user.role,
        tier: user.tier,
        isTo: Boolean(user.is_to),
        location: user.location,
      },
      env
    );

    const isSecure = url.protocol === 'https:';
    const res = NextResponse.redirect(new URL(nextPath, url.origin));
    res.headers.append('Set-Cookie', buildSessionCookie(sessionToken, isSecure));
    res.headers.append(
      'Set-Cookie',
      `${OAUTH_STATE_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0`
    );
    return res;
  } catch (err) {
    console.error('[auth/google/callback]', err);
    return NextResponse.redirect(new URL('/auth?error=google_failed', url.origin));
  }
}
