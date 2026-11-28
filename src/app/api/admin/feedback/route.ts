import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/cfAuth';

export async function GET(req: Request) {
  const auth = await requireAdminSession(req);
  if (!auth) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }
  const { env } = auth;
  if (!env.DB) {
    return NextResponse.json({ feedback: [] });
  }

  try {
    const rows = await env.DB.prepare(
      'SELECT * FROM beta_feedback ORDER BY CASE WHEN status = "open" THEN 0 ELSE 1 END, created_at DESC LIMIT 100'
    ).all();
    return NextResponse.json({ feedback: rows.results || [] });
  } catch (err) {
    console.error('[api/admin/feedback GET]', err);
    return NextResponse.json({ error: 'Failed to load feedback inbox.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req);
  if (!auth) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }
  const { env } = auth;
  if (!env.DB) {
    return NextResponse.json({ error: 'D1 database not bound.' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    const status = body.status === 'resolved' ? 'resolved' : 'open';
    if (!id) {
      return NextResponse.json({ error: 'Feedback id required.' }, { status: 400 });
    }
    await env.DB.prepare('UPDATE beta_feedback SET status = ? WHERE id = ?')
      .bind(status, id)
      .run();
    return NextResponse.json({ ok: true, id, status });
  } catch (err) {
    console.error('[api/admin/feedback PATCH]', err);
    return NextResponse.json({ error: 'Failed to update feedback status.' }, { status: 500 });
  }
}
