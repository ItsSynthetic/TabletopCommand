import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { isValidGameSystem } from '@/lib/gameSystems';

export const dynamic = 'force-dynamic';

async function handleSavePreferences(req: Request) {
  const env = await getAuthEnv();
  const token = getCookieFromRequest(req, SESSION_COOKIE_NAME);
  const session = await verifySessionToken(token, env);

  if (!session) {
    return NextResponse.json({ ok: false, error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const preferredGameSystem = body?.preferredGameSystem;

    if (!isValidGameSystem(preferredGameSystem)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid game system selection.' },
        { status: 400 }
      );
    }

    if (env.DB) {
      try {
        await env.DB.prepare(
          'UPDATE users SET preferred_game_system = ?, updated_at = ? WHERE id = ?'
        )
          .bind(preferredGameSystem, new Date().toISOString(), session.sub)
          .run();
      } catch (dbErr) {
        console.warn('[api/auth/preferences] D1 column update skipped:', dbErr);
      }
    }

    return NextResponse.json({ ok: true, preferredGameSystem });
  } catch (err) {
    console.error('[api/auth/preferences]', err);
    return NextResponse.json({ ok: false, error: 'Failed to save preferences.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return handleSavePreferences(req);
}

export async function PATCH(req: Request) {
  return handleSavePreferences(req);
}
