import { NextResponse } from 'next/server';
import { getAuthEnv, hashPassword } from '@/lib/cfAuth';

export const dynamic = 'force-dynamic';

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = String(body.token || '').trim();
    const newPassword = String(body.newPassword || '');

    if (!token || token.length < 16) {
      return NextResponse.json({ error: 'Invalid or expired reset link.' }, { status: 400 });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return NextResponse.json(
        { error: 'New password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    const env = await getAuthEnv();
    if (!env.DB) {
      return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
    }

    const tokenHash = await sha256Hex(token);
    const row = await env.DB.prepare(
      'SELECT token_hash, user_id, expires_at, used FROM password_resets WHERE token_hash = ? LIMIT 1'
    )
      .bind(tokenHash)
      .first<{ token_hash: string; user_id: string; expires_at: string; used: number }>();

    if (!row || row.used || new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'This reset link has expired or already been used. Please request a new one.' },
        { status: 400 }
      );
    }

    const newHash = await hashPassword(newPassword);
    const now = new Date().toISOString();

    await env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .bind(newHash, now, row.user_id)
      .run();

    await env.DB.prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ?')
      .bind(tokenHash)
      .run();

    return NextResponse.json({
      ok: true,
      message: 'Your password has been updated! You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('[api/auth/reset-password]', err);
    return NextResponse.json({ error: 'Unable to reset password right now.' }, { status: 500 });
  }
}
