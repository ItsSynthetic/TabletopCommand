'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getCurrentUser, getSiteSettings, DEFAULT_SITE_SETTINGS } from '@/lib/storage';
import { GameSystem } from '@/lib/types';
import {
  getActiveGameSystem,
  getEnabledGameSystems,
  getGameSystemDef,
  setActiveGameSystem,
} from '@/lib/gameSystems';
import {
  X,
  PlayCircle,
  UserPlus,
  CheckCircle2,
  Flame,
  Shield,
  Radio,
  Trophy,
  Sparkles,
  ArrowRight,
  Layers,
  Crosshair,
  Map as MapIcon,
} from 'lucide-react';

const WELCOME_SEEN_KEY = 'tabletop_welcome_seen_v2';

interface WelcomeShowcaseModalProps {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}

export function WelcomeShowcaseModal({ forceOpen = false, onCloseForce }: WelcomeShowcaseModalProps) {
  const [open, setOpen] = useState(false);
  const [selectedSystem, setSelectedSystem] = useState<GameSystem>('starcraft_tmg');
  const [enabledGames, setEnabledGames] = useState(() =>
    getEnabledGameSystems(DEFAULT_SITE_SETTINGS)
  );

  useEffect(() => {
    const settings = getSiteSettings();
    setEnabledGames(getEnabledGameSystems(settings));
    setSelectedSystem(getActiveGameSystem(settings));

    if (forceOpen) {
      setOpen(true);
      return;
    }
    try {
      const user = getCurrentUser();
      const seen = localStorage.getItem(WELCOME_SEEN_KEY);
      // Show game-picker onboarding for first-time guests (returning logged-in users skip straight to their saved game)
      if (!user && !seen) {
        setOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [forceOpen]);

  const handleChooseGame = (id: GameSystem) => {
    setSelectedSystem(id);
    setActiveGameSystem(id, { syncCloud: Boolean(getCurrentUser()), markPicked: true });
  };

  const handleClose = () => {
    // Persist whatever game is highlighted when exiting onboarding
    setActiveGameSystem(selectedSystem, { syncCloud: Boolean(getCurrentUser()), markPicked: true });
    try {
      localStorage.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    setOpen(false);
    if (onCloseForce) onCloseForce();
  };

  if (!open) return null;

  const activeDef = getGameSystemDef(selectedSystem);
  const is40k = selectedSystem === 'w40k_11e';
  const isNecro = selectedSystem === 'necromunda';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Tabletop Command"
    >
      <div className="relative w-full max-w-4xl rounded-md bg-[#161b22] border border-[#d99b26]/60 shadow-2xl overflow-hidden my-auto">
        {/* Top Brass Accent Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

        {/* Close Button */}
        <button
          onClick={handleClose}
          aria-label="Close welcome splash"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-sm bg-[#202730] hover:bg-[#2c3643] text-slate-400 hover:text-white border border-[#323d4b] transition-colors z-10"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Cinematic Art-Backed Hero Header */}
        <div className="relative px-5 pt-6 pb-5 sm:px-8 sm:pt-7 sm:pb-6 border-b border-white/10 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeDef.artwork.heroBackdrop}
            alt=""
            className="immersive-only absolute inset-0 h-full w-full object-cover object-center opacity-35 transition-opacity duration-500"
          />
          <div
            className="immersive-only absolute inset-0"
            style={{
              background: isNecro
                ? 'linear-gradient(180deg, rgba(16,9,6,0.62) 0%, rgba(12,9,7,0.96) 100%)'
                : is40k
                  ? 'linear-gradient(180deg, rgba(11,8,6,0.65) 0%, rgba(16,12,9,0.96) 100%)'
                  : 'linear-gradient(180deg, rgba(8,12,18,0.62) 0%, rgba(13,18,26,0.96) 100%)',
            }}
          />
          <div className="relative z-10">
          <div className="flex items-center space-x-3 mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.svg"
              alt="Tabletop Command"
              className="h-9 w-9 rounded-sm border border-[#d99b26]/50 bg-[#101418] p-1"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-black uppercase tracking-widest text-white">
                Tabletop Command
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-[#d99b26] font-mono text-[10px] font-black uppercase text-[#101418]">
                OPEN BETA
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-[#101418] border border-[#323d4b] font-mono text-[10px] font-bold uppercase text-slate-300">
                Multi-System Companion
              </span>
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight max-w-2xl">
            Pick Your Game.{' '}
            <span className="text-[#d99b26]">Run Faster, Cleaner Tabletop Matches.</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
            Select the game you play below to tailor your companion, army builder, and live demo. Switch anytime from the top banner — your account remembers your last game across devices.
          </p>

          {/* Interactive Scalable Game Picker Grid */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] font-black uppercase tracking-widest text-[#d99b26]">
                Choose Your Primary Tabletop Game
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {enabledGames.length} active · more systems coming soon
              </span>
            </div>

            <div
              className={`grid grid-cols-1 gap-2.5 ${
                enabledGames.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
              }`}
            >
              {enabledGames.map((game) => {
                const isSelected = selectedSystem === game.id;
                const isAmber = game.accent === 'amber';
                const isOrange = game.accent === 'orange';
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => handleChooseGame(game.id)}
                    className={`p-3.5 rounded-sm border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? isOrange
                          ? 'bg-[#2a170c] border-orange-500 ring-1 ring-orange-500/50'
                          : isAmber
                            ? 'bg-[#261e14] border-[#d99b26] ring-1 ring-[#d99b26]/50'
                            : 'bg-[#102430] border-cyan-400 ring-1 ring-cyan-400/50'
                        : 'bg-[#11151b] border-[#2b3440] hover:bg-[#191f28] hover:border-[#3e4b5b]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center space-x-2.5">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-sm border shrink-0 ${
                            isOrange
                              ? 'bg-[#2b160a] border-orange-500/50 text-orange-400'
                              : isAmber
                                ? 'bg-[#2a2117] border-[#d99b26]/50 text-[#d99b26]'
                                : 'bg-[#122533] border-cyan-500/40 text-cyan-400'
                          }`}
                        >
                          {game.id === 'necromunda' ? (
                            <Flame className="h-4 w-4" />
                          ) : game.id === 'w40k_11e' ? (
                            <Shield className="h-4 w-4" />
                          ) : (
                            <Radio className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-sm text-white block leading-tight">
                            {game.name}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-semibold ${
                              isOrange ? 'text-orange-300' : isAmber ? 'text-[#f0be59]' : 'text-cyan-300'
                            }`}
                          >
                            {game.edition}
                          </span>
                        </div>
                      </div>

                      {isSelected && (
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            isOrange ? 'text-orange-400' : isAmber ? 'text-[#d99b26]' : 'text-cyan-400'
                          }`}
                        />
                      )}
                    </div>

                    <p className="text-[11px] text-slate-400 mt-2 leading-snug">{game.tagline}</p>
                  </button>
                );
              })}
            </div>
          </div>
          </div>
        </div>

        {/* 3 Live-Style Feature Preview Cards (Tailored to Selected Game!) */}
        <div className="px-5 py-5 sm:px-8 sm:py-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Guided Action / Phase Resolver */}
          <div className="rounded-md bg-[#11151b] border border-[#2b3440] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#d99b26]">
                  01 · Guided Play
                </span>
                <span className="px-1.5 py-0.5 rounded-sm bg-emerald-950/70 border border-emerald-600/40 font-mono text-[9px] font-bold uppercase text-emerald-300">
                  {activeDef.shortName}
                </span>
              </div>
              <h3 className="text-sm font-black text-white">
                {isNecro
                  ? 'Activations, Pinning & Injury Dice'
                  : is40k
                    ? '5-Phase & S vs T Resolver'
                    : 'Turn-by-Turn Action Resolver'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                {isNecro
                  ? 'Priority roll-offs, 2-Action fighter activations, Group Activation chains, Ammo checks, Flesh Wounds & Bottle Tests.'
                  : is40k
                    ? 'Command CP, Battle-shock tests, Shooting & Melee S vs T math, Cover AP 0 rules, and Fights First ordering.'
                    : 'Auto-calculates AoE tokens, Surge spending, Shield Recharge, and Rapid Regen without flipping rulebooks.'}
              </p>
            </div>

            {isNecro ? (
              <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-1.5 font-mono text-[10px]">
                <div className="flex items-center justify-between text-orange-300 font-bold">
                  <span className="flex items-center space-x-1">
                    <Flame className="h-3 w-3 text-orange-400" />
                    <span>Plasma Gun (S7 AP-2 D2)</span>
                  </span>
                  <span className="text-lime-400">Pinned + 2 Injury</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Bottle Test: D6 + 2 ≤ 7</span>
                  <span className="px-1.5 py-0.5 rounded-sm bg-orange-950/70 border border-orange-500/40 text-orange-300">
                    Pass ≤ 5
                  </span>
                </div>
                <div className="flex items-center justify-between text-lime-300 pt-1 border-t border-[#26303c]">
                  <span className="flex items-center space-x-1">
                    <MapIcon className="h-3 w-3" />
                    <span>Zone Mortalis Tiles</span>
                  </span>
                  <span>Group Act (2)</span>
                </div>
              </div>
            ) : is40k ? (
              <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-1.5 font-mono text-[10px]">
                <div className="flex items-center justify-between text-amber-300 font-bold">
                  <span className="flex items-center space-x-1">
                    <Crosshair className="h-3 w-3 text-amber-400" />
                    <span>S12 vs T10 (Lascannon)</span>
                  </span>
                  <span className="text-emerald-400">Wounds 3+</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Save 2+ · AP -3 · Inv 4++</span>
                  <span className="px-1.5 py-0.5 rounded-sm bg-amber-950/70 border border-amber-500/40 text-amber-300">
                    Use 4++
                  </span>
                </div>
                <div className="flex items-center justify-between text-sky-300 pt-1 border-t border-[#26303c]">
                  <span className="flex items-center space-x-1">
                    <MapIcon className="h-3 w-3" />
                    <span>44&quot;×60&quot; Map Guide</span>
                  </span>
                  <span>5 Layouts</span>
                </div>
              </div>
            ) : (
              <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-1.5 font-mono text-[10px]">
                <div className="flex items-center justify-between text-amber-300 font-bold">
                  <span className="flex items-center space-x-1">
                    <Flame className="h-3 w-3 text-orange-400" />
                    <span>Flame Wall (AoE 3&quot;)</span>
                  </span>
                  <span className="text-emerald-400">+2 vs [Light]</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Active Hazard Token</span>
                  <span className="px-1.5 py-0.5 rounded-sm bg-orange-950/70 border border-orange-500/40 text-orange-300">
                    Expires End of Rd
                  </span>
                </div>
                <div className="flex items-center justify-between text-sky-300 pt-1 border-t border-[#26303c]">
                  <span className="flex items-center space-x-1">
                    <Shield className="h-3 w-3" />
                    <span>Protoss Shield Recharge</span>
                  </span>
                  <span>+1 Auto</span>
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Army Builder */}
          <div className="rounded-md bg-[#11151b] border border-[#2b3440] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-400">
                  02 · Army Forge
                </span>
                <Layers className="h-3.5 w-3.5 text-sky-400" />
              </div>
              <h3 className="text-sm font-black text-white">
                {isNecro
                  ? '8-Gang Underhive Forge (Cr)'
                  : is40k
                    ? 'Expandable 40k Roster Builder'
                    : 'Strict Army Builder & Portraits'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                {isNecro
                  ? 'House Escher, Goliath, Van Saar, Orlock, Cawdor, Delaque, Enforcers & Corpse Grinders with Hierarchy & Credits checks.'
                  : is40k
                    ? '8 core factions, Detachments, Rule-of-3 & Warlord checks — plus Custom Units & BattleScribe/JSON imports.'
                    : 'Enforces mineral caps, single-faction rules, and Unique Hero limits — with custom faction portraits.'}
              </p>
            </div>

            {isNecro ? (
              <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-2 font-mono text-[10px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Sump Vipers (Escher)</span>
                  <span className="text-lime-400 font-bold">995 / 1000 Cr</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#0f1318] overflow-hidden">
                  <div className="h-full w-[99%] bg-gradient-to-r from-orange-500 to-lime-400" />
                </div>
                <div className="flex items-center justify-between text-slate-300 pt-0.5">
                  <span>Leader · Gang Hierarchy</span>
                  <span className="text-lime-300 flex items-center space-x-1">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>7 Fighters Legal</span>
                  </span>
                </div>
              </div>
            ) : is40k ? (
              <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-2 font-mono text-[10px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Gladius Task Force</span>
                  <span className="text-emerald-400 font-bold">1995 / 2000 pts</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#0f1318] overflow-hidden">
                  <div className="h-full w-[99%] bg-gradient-to-r from-[#d99b26] to-emerald-400" />
                </div>
                <div className="flex items-center justify-between text-slate-300 pt-0.5">
                  <span>Warlord · Rule of 3</span>
                  <span className="text-emerald-300 flex items-center space-x-1">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Matched Legal</span>
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-bold text-white">Raynor&apos;s Raiders</span>
                  <span className="text-emerald-400 font-bold">300 / 300 Min</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#0f1318] overflow-hidden">
                  <div className="h-full w-full bg-gradient-to-r from-[#d99b26] to-emerald-400" />
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <div className="flex -space-x-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/portraits/terran.jpg"
                      alt="Terran"
                      className="h-7 w-7 rounded-full object-cover border-2 border-[#181e26]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/portraits/zerg.jpg"
                      alt="Zerg"
                      className="h-7 w-7 rounded-full object-cover border-2 border-[#181e26]"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/portraits/protoss.jpg"
                      alt="Protoss"
                      className="h-7 w-7 rounded-full object-cover border-2 border-[#181e26]"
                    />
                  </div>
                  <span className="font-mono text-[9px] uppercase text-emerald-300 flex items-center space-x-1">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Legal List</span>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Live 2-Device Sync, Clubs & Battle Reports */}
          <div className="rounded-md bg-[#11151b] border border-[#2b3440] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  03 · Live PvP &amp; Clubs
                </span>
                <Trophy className="h-3.5 w-3.5 text-[#d99b26]" />
              </div>
              <h3 className="text-sm font-black text-white">2-Device Sync &amp; Club Elo</h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Play side-by-side on two phones with anti-cheat seat locks, dual-confirm scoring, shareable Battle Reports, and club Elo.
              </p>
            </div>

            <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-1.5 font-mono text-[10px]">
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-[#d99b26] font-bold">
                  {is40k ? '#1 Marcus_Bell' : '#1 Cmdr_Raynor'}
                </span>
                <span className="text-emerald-400">3-0 · 1642 Elo</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>{is40k ? '#2 Trazyn_Dynasty' : '#2 Swarm_Kerrigan'}</span>
                <span className="text-slate-400">2-1 · 1588 Elo</span>
              </div>
              <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-[#26303c]">
                <span>{activeDef.name}</span>
                <span className="text-sky-300">Live Sync Ready</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Value Strip & CTAs */}
        <div className="px-5 py-4 sm:px-8 sm:py-5 bg-[#11151b] border-t border-[#28313d] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] text-slate-300">
            <span className="flex items-center space-x-1">
              <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
              <span>Free Forever Core Play</span>
            </span>
            <span className="flex items-center space-x-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>1-Click Google Sign-In</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 w-full sm:w-auto">
            <Link
              href="/auth"
              onClick={handleClose}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-[#9e6f14]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Create Free Account</span>
            </Link>

            <Link
              href={`/match/${activeDef.demoRoomCode}`}
              onClick={handleClose}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-100 border border-[#3a4654] font-mono font-bold text-xs uppercase"
            >
              <PlayCircle className="h-4 w-4 text-[#d99b26]" />
              <span>Try {activeDef.shortName} Demo</span>
            </Link>

            <button
              onClick={handleClose}
              className="px-3 py-2.5 rounded-sm text-xs font-mono text-slate-400 hover:text-white flex items-center space-x-1"
            >
              <span>Enter {activeDef.shortName}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
