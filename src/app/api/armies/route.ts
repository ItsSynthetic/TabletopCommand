import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { SavedArmy } from '@/lib/types';

export async function GET(req: Request) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }
  if (!env.DB) {
    return NextResponse.json({ armies: [] });
  }

  try {
    const rows = await env.DB.prepare(
      'SELECT data_json FROM saved_armies WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100'
    )
      .bind(session.sub)
      .all<{ data_json: string }>();

    const armies: SavedArmy[] = [];
    for (const r of rows.results || []) {
      try {
        armies.push(JSON.parse(r.data_json));
      } catch {
        // skip malformed row
      }
    }
    return NextResponse.json({ armies });
  } catch (err) {
    console.error('[api/armies GET]', err);
    return NextResponse.json({ error: 'Failed to load armies.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const army = body.army as SavedArmy | undefined;
    if (!army || !army.id || !army.name) {
      return NextResponse.json({ error: 'Invalid army payload.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const scopedArmy: SavedArmy = {
      ...army,
      userId: session.sub,
      updatedAt: now,
    };

    if (env.DB) {
      await env.DB.prepare(
        'INSERT INTO saved_armies (id, user_id, name, game_system, faction, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, faction = excluded.faction, data_json = excluded.data_json, updated_at = excluded.updated_at WHERE saved_armies.user_id = excluded.user_id'
      )
        .bind(
          scopedArmy.id,
          session.sub,
          scopedArmy.name.slice(0, 80),
          scopedArmy.gameSystem || 'starcraft_tmg',
          scopedArmy.faction || 'Terran',
          JSON.stringify(scopedArmy),
          scopedArmy.createdAt || now,
          now
        )
        .run();
    }

    return NextResponse.json({ ok: true, army: scopedArmy });
  } catch (err) {
    console.error('[api/armies POST]', err);
    return NextResponse.json({ error: 'Failed to save army.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }

  const id = new URL(req.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Army id required.' }, { status: 400 });
  }

  try {
    if (env.DB) {
      await env.DB.prepare('DELETE FROM saved_armies WHERE id = ? AND user_id = ?')
        .bind(id, session.sub)
        .run();
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/armies DELETE]', err);
    return NextResponse.json({ error: 'Failed to delete army.' }, { status: 500 });
  }
}
