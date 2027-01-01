'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Radio,
  Flame,
  Swords,
  Sparkles,
  ArrowRight,
  QrCode,
  Clock,
  PlayCircle,
  Layers,
  Crosshair,
  SlidersHorizontal,
} from 'lucide-react';
import { GameSystem, DepthMode, MatchRoom, StarCraftUnit, VisualMode } from '@/lib/types';
import {
  generateRandomRoomCode,
  saveMatch,
  getSavedMatches,
  getActiveMatch,
  setActiveMatchRoomCode,
  getCurrentUser,
  getSiteSettings,
  DEFAULT_SITE_SETTINGS,
} from '@/lib/storage';
import {
  SAMPLE_W40K_ARMIES,
  SAMPLE_STARCRAFT_ARMIES,
  SAMPLE_NECROMUNDA_GANGS,
  createDemoMatchRoom,
} from '@/lib/seedData';
import { createInitialW40kState } from '@/lib/w40kEngine';
import { createInitialStarCraftState } from '@/lib/starcraftEngine';
import { createInitialNecromundaState } from '@/lib/necromundaEngine';
import {
  GAME_CHANGED_EVENT,
  VISUAL_MODE_CHANGED_EVENT,
  applyGameTheme,
  applyVisualMode,
  getActiveGameSystem,
  getEnabledGameSystems,
  getGameSystemDef,
  getVisualMode,
  setActiveGameSystem,
} from '@/lib/gameSystems';
import { WelcomeShowcaseModal } from '@/components/WelcomeShowcaseModal';
import { GameSystemSwitcher } from '@/components/GameSystemSwitcher';

