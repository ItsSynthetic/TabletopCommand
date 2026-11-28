import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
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

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.sub,
      email: session.email,
      username: session.username,
      displayName: session.displayName,
      provider: session.provider,
      role: session.role,
      tier: session.tier,
      location: session.location,
    },
    providers,
  });
}
