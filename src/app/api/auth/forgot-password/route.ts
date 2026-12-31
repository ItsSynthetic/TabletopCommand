import { NextResponse } from 'next/server';
import { getAuthEnv, randomHex } from '@/lib/cfAuth';

export const dynamic = 'force-dynamic';

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const env = await getAuthEnv();
    const origin = new URL(req.url).origin;

    if (env.DB) {
      const user = await env.DB.prepare(
        'SELECT id, email, provider FROM users WHERE email = ? LIMIT 1'
      )
        .bind(email)
        .first<{ id: string; email: string; provider: string }>();

      if (user) {
        const rawToken = randomHex(24);
        const tokenHash = await sha256Hex(rawToken);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

        await env.DB.prepare(
          'INSERT INTO password_resets (token_hash, user_id, email, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)'
        )
          .bind(tokenHash, user.id, user.email, expiresAt, now.toISOString())
          .run();

        const resetUrl = `${origin}/auth?reset=${rawToken}`;
        const resendKey = process.env.RESEND_API_KEY;
        if (resendKey) {
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: 'Tabletop Command <noreply@tabletopcommand.app>',
              to: [user.email],
              subject: 'Reset your Tabletop Command password',
              html: `<p>Click the link below to set a new password for your Tabletop Command account (valid for 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
            }),
          }).catch(() => {});
        } else {
          // Record in Admin Inbox so Site Admin can send the reset link manually during beta
          await env.DB.prepare(
            'INSERT INTO beta_feedback (id, user_id, username, email, category, page_path, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(
              `fb_rst_${randomHex(8)}`,
              user.id,
              user.email.split('@')[0],
              user.email,
              'other',
              '/auth',
              `Password reset requested for ${user.email}. One-time 1-hour reset link: ${resetUrl}`,
              'open',
              now.toISOString()
            )
            .run();
        }
      }
    }

    // Always return identical success message to prevent email enumeration
    return NextResponse.json({
      ok: true,
      message:
        'If an email account exists for that address, a password reset link has been generated. (If you originally signed up with Google, simply click "Sign in with Google".)',
    });
  } catch (err) {
    console.error('[api/auth/forgot-password]', err);
    return NextResponse.json({ error: 'Unable to process reset request.' }, { status: 500 });
  }
}
