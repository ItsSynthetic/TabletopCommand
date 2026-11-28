import { NextResponse } from 'next/server';
import {
  CfUserRecord,
  getAuthEnv,
  getCookieFromRequest,
  isOwnerAdminEmail,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { ForumPost } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const env = await getAuthEnv();
  if (!env.DB) {
    return NextResponse.json({ threads: [] });
  }

  try {
    const rows = await env.DB.prepare(
      'SELECT data_json FROM community_threads ORDER BY updated_at DESC LIMIT 100'
    ).all<{ data_json: string }>();

    const threads: ForumPost[] = [];
    for (const r of rows.results || []) {
      try {
        threads.push(JSON.parse(r.data_json));
      } catch {
        // skip malformed
      }
    }
    return NextResponse.json({ threads });
  } catch (err) {
    console.error('[api/community GET]', err);
    return NextResponse.json({ error: 'Failed to load community threads.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required to post.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const thread = body.thread as ForumPost | undefined;
    if (!thread || !thread.id || !thread.title) {
      return NextResponse.json({ error: 'Invalid thread payload.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const safeThread: ForumPost = {
      ...thread,
      authorName: thread.authorName || session.username,
    };

    if (env.DB) {
      await env.DB.prepare(
        'INSERT INTO community_threads (id, author_id, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at'
      )
        .bind(
          safeThread.id,
          session.sub,
          JSON.stringify(safeThread),
          safeThread.createdAt || now,
          now
        )
        .run();
    }

    return NextResponse.json({ ok: true, thread: safeThread });
  } catch (err) {
    console.error('[api/community POST]', err);
    return NextResponse.json({ error: 'Failed to save thread.' }, { status: 500 });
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
    return NextResponse.json({ error: 'Thread id required.' }, { status: 400 });
  }

  try {
    let isModOrAdmin =
      session.role === 'admin' ||
      session.role === 'moderator' ||
      isOwnerAdminEmail(session.email);

    if (env.DB) {
      const dbUser = await env.DB.prepare('SELECT email, role FROM users WHERE id = ? LIMIT 1')
        .bind(session.sub)
        .first<Pick<CfUserRecord, 'email' | 'role'>>();
      if (dbUser) {
        isModOrAdmin =
          dbUser.role === 'admin' ||
          dbUser.role === 'moderator' ||
          isOwnerAdminEmail(dbUser.email);
      }

      if (isModOrAdmin) {
        await env.DB.prepare('DELETE FROM community_threads WHERE id = ?').bind(id).run();
      } else {
        await env.DB.prepare('DELETE FROM community_threads WHERE id = ? AND author_id = ?')
          .bind(id, session.sub)
          .run();
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/community DELETE]', err);
    return NextResponse.json({ error: 'Failed to delete thread.' }, { status: 500 });
  }
}
