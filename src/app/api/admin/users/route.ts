import { NextResponse } from 'next/server';
import { isOwnerAdminEmail, requireAdminSession } from '@/lib/cfAuth';

const ALLOWED_ROLES = ['member', 'moderator', 'admin'] as const;
const ALLOWED_TIERS = ['free', 'pro'] as const;

export async function PATCH(req: Request) {
  const auth = await requireAdminSession(req);
  if (!auth) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { env } = auth;
  if (!env.DB) {
    return NextResponse.json({ error: 'Cloudflare D1 is not bound.' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const userId = String(body.userId || '').trim();
    if (!userId) {
      return NextResponse.json({ error: 'userId is required.' }, { status: 400 });
    }

    const target = await env.DB.prepare('SELECT id, email, role, tier, is_to FROM users WHERE id = ? LIMIT 1')
      .bind(userId)
      .first<{ id: string; email: string; role: string; tier: string; is_to: number }>();

    if (!target) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const role = ALLOWED_ROLES.includes(body.role) ? body.role : target.role;
    const tier = ALLOWED_TIERS.includes(body.tier) ? body.tier : target.tier;
    const isTo = typeof body.isTo === 'boolean' ? (body.isTo ? 1 : 0) : target.is_to;

    // Prevent accidentally locking out the owner admin account
    if (isOwnerAdminEmail(target.email) && role !== 'admin') {
      return NextResponse.json(
        { error: 'The primary owner admin account cannot be demoted.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    await env.DB.prepare(
      'UPDATE users SET role = ?, tier = ?, is_to = ?, updated_at = ? WHERE id = ?'
    )
      .bind(role, tier, isTo, now, userId)
      .run();

    return NextResponse.json({
      ok: true,
      user: { id: userId, role, tier, is_to: isTo, updated_at: now },
    });
  } catch (err) {
    console.error('[api/admin/users]', err);
    return NextResponse.json({ error: 'Failed to update user access.' }, { status: 500 });
  }
}
