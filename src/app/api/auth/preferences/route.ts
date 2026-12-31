import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { isValidGameSystem, isValidVisualMode } from '@/lib/gameSystems';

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
    const visualMode = body?.visualMode;

    const hasGame = preferredGameSystem !== undefined;
    const hasVisual = visualMode !== undefined;

    if (!hasGame && !hasVisual) {
      return NextResponse.json({ ok: false, error: 'No preference provided.' }, { status: 400 });
    }
    if (hasGame && !isValidGameSystem(preferredGameSystem)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid game system selection.' },
        { status: 400 }
      );
    }
    if (hasVisual && !isValidVisualMode(visualMode)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid visual mode selection.' },
        { status: 400 }
      );
    }

    if (env.DB) {
      const now = new Date().toISOString();
      if (hasGame) {
        try {
          await env.DB.prepare(
            'UPDATE users SET preferred_game_system = ?, updated_at = ? WHERE id = ?'
          )
            .bind(preferredGameSystem, now, session.sub)
            .run();
        } catch (dbErr) {
          console.warn('[api/auth/preferences] preferred_game_system update skipped:', dbErr);
        }
      }
      if (hasVisual) {
        try {
          await env.DB.prepare('UPDATE users SET visual_mode = ?, updated_at = ? WHERE id = ?')
            .bind(visualMode, now, session.sub)
            .run();
        } catch (dbErr) {
          console.warn('[api/auth/preferences] visual_mode update skipped:', dbErr);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      ...(hasGame ? { preferredGameSystem } : {}),
      ...(hasVisual ? { visualMode } : {}),
    });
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
