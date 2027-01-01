import { NextResponse } from 'next/server';
import { getAuthEnv, requireAdminSession } from '@/lib/cfAuth';
import { SiteFeatureFlags } from '@/lib/types';

export const dynamic = 'force-dynamic';

const DEFAULT_SETTINGS: SiteFeatureFlags = {
  enableTournaments: true,
  enableCommunity: true,
  enableClubs: true,
  enableRules: true,
  enableQuickLog: true,
  enableW40k: true,
  enableNecromunda: true,
};

export async function GET() {
  try {
    const env = await getAuthEnv();
    if (!env.DB) {
      return NextResponse.json({ settings: DEFAULT_SETTINGS });
    }
    const row = await env.DB.prepare('SELECT settings_json FROM site_settings WHERE id = ? LIMIT 1')
      .bind('default')
      .first<{ settings_json: string }>();

    if (!row?.settings_json) {
      return NextResponse.json({ settings: DEFAULT_SETTINGS });
    }
    const parsed = JSON.parse(row.settings_json);
    return NextResponse.json({ settings: { ...DEFAULT_SETTINGS, ...parsed } });
  } catch {
    return NextResponse.json({ settings: DEFAULT_SETTINGS });
  }
}

export async function PUT(req: Request) {
  const auth = await requireAdminSession(req);
  if (!auth) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { env } = auth;
  try {
    const body = await req.json();
    const incoming = body.settings || body || {};

    let current = { ...DEFAULT_SETTINGS };
    if (env.DB) {
      const existing = await env.DB.prepare(
        'SELECT settings_json FROM site_settings WHERE id = ? LIMIT 1'
      )
        .bind('default')
        .first<{ settings_json: string }>();
      if (existing?.settings_json) {
        current = { ...current, ...JSON.parse(existing.settings_json) };
      }
    }

    const merged: SiteFeatureFlags = {
      enableTournaments:
        typeof incoming.enableTournaments === 'boolean'
          ? incoming.enableTournaments
          : current.enableTournaments,
      enableCommunity:
        typeof incoming.enableCommunity === 'boolean'
          ? incoming.enableCommunity
          : current.enableCommunity,
      enableClubs:
        typeof incoming.enableClubs === 'boolean' ? incoming.enableClubs : current.enableClubs,
      enableRules:
        typeof incoming.enableRules === 'boolean' ? incoming.enableRules : current.enableRules,
      enableQuickLog:
        typeof incoming.enableQuickLog === 'boolean'
          ? incoming.enableQuickLog
          : current.enableQuickLog,
      enableW40k:
        typeof incoming.enableW40k === 'boolean' ? incoming.enableW40k : current.enableW40k,
      enableNecromunda:
        typeof incoming.enableNecromunda === 'boolean'
          ? incoming.enableNecromunda
          : current.enableNecromunda ?? true,
    };

    if (env.DB) {
      const now = new Date().toISOString();
      await env.DB.prepare(
        'INSERT INTO site_settings (id, settings_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET settings_json = excluded.settings_json, updated_at = excluded.updated_at'
      )
        .bind('default', JSON.stringify(merged), now)
        .run();
    }

    return NextResponse.json({ ok: true, settings: merged });
  } catch (err) {
    console.error('[api/site-settings]', err);
    return NextResponse.json({ error: 'Failed to update site settings.' }, { status: 500 });
  }
}
