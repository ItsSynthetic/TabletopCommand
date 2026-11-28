import { NextResponse } from 'next/server';
import {
  CfUserRecord,
  getAuthEnv,
  getCookieFromRequest,
  isOwnerAdminEmail,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { Tournament } from '@/lib/types';

async function canViewTournamentRealNames(req: Request): Promise<boolean> {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) return false;
  if (isOwnerAdminEmail(session.email) || session.role === 'admin' || session.isTo) return true;
  if (env.DB) {
    const dbUser = await env.DB.prepare('SELECT role, is_to FROM users WHERE id = ? LIMIT 1')
      .bind(session.sub)
      .first<Pick<CfUserRecord, 'role' | 'is_to'>>();
    if (dbUser) {
      return dbUser.role === 'admin' || Boolean(dbUser.is_to);
    }
  }
  return false;
}

export async function GET(req: Request) {
  const env = await getAuthEnv();
  if (!env.DB) {
    return NextResponse.json({ tournaments: [] });
  }

  try {
    const showRealNames = await canViewTournamentRealNames(req);
    const rows = await env.DB.prepare(
      'SELECT data_json FROM tournaments ORDER BY updated_at DESC LIMIT 100'
    ).all<{ data_json: string }>();

    const tournaments: Tournament[] = [];
    for (const r of rows.results || []) {
      try {
        const t = JSON.parse(r.data_json) as Tournament;
        // Strip private realName server-side for non-Admin / non-TO viewers
        if (!showRealNames && Array.isArray(t.participants)) {
          t.participants = t.participants.map(({ realName: _hidden, ...pub }) => pub);
        }
        tournaments.push(t);
      } catch {
        // skip malformed
      }
    }
    return NextResponse.json({ tournaments });
  } catch (err) {
    console.error('[api/tournaments GET]', err);
    return NextResponse.json({ error: 'Failed to load tournaments.' }, { status: 500 });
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
    const tournament = body.tournament as Tournament | undefined;
    if (!tournament || !tournament.id || !tournament.name) {
      return NextResponse.json({ error: 'Invalid tournament payload.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    if (env.DB) {
      await env.DB.prepare(
        'INSERT INTO tournaments (id, organizer_id, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at'
      )
        .bind(
          tournament.id,
          session.sub,
          JSON.stringify(tournament),
          tournament.createdAt || now,
          now
        )
        .run();
    }

    return NextResponse.json({ ok: true, tournament });
  } catch (err) {
    console.error('[api/tournaments POST]', err);
    return NextResponse.json({ error: 'Failed to save tournament.' }, { status: 500 });
  }
}
