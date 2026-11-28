import { NextResponse } from 'next/server';
import {
  buildSessionCookie,
  getAuthEnv,
  hashPassword,
  isOwnerAdminEmail,
  randomHex,
  signSessionToken,
} from '@/lib/cfAuth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const usernameRaw = String(body.username || email.split('@')[0] || 'commander');
    const realName = body.realName ? String(body.realName).trim().slice(0, 80) : null;
    const location = String(body.location || 'Melbourne, Victoria').trim().slice(0, 80);

    if (!email || !email.includes('@') || email.length > 160) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
    }

    const username =
      usernameRaw.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) ||
      `cmdr_${randomHex(3)}`;

    const env = await getAuthEnv();
    const passwordHash = await hashPassword(password);
    const id = `usr_${randomHex(12)}`;
    const now = new Date().toISOString();
    const ownerAdmin = isOwnerAdminEmail(email);
    const initialRole = ownerAdmin ? 'admin' : 'member';
    const initialTier = ownerAdmin ? 'pro' : 'free';
    const initialIsTo = ownerAdmin ? 1 : 0;

    if (env.DB) {
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
        .bind(email)
        .first<{ id: string }>();
      if (existing) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please sign in instead.' },
          { status: 409 }
        );
      }

      const takenUsername = await env.DB.prepare(
        'SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1'
      )
        .bind(username)
        .first<{ id: string }>();
      if (takenUsername) {
        return NextResponse.json(
          { error: 'That username is already taken. Please choose another one.' },
          { status: 409 }
        );
      }

      await env.DB.prepare(
        'INSERT INTO users (id, email, username, display_name, real_name, username_set, provider, location, role, tier, is_to, password_hash, last_seen_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          id,
          email,
          username,
          username,
          realName,
          1,
          'direct',
          location,
          initialRole,
          initialTier,
          initialIsTo,
          passwordHash,
          now,
          now,
          now
        )
        .run();
    }

    const token = await signSessionToken(
      {
        sub: id,
        email,
        username,
        displayName: username,
        realName,
        usernameSet: true,
        provider: 'direct',
        role: initialRole,
        tier: initialTier,
        isTo: ownerAdmin,
        location,
      },
      env
    );

    const isSecure = new URL(req.url).protocol === 'https:';
    const res = NextResponse.json({
      user: {
        id,
        email,
        username,
        displayName: username,
        realName,
        usernameSet: true,
        provider: 'direct',
        role: initialRole,
        tier: initialTier,
        isTo: ownerAdmin,
        location,
      },
    });
    res.headers.append('Set-Cookie', buildSessionCookie(token, isSecure));
    return res;
  } catch (err) {
    console.error('[auth/register]', err);
    return NextResponse.json({ error: 'Unable to create account right now.' }, { status: 500 });
  }
}
