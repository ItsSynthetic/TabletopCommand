'use client';

import React, { useState } from 'react';
import { Club, ClubMember } from '@/lib/types';
import { getSavedClubs, saveClubs, getCurrentUser, getSiteSettings } from '@/lib/storage';
import { getAvatarForPlayerName, getUserAvatar } from '@/lib/portraits';
import { ENABLE_W40K_MODE } from '@/lib/constants';
import { SectionDisabledNotice } from '@/components/SectionDisabledNotice';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import {
  Users,
  Trophy,
  Shield,
  Radio,
  Plus,
  Key,
  Flame,
  TrendingUp,
  Award,
} from 'lucide-react';

export default function ClubsPage() {
  const [clubs, setClubs] = useState<Club[]>(() => getSavedClubs());
  const [activeClubId, setActiveClubId] = useState<string>(clubs[0]?.id || '');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubDesc, setClubDesc] = useState('');
  const [joinSuccess, setJoinSuccess] = useState(false);

  const activeClub = clubs.find((c) => c.id === activeClubId) || clubs[0];

  const handleJoinClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;

    const matched = clubs.find(
      (c) => c.inviteCode.toLowerCase() === inviteCodeInput.trim().toLowerCase()
    );
    if (matched) {
      setActiveClubId(matched.id);
      setJoinSuccess(true);
      setTimeout(() => setJoinSuccess(false), 2000);
      setInviteCodeInput('');
    } else {
      alert('Invite code not found. Try CITADEL-40K');
    }
  };

  const handleCreateClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubName.trim()) return;

    const code = `${clubName.replace(/\s+/g, '').toUpperCase().slice(0, 6)}-${Math.floor(10 + Math.random() * 89)}`;
    const newClub: Club = {
      id: `club_${Date.now()}`,
      name: clubName,
      slug: clubName.toLowerCase().replace(/\s+/g, '-'),
      description: clubDesc || 'Local Tabletop Wargaming Club',
      inviteCode: code,
      matchHistoryCount: 0,
      createdAt: new Date().toISOString(),
      members: [
        {
          id: `m_${Date.now()}`,
          name: 'Organizer (You)',
          role: 'owner',
          w40kRating: 1500,
          starcraftRating: 1500,
          necromundaRating: 1500,
          w40kStats: { played: 0, wins: 0, winRate: 0 },
          starcraftStats: { played: 0, wins: 0, winRate: 0 },
          necromundaStats: { played: 0, wins: 0, winRate: 0 },
        },
      ],
    };

    const updated = [newClub, ...clubs];
    setClubs(updated);
    saveClubs(updated);
    setActiveClubId(newClub.id);
    setShowCreateModal(false);
    setClubName('');
    setClubDesc('');
  };

  if (!getSiteSettings().enableClubs) {
    return <SectionDisabledNotice sectionName="Clubs & Elo Leaderboards" />;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Cinematic Club Banner */}
      <PageHeroBanner
        scene="hero"
        eyebrow="Local Gaming Clubs & Elo Ladders"
        title="Clubs & Elo Rankings"
        description="Private gaming clubs, player Elo ratings across StarCraft: TMG, Warhammer 40,000, and Necromunda Underhive, faction win rates, and escalation leagues."
        actions={
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-md bg-gradient-to-r from-[#d99b26] to-[#ebb74d] hover:brightness-110 text-[#110c07] font-mono font-black text-xs uppercase shadow-lg"
          >
            <Plus className="h-4 w-4" />
            <span>Create Club</span>
          </button>
        }
      />

      {/* Main Grid: Club Selector, Invite Code & Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Club Selector & Join Form */}
        <div className="space-y-5">
          {/* Active Clubs List */}
          <div className="tabletop-card rounded-md p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Your Wargaming Clubs
            </h3>
            {clubs.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveClubId(c.id)}
                className={`w-full p-3 rounded-2xl border text-left transition-all ${
                  c.id === activeClubId
                    ? 'border-amber-500 bg-tactical-900 shadow-md ring-1 ring-amber-500'
                    : 'border-tactical-800 bg-tactical-950/60 hover:bg-tactical-900 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-white truncate">{c.name}</h4>
                  <span className="text-[10px] font-mono text-amber-400">
                    {c.members.length} Members
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{c.description}</p>
                <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                  <span>Code: <code className="text-slate-400 font-mono">{c.inviteCode}</code></span>
                  <span>{c.matchHistoryCount} Matches</span>
                </div>
              </button>
            ))}
          </div>

          {/* Join Club via Code */}
          <div className="tabletop-card rounded-md p-5">
            <div className="flex items-center space-x-2 mb-3">
              <Key className="h-4 w-4 text-[#d99b26]" />
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-200">
                Join with Invite Code
              </h3>
            </div>
            <form onSubmit={handleJoinClub} className="space-y-3">
              <input
                type="text"
                placeholder="e.g. CITADEL-SC"
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                className="w-full rounded-sm border border-[#2b3440] bg-[#101418] px-3.5 py-2 text-xs text-white placeholder-slate-500 uppercase font-mono focus:border-[#d99b26] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 text-xs font-mono font-bold uppercase border border-[#3a4654] transition-colors"
              >
                {joinSuccess ? 'Joined Club!' : 'Join Club'}
              </button>
            </form>
          </div>

          {/* Escalation / Slow-Grow League Banner */}
          <div className="tabletop-card rounded-md p-5 border-l-4 border-l-[#d99b26]">
            <div className="flex items-center space-x-2 text-[#d99b26] text-xs font-mono font-bold uppercase mb-1">
              <Flame className="h-4 w-4" />
              <span>Slow-Grow Escalation League</span>
            </div>
            <p className="text-xs text-slate-300 leading-snug">
              Week 3 Active: Mineral caps step up from 500M to 750M. All casual and club matches contribute to seasonal Elo.
            </p>
          </div>
        </div>

        {/* Right Columns: Club Leaderboard & Stats */}
        <div className="lg:col-span-2 space-y-6">
          {activeClub && (
            <div className="tabletop-card rounded-md p-6">
              <div className="flex flex-wrap items-center justify-between pb-4 mb-4 border-b border-tactical-800 gap-2">
                <div>
                  <h2 className="text-lg font-black text-white">{activeClub.name}</h2>
                  <p className="text-xs text-slate-400">{activeClub.description}</p>
                </div>
                <div className="flex items-center space-x-2 font-mono text-xs text-amber-400 bg-tactical-900 px-3 py-1.5 rounded-xl border border-tactical-800">
                  <span>Invite Code:</span>
                  <strong className="tracking-wider">{activeClub.inviteCode}</strong>
                </div>
              </div>

              {/* Leaderboard Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="border-b border-tactical-800 bg-tactical-900/60 font-mono text-[11px] uppercase tracking-wider text-slate-400 whitespace-nowrap">
                    <tr>
                      <th className="px-3 py-2.5">Player</th>
                      <th className="px-3 py-2.5">Role</th>
                      {ENABLE_W40K_MODE && (
                        <>
                          <th className="px-3 py-2.5">
                            <span className="flex items-center space-x-1 text-amber-400">
                              <Shield className="h-3 w-3" />
                              <span>40k Rating</span>
                            </span>
                          </th>
                          <th className="px-3 py-2.5">40k Win Rate</th>
                        </>
                      )}
                      <th className="px-3 py-2.5">
                        <span className="flex items-center space-x-1 text-cyan-400">
                          <Radio className="h-3 w-3" />
                          <span>SC:TMG Rating</span>
                        </span>
                      </th>
                      <th className="px-3 py-2.5">SC Win Rate</th>
                      <th className="px-3 py-2.5">
                        <span className="flex items-center space-x-1 text-orange-400">
                          <Flame className="h-3 w-3" />
                          <span>Necro Rating</span>
                        </span>
                      </th>
                      <th className="px-3 py-2.5">Necro Win Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tactical-800">
                    {activeClub.members.map((m) => {
                      const currentUser = getCurrentUser();
                      const isSelf = currentUser && m.name.toLowerCase() === currentUser.displayName.toLowerCase();
                      const avatar = isSelf
                        ? getUserAvatar(currentUser)
                        : getAvatarForPlayerName(m.name, m.avatarUrl);
                      const necroStats = m.necromundaStats || { played: 0, wins: 0, winRate: 0 };
                      return (
                      <tr key={m.id} className="hover:bg-tactical-900/40 transition-colors">
                        <td className="px-3 py-3 font-bold text-white flex items-center space-x-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={avatar}
                            alt={m.name}
                            className="h-7 w-7 rounded-sm object-cover border border-cyan-500/40 shrink-0"
                          />
                          <span>{m.name}</span>
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-tactical-900 text-slate-400 border border-tactical-800">
                            {m.role}
                          </span>
                        </td>
                        {ENABLE_W40K_MODE && (
                          <>
                            <td className="px-3 py-3 font-mono font-bold text-amber-400">
                              {m.w40kRating} Elo
                            </td>
                            <td className="px-3 py-3 font-mono text-slate-300">
                              {m.w40kStats.winRate}% ({m.w40kStats.wins}/{m.w40kStats.played})
                            </td>
                          </>
                        )}
                        <td className="px-3 py-3 font-mono font-bold text-cyan-400">
                          {m.starcraftRating} Elo
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-300">
                          {m.starcraftStats.winRate}% ({m.starcraftStats.wins}/{m.starcraftStats.played})
                        </td>
                        <td className="px-3 py-3 font-mono font-bold text-orange-400">
                          {m.necromundaRating ?? 1500} Elo
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-300">
                          {necroStats.winRate}% ({necroStats.wins}/{necroStats.played})
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Club Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-tactical-950/80 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg rounded-2xl border border-tactical-700 bg-tactical-900 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">Create Wargaming Club</h3>
            <p className="text-xs text-slate-400 mb-4">
              Create a dedicated league space for your local gaming store, gaming group, or tournament club.
            </p>

            <form onSubmit={handleCreateClub} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Club Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Terra Invicta Gaming Guild"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3.5 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Weekly casual, slow-grow, and tournament play for 40k and StarCraft..."
                  value={clubDesc}
                  onChange={(e) => setClubDesc(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-tactical-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-tactical-950 font-bold text-xs"
                >
                  Create Club
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
