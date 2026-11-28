import { NextResponse } from 'next/server';
import {
  buildSessionCookie,
  CfUserRecord,
  getAuthEnv,
  getCookieFromRequest,
  isOwnerAdminEmail,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from '@/lib/cfAuth';

const USERNAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/;

export async function POST(req: Request) {
  const env = await getAuthEnv();
  const token = getCookieFromRequest(req, SESSION_COOKIE_NAME);
  const session = await verifySessionToken(token, env);

  if (!session) {
    return NextResponse.json({ error: 'You must be signed in to set a username.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rawUsername = String(body.username || '').trim();
    const rawRealName =
      body.realName !== undefined ? String(body.realName || '').trim().slice(0, 80) : undefined;

    if (!USERNAME_REGEX.test(rawUsername)) {
      return NextResponse.json(
        {
          error:
            'Username must be 3–24 characters, start with a letter or number, and only use letters, numbers, underscores, or hyphens.',
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    let updatedRole = session.role;
    let updatedTier = session.tier;
    let updatedIsTo = Boolean(session.isTo);
    let updatedRealName = rawRealName !== undefined ? rawRealName || null : session.realName || null;
    let updatedLocation = session.location;

    if (env.DB) {
      // Enforce case-insensitive unique username
      const taken = await env.DB.prepare(
        'SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ? LIMIT 1'
      )
        .bind(rawUsername, session.sub)
        .first<{ id: string }>();

      if (taken) {
        return NextResponse.json(
          { error: 'That username is already taken. Please choose another one.' },
          { status: 409 }
        );
      }

      if (rawRealName !== undefined) {
        await env.DB.prepare(
          'UPDATE users SET username = ?, display_name = ?, real_name = ?, username_set = 1, updated_at = ? WHERE id = ?'
        )
          .bind(rawUsername, rawUsername, rawRealName || null, now, session.sub)
          .run();
      } else {
        await env.DB.prepare(
          'UPDATE users SET username = ?, display_name = ?, username_set = 1, updated_at = ? WHERE id = ?'
        )
          .bind(rawUsername, rawUsername, now, session.sub)
          .run();
      }

      const dbUser = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .bind(session.sub)
        .first<CfUserRecord>();
      if (dbUser) {
        updatedRole = isOwnerAdminEmail(dbUser.email) ? 'admin' : dbUser.role;
        updatedTier = isOwnerAdminEmail(dbUser.email) ? 'pro' : dbUser.tier;
        updatedIsTo = isOwnerAdminEmail(dbUser.email) ? true : Boolean(dbUser.is_to);
        updatedRealName = dbUser.real_name || null;
        updatedLocation = dbUser.location || updatedLocation;
      }
    }

    const newToken = await signSessionToken(
      {
        sub: session.sub,
        email: session.email,
        username: rawUsername,
        displayName: rawUsername,
        realName: updatedRealName,
        usernameSet: true,
        provider: session.provider,
        role: updatedRole,
        tier: updatedTier,
        isTo: updatedIsTo,
        location: updatedLocation,
      },
      env
    );

    const isSecure = new URL(req.url).protocol === 'https:';
    const res = NextResponse.json({
      ok: true,
      user: {
        id: session.sub,
        email: session.email,
        username: rawUsername,
        displayName: rawUsername,
        realName: updatedRealName,
        usernameSet: true,
        provider: session.provider,
        role: updatedRole,
        tier: updatedTier,
        isTo: updatedIsTo,
        location: updatedLocation,
      },
    });
    res.headers.append('Set-Cookie', buildSessionCookie(newToken, isSecure));
    return res;
  } catch (err) {
    console.error('[api/auth/username]', err);
    return NextResponse.json({ error: 'Unable to update username right now.' }, { status: 500 });
  }
}
