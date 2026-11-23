'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Shield,
  Swords,
  Trophy,
  Users,
  BookOpen,
  Key,
  Layers,
  Menu,
  X,
  FileText,
  User,
  PlayCircle,
  MessageSquare,
  Crown,
} from 'lucide-react';
import { ByokModal } from './ByokModal';
import { ENABLE_W40K_MODE } from '@/lib/constants';
import { getStoredByokKey, getCurrentUser, getActiveMatch } from '@/lib/storage';
import { getUserAvatar } from '@/lib/portraits';
import { UserAccount, MatchRoom } from '@/lib/types';

export function Navbar() {
  const pathname = usePathname();
  const [showByokModal, setShowByokModal] = useState(false);
  const [hasByokKey, setHasByokKey] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setHasByokKey(Boolean(getStoredByokKey()));
    setCurrentUser(getCurrentUser());
    setActiveMatch(getActiveMatch());
  }, [showByokModal, pathname]);

  const navLinks = [
    { href: '/', label: 'Command Hub', icon: Swords },
    { href: '/armies', label: 'My Armies', icon: Layers },
    { href: '/tournaments', label: 'Tournaments', icon: Trophy },
    { href: '/community', label: 'Community', icon: MessageSquare },
    { href: '/clubs', label: 'Clubs & Elo', icon: Users },
    { href: '/referee', label: 'Rules & Errata', icon: BookOpen },
    { href: '/quick-log', label: 'Quick Log', icon: FileText },
  ];

  const isCurrentlyInActiveMatch =
    activeMatch && pathname?.toUpperCase() === `/MATCH/${activeMatch.roomCode.toUpperCase()}`;

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md transition-colors duration-300">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center space-x-3 group">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-sm border border-[var(--border-accent)] bg-[var(--bg-elevated)] shadow-md transition-colors">
              <Shield className="h-5 w-5 text-[var(--accent-main)] group-hover:scale-105 transition-transform" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-black tracking-widest text-[var(--text-primary)] font-mono text-base uppercase">
                  TABLETOP<span className="text-[var(--accent-main)]">COMMAND</span>
                </span>
                {ENABLE_W40K_MODE && (
                  <span className="hidden sm:inline rounded-sm bg-amber-950/70 px-1.5 py-0.5 text-[10px] font-mono font-bold text-amber-300 border border-amber-700/60">
                    40K
                  </span>
                )}
                <span className="hidden sm:inline rounded-sm bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-mono font-bold text-cyan-300 border border-cyan-700/60">
                  SC:TMG
                </span>
              </div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] hidden sm:block">
                Tactical Wargaming Operations Terminal
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all ${
                    isActive
                      ? 'bg-tactical-800 text-amber-400 border border-amber-500/30 shadow-sm'
                      : 'text-slate-300 hover:bg-tactical-900 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions: Resume Active Game, Account, BYOK */}
          <div className="hidden sm:flex items-center space-x-2">
            {activeMatch && !isCurrentlyInActiveMatch && (
              <Link
                href={`/match/${activeMatch.roomCode}`}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold shadow-sm transition-all"
                title={`Return to active game ${activeMatch.roomCode}`}
              >
                <PlayCircle className="h-3.5 w-3.5 animate-pulse" />
                <span>Resume: {activeMatch.roomCode}</span>
              </Link>
            )}

            <Link
              href="/auth"
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-sm text-xs font-mono font-bold border transition-all ${
                currentUser
                  ? 'border-cyan-500/40 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-900/40'
                  : 'border-tactical-700 bg-tactical-900 text-slate-300 hover:text-white hover:border-cyan-500/40'
              }`}
            >
              {currentUser ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={getUserAvatar(currentUser)}
                  alt={currentUser.displayName}
                  className="h-5 w-5 rounded-sm object-cover border border-cyan-400/60"
                />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              <span>{currentUser ? currentUser.displayName : 'Sign Up / In'}</span>
              {currentUser?.tier === 'pro' && (
                <span className="inline-flex items-center space-x-0.5 rounded-sm bg-amber-500/20 border border-amber-500/40 px-1 py-0.5 text-[9px] text-amber-300 font-black">
                  <Crown className="h-2.5 w-2.5" />
                  <span>PRO</span>
                </span>
              )}
            </Link>

            <button
              onClick={() => setShowByokModal(true)}
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                hasByokKey
                  ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/40'
                  : 'border-tactical-700 bg-tactical-900 text-slate-400 hover:text-amber-300 hover:border-amber-500/40'
              }`}
              title="Configure Bring Your Own Key (BYOK) for Gemini 2.5 Flash"
            >
              <Key className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{hasByokKey ? 'BYOK: Active' : 'BYOK'}</span>
            </button>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center space-x-2">
            {activeMatch && !isCurrentlyInActiveMatch && (
              <Link
                href={`/match/${activeMatch.roomCode}`}
                className="sm:hidden flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>Resume</span>
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg bg-tactical-900 text-slate-300 hover:text-white border border-tactical-800"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-tactical-800 bg-tactical-950 px-4 py-3 space-y-2">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-3 py-2 text-sm font-medium rounded-lg ${
                    isActive
                      ? 'bg-tactical-800 text-amber-400 border border-amber-500/30'
                      : 'text-slate-300 hover:bg-tactical-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
            <div className="pt-2 border-t border-tactical-800 flex items-center space-x-2">
              <Link
                href="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 flex items-center justify-center space-x-2 py-2 rounded-sm bg-tactical-900 text-cyan-300 border border-cyan-500/30 text-xs font-mono font-bold"
              >
                <User className="h-4 w-4" />
                <span>{currentUser ? currentUser.displayName : 'Sign Up / Sign In'}</span>
                {currentUser?.tier === 'pro' && (
                  <span className="rounded-sm bg-amber-500/20 border border-amber-500/40 px-1 py-0.5 text-[9px] text-amber-300">
                    PRO
                  </span>
                )}
              </Link>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowByokModal(true);
                }}
                className="px-3 py-2 rounded-sm bg-tactical-900 text-slate-300 border border-tactical-800 text-xs font-mono font-bold"
              >
                BYOK
              </button>
            </div>
          </div>
        )}
      </header>

      {showByokModal && <ByokModal onClose={() => setShowByokModal(false)} />}
    </>
  );
}
