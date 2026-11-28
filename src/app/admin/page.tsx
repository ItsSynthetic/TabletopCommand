'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { SiteFeatureFlags, SiteRole, UserAccount } from '@/lib/types';
import {
  getCurrentUser,
  getSiteSettings,
  saveSiteSettings,
  updateCurrentUser,
  signInOrRegisterUser,
  signOutUser,
  getEffectiveUserRole,
} from '@/lib/storage';
import { isDemoPrivilegeEscalationAllowed } from '@/lib/supabase';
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
  UserCheck,
} from 'lucide-react';

export default function AdminPage() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [settings, setSettings] = useState<SiteFeatureFlags>(getSiteSettings());
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setUser(getCurrentUser());
    setSettings(getSiteSettings());
  }, []);

  const currentRole = getEffectiveUserRole(user);
  const isAdmin = currentRole === 'admin';

  const handleToggleFeature = (key: keyof SiteFeatureFlags, label: string) => {
    const next = saveSiteSettings({ [key]: !settings[key] });
    setSettings(next);
    setNotice(`${label} ${next[key] ? 'enabled' : 'disabled'} site-wide.`);
    setTimeout(() => setNotice(''), 2500);
  };

  const handleSwitchRole = (role: SiteRole) => {
    if (role === 'non_member') {
      signOutUser();
      setUser(null);
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      setNotice('Switched to Non-Member (Guest) view.');
      return;
    }
    let active = getCurrentUser();
    if (!active) {
      active = signInOrRegisterUser(
        role === 'admin' ? 'site_admin' : role === 'moderator' ? 'community_mod' : 'commander',
        role === 'admin' ? 'Site Admin' : role === 'moderator' ? 'Community Mod' : 'Commander',
        undefined,
        'direct',
        'Melbourne, Victoria'
      );
    }
    const updated = updateCurrentUser({ role });
    if (updated) {
      setUser(updated);
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      setNotice(`Active account role updated to ${role.toUpperCase()}.`);
      setTimeout(() => setNotice(''), 2500);
    }
  };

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
      desc: 'Unlocks Warhammer 40k (11th Edition) alongside StarCraft: TMG (off during SC:TMG Beta).',
      icon: Swords,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="tabletop-card-active rounded-md p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-widest text-[#d99b26] mb-1">
            <ShieldAlert className="h-4 w-4" />
            <span>Site Administration</span>
          </div>
          <h1 className="text-2xl font-black text-white">Site Capabilities &amp; Role Control</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Enable or disable site sections live across the header and routes, and manage Community access roles.
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-sm bg-[#202730] border border-[#3a4654] font-mono text-xs font-bold uppercase text-white">
          Current Role: <span className="text-[#d99b26]">{currentRole.replace('_', ' ')}</span>
        </span>
      </div>

      {notice && (
        <div className="p-3 rounded-sm bg-emerald-950/50 border border-emerald-600/50 text-xs text-emerald-200 font-mono flex items-center space-x-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {!isAdmin ? (
        /* Non-Admin Gate */
        <div className="tabletop-card rounded-md p-8 text-center space-y-4">
          <div className="flex justify-center">
            <div className="h-12 w-12 rounded-sm bg-[#241618] border border-rose-500/40 flex items-center justify-center text-rose-400">
              <Lock className="h-6 w-6" />
            </div>
          </div>
          <h2 className="text-lg font-black text-white">Site Administrator Access Required</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Only accounts with the <strong>Admin</strong> role can enable or disable site capabilities. Use the preview button below to switch your local test account to Site Admin.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {isDemoPrivilegeEscalationAllowed && (
              <button
                onClick={() => handleSwitchRole('admin')}
                className="px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase"
              >
                Demo: Switch to Site Admin
              </button>
            )}
            <Link
              href="/"
              className="px-5 py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 border border-[#3a4654] font-mono text-xs font-bold uppercase"
            >
              Back to Play
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Feature Toggles (7 cols) */}
          <div className="lg:col-span-7 tabletop-card rounded-md p-5 space-y-3">
            <div className="border-b border-[#2b3440] pb-3">
              <h2 className="text-sm font-mono font-black uppercase tracking-wider text-white">
                Site Module Toggles
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Turning a module off immediately hides it from the header navigation and locks its route.
              </p>
            </div>

            <div className="space-y-2.5">
              {featureRows.map((item) => {
                const Icon = item.icon;
                const enabled = settings[item.key];
                return (
                  <div
                    key={item.key}
                    className={`p-3.5 rounded-sm border flex items-center justify-between gap-3 transition-colors ${
                      enabled
                        ? 'bg-[#14181e] border-[#2b3440]'
                        : 'bg-[#121417] border-[#242a32] opacity-70'
                    }`}
                  >
                    <div className="flex items-start space-x-3">
                      <div className="h-8 w-8 rounded-sm bg-[#202730] border border-[#3a4654] flex items-center justify-center text-[#d99b26] shrink-0 mt-0.5">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-xs text-white">{item.label}</span>
                          <span
                            className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-sm ${
                              enabled
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/40'
                                : 'bg-rose-950 text-rose-300 border border-rose-600/40'
                            }`}
                          >
                            {enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.desc}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleFeature(item.key, item.label)}
                      className="shrink-0 text-slate-300 hover:text-white transition-colors"
                      aria-label={`Toggle ${item.label}`}
                    >
                      {enabled ? (
                        <ToggleRight className="h-8 w-8 text-emerald-400" />
                      ) : (
                        <ToggleLeft className="h-8 w-8 text-slate-500" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Role Switcher & Community RBAC Matrix (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="tabletop-card rounded-md p-5 space-y-3">
              <div className="border-b border-[#2b3440] pb-2.5 flex items-center space-x-2">
                <UserCheck className="h-4 w-4 text-[#d99b26]" />
                <h2 className="text-sm font-mono font-black uppercase tracking-wider text-white">
                  Preview Access Roles
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Switch your active role to verify how Community &amp; Site permissions behave for each user level:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'admin', label: 'Admin', desc: 'Full site & mod control' },
                    { id: 'moderator', label: 'Moderator', desc: 'Pin, lock & delete posts' },
                    { id: 'member', label: 'Member', desc: 'Post, reply & like' },
                    { id: 'non_member', label: 'Non-Member', desc: 'Read-only guest' },
                  ] as Array<{ id: SiteRole; label: string; desc: string }>
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSwitchRole(r.id)}
                    className={`p-2.5 rounded-sm border text-left transition-colors ${
                      currentRole === r.id
                        ? 'bg-[#241e14] border-[#d99b26] text-white'
                        : 'bg-[#14181e] border-[#2b3440] text-slate-300 hover:border-[#3a4654]'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold uppercase block">{r.label}</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">{r.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Community RBAC Reference Table */}
            <div className="tabletop-card rounded-md p-5 space-y-3">
              <h3 className="text-xs font-mono font-black uppercase tracking-wider text-white border-b border-[#2b3440] pb-2">
                Community Permissions Matrix
              </h3>
              <div className="text-[11px] space-y-2 text-slate-300">
                <div className="flex justify-between">
                  <span className="font-bold text-slate-400">Non-Member (Guest)</span>
                  <span className="font-mono text-slate-400">Browse &amp; Search Only</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-sky-300">Member</span>
                  <span className="font-mono text-sky-200">Post, Reply, Like</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-emerald-300">Moderator</span>
                  <span className="font-mono text-emerald-200">+ Pin, Lock, Delete</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-[#d99b26]">Admin</span>
                  <span className="font-mono text-[#f0be59]">+ Site Feature Toggles</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
