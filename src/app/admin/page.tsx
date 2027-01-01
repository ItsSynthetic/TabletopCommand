'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { SiteFeatureFlags, UserAccount } from '@/lib/types';
import {
  getCurrentUser,
  getSiteSettings,
  saveSiteSettings,
  getEffectiveUserRole,
} from '@/lib/storage';
import {
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
  Trophy,
  MessageSquare,
  Users,
  BookOpen,
  FileText,
  Swords,
  Lock,
  CheckCircle2,
  BarChart3,
  RefreshCw,
  Crown,
  Search,
  Activity,
  Gamepad2,
  Flame,
} from 'lucide-react';

interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  display_name: string;
  real_name?: string | null;
  username_set?: number;
  provider: 'direct' | 'google' | 'apple';
  location: string;
  role: 'member' | 'moderator' | 'admin';
  tier: 'free' | 'pro';
  is_to: number;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

interface AdminMatchRow {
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
}

interface AdminStatsPayload {
  connected: boolean;
  totals: {
    totalUsers: number;
    googleUsers: number;
    appleUsers: number;
    emailUsers: number;
    proUsers: number;
    adminUsers: number;
    moderatorUsers: number;
    toUsers: number;
    activeLast7Days: number;
    totalMatches: number;
    completedMatches: number;
    activeMatches: number;
  };
  matchesByMode: {
    guided: number;
    scorekeeper: number;
    quick_log: number;
  };
  users: AdminUserRow[];
  recentMatches: AdminMatchRow[];
}

interface AdminFeedbackRow {
  id: string;
  user_id: string | null;
  username: string;
  email: string | null;
  category: string;
  page_path: string;
  message: string;
  status: 'open' | 'resolved';
  created_at: string;
}

