'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  getCurrentUser,
  signInOrRegisterUser,
  updateCurrentUser,
  getSiteSettings,
  hydrateSiteSettingsFromCloud,
  hydrateArmiesFromCloud,
  hydrateCommunityFromCloud,
  hydrateTournamentsFromCloud,
  hydrateClubsFromCloud,
  hydrateMatchHistoryFromCloud,
} from '@/lib/storage';
import {
  applyGameTheme,
  applyVisualMode,
  getActiveGameSystem,
  getGameSystemDef,
  getVisualMode,
  hasExplicitlyPickedGame,
  isValidGameSystem,
  isValidVisualMode,
  setActiveGameSystem,
  setVisualMode,
} from '@/lib/gameSystems';
import { Lock, PlayCircle, UserPlus, CheckCircle2 } from 'lucide-react';
import { UsernameSetupModal } from './UsernameSetupModal';

const PUBLIC_DEMO_ROOM_CODES = ['ZERG-89', 'DEMO-SC', 'WAAAGH-42', 'DEMO-40K', 'HIVE-13', 'DEMO-NECRO'];

function isPublicPath(pathname: string | null): boolean {
  if (!pathname) return true;
  const p = pathname.toLowerCase();
  if (
    p === '/' ||
    p === '/auth' ||
    p.startsWith('/auth/') ||
    p === '/privacy' ||
    p === '/terms'
  ) {
    return true;
  }
  if (p.startsWith('/match/')) {
    const code = pathname.slice('/match/'.length).split('/')[0].toUpperCase();
    return PUBLIC_DEMO_ROOM_CODES.includes(code);
  }
  return false;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [needsUsernameSetup, setNeedsUsernameSetup] = useState(false);
  const [initialRealName, setInitialRealName] = useState<string | null>(null);
  const hydratedGameForUserRef = React.useRef<string | null>(null);

  useEffect(() => {
    // Ensure global theme & visual mode match preferences immediately on boot (Immersive default)
    applyGameTheme(getActiveGameSystem(getSiteSettings()));
    applyVisualMode(getVisualMode());
  }, []);

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (!active) return;
      const current = getCurrentUser();
      setIsSignedIn(Boolean(current));
      if (current && current.usernameSet === false) {
        setNeedsUsernameSetup(true);
        setInitialRealName(current.realName || null);
      } else {
        setNeedsUsernameSetup(false);
      }
    };
    sync();

    // Always hydrate global Admin feature flags from Cloudflare D1
    hydrateSiteSettingsFromCloud();

    // Hydrate from Cloudflare HttpOnly session cookie (Google / Apple / Email auth)
    fetch('/api/auth/session', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data.user) {
          const u = data.user;
          signInOrRegisterUser(
            u.username,
            u.username,
            u.email,
            u.provider === 'google' || u.provider === 'apple' ? u.provider : 'direct',
            u.location || 'Melbourne, Victoria'
          );
          updateCurrentUser({
            username: u.username,
            displayName: u.username,
            realName: u.realName || undefined,
            usernameSet: u.usernameSet !== undefined ? Boolean(u.usernameSet) : true,
            preferredGameSystem: isValidGameSystem(u.preferredGameSystem)
              ? u.preferredGameSystem
              : undefined,
            visualMode: isValidVisualMode(u.visualMode) ? u.visualMode : 'immersive',
            role: u.role === 'admin' || u.role === 'moderator' ? u.role : 'member',
            tier: u.tier === 'pro' ? 'pro' : 'free',
            organizerStatus: u.isTo ? 'approved' : 'none',
          });

          // Restore user's previously selected game workspace & display mode from Cloudflare D1 on login
          if (hydratedGameForUserRef.current !== u.id) {
            hydratedGameForUserRef.current = u.id;
            if (isValidGameSystem(u.preferredGameSystem)) {
              setActiveGameSystem(u.preferredGameSystem, { syncCloud: false, markPicked: true });
            } else if (hasExplicitlyPickedGame()) {
              // Carry guest game pick up to newly signed-in account
              const picked = getActiveGameSystem(getSiteSettings());
              setActiveGameSystem(picked, { syncCloud: true, markPicked: true });
            }
            if (isValidVisualMode(u.visualMode)) {
              setVisualMode(u.visualMode, { syncCloud: false });
            }
          }

          window.dispatchEvent(new Event('tabletop-settings-changed'));
          setIsSignedIn(true);
          // Sync user's armies, clubs, match history, community threads & tournaments from D1
          hydrateArmiesFromCloud();
          hydrateCommunityFromCloud();
          hydrateTournamentsFromCloud();
          hydrateClubsFromCloud();
          hydrateMatchHistoryFromCloud();
          if (u.usernameSet === false) {
            setNeedsUsernameSetup(true);
            setInitialRealName(u.realName || null);
          } else {
            setNeedsUsernameSetup(false);
          }
        } else {
          hydratedGameForUserRef.current = null;
          setIsSignedIn(Boolean(getCurrentUser()));
        }
        setChecked(true);
      })
      .catch(() => {
        if (active) {
          setIsSignedIn(Boolean(getCurrentUser()));
          setChecked(true);
        }
      });

    window.addEventListener('tabletop-settings-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      active = false;
      window.removeEventListener('tabletop-settings-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, [pathname]);

  const usernameModal = needsUsernameSetup ? (
    <UsernameSetupModal
      initialRealName={initialRealName}
      onComplete={() => setNeedsUsernameSetup(false)}
    />
  ) : null;

  // Public pages (Home / Auth / Demo Match) render immediately (plus username modal if newly signed in via OAuth)
  if (isPublicPath(pathname)) {
    return (
      <>
        {children}
        {usernameModal}
      </>
    );
  }

  // Wait for client hydration before gating protected routes
  if (!checked) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#d99b26] border-t-transparent" />
      </div>
    );
  }

  if (isSignedIn) {
    return (
      <>
        {children}
        {usernameModal}
      </>
    );
  }

  const nextParam = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
  const activeGameDef = getGameSystemDef(getActiveGameSystem(getSiteSettings()));

  return (
    <div className="mx-auto max-w-xl px-4 py-14 sm:py-20">
      <div className="tabletop-card-active rounded-md p-6 sm:p-8 text-center space-y-5">
        <div className="flex justify-center">
          <div className="h-12 w-12 rounded-sm bg-[#202730] border border-[#d99b26]/60 flex items-center justify-center text-[#d99b26]">
            <Lock className="h-6 w-6" />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26] block">
            FREE ACCOUNT REQUIRED
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            Create Your Free Tabletop Command Account
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-md mx-auto">
            Sign up in seconds to start custom {activeGameDef.name} matches, save army builds, join regional tournaments, track club Elo, and participate in the community.
          </p>
        </div>

        <div className="p-3.5 rounded-sm bg-[#14181e] border border-[#2b3440] text-left space-y-1.5 text-xs text-slate-300">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>Free forever core play — Guided Mode, Scorekeeper &amp; Quick Log</span>
          </div>
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>Save custom armies, preferred game workspace &amp; full match history</span>
          </div>
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>Want to test-drive first? Try our open {activeGameDef.shortName} Demo Match without signing up!</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <Link
            href={`/auth${nextParam}`}
            className="w-full sm:w-auto flex items-center justify-center space-x-2 px-6 py-3 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-[#9e6f14]"
          >
            <UserPlus className="h-4 w-4" />
            <span>Create Free Account / Sign In</span>
          </Link>

          <Link
            href={`/match/${activeGameDef.demoRoomCode}`}
            className="w-full sm:w-auto flex items-center justify-center space-x-2 px-5 py-3 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 border border-[#3a4654] font-mono font-bold text-xs uppercase"
          >
            <PlayCircle className="h-4 w-4 text-[#d99b26]" />
            <span>Try {activeGameDef.shortName} Demo</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
