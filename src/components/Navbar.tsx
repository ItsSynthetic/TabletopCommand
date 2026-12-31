'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Swords,
  Trophy,
  Users,
  BookOpen,
  Key,
  Layers,
  Menu,
  X,
  User,
  PlayCircle,
  MessageSquare,
  Crown,
  Settings,
} from 'lucide-react';
import { ByokModal } from './ByokModal';
import {
  getStoredByokKey,
  getCurrentUser,
  getActiveMatch,
  getSiteSettings,
  isAdminUser,
  getEffectiveUserRole,
} from '@/lib/storage';
import { getUserAvatar } from '@/lib/portraits';
import { UserAccount, MatchRoom, SiteFeatureFlags } from '@/lib/types';

export function Navbar() {
  const pathname = usePathname();
  const [showByokModal, setShowByokModal] = useState(false);
  const [hasByokKey, setHasByokKey] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteFeatureFlags>(getSiteSettings());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setHasByokKey(Boolean(getStoredByokKey()));
      setCurrentUser(getCurrentUser());
      setActiveMatch(getActiveMatch());
      setSiteSettings(getSiteSettings());
    };
    refresh();
    window.addEventListener('tabletop-settings-changed', refresh);
    return () => window.removeEventListener('tabletop-settings-changed', refresh);
  }, [showByokModal, pathname]);

  const userRole = getEffectiveUserRole(currentUser);
  const isAdmin = isAdminUser(currentUser);

  const navLinks = [
    { href: '/', label: 'Play', icon: Swords, enabled: true },
    { href: '/armies', label: 'My Armies', icon: Layers, enabled: true },
    { href: '/tournaments', label: 'Tournaments', icon: Trophy, enabled: siteSettings.enableTournaments },
    { href: '/community', label: 'Community', icon: MessageSquare, enabled: siteSettings.enableCommunity },
    { href: '/clubs', label: 'Clubs', icon: Users, enabled: siteSettings.enableClubs },
    { href: '/referee', label: 'Rules', icon: BookOpen, enabled: siteSettings.enableRules },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: Settings, enabled: true }] : []),
  ].filter((link) => link.enabled);

  const isCurrentlyInActiveMatch =
    activeMatch && pathname?.toUpperCase() === `/MATCH/${activeMatch.roomCode.toUpperCase()}`;

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[#2b3440] bg-[#15191f]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 h-16">
          {/* Left: Brand Mark with Custom Tabletop Command Logo */}
          <Link href="/" className="flex items-center space-x-3 group shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="Tabletop Command Logo"
              className="h-9 w-9 shrink-0 group-hover:scale-105 transition-transform"
            />
            <div className="leading-tight">
              <div className="flex items-center space-x-1.5 sm:space-x-2">
                <span className="font-black tracking-wider text-[#eceae4] font-mono text-sm sm:text-base uppercase">
                  TABLETOP<span className="text-[#d99b26]">COMMAND</span>
                </span>
                <span className="rounded-sm bg-[#d99b26] px-1.5 py-0.5 text-[9px] font-mono font-black uppercase tracking-widest text-[#101418] shadow-sm">
                  BETA
                </span>
                {siteSettings.enableW40k && (
                  <span className="hidden xl:inline rounded-sm bg-[#2a2117] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#d99b26] border border-[#524028]">
                    40K
                  </span>
                )}
                <span className="hidden sm:inline rounded-sm bg-[#1b2733] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#6ec2e6] border border-[#2d4559]">
                  SC:TMG
                </span>
              </div>
              <span className="text-[10px] text-[#8d99a6] hidden sm:block">
                Dual-System Open Beta · SC:TMG &amp; WH40k
              </span>
            </div>
          </Link>

          {/* Center: Clear, Spacious Primary Navigation */}
          <nav className="hidden lg:flex items-center h-full space-x-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative flex items-center space-x-2 px-3.5 h-full text-xs font-bold tracking-wide transition-colors ${
                    isActive
                      ? 'text-[#eceae4] bg-[#1e252e]'
                      : 'text-[#9aa3ae] hover:text-white hover:bg-[#1a2028]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-[#d99b26]' : 'text-[#7b8794]'}`} />
                  <span>{link.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#d99b26]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Resume Match + Account + Compact Key Icon */}
          <div className="hidden sm:flex items-center space-x-2.5 shrink-0">
            {activeMatch && !isCurrentlyInActiveMatch && (
              <Link
                href={`/match/${activeMatch.roomCode}`}
                className="flex items-center space-x-1.5 px-3 py-2 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-[#101418] text-xs font-mono font-black uppercase tracking-wide border-b-2 border-emerald-800 transition-colors"
                title={`Return to active game ${activeMatch.roomCode}`}
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>Resume</span>
              </Link>
            )}

            <Link
              href="/auth"
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-sm text-xs font-bold border transition-colors ${
                currentUser
                  ? 'border-[#3a4654] bg-[#202730] text-[#eceae4] hover:border-[#d99b26]'
                  : 'border-[#d99b26]/70 bg-[#241e14] text-[#f0be59] hover:bg-[#302719]'
              }`}
            >
              {currentUser ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={getUserAvatar(currentUser)}
                  alt={currentUser.displayName}
                  className="h-5 w-5 rounded-sm object-cover border border-[#3a4654]"
                />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              <span>{currentUser ? currentUser.displayName : 'Sign In'}</span>
              {userRole === 'admin' && (
                <span className="rounded-sm bg-rose-600 px-1.5 py-0.5 text-[9px] text-white font-mono font-black">
                  ADMIN
                </span>
              )}
              {userRole === 'moderator' && (
                <span className="rounded-sm bg-emerald-600 px-1.5 py-0.5 text-[9px] text-[#101418] font-mono font-black">
                  MOD
                </span>
              )}
              {currentUser?.tier === 'pro' && (
                <span className="inline-flex items-center space-x-0.5 rounded-sm bg-[#d99b26] px-1.5 py-0.5 text-[9px] text-[#101418] font-mono font-black">
                  <Crown className="h-2.5 w-2.5" />
                  <span>PRO</span>
                </span>
              )}
            </Link>

            <button
              onClick={() => setShowByokModal(true)}
              className={`p-2 rounded-sm border transition-colors ${
                hasByokKey
                  ? 'border-emerald-600/50 bg-emerald-950/50 text-emerald-400 hover:bg-emerald-900/50'
                  : 'border-[#2b3440] bg-[#1a2028] text-[#8d99a6] hover:text-[#d99b26] hover:border-[#3a4654]'
              }`}
              title={hasByokKey ? 'Gemini API Key Active (Click to edit)' : 'Optional: Bring Your Own Gemini API Key'}
            >
              <Key className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mobile Right Controls */}
          <div className="flex lg:hidden items-center space-x-2">
            {activeMatch && !isCurrentlyInActiveMatch && (
              <Link
                href={`/match/${activeMatch.roomCode}`}
                className="sm:hidden flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-emerald-600 text-[#101418] text-[11px] font-mono font-black uppercase"
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>Resume</span>
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-sm bg-[#202730] text-slate-200 hover:text-white border border-[#2b3440]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#2b3440] bg-[#15191f] px-4 py-3 space-y-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname === link.href || pathname?.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-3 py-2.5 text-sm font-bold rounded-sm ${
                    isActive
                      ? 'bg-[#202730] text-[#d99b26] border-l-2 border-l-[#d99b26]'
                      : 'text-slate-300 hover:bg-[#1c222a]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
            <div className="pt-2.5 mt-2 border-t border-[#2b3440] flex items-center space-x-2">
              <Link
                href="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-sm bg-[#202730] text-[#eceae4] border border-[#3a4654] text-xs font-mono font-bold uppercase"
              >
                <User className="h-4 w-4 text-[#d99b26]" />
                <span>{currentUser ? currentUser.displayName : 'Sign In / Create Account'}</span>
                {currentUser?.tier === 'pro' && (
                  <span className="rounded-sm bg-[#d99b26] px-1.5 py-0.5 text-[9px] text-[#101418] font-black">
                    PRO
                  </span>
                )}
              </Link>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowByokModal(true);
                }}
                className="p-2.5 rounded-sm bg-[#1a2028] text-slate-300 border border-[#2b3440]"
                title="API Key Settings"
              >
                <Key className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </header>

      {showByokModal && <ByokModal onClose={() => setShowByokModal(false)} />}
    </>
  );
}
