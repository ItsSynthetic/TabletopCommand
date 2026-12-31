import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { Club } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const env = await getAuthEnv();
  if (!env.DB) {
    return NextResponse.json({ clubs: [] });
  }

  try {
    const rows = await env.DB.prepare(
      'SELECT data_json FROM clubs ORDER BY updated_at DESC LIMIT 100'
    ).all<{ data_json: string }>();

    const clubs: Club[] = [];
    for (const r of rows.results || []) {
      try {
        clubs.push(JSON.parse(r.data_json));
      } catch {
        // skip malformed
      }
    }
    return NextResponse.json({ clubs });
  } catch (err) {
    console.error('[api/clubs GET]', err);
    return NextResponse.json({ error: 'Failed to load clubs.' }, { status: 500 });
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
    const club = body.club as Club | undefined;
    if (!club || !club.id || !club.name) {
      return NextResponse.json({ error: 'Invalid club payload.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    if (env.DB) {
      await env.DB.prepare(
        'INSERT INTO clubs (id, slug, invite_code, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, invite_code = excluded.invite_code, data_json = excluded.data_json, updated_at = excluded.updated_at'
      )
        .bind(
          club.id,
          club.slug || club.id,
          club.inviteCode || '',
          JSON.stringify(club),
          club.createdAt || now,
          now
        )
        .run();
    }

    return NextResponse.json({ ok: true, club });
  } catch (err) {
    console.error('[api/clubs POST]', err);
    return NextResponse.json({ error: 'Failed to save club.' }, { status: 500 });
  }
}
