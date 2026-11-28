import { NextResponse } from 'next/server';
import { CfUserRecord, requireAdminSession } from '@/lib/cfAuth';

export async function GET(req: Request) {
  const auth = await requireAdminSession(req);
  if (!auth) {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { env } = auth;
  if (!env.DB) {
    return NextResponse.json({
      connected: false,
      totals: {
        totalUsers: 0,
        googleUsers: 0,
        appleUsers: 0,
        emailUsers: 0,
        proUsers: 0,
        adminUsers: 0,
        moderatorUsers: 0,
        toUsers: 0,
        activeLast7Days: 0,
        totalMatches: 0,
        completedMatches: 0,
        activeMatches: 0,
      },
      matchesByMode: { guided: 0, scorekeeper: 0, quick_log: 0 },
      users: [],
      recentMatches: [],
    });
  }

  try {
    const usersRes = await env.DB.prepare(
      'SELECT id, email, username, display_name, real_name, username_set, provider, location, role, tier, is_to, last_seen_at, created_at, updated_at FROM users ORDER BY created_at DESC LIMIT 200'
    ).all<CfUserRecord>();

    const matchesRes = await env.DB.prepare(
      'SELECT * FROM match_events ORDER BY updated_at DESC LIMIT 100'
    ).all<{
      id: string;
      room_code: string;
      user_id: string | null;
      game_system: string;
      play_mode: string;
      status: string;
      p1_faction: string | null;
      p2_faction: string | null;
      winner: string | null;
      created_at: string;
      updated_at: string;
    }>();

    const users = usersRes.results || [];
    const matches = matchesRes.results || [];

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const activeLast7Days = users.filter((u) => {
      const ts = u.last_seen_at || u.updated_at || u.created_at;
      return ts ? new Date(ts).getTime() >= sevenDaysAgo : false;
    }).length;

    const totals = {
      totalUsers: users.length,
      googleUsers: users.filter((u) => u.provider === 'google').length,
      appleUsers: users.filter((u) => u.provider === 'apple').length,
      emailUsers: users.filter((u) => u.provider === 'direct').length,
      proUsers: users.filter((u) => u.tier === 'pro').length,
      adminUsers: users.filter((u) => u.role === 'admin').length,
      moderatorUsers: users.filter((u) => u.role === 'moderator').length,
      toUsers: users.filter((u) => Boolean(u.is_to)).length,
      activeLast7Days,
      totalMatches: matches.length,
      completedMatches: matches.filter((m) => m.status === 'completed').length,
      activeMatches: matches.filter((m) => m.status !== 'completed').length,
    };

    const matchesByMode = {
      guided: matches.filter((m) => m.play_mode === 'guided').length,
      scorekeeper: matches.filter((m) => m.play_mode === 'scorekeeper').length,
      quick_log: matches.filter((m) => m.play_mode === 'quick_log').length,
    };

    return NextResponse.json({
      connected: true,
      totals,
      matchesByMode,
      users,
      recentMatches: matches.slice(0, 25),
    });
  } catch (err) {
    console.error('[api/admin/stats]', err);
    return NextResponse.json({ error: 'Failed to load site statistics.' }, { status: 500 });
  }
}