export default function HomePage() {
  const router = useRouter();
  const [selectedSystem, setSelectedSystem] = useState<GameSystem>('starcraft_tmg');
  const [visualMode, setVisualModeState] = useState<VisualMode>('immersive');
  const [enabledGames, setEnabledGames] = useState(() =>
    getEnabledGameSystems(DEFAULT_SITE_SETTINGS)
  );
  const [recentFilter, setRecentFilter] = useState<'active_game' | 'all'>('all');
  const [depthMode, setDepthMode] = useState<DepthMode>('guided');
  const [showWelcome, setShowWelcome] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [recentMatches, setRecentMatches] = useState<MatchRoom[]>([]);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);

  useEffect(() => {
    applyGameTheme(selectedSystem);
  }, [selectedSystem]);

  useEffect(() => {
    const syncWorkspace = () => {
      const settings = getSiteSettings();
      const activeSys = getActiveGameSystem(settings);
      const vMode = getVisualMode();
      setEnabledGames(getEnabledGameSystems(settings));
      setSelectedSystem(activeSys);
      setVisualModeState(vMode);
      applyVisualMode(vMode);

      const saved = getSavedMatches();
      setRecentMatches(
        Object.values(saved).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
      );
      setActiveMatch(getActiveMatch());
      setIsSignedIn(Boolean(getCurrentUser()));
    };

    syncWorkspace();
    window.addEventListener(GAME_CHANGED_EVENT, syncWorkspace);
    window.addEventListener(VISUAL_MODE_CHANGED_EVENT, syncWorkspace);
    window.addEventListener('tabletop-settings-changed', syncWorkspace);
    return () => {
      window.removeEventListener(GAME_CHANGED_EVENT, syncWorkspace);
      window.removeEventListener(VISUAL_MODE_CHANGED_EVENT, syncWorkspace);
      window.removeEventListener('tabletop-settings-changed', syncWorkspace);
    };
  }, []);

  const handleSelectGame = (sys: GameSystem) => {
    setSelectedSystem(sys);
    setActiveGameSystem(sys, { syncCloud: true, markPicked: true });
  };

  const activeGameDef = getGameSystemDef(selectedSystem);
  const is40k = selectedSystem === 'w40k_11e';
  const isNecro = selectedSystem === 'necromunda';
  const isSimple = visualMode === 'simple';

  const filteredRecentMatches =
    recentFilter === 'all'
      ? recentMatches
      : recentMatches.filter((m) => m.gameSystem === selectedSystem);

  const launchNewTable = (overrideMode?: DepthMode) => {
    const chosenMode = overrideMode || depthMode;
    if (!getCurrentUser()) {
      router.push('/auth');
      return;
    }
    if (chosenMode === 'quick_log') {
      router.push('/quick-log');
      return;
    }
    const code = generateRandomRoomCode(selectedSystem);
    const currentUser = getCurrentUser();
    const hostName = currentUser?.username || currentUser?.displayName || 'Player 1';

    const cloneUnits = (units: StarCraftUnit[], prefix: string): StarCraftUnit[] =>
      units.map((u, idx) => ({
        ...u,
        id: `${prefix}_${Date.now()}_${idx}`,
        isActivatedThisRound: false,
        modelCount: u.initialModelCount,
        currentHealthOnActiveModel: u.healthPerModel,
        currentShieldsOnActiveModel: u.shieldsPerModel,
      }));

    const initialP1Units: StarCraftUnit[] =
      chosenMode === 'guided' ? [] : cloneUnits(SAMPLE_STARCRAFT_ARMIES[0].units, 'p1');
    const initialP2Units: StarCraftUnit[] =
      chosenMode === 'guided' ? [] : cloneUnits(SAMPLE_STARCRAFT_ARMIES[2].units, 'p2');

    const newRoom: MatchRoom = {
      id: `match_${Date.now()}`,
      roomCode: code,
      gameSystem: selectedSystem,
      status: 'in_progress',
      p1UserId: currentUser?.id,
      depthModeP1: chosenMode,
      depthModeP2: chosenMode,
      p1Name: hostName,
      p2Name: 'Waiting for Opponent...',
      p1Faction: isNecro ? 'House Escher' : is40k ? 'Adeptus Astartes' : 'Terran',
      p2Faction: isNecro ? 'House Goliath' : is40k ? 'Necrons' : 'Zerg',
      elapsedSeconds: 0,
      timerRunning: true,
      p1TimerSeconds: 3600,
      p2TimerSeconds: 3600,
      timerActive: false,
      currentTurnTimerActivePlayer: 1,
      roundNumber: 1,
      maxRounds: isNecro ? 6 : 5,
      w40kState: is40k
        ? createInitialW40kState(
            chosenMode === 'guided' ? [] : SAMPLE_W40K_ARMIES[0].units,
            chosenMode === 'guided' ? [] : SAMPLE_W40K_ARMIES[1].units,
            2000,
            chosenMode !== 'guided'
          )
        : undefined,
      starcraftState:
        !is40k && !isNecro
          ? createInitialStarCraftState(
              initialP1Units,
              initialP2Units,
              1000,
              chosenMode !== 'guided'
            )
          : undefined,
      necromundaState: isNecro
        ? createInitialNecromundaState(
            chosenMode === 'guided' ? [] : SAMPLE_NECROMUNDA_GANGS[0].fighters,
            chosenMode === 'guided' ? [] : SAMPLE_NECROMUNDA_GANGS[1].fighters,
            1000,
            chosenMode !== 'guided'
          )
        : undefined,
      logs: [
        {
          id: `log_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          round: 1,
          player: 1,
          title: 'Table Created',
          description: `@${hostName} opened Room ${code}. Waiting for opponent to join Seat 2; map, factions & armies will be configured inside the table.`,
          category: 'setup',
        },
      ],
      sharedRefereeChat: [],
      verified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveMatch(newRoom);
    setActiveMatchRoomCode(code);
    router.push(`/match/${code}`);
  };

  const handleCreateMatch = (e: React.FormEvent) => {
    e.preventDefault();
    launchNewTable();
  };

  const handleJoinMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    router.push(`/match/${roomCodeInput.trim().toUpperCase()}`);
  };

  const handleLaunchDemo = (system: GameSystem) => {
    const code =
      system === 'necromunda' ? 'HIVE-13' : system === 'w40k_11e' ? 'WAAAGH-42' : 'ZERG-89';
    const demo = createDemoMatchRoom(code, system);
    saveMatch(demo);
    router.push(`/match/${code}`);
  };

  const primaryCtaClasses = isNecro
    ? 'bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:brightness-110 text-[#120a05] shadow-[0_8px_28px_rgba(249,115,22,0.38)]'
    : is40k
    ? 'bg-gradient-to-r from-[#d99b26] via-[#ebb74d] to-[#c98b18] hover:brightness-110 text-[#110c07] shadow-[0_8px_28px_rgba(217,155,38,0.35)]'
    : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-cyan-500 hover:brightness-110 text-[#051018] shadow-[0_8px_28px_rgba(56,189,248,0.32)]';

  return (
    <div className="space-y-8">
      <WelcomeShowcaseModal forceOpen={showWelcome} onCloseForce={() => setShowWelcome(false)} />

      {/* =====================================================================
          HERO STAGE: FULL-BLEED AAA CINEMATIC WORLD (Immersive) OR CLEAN SIMPLE
         ===================================================================== */}
      {!isSimple ? (
        <section className="relative w-full overflow-hidden border-b border-white/10">
          {/* Edge-to-Edge Painted World Vista */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={activeGameDef.artwork.heroBackdrop}
            src={activeGameDef.artwork.heroBackdrop}
            alt={activeGameDef.name}
            className="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500"
          />
          {/* Rich Multi-Layer Obsidian Dissolve Vignette */}
          <div
            className="absolute inset-0"
            style={{
              background: isNecro
                ? 'linear-gradient(180deg, rgba(12,9,7,0.34) 0%, rgba(12,9,7,0.66) 55%, #0c0907 100%), linear-gradient(95deg, rgba(12,9,7,0.95) 0%, rgba(12,9,7,0.68) 52%, rgba(12,9,7,0.14) 100%)'
                : is40k
                ? 'linear-gradient(180deg, rgba(11,8,6,0.34) 0%, rgba(11,8,6,0.66) 55%, #0b0806 100%), linear-gradient(95deg, rgba(11,8,6,0.95) 0%, rgba(11,8,6,0.68) 52%, rgba(11,8,6,0.14) 100%)'
                : 'linear-gradient(180deg, rgba(8,12,18,0.3) 0%, rgba(8,12,18,0.64) 55%, #080c12 100%), linear-gradient(95deg, rgba(8,12,18,0.94) 0%, rgba(8,12,18,0.62) 52%, rgba(8,12,18,0.12) 100%)',
            }}
          />

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-7 pb-10 sm:pt-10 sm:pb-14 space-y-6">
            {/* Active Match Resume Pill (if game in progress) */}
            {activeMatch && (
              <div className="inline-flex flex-wrap items-center gap-3 rounded-lg bg-black/65 backdrop-blur-md border border-emerald-500/50 px-4 py-2.5 shadow-xl">
                <span className="flex items-center space-x-2 text-xs font-mono font-bold text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>LIVE TABLE · {activeMatch.roomCode}</span>
                </span>
                <span className="text-xs text-slate-200 hidden sm:inline">
                  {activeMatch.p1Name} vs {activeMatch.p2Name} (Rd {activeMatch.roundNumber})
                </span>
                <Link
                  href={`/match/${activeMatch.roomCode}`}
                  className="inline-flex items-center space-x-1.5 px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#09120d] font-mono text-[11px] font-black uppercase"
                >
                  <span>Resume</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {/* Main World Display Title & Unified Command Dock */}
            <div className="max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border font-mono text-[10px] font-bold uppercase tracking-[0.2em] ${
                    isNecro
                      ? 'border-orange-500/50 text-orange-300'
                      : is40k
                      ? 'border-[#d99b26]/50 text-[#f0c05a]'
                      : 'border-cyan-400/50 text-cyan-300'
                  }`}
                >
                  {isNecro ? (
                    <Flame className="h-3.5 w-3.5" />
                  ) : is40k ? (
                    <Shield className="h-3.5 w-3.5" />
                  ) : (
                    <Radio className="h-3.5 w-3.5" />
                  )}
                  <span>{activeGameDef.edition}</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase tracking-widest">
                  {activeGameDef.badgeText}
                </span>
              </div>

              <h1
                className={`world-display-title text-4xl sm:text-5xl lg:text-6xl uppercase text-white leading-[1.15] tracking-normal [text-shadow:0_4px_20px_rgba(0,0,0,0.88)] ${
                  is40k ? 'font-bold' : 'font-black'
                }`}
              >
                {activeGameDef.name}
              </h1>

              <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed pt-0.5 [text-shadow:0_1px_8px_rgba(0,0,0,0.85)]">
                {activeGameDef.description}
              </p>

              {/* Floating Unified Command Action Dock */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => launchNewTable()}
                  className={`inline-flex items-center space-x-2 px-6 py-3.5 rounded-md font-mono text-xs font-black uppercase tracking-widest transition-all ${primaryCtaClasses}`}
                >
                  <Swords className="h-4 w-4" />
                  <span>
                    {isSignedIn ? 'Create Match Table' : 'Create Free Account to Play'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                {/* Inline Smoked-Glass Room Join Bar */}
                <form
                  onSubmit={handleJoinMatch}
                  className="flex items-center rounded-md bg-black/60 backdrop-blur-md border border-white/20 focus-within:border-[#d99b26] overflow-hidden shadow-lg"
                >
                  <QrCode className="h-4 w-4 text-slate-400 ml-3 shrink-0" />
                  <input
                    type="text"
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value)}
                    placeholder={isNecro ? 'HIVE-13' : is40k ? 'WAAAGH-42' : 'ZERG-89'}
                    aria-label="Enter room code to join"
                    className="w-32 sm:w-36 px-2.5 py-3 bg-transparent font-mono text-xs text-white placeholder-white/45 uppercase focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!roomCodeInput.trim()}
                    className="px-4 py-3 bg-white/15 hover:bg-white/25 disabled:opacity-40 font-mono text-xs font-bold uppercase text-white transition-colors"
                  >
                    Join
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => handleLaunchDemo(selectedSystem)}
                  className="inline-flex items-center space-x-2 px-4 py-3.5 rounded-md bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 hover:border-white/40 font-mono text-xs font-bold uppercase tracking-wider text-white transition-all"
                >
                  <PlayCircle
                    className={`h-4 w-4 ${
                      isNecro ? 'text-orange-400' : is40k ? 'text-[#f0c05a]' : 'text-cyan-300'
                    }`}
                  />
                  <span>{activeGameDef.demoLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowWelcome(true)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-3.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] backdrop-blur-md border border-white/15 font-mono text-xs font-bold uppercase text-slate-200 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
                  <span>Tour</span>
                </button>
              </div>
            </div>

            {/* World Switcher Pill Strip floating cleanly at bottom of Hero */}
            {enabledGames.length > 1 && (
              <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-300/80 mr-1">
                    Select World:
                  </span>
                  {enabledGames.length <= 4 ? (
                    enabledGames.map((game) => {
                      const active = game.id === selectedSystem;
                      const gAmber = game.accent === 'amber';
                      const gOrange = game.accent === 'orange';
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => handleSelectGame(game.id)}
                          className={`inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold backdrop-blur-md border transition-all ${
                            active
                              ? gOrange
                                ? 'bg-orange-500/25 text-orange-200 border-orange-400'
                                : gAmber
                                ? 'bg-[#d99b26]/25 text-[#f7d281] border-[#d99b26]'
                                : 'bg-cyan-500/25 text-cyan-200 border-cyan-400'
                              : 'bg-black/45 text-slate-300 border-white/15 hover:bg-black/70 hover:text-white'
                          }`}
                        >
                          {game.id === 'necromunda' ? (
                            <Flame className="h-3.5 w-3.5" />
                          ) : game.id === 'w40k_11e' ? (
                            <Shield className="h-3.5 w-3.5" />
                          ) : (
                            <Radio className="h-3.5 w-3.5" />
                          )}
                          <span>{game.name}</span>
                        </button>
                      );
                    })
                  ) : (
                    <GameSystemSwitcher
                      variant="banner"
                      value={selectedSystem}
                      onChange={handleSelectGame}
                    />
                  )}
                </div>

                <span className="text-[11px] font-mono text-slate-400">
                  {isSignedIn
                    ? 'Your active game & visual mode sync automatically across devices.'
                    : 'Switch anytime from the top banner.'}
                </span>
              </div>
            )}
          </div>
        </section>
      ) : (
        /* SIMPLE MODE: Compact High-Contrast Utility Header */
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 space-y-5">
          {activeMatch && (
            <div className="tabletop-card rounded-md border-l-4 border-l-emerald-500 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400">
                  Game In Progress · {activeMatch.roomCode}
                </span>
                <h2 className="text-sm font-bold text-white">
                  {activeMatch.p1Name} ({activeMatch.p1Faction}) vs {activeMatch.p2Name} ({activeMatch.p2Faction})
                </h2>
              </div>
              <Link
                href={`/match/${activeMatch.roomCode}`}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded bg-emerald-500 text-[#101418] font-mono text-xs font-black uppercase"
              >
                <span>Return to Game</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          <div className="tabletop-card-active rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#d99b26] mb-1">
                {activeGameDef.name} · {activeGameDef.edition} · OPEN BETA (SIMPLE MODE)
              </div>
              <h1 className="text-2xl font-black text-white">Tabletop Match Companion</h1>
              <p className="text-xs text-slate-400 mt-1">{activeGameDef.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleLaunchDemo(selectedSystem)}
                className="px-4 py-2.5 rounded bg-[#202730] border border-[#3a4654] text-xs font-mono font-bold text-white"
              >
                {activeGameDef.demoLabel}
              </button>
              <button
                type="button"
                onClick={() => setShowWelcome(true)}
                className="px-3.5 py-2.5 rounded bg-[#161b22] border border-[#2b3440] text-xs font-mono text-slate-300"
              >
                Tour
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MAIN CONTENT CONTAINER
         ===================================================================== */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* ART-BACKED VISUAL EXPERIENCE TILES (Immersive Mode Only) */}
        {!isSimple && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Tile 1: Guided Battle Assistant */}
            <button
              type="button"
              onClick={() => {
                setDepthMode('guided');
                launchNewTable('guided');
              }}
              className="cinematic-tile group min-h-[12rem] rounded-xl text-left flex flex-col justify-end p-5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeGameDef.artwork.tableScene}
                alt="Guided Battle Assistant"
                className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/15" />
              <div className="relative z-10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-[10px] font-bold uppercase tracking-widest ${
                      isNecro ? 'text-orange-300' : is40k ? 'text-[#f0c05a]' : 'text-cyan-300'
                    }`}
                  >
                    Recommended · Step-by-Step
                  </span>
                  <Crosshair className="h-4 w-4 text-white/70 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <h2 className="world-display-title text-lg font-bold text-white uppercase leading-snug">
                  Guided Battle Assistant
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                  {activeGameDef.playModeSummary.guided}
                </p>
              </div>
            </button>

            {/* Tile 2: Army Forge & Saved Lists */}
            <Link
              href="/armies"
              className="cinematic-tile group min-h-[12rem] rounded-xl text-left flex flex-col justify-end p-5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeGameDef.artwork.armoryScene}
                alt="Army Forge"
                className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/60 to-black/15" />
              <div className="relative z-10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                    {isNecro ? 'Gang Roster Forge · Cloud Synced' : 'Roster Forge · Cloud Synced'}
                  </span>
                  <Layers className="h-4 w-4 text-white/70 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <h2 className="world-display-title text-lg font-bold text-white uppercase leading-snug">
                  {isNecro ? 'My Underhive Gangs' : 'My Saved Armies'}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                  {isNecro
                    ? 'Recruit 8 iconic Underhive gangs (Escher, Goliath, Van Saar, Orlock & more) with Credits & Gang Hierarchy checks.'
                    : is40k
                    ? 'Build validated lists across 8+ factions, Custom Units & BattleScribe / JSON imports.'
                    : 'Build validated Terran, Zerg & Protoss strike forces with instant 1-tap table load.'}
                </p>
              </div>
            </Link>

            {/* Tile 3: Fast Table Scorekeeper & Quick Log */}
            <div className="cinematic-tile group min-h-[12rem] rounded-xl text-left flex flex-col justify-end p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeGameDef.artwork.heroBackdrop}
                alt="Scorekeeper & Quick Log"
                className="absolute inset-0 h-full w-full object-cover object-right group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/65 to-black/25" />
              <div className="relative z-10 space-y-2.5">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Veteran &amp; Club Play
                  </span>
                  <h2 className="world-display-title text-lg font-bold text-white uppercase leading-snug">
                    Scorekeeper &amp; Quick Log
                  </h2>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => launchNewTable('scorekeeper')}
                    className="px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 font-mono text-[11px] font-bold uppercase text-white transition-colors"
                  >
                    Scorekeeper →
                  </button>
                  <Link
                    href="/quick-log"
                    className="px-3 py-1.5 rounded bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/15 font-mono text-[11px] font-bold uppercase text-slate-200 transition-colors"
                  >
                    30s Quick Log
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* INITIALIZE MATCH & TABLE SETUP PANEL */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div
            className={`lg:col-span-2 rounded-xl p-6 transition-all ${
              is40k ? 'w40k-slate' : 'sc-console'
            }`}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
              <div className="flex items-center space-x-3">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                    isNecro
                      ? 'bg-[#2b170c] border-orange-500/50 text-orange-400'
                      : is40k
                      ? 'bg-[#2a2013] border-[#d99b26]/50 text-[#f0c05a]'
                      : 'bg-[#0e2230] border-cyan-400/40 text-cyan-300'
                  }`}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="world-display-title text-base font-bold uppercase tracking-wider text-white">
                    Configure &amp; Launch Table
                  </h2>
                  <p className="text-xs text-slate-400">
                    Instant room code, 2-device anti-cheat sync, map setup guide &amp; chess clock
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleCreateMatch} className="space-y-5">
              {enabledGames.length > 1 && (
                <div>
                  <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Game System
                  </label>
                  <GameSystemSwitcher
                    variant="panel"
                    value={selectedSystem}
                    onChange={handleSelectGame}
                  />
                </div>
              )}

              {/* Play Mode Selector */}
              <div>
                <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Play Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'guided',
                      title: 'Guided Mode',
                      badge: 'Recommended',
                      desc: activeGameDef.playModeSummary.guided,
                    },
                    {
                      id: 'scorekeeper',
                      title: 'Scorekeeper',
                      badge: null,
                      desc: activeGameDef.playModeSummary.scorekeeper,
                    },
                    {
                      id: 'quick_log',
                      title: 'Quick Log',
                      badge: null,
                      desc: 'Fast post-game result entry directly into match history and club leaderboards.',
                    },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setDepthMode(mode.id as DepthMode)}
                      className={`p-3.5 rounded-lg border text-left transition-all flex flex-col justify-between ${
                        depthMode === mode.id
                          ? isNecro
                            ? 'border-orange-500 bg-orange-500/10 text-white ring-1 ring-orange-500/30'
                            : is40k
                            ? 'border-[#d99b26] bg-[#d99b26]/10 text-white ring-1 ring-[#d99b26]/30'
                            : 'border-cyan-400 bg-cyan-500/10 text-white ring-1 ring-cyan-400/30'
                          : 'border-white/10 bg-black/30 text-slate-400 hover:bg-white/[0.05] hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-xs text-white">{mode.title}</span>
                          {mode.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-600/40 text-[9px] font-mono font-bold uppercase">
                              {mode.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{mode.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact 3-Step Table Flow Strip */}
              <div className="rounded-lg bg-black/35 border border-white/10 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                <div>
                  <strong className="text-white font-mono">1. Create Table</strong>
                  <p className="text-slate-400 mt-0.5">
                    Auto-joins you to Seat 1 with a shareable Room Code &amp; QR.
                  </p>
                </div>
                <div>
                  <strong className="text-white font-mono">2. Opponent Joins</strong>
                  <p className="text-slate-400 mt-0.5">
                    Player 2 joins Seat 2 on their phone (or play single-device).
                  </p>
                </div>
                <div>
                  <strong className="text-white font-mono">3. Map &amp; Armies</strong>
                  <p className="text-slate-400 mt-0.5">
                    Pick deployment map, terrain guide &amp; saved armies inside the room.
                  </p>
                </div>
              </div>

              <div className="pt-1">
                {isSignedIn ? (
                  <button
                    type="submit"
                    className={`w-full flex items-center justify-center space-x-2 rounded-md py-3.5 text-xs font-mono font-black uppercase tracking-widest transition-all ${primaryCtaClasses}`}
                  >
                    <span>
                      {depthMode === 'quick_log'
                        ? 'Open 30-Second Quick Log'
                        : `Launch ${activeGameDef.shortName} Table (${depthMode})`}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <Link
                    href="/auth"
                    className={`w-full flex items-center justify-center space-x-2 rounded-md py-3.5 text-xs font-mono font-black uppercase tracking-widest transition-all ${primaryCtaClasses}`}
                  >
                    <span>Create Free Account to Start Match</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </form>
          </div>

          {/* Right Column: Join Room + Quick Saved Armies Shortcut */}
          <div className="space-y-5">
            <div className="tabletop-card rounded-xl p-5">
              <div className="flex items-center space-x-3 mb-4">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-md border ${
                    is40k
                      ? 'bg-[#2a2013] border-[#d99b26]/40 text-[#f0c05a]'
                      : 'bg-[#0e2230] border-cyan-400/40 text-cyan-300'
                  }`}
                >
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Join Live Match</h3>
                  <p className="text-xs text-slate-400">Connect on a second phone or tablet</p>
                </div>
              </div>

              <form onSubmit={handleJoinMatch} className="space-y-3">
                <input
                  type="text"
                  placeholder={
                    isNecro
                      ? 'e.g. HIVE-13 or ESCHER-44'
                      : is40k
                      ? 'e.g. WAAAGH-42 or NECRON-17'
                      : 'e.g. ZERG-89 or RAYNOR-42'
                  }
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  className="w-full rounded-md border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 uppercase font-mono focus:border-[#d99b26] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!roomCodeInput.trim()}
                  className="w-full py-2.5 rounded-md bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white text-xs font-mono font-bold uppercase border border-white/15 transition-colors"
                >
                  Connect to Room
                </button>
              </form>
            </div>

            <div className="tabletop-card rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Army Forge &amp; Quick Log</h3>
                <span className="font-mono text-[10px] text-slate-400 uppercase">
                  {activeGameDef.shortName}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Pre-build validated rosters before game night, or log an offline tabletop match straight into Club Elo rankings.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/armies"
                  className="flex items-center justify-center space-x-1.5 py-2.5 rounded-md bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-mono font-bold uppercase border border-white/15 transition-colors"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Armies</span>
                </Link>
                <Link
                  href="/quick-log"
                  className="flex items-center justify-center space-x-1.5 py-2.5 rounded-md bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-mono font-bold uppercase border border-white/10 transition-colors"
                >
                  <span>Quick Log</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* RECENT MATCHES */}
        <section className="tabletop-card rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-white/10">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-[#d99b26]" />
              <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200">
                Recent Matches
              </h2>
            </div>
            <div className="flex items-center rounded-md bg-black/45 border border-white/10 p-0.5 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setRecentFilter('all')}
                className={`px-2.5 py-1 rounded font-bold ${
                  recentFilter === 'all' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All ({recentMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setRecentFilter('active_game')}
                className={`px-2.5 py-1 rounded font-bold ${
                  recentFilter === 'active_game'
                    ? 'bg-white/15 text-[#f0c05a]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {activeGameDef.shortName}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredRecentMatches.map((m) => (
              <Link
                key={m.roomCode}
                href={`/match/${m.roomCode}`}
                className="p-4 rounded-lg border border-white/10 bg-black/35 hover:border-[#d99b26]/70 hover:bg-black/50 transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-bold text-amber-400 bg-black/60 px-2 py-0.5 rounded border border-white/10">
                    {m.roomCode}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                      m.gameSystem === 'necromunda'
                        ? 'bg-orange-950/80 text-orange-300 border border-orange-700/60'
                        : m.gameSystem === 'w40k_11e'
                        ? 'bg-amber-950/80 text-amber-300 border border-amber-700/60'
                        : 'bg-cyan-950/80 text-cyan-300 border border-cyan-700/60'
                    }`}
                  >
                    {m.gameSystem === 'necromunda'
                      ? 'Necromunda'
                      : m.gameSystem === 'w40k_11e'
                      ? '40k 11th'
                      : 'SC: TMG'}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{m.p1Name}</span>
                    <span className="text-slate-400 text-[11px]">{m.p1Faction}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{m.p2Name}</span>
                    <span className="text-slate-400 text-[11px]">{m.p2Faction}</span>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    Round {m.roundNumber} of {m.maxRounds}
                  </span>
                  <span className="text-[#f0c05a] group-hover:translate-x-1 transition-transform flex items-center space-x-1 font-semibold">
                    <span>Resume</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
