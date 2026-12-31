import { getCloudflareContext } from '@opennextjs/cloudflare';

export const OWNER_ADMIN_EMAILS = ['glenn.jones@gmail.com'];

export function isOwnerAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return OWNER_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export interface CfUserRecord {
  id: string;
  email: string;
  username: string;
  display_name: string;
  real_name?: string | null;
  username_set?: number;
  provider: 'direct' | 'google' | 'apple';
  provider_sub: string | null;
  avatar_url: string | null;
  location: string;
  role: 'member' | 'moderator' | 'admin';
  tier: 'free' | 'pro';
  is_to?: number;
  preferred_game_system?: string | null;
  visual_mode?: string | null;
  last_seen_at?: string | null;
  password_hash?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionPayload {
  sub: string;
  email: string;
  username: string;
  displayName: string;
  realName?: string | null;
  usernameSet?: boolean;
  provider: 'direct' | 'google' | 'apple';
  role: 'member' | 'moderator' | 'admin';
  tier: 'free' | 'pro';
  isTo?: boolean;
  location: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'tc_session';
export const OAUTH_STATE_COOKIE_NAME = 'tc_oauth_state';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

interface D1PreparedLike {
  bind(...values: unknown[]): {
    first<T = unknown>(): Promise<T | null>;
    all<T = unknown>(): Promise<{ results: T[] }>;
    run(): Promise<unknown>;
  };
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<{ results: T[] }>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedLike;
}

interface AuthEnv {
  DB?: D1DatabaseLike;
  AUTH_SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APPLE_CLIENT_ID?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
}

export async function getAuthEnv(): Promise<AuthEnv> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = (ctx?.env || {}) as unknown as AuthEnv;
    return {
      DB: env.DB,
      AUTH_SESSION_SECRET: env.AUTH_SESSION_SECRET || process.env.AUTH_SESSION_SECRET,
      GEMINI_API_KEY: env.GEMINI_API_KEY || process.env.GEMINI_API_KEY,
      GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET,
      APPLE_CLIENT_ID: env.APPLE_CLIENT_ID || process.env.APPLE_CLIENT_ID,
      APPLE_TEAM_ID: env.APPLE_TEAM_ID || process.env.APPLE_TEAM_ID,
      APPLE_KEY_ID: env.APPLE_KEY_ID || process.env.APPLE_KEY_ID,
      APPLE_PRIVATE_KEY: env.APPLE_PRIVATE_KEY || process.env.APPLE_PRIVATE_KEY,
    };
  } catch {
    return {
      AUTH_SESSION_SECRET: process.env.AUTH_SESSION_SECRET,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
      APPLE_CLIENT_ID: process.env.APPLE_CLIENT_ID,
      APPLE_TEAM_ID: process.env.APPLE_TEAM_ID,
      APPLE_KEY_ID: process.env.APPLE_KEY_ID,
      APPLE_PRIVATE_KEY: process.env.APPLE_PRIVATE_KEY,
    };
  }
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function utf8Bytes(str: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(str);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const bytes = new Uint8Array(buffer);
  bytes.set(encoded);
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    utf8Bytes(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function getSigningSecret(env: AuthEnv): string {
  if (env.AUTH_SESSION_SECRET && env.AUTH_SESSION_SECRET.length >= 16) {
    return env.AUTH_SESSION_SECRET;
  }
  // Dev-only fallback when running locally without Cloudflare secrets
  return 'dev-local-tabletop-command-session-secret-change-in-prod';
}

export async function signSessionToken(payload: Omit<SessionPayload, 'exp'>, env: AuthEnv): Promise<string> {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const header = base64UrlEncode(utf8Bytes(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = base64UrlEncode(utf8Bytes(JSON.stringify(fullPayload)));
  const signingInput = `${header}.${body}`;
  const key = await importHmacKey(getSigningSecret(env));
  const sig = await crypto.subtle.sign('HMAC', key, utf8Bytes(signingInput));
  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

export async function verifySessionToken(token: string | undefined, env: AuthEnv): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [header, body, sigB64] = parts;
    const key = await importHmacKey(getSigningSecret(env));
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(sigB64),
      utf8Bytes(`${header}.${body}`)
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(body))) as SessionPayload;
    if (!payload.sub || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function buildSessionCookie(token: string, isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function getCookieFromRequest(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || typeof next !== 'string') return '/auth';
  if (next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) {
    return next;
  }
  return '/auth';
}

export function randomHex(byteLen = 16): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey('raw', utf8Bytes(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${base64UrlEncode(salt)}$${base64UrlEncode(new Uint8Array(derived))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  try {
    const salt = base64UrlDecode(parts[1]);
    const expected = base64UrlDecode(parts[2]);
    const keyMaterial = await crypto.subtle.importKey('raw', utf8Bytes(password), 'PBKDF2', false, ['deriveBits']);
    const derived = new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
        keyMaterial,
        256
      )
    );
    if (derived.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < derived.length; i++) diff |= derived[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

export async function upsertOAuthUser(
  env: AuthEnv,
  profile: {
    email: string;
    displayName: string;
    username: string;
    provider: 'google' | 'apple';
    providerSub: string;
    avatarUrl?: string | null;
  }
): Promise<CfUserRecord> {
  const now = new Date().toISOString();
  const normalizedEmail = profile.email.trim().toLowerCase();
  const ownerAdmin = isOwnerAdminEmail(normalizedEmail);
  const tempHandle = `cmdr_${randomHex(3)}`;
  const oauthRealName = profile.displayName?.trim() || null;

  if (!env.DB) {
    return {
      id: `${profile.provider}_${profile.providerSub.slice(0, 16)}`,
      email: normalizedEmail,
      username: tempHandle,
      display_name: tempHandle,
      real_name: oauthRealName,
      username_set: 0,
      provider: profile.provider,
      provider_sub: profile.providerSub,
      avatar_url: profile.avatarUrl || null,
      location: 'Melbourne, Victoria',
      role: ownerAdmin ? 'admin' : 'member',
      tier: ownerAdmin ? 'pro' : 'free',
      is_to: ownerAdmin ? 1 : 0,
      last_seen_at: now,
      created_at: now,
      updated_at: now,
    };
  }

  // Look up by provider+sub first, then by email
  const existing = await env.DB.prepare(
    'SELECT * FROM users WHERE (provider = ? AND provider_sub = ?) OR email = ? LIMIT 1'
  )
    .bind(profile.provider, profile.providerSub, normalizedEmail)
    .first<CfUserRecord>();

  if (existing) {
    const nextRole = ownerAdmin ? 'admin' : existing.role;
    const nextTier = ownerAdmin ? 'pro' : existing.tier;
    const nextIsTo = ownerAdmin ? 1 : existing.is_to || 0;
    const nextRealName = existing.real_name || oauthRealName;
    const publicDisplay = existing.username_set ? existing.username : existing.username || tempHandle;
    await env.DB.prepare(
      'UPDATE users SET display_name = ?, real_name = COALESCE(real_name, ?), avatar_url = COALESCE(?, avatar_url), provider = ?, provider_sub = ?, role = ?, tier = ?, is_to = ?, last_seen_at = ?, updated_at = ? WHERE id = ?'
    )
      .bind(
        publicDisplay,
        nextRealName,
        profile.avatarUrl || null,
        profile.provider,
        profile.providerSub,
        nextRole,
        nextTier,
        nextIsTo,
        now,
        now,
        existing.id
      )
      .run();
    return {
      ...existing,
      display_name: publicDisplay,
      real_name: nextRealName,
      avatar_url: profile.avatarUrl || existing.avatar_url,
      provider: profile.provider,
      provider_sub: profile.providerSub,
      role: nextRole,
      tier: nextTier,
      is_to: nextIsTo,
      last_seen_at: now,
      updated_at: now,
    };
  }

  const id = `usr_${randomHex(12)}`;
  const initialRole = ownerAdmin ? 'admin' : 'member';
  const initialTier = ownerAdmin ? 'pro' : 'free';
  const initialIsTo = ownerAdmin ? 1 : 0;
  // Store OAuth real name privately in real_name; keep public username/display_name anonymous until user picks a username
  await env.DB.prepare(
    'INSERT INTO users (id, email, username, display_name, real_name, username_set, provider, provider_sub, avatar_url, location, role, tier, is_to, last_seen_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(
      id,
      normalizedEmail,
      tempHandle,
      tempHandle,
      oauthRealName,
      0,
      profile.provider,
      profile.providerSub,
      profile.avatarUrl || null,
      'Melbourne, Victoria',
      initialRole,
      initialTier,
      initialIsTo,
      now,
      now,
      now
    )
    .run();

  return {
    id,
    email: normalizedEmail,
    username: tempHandle,
    display_name: tempHandle,
    real_name: oauthRealName,
    username_set: 0,
    provider: profile.provider,
    provider_sub: profile.providerSub,
    avatar_url: profile.avatarUrl || null,
    location: 'Melbourne, Victoria',
    role: initialRole,
    tier: initialTier,
    is_to: initialIsTo,
    last_seen_at: now,
    created_at: now,
    updated_at: now,
  };
}

/**
 * Generates an ES256 client_secret JWT for Sign in with Apple using the .p8 private key.
 */
export async function generateAppleClientSecret(env: AuthEnv): Promise<string> {
  if (!env.APPLE_CLIENT_ID || !env.APPLE_TEAM_ID || !env.APPLE_KEY_ID || !env.APPLE_PRIVATE_KEY) {
    throw new Error('Apple Sign-In environment secrets are not configured.');
  }

  const pem = env.APPLE_PRIVATE_KEY
    .replace(/\\n/g, '\n')
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s+/g, '');

  const binary = atob(pem);
  const keyBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) keyBytes[i] = binary.charCodeAt(i);

  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    keyBytes.buffer,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(utf8Bytes(JSON.stringify({ alg: 'ES256', kid: env.APPLE_KEY_ID })));
  const payload = base64UrlEncode(
    utf8Bytes(
      JSON.stringify({
        iss: env.APPLE_TEAM_ID,
        iat: now,
        exp: now + 300,
        aud: 'https://appleid.apple.com',
        sub: env.APPLE_CLIENT_ID,
      })
    )
  );
  const signingInput = `${header}.${payload}`;
  const sig = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    utf8Bytes(signingInput)
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(sig))}`;
}

export function decodeJwtPayloadUnverified<T = Record<string, any>>(jwt: string): T | null {
  const parts = jwt.split('.');
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as T;
  } catch {
    return null;
  }
}

export async function requireAdminSession(req: Request): Promise<{
  env: AuthEnv;
  session: SessionPayload;
} | null> {
  const env = await getAuthEnv();
  const token = getCookieFromRequest(req, SESSION_COOKIE_NAME);
  const session = await verifySessionToken(token, env);
  if (!session) return null;

  if (isOwnerAdminEmail(session.email)) {
    return { env, session: { ...session, role: 'admin', tier: 'pro', isTo: true } };
  }

  if (env.DB) {
    const dbUser = await env.DB.prepare('SELECT role FROM users WHERE id = ? LIMIT 1')
      .bind(session.sub)
      .first<{ role: string }>();
    if (dbUser?.role === 'admin') {
      return { env, session: { ...session, role: 'admin' } };
    }
    return null;
  }

  return session.role === 'admin' ? { env, session } : null;
}
