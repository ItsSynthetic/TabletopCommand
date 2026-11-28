import { NextResponse } from 'next/server';
import { buildClearSessionCookie } from '@/lib/cfAuth';

export async function POST(req: Request) {
  const isSecure = new URL(req.url).protocol === 'https:';
  const res = NextResponse.json({ ok: true });
  res.headers.append('Set-Cookie', buildClearSessionCookie(isSecure));
  return res;
}
