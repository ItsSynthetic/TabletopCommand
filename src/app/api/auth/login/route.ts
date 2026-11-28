import { NextResponse } from 'next/server';
import {
  buildSessionCookie,
  CfUserRecord,
  getAuthEnv,
  signSessionToken,
  verifyPassword,
} from '@/lib/cfAuth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const env = await getAuthEnv();
    if (!env.DB) {
      return NextResponse.json(
        { error: 'Cloudflare D1 database is not bound in this environment.' },
        { status: 503 }
      );
    }

    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ? LIMIT 1')
      .bind(email)
      .first<CfUserRecord>();

    if (!user || !user.password_hash) {
      return NextResponse.json(
        { error: 'Invalid email or password (if you signed up with Google or Apple, use that button instead).' },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const token = await signSessionToken(
      {
        sub: user.id,
        email: user.email,
        username: user.username,
        displayName: user.display_name,
        provider: user.provider,
        role: user.role,
        tier: user.tier,
        location: user.location,
      },
      env
    );

    const isSecure = new URL(req.url).protocol === 'https:';
    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.display_name,
        provider: user.provider,
        role: user.role,
        tier: user.tier,
        location: user.location,
      },
    });
    res.headers.append('Set-Cookie', buildSessionCookie(token, isSecure));
    return res;
  } catch (err) {
    console.error('[auth/login]', err);
    return NextResponse.json({ error: 'Unable to sign in right now.' }, { status: 500 });
  }
}
