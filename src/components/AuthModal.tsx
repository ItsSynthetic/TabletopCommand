'use client';

import React, { useState } from 'react';
import { X, User, ShieldCheck, LogOut, CheckCircle2 } from 'lucide-react';
import { UserAccount } from '@/lib/types';
import { signInOrRegisterUser, signOutUser, getCurrentUser } from '@/lib/storage';

interface AuthModalProps {
  onClose: () => void;
  onAuthChange: (user: UserAccount | null) => void;
}

export function AuthModal({ onClose, onAuthChange }: AuthModalProps) {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => getCurrentUser());
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;
    const user = signInOrRegisterUser(username, displayName || username, email);
    setCurrentUser(user);
    onAuthChange(user);
    setSuccessMsg(`Signed in as ${user.displayName}`);
    setTimeout(() => {
      onClose();
    }, 700);
  };

  const handleSignOut = () => {
    signOutUser();
    setCurrentUser(null);
    onAuthChange(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tactical-950/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl border border-tactical-700 bg-tactical-900 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-tactical-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center space-x-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {currentUser ? 'Commander Profile' : 'Create Account / Sign In'}
            </h2>
            <p className="text-xs text-slate-400">
              Save custom armies and select them instantly when starting matches
            </p>
          </div>
        </div>

        {currentUser ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-1">
              <div className="flex items-center space-x-2 text-emerald-300 font-bold text-sm">
                <ShieldCheck className="h-4 w-4" />
                <span>{currentUser.displayName}</span>
              </div>
              <div className="text-xs text-slate-400 font-mono">@{currentUser.username}</div>
              {currentUser.email && <div className="text-xs text-slate-400">{currentUser.email}</div>}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-tactical-800">
              <button
                onClick={handleSignOut}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-500/30 text-xs font-bold"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-tactical-800 hover:bg-tactical-700 text-xs font-semibold text-white"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Commander Handle (Username) *
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. raynor_actual"
                className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Jim Raynor"
                className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="commander@koprulu.sector"
                className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {successMsg && (
              <div className="flex items-center space-x-2 text-xs text-emerald-400 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-tactical-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-tactical-950 text-xs font-bold shadow-lg shadow-cyan-500/20"
              >
                Create / Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
