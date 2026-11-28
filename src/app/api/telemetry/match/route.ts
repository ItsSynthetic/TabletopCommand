import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  randomHex,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';

export async function POST(req: Request) {
  try {
    const env = await getAuthEnv();
    if (!env.DB) {
      return NextResponse.json({ ok: true, recorded: false });
    }

    const body = await req.json();
    const roomCode = String(body.roomCode || '').trim().toUpperCase().slice(0, 24);
    if (!roomCode) {
      return NextResponse.json({ error: 'roomCode required' }, { status: 400 });
    }

    const token = getCookieFromRequest(req, SESSION_COOKIE_NAME);
    const session = await verifySessionToken(token, env);

    const gameSystem = String(body.gameSystem || 'starcraft_tmg').slice(0, 32);
    const playMode = String(body.playMode || 'guided').slice(0, 32);
    const status = String(body.status || 'active').slice(0, 24);
    const p1Faction = body.p1Faction ? String(body.p1Faction).slice(0, 32) : null;
    const p2Faction = body.p2Faction ? String(body.p2Faction).slice(0, 32) : null;
    const winner = body.winner ? String(body.winner).slice(0, 48) : null;
    const now = new Date().toISOString();

    const existing = await env.DB.prepare('SELECT id FROM match_events WHERE room_code = ? LIMIT 1')
      .bind(roomCode)
      .first<{ id: string }>();

    if (existing) {
      await env.DB.prepare(
        'UPDATE match_events SET status = ?, play_mode = ?, p1_faction = COALESCE(?, p1_faction), p2_faction = COALESCE(?, p2_faction), winner = COALESCE(?, winner), updated_at = ? WHERE id = ?'
      )
        .bind(status, playMode, p1Faction, p2Faction, winner, now, existing.id)
        .run();
    } else {
      await env.DB.prepare(
        'INSERT INTO match_events (id, room_code, user_id, game_system, play_mode, status, p1_faction, p2_faction, winner, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
        .bind(
          `m_${randomHex(10)}`,
          roomCode,
          session?.sub || null,
          gameSystem,
          playMode,
          status,
          p1Faction,
          p2Faction,
          winner,
          now,
          now
        )
        .run();
    }

    return NextResponse.json({ ok: true, recorded: true });
  } catch (err) {
    console.error('[api/telemetry/match]', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
