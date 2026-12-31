import { NextResponse } from 'next/server';
import {
  CfUserRecord,
  getAuthEnv,
  getCookieFromRequest,
  isOwnerAdminEmail,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';

export async function GET(req: Request) {
  const env = await getAuthEnv();
  const token = getCookieFromRequest(req, SESSION_COOKIE_NAME);
  const session = await verifySessionToken(token, env);

  const providers = {
    google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    apple: Boolean(
      env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY
    ),
    email: Boolean(env.DB),
  };

  if (!session) {
    return NextResponse.json({ authenticated: false, user: null, providers });
  }

  let role = session.role;
  let tier = session.tier;
  let isTo = Boolean(session.isTo);
  let location = session.location;
  let displayName = session.username;
  let username = session.username;
  let realName: string | null = session.realName || null;
  let usernameSet = session.usernameSet !== undefined ? Boolean(session.usernameSet) : true;
  let preferredGameSystem: string | null = null;
  let visualMode: string = 'immersive';

  if (isOwnerAdminEmail(session.email)) {
    role = 'admin';
    tier = 'pro';
    isTo = true;
  }

  // Always hydrate latest role / tier / TO access, username & preferred game from Cloudflare D1
  if (env.DB) {
    try {
      const dbUser = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .bind(session.sub)
        .first<CfUserRecord>();
      if (dbUser) {
        role = isOwnerAdminEmail(dbUser.email) ? 'admin' : dbUser.role;
        tier = isOwnerAdminEmail(dbUser.email) ? 'pro' : dbUser.tier;
        isTo = isOwnerAdminEmail(dbUser.email) ? true : Boolean(dbUser.is_to);
        location = dbUser.location || location;
        username = dbUser.username || username;
        // Public displayName is always the chosen username — never expose real_name publicly
        displayName = dbUser.username || displayName;
        realName = dbUser.real_name || null;
        usernameSet = Boolean(dbUser.username_set);
        preferredGameSystem = dbUser.preferred_game_system || null;
        visualMode = dbUser.visual_mode === 'simple' ? 'simple' : 'immersive';
        // Touch last_seen_at in background
        await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?')
          .bind(new Date().toISOString(), dbUser.id)
          .run();
      }
    } catch {
      // Fallback to signed session claims
    }
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.sub,
      email: session.email,
      username,
      displayName,
      realName,
      usernameSet,
      preferredGameSystem,
      visualMode,
      provider: session.provider,
      role,
      tier,
      isTo,
      location,
    },
    providers,
  });
}
