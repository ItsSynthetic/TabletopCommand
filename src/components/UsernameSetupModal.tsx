'use client';

import React, { useState } from 'react';
import { ShieldCheck, Lock, UserCheck, CheckCircle2 } from 'lucide-react';
import { updateCurrentUser } from '@/lib/storage';

interface UsernameSetupModalProps {
  initialRealName?: string | null;
  onComplete: (username: string, realName: string | null) => void;
}

export function UsernameSetupModal({
  initialRealName,
  onComplete,
}: UsernameSetupModalProps) {
  const [username, setUsername] = useState('');
  const [realName, setRealName] = useState(initialRealName || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = username.trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,23}$/.test(cleaned)) {
      setError(
        'Username must be 3–24 characters, start with a letter or number, and only use letters, numbers, underscores, or hyphens.'
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/username', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username: cleaned,
          realName: realName.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not save username. Please try another.');
        return;
      }

      updateCurrentUser({
        username: data.user.username,
        displayName: data.user.username,
        realName: data.user.realName || undefined,
        usernameSet: true,
      });
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      onComplete(data.user.username, data.user.realName || null);
    } catch {
      setError('Network error while saving your username. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Your Commander Username"
    >
      <div className="w-full max-w-md rounded-md bg-[#161b22] border border-[#d99b26]/60 shadow-2xl overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#d99b26]">
              <UserCheck className="h-4 w-4" />
              <span>One Last Step</span>
            </div>
            <h2 className="text-xl font-black text-white">Choose Your Commander Username</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Your username is shown across matches, clubs, community boards, and leaderboards. Your real name stays private.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block font-mono text-[11px] font-bold uppercase text-slate-200">
                Public Username <span className="text-[#d99b26]">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                minLength={3}
                maxLength={24}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. RaynorCmdr, SwarmQueen99"
                className="w-full px-3 py-2.5 rounded-sm bg-[#101418] border border-[#3a4654] text-sm font-mono text-white focus:outline-none focus:border-[#d99b26]"
              />
              <p className="text-[11px] text-slate-400">
                3–24 characters. Letters, numbers, underscores, or hyphens.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center justify-between font-mono text-[11px] font-bold uppercase text-slate-300">
                <span>Real Name (Private)</span>
                <span className="inline-flex items-center space-x-1 text-[10px] text-emerald-400 font-normal normal-case">
                  <Lock className="h-3 w-3" />
                  <span>Tournament Admins Only</span>
                </span>
              </label>
              <input
                type="text"
                maxLength={80}
                value={realName}
                onChange={(e) => setRealName(e.target.value)}
                placeholder="Optional — used for tournament check-in"
                className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#2b3440] text-xs text-slate-200 focus:outline-none focus:border-[#d99b26]"
              />
            </div>

            <div className="p-3 rounded-sm bg-[#11151b] border border-[#28313d] flex items-start space-x-2.5 text-[11px] text-slate-300">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Other players and public tournament standings will <strong>only</strong> see your Username. Only approved Tournament Organizers (TOs) can view your real name when you enter a tournament.
              </span>
            </div>

            {error && (
              <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-sm px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-[#9e6f14] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{saving ? 'Saving Username...' : 'Save Username & Enter'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
