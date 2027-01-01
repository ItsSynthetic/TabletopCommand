'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Swords,
  Trophy,
  Users,
  BookOpen,
  SlidersHorizontal,
  Layers,
  Menu,
  X,
  User,
  PlayCircle,
  MessageSquare,
  Crown,
  Settings,
} from 'lucide-react';
import { DisplaySettingsModal } from './DisplaySettingsModal';
import { GameSystemSwitcher } from './GameSystemSwitcher';
import {
  getStoredByokKey,
  getCurrentUser,
  getActiveMatch,
  getSiteSettings,
  DEFAULT_SITE_SETTINGS,
  isAdminUser,
  getEffectiveUserRole,
} from '@/lib/storage';
import {
  GAME_CHANGED_EVENT,
  VISUAL_MODE_CHANGED_EVENT,
  getActiveGameSystem,
  getGameSystemDef,
  getVisualMode,
} from '@/lib/gameSystems';
import { getUserAvatar } from '@/lib/portraits';
import { UserAccount, MatchRoom, SiteFeatureFlags, GameSystem, VisualMode } from '@/lib/types';

export function Navbar() {
  const pathname = usePathname();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [hasByokKey, setHasByokKey] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteFeatureFlags>(DEFAULT_SITE_SETTINGS);
  const [activeGame, setActiveGame] = useState<GameSystem>('starcraft_tmg');
  const [visualMode, setVisualModeState] = useState<VisualMode>('immersive');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const settings = getSiteSettings();
      setHasByokKey(Boolean(getStoredByokKey()));
      setCurrentUser(getCurrentUser());
      setActiveMatch(getActiveMatch());
      setSiteSettings(settings);
      setActiveGame(getActiveGameSystem(settings));
      setVisualModeState(getVisualMode());
    };
    refresh();
    window.addEventListener('tabletop-settings-changed', refresh);
    window.addEventListener(GAME_CHANGED_EVENT, refresh);
    window.addEventListener(VISUAL_MODE_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener('tabletop-settings-changed', refresh);
      window.removeEventListener(GAME_CHANGED_EVENT, refresh);
      window.removeEventListener(VISUAL_MODE_CHANGED_EVENT, refresh);
    };
  }, [showSettingsModal, pathname]);

  const activeGameDef = getGameSystemDef(activeGame);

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
      <header
        className={`sticky top-0 z-40 w-full border-b transition-colors ${
          visualMode === 'simple'
            ? 'border-[#2b3440] bg-[#15191f]'
            : 'border-white/10 bg-black/60 backdrop-blur-xl'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 h-16">
          {/* Left: Brand Mark + Global Top-Banner Game System Switcher */}
          <div className="flex items-center space-x-2.5 sm:space-x-3 shrink-0">
            <Link href="/" className="flex items-center space-x-2.5 group shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.svg"
                alt="Tabletop Command Logo"
                className="h-9 w-9 shrink-0 group-hover:scale-105 transition-transform"
              />
              <div className="leading-tight">
                <div className="flex items-center space-x-1.5">
                  <span className="font-black tracking-wider text-[#eceae4] font-mono text-sm sm:text-base uppercase">
                    TABLETOP <span className="text-[#d99b26]">COMMAND</span>
                  </span>
                  <span className="rounded-sm bg-[#d99b26] px-1.5 py-0.5 text-[9px] font-mono font-black uppercase tracking-widest text-[#101418] shadow-sm">
                    BETA
                  </span>
                </div>
                <span className="text-[10px] text-[#8d99a6] hidden sm:block">
                  {activeGameDef.name} · {activeGameDef.edition}
                </span>
              </div>
            </Link>

            {/* Interactive Top-Banner Game Switcher */}
            <div className="pl-2 border-l border-[#2b3440]">
              <GameSystemSwitcher variant="banner" />
            </div>
          </div>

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
              onClick={() => setShowSettingsModal(true)}
              className={`flex items-center space-x-1.5 px-2.5 py-2 rounded-sm border transition-colors text-[11px] font-mono ${
                visualMode === 'simple'
                  ? 'border-emerald-500/50 bg-emerald-950/50 text-emerald-300'
                  : hasByokKey
                  ? 'border-[#d99b26]/50 bg-[#d99b26]/10 text-[#f0be59]'
                  : 'border-white/15 bg-white/[0.05] text-slate-300 hover:text-white hover:border-white/30'
              }`}
              title="Display Mode (Immersive / Simple) & API Key Settings"
              aria-label="Open Display and App Settings"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {visualMode === 'simple' ? 'Simple' : 'Settings'}
              </span>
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
          <div className="lg:hidden border-t border-[#2b3440] bg-[#15191f] px-4 py-3 space-y-2">
            <div className="pb-2 border-b border-[#2b3440]">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">
                Active Game Workspace
              </span>
              <GameSystemSwitcher
                variant="panel"
                onChange={() => setMobileMenuOpen(false)}
              />
            </div>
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
                  setShowSettingsModal(true);
                }}
                className="flex items-center space-x-1.5 px-3 py-2.5 rounded-sm bg-[#1a2028] text-slate-200 border border-white/15 text-xs font-mono font-bold"
                title="Display Mode & Settings"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#d99b26]" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {showSettingsModal && <DisplaySettingsModal onClose={() => setShowSettingsModal(false)} />}
    </>
  );
}
