import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  randomHex,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { MatchRoom } from '@/lib/types';
import { getW40kTotalVp } from '@/lib/w40kEngine';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }
  if (!env.DB) {
    return NextResponse.json({ matches: [] });
  }

  try {
    const byCode = new Map<string, MatchRoom>();

    // 1. Load saved user_match_history rows
    const histRows = await env.DB.prepare(
      'SELECT data_json FROM user_match_history WHERE user_id = ? ORDER BY updated_at DESC LIMIT 80'
    )
      .bind(session.sub)
      .all<{ data_json: string }>();

    for (const r of histRows.results || []) {
      try {
        const m = JSON.parse(r.data_json) as MatchRoom;
        if (m.roomCode) byCode.set(m.roomCode.toUpperCase(), m);
      } catch {
        // skip
      }
    }

    // 2. Also include live match_rooms where this user is Seat 1 or Seat 2
    const roomRows = await env.DB.prepare(
      'SELECT data_json FROM match_rooms WHERE p1_user_id = ? OR p2_user_id = ? ORDER BY updated_at DESC LIMIT 50'
    )
      .bind(session.sub, session.sub)
      .all<{ data_json: string }>();

    for (const r of roomRows.results || []) {
      try {
        const m = JSON.parse(r.data_json) as MatchRoom;
        if (m.roomCode) byCode.set(m.roomCode.toUpperCase(), m);
      } catch {
        // skip
      }
    }

    const matches = Array.from(byCode.values()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    return NextResponse.json({ matches });
  } catch (err) {
    console.error('[api/history GET]', err);
    return NextResponse.json({ error: 'Failed to load match history.' }, { status: 500 });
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
    const match = body.match as MatchRoom | undefined;
    if (!match || !match.roomCode) {
      return NextResponse.json({ error: 'Invalid match payload.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const p1Vp =
      match.gameSystem === 'necromunda' && match.necromundaState
        ? match.necromundaState.p1Vp
        : match.gameSystem === 'w40k_11e' && match.w40kState
          ? getW40kTotalVp(match.w40kState, 1)
          : match.starcraftState?.p1Vp ?? 0;
    const p2Vp =
      match.gameSystem === 'necromunda' && match.necromundaState
        ? match.necromundaState.p2Vp
        : match.gameSystem === 'w40k_11e' && match.w40kState
          ? getW40kTotalVp(match.w40kState, 2)
          : match.starcraftState?.p2Vp ?? 0;

    if (env.DB) {
      await env.DB.prepare(
        'INSERT INTO user_match_history (id, room_code, user_id, game_system, p1_name, p2_name, p1_faction, p2_faction, p1_vp, p2_vp, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, room_code) DO UPDATE SET p1_vp = excluded.p1_vp, p2_vp = excluded.p2_vp, status = excluded.status, data_json = excluded.data_json, updated_at = excluded.updated_at'
      )
        .bind(
          `hist_${randomHex(10)}`,
          match.roomCode.toUpperCase(),
          session.sub,
          match.gameSystem || 'starcraft_tmg',
          match.p1Name || 'Player 1',
          match.p2Name || 'Player 2',
          match.p1Faction || '',
          match.p2Faction || '',
          p1Vp,
          p2Vp,
          match.status || 'completed',
          JSON.stringify(match),
          now
        )
        .run();
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/history POST]', err);
    return NextResponse.json({ error: 'Failed to save match history.' }, { status: 500 });
  }
}