export default function AdminPage() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [settings, setSettings] = useState<SiteFeatureFlags>(getSiteSettings());
  const [tab, setTab] = useState<'stats' | 'users' | 'feedback' | 'modules'>('stats');
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [feedbackList, setFeedbackList] = useState<AdminFeedbackRow[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [notice, setNotice] = useState('');

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    setStatsError(null);
    try {
      const [statsRes, fbRes] = await Promise.all([
        fetch('/api/admin/stats', { credentials: 'include' }),
        fetch('/api/admin/feedback', { credentials: 'include' }),
      ]);
      const data = await statsRes.json();
      if (!statsRes.ok) {
        setStatsError(data.error || 'Could not load Cloudflare D1 statistics.');
        return;
      }
      setStats(data);
      if (fbRes.ok) {
        const fbData = await fbRes.json();
        setFeedbackList(fbData.feedback || []);
      }
    } catch {
      setStatsError('Unable to reach /api/admin/stats.');
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const handleToggleFeedbackStatus = async (item: AdminFeedbackRow) => {
    const nextStatus = item.status === 'resolved' ? 'open' : 'resolved';
    try {
      const res = await fetch('/api/admin/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: item.id, status: nextStatus }),
      });
      if (res.ok) {
        setFeedbackList((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, status: nextStatus } : f))
        );
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const sync = () => {
      const current = getCurrentUser();
      setUser(current);
      setSettings(getSiteSettings());
      if (getEffectiveUserRole(current) === 'admin') {
        loadStats();
      }
    };
    sync();
    window.addEventListener('tabletop-settings-changed', sync);
    return () => window.removeEventListener('tabletop-settings-changed', sync);
  }, [loadStats]);

  const currentRole = getEffectiveUserRole(user);
  const isAdmin = currentRole === 'admin';

  const handleToggleFeature = (key: keyof SiteFeatureFlags, label: string) => {
    const next = saveSiteSettings({ [key]: !settings[key] });
    setSettings(next);
    setNotice(`${label} ${next[key] ? 'enabled' : 'disabled'} site-wide.`);
    setTimeout(() => setNotice(''), 2500);
  };

  const handleUpdateUserAccess = async (
    target: AdminUserRow,
    patch: { role?: 'member' | 'moderator' | 'admin'; tier?: 'free' | 'pro'; isTo?: boolean }
  ) => {
    setSavingUserId(target.id);
    setStatsError(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          userId: target.id,
          role: patch.role ?? target.role,
          tier: patch.tier ?? target.tier,
          isTo: patch.isTo !== undefined ? patch.isTo : Boolean(target.is_to),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatsError(data.error || 'Failed to update user access.');
        return;
      }
      setNotice(`Updated access for ${target.display_name} (${target.email}).`);
      setTimeout(() => setNotice(''), 3000);
      await loadStats();
    } catch {
      setStatsError('Network error while updating user access.');
    } finally {
      setSavingUserId(null);
    }
  };

  const filteredUsers = (stats?.users || []).filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.display_name.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const featureRows: Array<{
    key: keyof SiteFeatureFlags;
    label: string;
    desc: string;
    icon: React.ElementType;
  }> = [
    {
      key: 'enableTournaments',
      label: 'Tournaments',
      desc: 'Regional tournament listings, player registration, Swiss pairings, and TO applications.',
      icon: Trophy,
    },
    {
      key: 'enableCommunity',
      label: 'Community Board',
      desc: 'Discussion threads, army list feedback, community rules Q&A, and moderation tools.',
      icon: MessageSquare,
    },
    {
      key: 'enableClubs',
      label: 'Clubs & Elo Leaderboards',
      desc: 'Local gaming club directories, invite codes, and player Elo rating leaderboards.',
      icon: Users,
    },
    {
      key: 'enableRules',
      label: 'Rules Reference',
      desc: 'Searchable StarCraft: TMG rulebook sections and Command Pro AI Rules Referee.',
      icon: BookOpen,
    },
    {
      key: 'enableQuickLog',
      label: 'Quick Log Match Form',
      desc: '30-second post-game result entry form for casual and club games.',
      icon: FileText,
    },
    {
      key: 'enableW40k',
      label: 'Warhammer 40,000 Mode',
      desc: 'Unlocks Warhammer 40k (11th Edition) alongside StarCraft: TMG.',
      icon: Swords,
    },
    {
      key: 'enableNecromunda',
      label: 'Necromunda (Underhive) Mode',
      desc: 'Unlocks Necromunda gang builder, Underhive map guide, Injury Dice & Bottle Test companion.',
      icon: Flame,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="tabletop-card-active rounded-md p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-widest text-[#d99b26] mb-1">
            <ShieldAlert className="h-4 w-4" />
            <span>Tabletop Command Admin Console</span>
          </div>
          <h1 className="text-2xl font-black text-white">Live Site Stats, User Access &amp; Modules</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Real-time Cloudflare D1 telemetry, user permissions (Admin / Moderator / Pro / TO), and site-wide feature flags.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <span className="px-3 py-1.5 rounded-sm bg-[#202730] border border-[#3a4654] font-mono text-xs font-bold uppercase text-white">
            Role: <span className="text-[#d99b26]">{currentRole.replace('_', ' ')}</span>
          </span>
          {isAdmin && (
            <button
              onClick={loadStats}
              disabled={loadingStats}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] border border-[#3a4654] text-xs font-mono font-bold text-slate-200 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#d99b26] ${loadingStats ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-sm bg-emerald-950/50 border border-emerald-600/50 text-xs text-emerald-200 font-mono flex items-center space-x-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {statsError && (
        <div className="p-3 rounded-sm bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 font-mono">
          {statsError}
        </div>
      )}

      {!isAdmin ? (
        <div className="tabletop-card rounded-md p-8 text-center space-y-4">
          <div className="flex justify-center">
            <div className="h-12 w-12 rounded-sm bg-[#241618] border border-rose-500/40 flex items-center justify-center text-rose-400">
              <Lock className="h-6 w-6" />
            </div>
          </div>
          <h2 className="text-lg font-black text-white">Site Administrator Access Required</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Sign in with your administrator Google or Email account (<span className="text-slate-200 font-mono">glenn.jones@gmail.com</span>) to access live Cloudflare D1 site analytics and manage user permissions.
          </p>
          <div className="pt-2">
            <Link
              href="/auth?next=/admin"
              className="inline-flex items-center px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider"
            >
              Sign In as Site Admin
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Admin Navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[#2b3440] pb-3">
            <button
              onClick={() => setTab('stats')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-sm font-mono text-xs font-bold uppercase transition-colors ${
                tab === 'stats'
                  ? 'bg-[#d99b26] text-[#101418]'
                  : 'bg-[#1a2028] text-slate-300 border border-[#2b3440] hover:border-[#3d4a5a]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Site Stats &amp; Games</span>
            </button>
            <button
              onClick={() => setTab('users')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-sm font-mono text-xs font-bold uppercase transition-colors ${
                tab === 'users'
                  ? 'bg-[#d99b26] text-[#101418]'
                  : 'bg-[#1a2028] text-slate-300 border border-[#2b3440] hover:border-[#3d4a5a]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>User Access ({stats?.totals.totalUsers ?? 0})</span>
            </button>
            <button
              onClick={() => setTab('feedback')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-sm font-mono text-xs font-bold uppercase transition-colors ${
                tab === 'feedback'
                  ? 'bg-[#d99b26] text-[#101418]'
                  : 'bg-[#1a2028] text-slate-300 border border-[#2b3440] hover:border-[#3d4a5a]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>
                Beta Feedback ({feedbackList.filter((f) => f.status === 'open').length} open)
              </span>
            </button>
            <button
              onClick={() => setTab('modules')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-sm font-mono text-xs font-bold uppercase transition-colors ${
                tab === 'modules'
                  ? 'bg-[#d99b26] text-[#101418]'
                  : 'bg-[#1a2028] text-slate-300 border border-[#2b3440] hover:border-[#3d4a5a]'
              }`}
            >
              <ToggleRight className="h-3.5 w-3.5" />
              <span>Site Modules</span>
            </button>
          </div>

          {/* TAB: BETA FEEDBACK INBOX */}
          {tab === 'feedback' && (
            <div className="tabletop-card rounded-md p-5 space-y-4">
              <div>
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                  Beta Tester Bug Reports &amp; Rules Feedback
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Submitted from the site footer across any page and saved directly to Cloudflare D1.
                </p>
              </div>

              {!feedbackList.length ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No beta feedback submitted yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {feedbackList.map((fb) => (
                    <div
                      key={fb.id}
                      className={`p-4 rounded-sm border flex flex-wrap items-start justify-between gap-3 ${
                        fb.status === 'resolved'
                          ? 'bg-[#12161c] border-[#242c36] opacity-70'
                          : 'bg-[#181e26] border-[#344050]'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1 min-w-[240px]">
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                          <span className="px-2 py-0.5 rounded-sm bg-[#d99b26]/20 border border-[#d99b26]/50 text-[#d99b26] font-bold">
                            {fb.category}
                          </span>
                          <span className="text-white font-bold">@{fb.username}</span>
                          <span className="text-slate-400">on {fb.page_path}</span>
                          <span className="text-slate-500">
                            · {new Date(fb.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {fb.message}
                        </p>
                      </div>

                      <button
                        onClick={() => handleToggleFeedbackStatus(fb)}
                        className={`px-3 py-1.5 rounded-sm font-mono text-[11px] font-bold uppercase border transition-colors shrink-0 ${
                          fb.status === 'resolved'
                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-600/50'
                            : 'bg-[#202730] text-slate-200 border-[#3a4654] hover:border-[#d99b26]'
                        }`}
                      >
                        {fb.status === 'resolved' ? 'Resolved (Reopen)' : 'Mark Resolved'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: LIVE STATS & TELEMETRY */}
          {tab === 'stats' && (
            <div className="space-y-6">
              {/* Top KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="tabletop-card rounded-md p-4">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 uppercase">
                    <span>Total Users</span>
                    <Users className="h-4 w-4 text-[#d99b26]" />
                  </div>
                  <div className="text-3xl font-black text-white mt-2">
                    {stats?.totals.totalUsers ?? '—'}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {stats?.totals.googleUsers ?? 0} Google · {stats?.totals.appleUsers ?? 0} Apple · {stats?.totals.emailUsers ?? 0} Email
                  </p>
                </div>

                <div className="tabletop-card rounded-md p-4">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 uppercase">
                    <span>Active (7 Days)</span>
                    <Activity className="h-4 w-4 text-emerald-400" />
                  </div>
                  <div className="text-3xl font-black text-emerald-400 mt-2">
                    {stats?.totals.activeLast7Days ?? '—'}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Signed in or active this week
                  </p>
                </div>

                <div className="tabletop-card rounded-md p-4">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 uppercase">
                    <span>Total Games</span>
                    <Gamepad2 className="h-4 w-4 text-sky-400" />
                  </div>
                  <div className="text-3xl font-black text-white mt-2">
                    {stats?.totals.totalMatches ?? '—'}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {stats?.totals.completedMatches ?? 0} completed · {stats?.totals.activeMatches ?? 0} active
                  </p>
                </div>

                <div className="tabletop-card rounded-md p-4">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 uppercase">
                    <span>Command Pro &amp; Staff</span>
                    <Crown className="h-4 w-4 text-[#d99b26]" />
                  </div>
                  <div className="text-3xl font-black text-[#d99b26] mt-2">
                    {stats?.totals.proUsers ?? '—'}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {stats?.totals.adminUsers ?? 0} Admin · {stats?.totals.moderatorUsers ?? 0} Mod · {stats?.totals.toUsers ?? 0} TO
                  </p>
                </div>
              </div>

              {/* Games by Play Mode */}
              <div className="tabletop-card rounded-md p-5">
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
                  Games by Play Mode
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-sm bg-[#14181e] border border-[#2b3440]">
                    <div className="text-[11px] font-mono uppercase text-[#d99b26]">Guided Mode</div>
                    <div className="text-2xl font-black text-white mt-1">
                      {stats?.matchesByMode.guided ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded-sm bg-[#14181e] border border-[#2b3440]">
                    <div className="text-[11px] font-mono uppercase text-sky-400">Scorekeeper Mode</div>
                    <div className="text-2xl font-black text-white mt-1">
                      {stats?.matchesByMode.scorekeeper ?? 0}
                    </div>
                  </div>
                  <div className="p-3 rounded-sm bg-[#14181e] border border-[#2b3440]">
                    <div className="text-[11px] font-mono uppercase text-emerald-400">Quick Log</div>
                    <div className="text-2xl font-black text-white mt-1">
                      {stats?.matchesByMode.quick_log ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Games Table */}
              <div className="tabletop-card rounded-md p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
                    Recent Match Activity (Cloudflare D1)
                  </h2>
                  <span className="text-[11px] font-mono text-slate-500">
                    Showing latest {stats?.recentMatches.length ?? 0} games
                  </span>
                </div>

                {!stats?.recentMatches.length ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    No matches recorded in D1 yet. Start or log a match to see live telemetry here.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#2b3440] text-[10px] font-mono uppercase text-slate-400">
                          <th className="py-2 pr-3">Room</th>
                          <th className="py-2 pr-3">Mode</th>
                          <th className="py-2 pr-3">Matchup</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2">Updated</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#222a34]">
                        {stats.recentMatches.map((m) => (
                          <tr key={m.id} className="text-slate-300">
                            <td className="py-2 pr-3 font-mono font-bold text-[#d99b26]">{m.room_code}</td>
                            <td className="py-2 pr-3 font-mono uppercase text-[11px]">{m.play_mode}</td>
                            <td className="py-2 pr-3">
                              {m.p1_faction || 'P1'} vs {m.p2_faction || 'P2'}
                            </td>
                            <td className="py-2 pr-3">
                              <span
                                className={`px-2 py-0.5 rounded-sm font-mono text-[10px] uppercase ${
                                  m.status === 'completed'
                                    ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/40'
                                    : 'bg-sky-950/60 text-sky-300 border border-sky-700/40'
                                }`}
                              >
                                {m.status}
                              </span>
                            </td>
                            <td className="py-2 font-mono text-[11px] text-slate-400">
                              {new Date(m.updated_at).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: USER ACCESS MANAGEMENT */}
          {tab === 'users' && (
            <div className="tabletop-card rounded-md p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                    Registered Users &amp; Access Control
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Grant or revoke Admin, Moderator, Command Pro, and Tournament Organizer (TO) access immediately.
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, role..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#14181e] border border-[#2b3440] text-xs text-white focus:outline-none focus:border-[#d99b26]"
                  />
                </div>
              </div>

              {!filteredUsers.length ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No users found matching your filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#2b3440] text-[10px] font-mono uppercase text-slate-400">
                        <th className="py-2 pr-3">User</th>
                        <th className="py-2 pr-3">Provider</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 pr-3">Tier</th>
                        <th className="py-2 pr-3">Tournament Org (TO)</th>
                        <th className="py-2">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222a34]">
                      {filteredUsers.map((u) => {
                        const busy = savingUserId === u.id;
                        return (
                          <tr key={u.id} className="text-slate-200">
                            <td className="py-3 pr-3">
                              <div className="font-bold text-white">@{u.username}</div>
                              {u.real_name && (
                                <div className="text-[10px] font-mono text-amber-300/90">
                                  Real Name: {u.real_name}
                                </div>
                              )}
                              <div className="text-[11px] font-mono text-slate-400">{u.email}</div>
                            </td>
                            <td className="py-3 pr-3 font-mono text-[11px] uppercase text-slate-300">
                              {u.provider}
                            </td>
                            <td className="py-3 pr-3">
                              <select
                                disabled={busy}
                                value={u.role}
                                onChange={(e) =>
                                  handleUpdateUserAccess(u, {
                                    role: e.target.value as 'member' | 'moderator' | 'admin',
                                  })
                                }
                                className="px-2 py-1 rounded-sm bg-[#14181e] border border-[#3a4654] text-xs font-mono text-white focus:outline-none focus:border-[#d99b26] disabled:opacity-50"
                              >
                                <option value="member">Member</option>
                                <option value="moderator">Moderator</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="py-3 pr-3">
                              <button
                                disabled={busy}
                                onClick={() =>
                                  handleUpdateUserAccess(u, {
                                    tier: u.tier === 'pro' ? 'free' : 'pro',
                                  })
                                }
                                className={`px-2.5 py-1 rounded-sm font-mono text-[11px] font-bold uppercase border transition-colors disabled:opacity-50 ${
                                  u.tier === 'pro'
                                    ? 'bg-[#d99b26]/20 text-[#d99b26] border-[#d99b26]/60'
                                    : 'bg-[#14181e] text-slate-400 border-[#2b3440] hover:text-white'
                                }`}
                              >
                                {u.tier === 'pro' ? 'Command Pro' : 'Free'}
                              </button>
                            </td>
                            <td className="py-3 pr-3">
                              <button
                                disabled={busy}
                                onClick={() =>
                                  handleUpdateUserAccess(u, { isTo: !Boolean(u.is_to) })
                                }
                                className={`px-2.5 py-1 rounded-sm font-mono text-[11px] font-bold uppercase border transition-colors disabled:opacity-50 ${
                                  u.is_to
                                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-600/50'
                                    : 'bg-[#14181e] text-slate-400 border-[#2b3440] hover:text-white'
                                }`}
                              >
                                {u.is_to ? 'Approved TO' : 'Standard'}
                              </button>
                            </td>
                            <td className="py-3 font-mono text-[11px] text-slate-400">
                              {new Date(u.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SITE MODULES */}
          {tab === 'modules' && (
            <div className="tabletop-card rounded-md p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#2b3440] pb-3">
                <div>
                  <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                    Site Capabilities &amp; Sections
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Toggle sections on or off immediately. Disabled sections are hidden from navigation.
                  </p>
                </div>
                <span className="font-mono text-[10px] text-[#d99b26] uppercase">Live Sync</span>
              </div>

              <div className="divide-y divide-[#252e38]">
                {featureRows.map((item) => {
                  const Icon = item.icon;
                  const enabled = settings[item.key];
                  return (
                    <div
                      key={item.key}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-start space-x-3">
                        <div
                          className={`p-2 rounded-sm border mt-0.5 ${
                            enabled
                              ? 'bg-[#202730] border-[#d99b26]/50 text-[#d99b26]'
                              : 'bg-[#151a20] border-[#252e38] text-slate-500'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-sm text-white">{item.label}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-sm font-mono text-[9px] font-bold uppercase ${
                                enabled
                                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-700/40'
                                  : 'bg-[#1f262f] text-slate-400 border border-[#2f3a47]'
                              }`}
                            >
                              {enabled ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleFeature(item.key, item.label)}
                        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-sm font-mono text-xs font-bold uppercase border transition-colors shrink-0 ${
                          enabled
                            ? 'bg-[#202730] text-emerald-300 border-emerald-600/50 hover:bg-[#2a333f]'
                            : 'bg-[#161b22] text-slate-400 border-[#2b3440] hover:text-white'
                        }`}
                      >
                        {enabled ? (
                          <>
                            <ToggleRight className="h-4 w-4 text-emerald-400" />
                            <span>ON</span>
                          </>
                        ) : (
                          <>
                            <ToggleLeft className="h-4 w-4 text-slate-500" />
                            <span>OFF</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
