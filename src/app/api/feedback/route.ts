import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  randomHex,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';

const ALLOWED_CATEGORIES = ['bug', 'rules', 'feature', 'other'] as const;

export async function POST(req: Request) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Please sign in to send beta feedback.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const category = ALLOWED_CATEGORIES.includes(body.category) ? body.category : 'bug';
    const pagePath = String(body.pagePath || '/').slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 1500);

    if (message.length < 5) {
      return NextResponse.json(
        { error: 'Please enter at least 5 characters describing the issue or idea.' },
        { status: 400 }
      );
    }

    const id = `fb_${randomHex(10)}`;
    const now = new Date().toISOString();

    if (env.DB) {
      await env.DB.prepare(
        'INSERT INTO beta_feedback (id, user_id, username, email, category, page_path, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(id, session.sub, session.username, session.email, category, pagePath, message, 'open', now)
        .run();
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error('[api/feedback POST]', err);
    return NextResponse.json({ error: 'Unable to submit feedback right now.' }, { status: 500 });
  }
}
