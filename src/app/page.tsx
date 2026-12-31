'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Shield,
  Radio,
  Swords,
  Trophy,
  Users,
  Sparkles,
  ArrowRight,
  PlusCircle,
  QrCode,
  Clock,
  CheckCircle2,
  Zap,
  PlayCircle,
  Layers,
} from 'lucide-react';
import { GameSystem, DepthMode, MatchRoom, SavedArmy, StarCraftUnit } from '@/lib/types';
import {
  generateRandomRoomCode,
  saveMatch,
  getSavedMatches,
  getActiveMatch,
  setActiveMatchRoomCode,
  getCurrentUser,
  getSavedArmies,
  getSiteSettings,
} from '@/lib/storage';
import {
  SAMPLE_W40K_ARMIES,
  SAMPLE_STARCRAFT_ARMIES,
  createDemoMatchRoom,
} from '@/lib/seedData';
import { createInitialW40kState } from '@/lib/w40kEngine';
import { createInitialStarCraftState } from '@/lib/starcraftEngine';
import {
  GAME_CHANGED_EVENT,
  applyGameTheme,
  getActiveGameSystem,
  getEnabledGameSystems,
  getGameSystemDef,
  setActiveGameSystem,
} from '@/lib/gameSystems';
import { WelcomeShowcaseModal } from '@/components/WelcomeShowcaseModal';
import { GameSystemSwitcher } from '@/components/GameSystemSwitcher';

export default function HomePage() {
  const router = useRouter();
  const [selectedSystem, setSelectedSystem] = useState<GameSystem>('starcraft_tmg');
  const [enabledGames, setEnabledGames] = useState(() => getEnabledGameSystems(getSiteSettings()));
  const [recentFilter, setRecentFilter] = useState<'active_game' | 'all'>('all');
  const [depthMode, setDepthMode] = useState<DepthMode>('guided');
  const [p1Name, setP1Name] = useState('Player 1');
  const [p2Name, setP2Name] = useState('Player 2');
  const [p1Faction, setP1Faction] = useState('Terran');
  const [p2Faction, setP2Faction] = useState('Zerg');
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);
  const [p1SavedArmyId, setP1SavedArmyId] = useState<string>('');
  const [showWelcome, setShowWelcome] = useState(false);
  const [p2SavedArmyId, setP2SavedArmyId] = useState<string>('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [recentMatches, setRecentMatches] = useState<MatchRoom[]>([]);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false);

  // Dynamically switch global palette & theme based on selected game system
  useEffect(() => {
    applyGameTheme(selectedSystem);
  }, [selectedSystem]);

  useEffect(() => {
    const syncWorkspace = () => {
      const settings = getSiteSettings();
      const activeSys = getActiveGameSystem(settings);
      setEnabledGames(getEnabledGameSystems(settings));
      setSelectedSystem(activeSys);

      const saved = getSavedMatches();
      setRecentMatches(
        Object.values(saved).sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
      );
      setActiveMatch(getActiveMatch());
      const user = getCurrentUser();
      setIsSignedIn(Boolean(user));
      if (user?.displayName) {
        setP1Name(user.displayName);
      }
      setSavedArmies(getSavedArmies(activeSys));
    };

    syncWorkspace();
    window.addEventListener(GAME_CHANGED_EVENT, syncWorkspace);
    window.addEventListener('tabletop-settings-changed', syncWorkspace);
    return () => {
      window.removeEventListener(GAME_CHANGED_EVENT, syncWorkspace);
      window.removeEventListener('tabletop-settings-changed', syncWorkspace);
    };
  }, []);

  const handleSelectGame = (sys: GameSystem) => {
    setSelectedSystem(sys);
    setActiveGameSystem(sys, { syncCloud: true, markPicked: true });
  };

  const activeGameDef = getGameSystemDef(selectedSystem);
  const isAmberTheme = activeGameDef.accent === 'amber';
  const filteredRecentMatches =
    recentFilter === 'all'
      ? recentMatches
      : recentMatches.filter((m) => m.gameSystem === selectedSystem);

  // Create and launch new match (requires free account)
  const handleCreateMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!getCurrentUser()) {
      router.push('/auth');
      return;
    }
    if (depthMode === 'quick_log') {
      router.push('/quick-log');
      return;
    }
    const code = generateRandomRoomCode(selectedSystem);

    const is40k = selectedSystem === 'w40k_11e';

    const p1Custom = savedArmies.find((a) => a.id === p1SavedArmyId);
    const p2Custom = savedArmies.find((a) => a.id === p2SavedArmyId);

    const p1ScArmy = SAMPLE_STARCRAFT_ARMIES.find((a) => a.faction === p1Faction) || SAMPLE_STARCRAFT_ARMIES[0];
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
      depthMode === 'guided' ? [] : cloneUnits(SAMPLE_STARCRAFT_ARMIES[0].units, 'p1');

    const initialP2Units: StarCraftUnit[] =
      depthMode === 'guided' ? [] : cloneUnits(SAMPLE_STARCRAFT_ARMIES[2].units, 'p2');

    const newRoom: MatchRoom = {
      id: `match_${Date.now()}`,
      roomCode: code,
      gameSystem: selectedSystem,
      status: 'in_progress',
      p1UserId: currentUser?.id,
      depthModeP1: depthMode,
      depthModeP2: depthMode,
      p1Name: hostName,
      p2Name: 'Waiting for Opponent...',
      p1Faction: is40k ? 'Adeptus Astartes' : 'Terran',
      p2Faction: is40k ? 'Necrons' : 'Zerg',
      elapsedSeconds: 0,
      timerRunning: true,
      p1TimerSeconds: 3600,
      p2TimerSeconds: 3600,
      timerActive: false,
      currentTurnTimerActivePlayer: 1,
      roundNumber: 1,
      maxRounds: 5,
      w40kState: is40k
        ? createInitialW40kState(
            depthMode === 'guided' ? [] : SAMPLE_W40K_ARMIES[0].units,
            depthMode === 'guided' ? [] : SAMPLE_W40K_ARMIES[1].units,
            2000,
            depthMode !== 'guided'
          )
        : undefined,
      starcraftState: !is40k
        ? createInitialStarCraftState(
            initialP1Units,
            initialP2Units,
            1000,
            depthMode !== 'guided'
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

  // Join match by code
  const handleJoinMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    router.push(`/match/${roomCodeInput.trim().toUpperCase()}`);
  };

  // Instant Demo launcher
  const handleLaunchDemo = (system: GameSystem) => {
    const code = system === 'w40k_11e' ? 'WAAAGH-42' : 'ZERG-89';
    const demo = createDemoMatchRoom(code, system);
    saveMatch(demo);
    router.push(`/match/${code}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-8">
      <WelcomeShowcaseModal forceOpen={showWelcome} onCloseForce={() => setShowWelcome(false)} />
      {/* Return to Active Game Banner */}
      {activeMatch && (
        <div className="tabletop-card rounded-md border-l-4 border-l-emerald-500 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-emerald-950/70 border border-emerald-600/50 text-emerald-400 shrink-0">
              <PlayCircle className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400">
                  Game In Progress
                </span>
                <span className="font-mono text-xs font-black text-amber-300 bg-[#101418] px-2 py-0.5 rounded-sm border border-[#2c3743]">
                  {activeMatch.roomCode}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">
                {activeMatch.p1Name} ({activeMatch.p1Faction}) vs {activeMatch.p2Name} ({activeMatch.p2Faction})
              </h2>
              <p className="text-xs text-slate-400">
                {activeMatch.gameSystem === 'w40k_11e' ? 'Warhammer 40,000' : 'StarCraft: TMG'} • Round{' '}
                {activeMatch.roundNumber} of {activeMatch.maxRounds}
              </p>
            </div>
          </div>

          <Link
            href={`/match/${activeMatch.roomCode}`}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-emerald-700 transition-colors"
          >
            <span>Return to Game</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Grounded Tabletop Header Banner (Adapts to Active Game System + Quick Switch) */}
      <div className="tabletop-card-active rounded-md p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <div
                className={`inline-flex items-center gap-2 rounded-sm px-2.5 py-1 text-[11px] font-mono font-bold uppercase tracking-widest border bg-[#12171d] ${
                  isAmberTheme
                    ? 'border-[#d99b26]/60 text-[#f0be59]'
                    : 'border-cyan-500/50 text-[#6ec2e6]'
                }`}
              >
                {selectedSystem === 'w40k_11e' ? (
                  <Shield className="h-3.5 w-3.5 text-[#d99b26]" />
                ) : (
                  <Radio className="h-3.5 w-3.5 text-cyan-400" />
                )}
                <span>{activeGameDef.name}</span>
                <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] text-[9px] font-black tracking-widest">
                  {activeGameDef.badgeText}
                </span>
              </div>

              <span className="text-[11px] font-mono text-slate-400">
                {activeGameDef.edition}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#eceae4] leading-tight">
              Your {activeGameDef.name} Match Companion
            </h1>

            <p className="mt-2 text-xs sm:text-sm text-[#9aa3ae] leading-relaxed">
              {activeGameDef.description}
            </p>
          </div>

          {/* Quick Demo Launch (Tailored to Active Game System) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowWelcome(true)}
              className="flex items-center space-x-1.5 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[#d99b26] border border-[#d99b26]/50 px-3.5 py-2.5 text-xs font-mono font-bold uppercase tracking-wider transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Site Tour</span>
            </button>

            <button
              onClick={() => handleLaunchDemo(selectedSystem)}
              className={`flex items-center space-x-2 rounded-sm px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider border transition-colors ${
                isAmberTheme
                  ? 'bg-[#2a2013] hover:bg-[#382a19] text-[#f0be59] border-[#d99b26]/60'
                  : 'bg-[#122533] hover:bg-[#193345] text-[#eceae4] border-cyan-500/50'
              }`}
            >
              <PlayCircle
                className={`h-4 w-4 ${isAmberTheme ? 'text-[#d99b26]' : 'text-cyan-400'}`}
              />
              <span>{activeGameDef.demoLabel}</span>
            </button>
          </div>
        </div>

        {/* Fast Game Mode Strip (Scalable: pills up to 4 games, compact switcher for 5+) */}
        {enabledGames.length > 1 && (
          <div className="pt-3.5 border-t border-[#28313d] flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400 mr-1">
                Active Game:
              </span>
              {enabledGames.length <= 4 ? (
                enabledGames.map((game) => {
                  const isActive = game.id === selectedSystem;
                  const gameAmber = game.accent === 'amber';
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => handleSelectGame(game.id)}
                      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-sm text-xs font-mono font-bold border transition-all ${
                        isActive
                          ? gameAmber
                            ? 'bg-[#2a2117] text-[#f0be59] border-[#d99b26] shadow-sm'
                            : 'bg-[#122533] text-[#6ec2e6] border-cyan-400 shadow-sm'
                          : 'bg-[#14181e] text-slate-400 border-[#2b3440] hover:text-white hover:border-[#3c4857]'
                      }`}
                    >
                      {game.id === 'w40k_11e' ? (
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
            <span className="text-[11px] font-mono text-slate-500">
              {isSignedIn
                ? 'Synced to your account — your last game loads automatically on login.'
                : 'Switch anytime from the top banner.'}
            </span>
          </div>
        )}
      </div>

      {/* Main Operations Grid: Match Creation & Join */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Match Panel */}
        <div
          className={`lg:col-span-2 rounded-md p-6 transition-all duration-300 ${
            selectedSystem === 'starcraft_tmg' ? 'sc-console' : 'w40k-slate'
          }`}
        >
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-5">
            <div className="flex items-center space-x-3">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-sm border ${
                  selectedSystem === 'starcraft_tmg'
                    ? 'bg-[#0b2330] border-cyan-500/40 text-cyan-400'
                    : 'bg-[#24180c] border-amber-600/50 text-amber-400'
                }`}
              >
                <Swords className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-mono font-black uppercase tracking-wider text-[var(--text-primary)]">
                  Initialize New Tabletop Operation
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Instant room code, QR multi-device sync, and persistent match timer
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleCreateMatch} className="space-y-5">
            {/* 1. Compact Synced Game System Selector (Scales cleanly to 10+ games) */}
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

            {/* 2. Three UX Depth Modes */}
            <div>
              <label className="block text-xs font-mono font-bold uppercase tracking-wider text-slate-300 mb-2">
                Play Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'guided',
                    title: 'Guided Mode',
                    badge: 'Recommended for new players',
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
                    desc: 'Fast post-game result form directly into match history and club leaderboards.',
                  },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setDepthMode(mode.id as DepthMode)}
                    className={`p-3.5 rounded-sm border text-left transition-all flex flex-col justify-between ${
                      depthMode === mode.id
                        ? 'border-[#d99b26] bg-[#202730] text-white shadow-sm ring-1 ring-[#d99b26]/40'
                        : 'border-[#2b3440] bg-[#14181e] text-slate-400 hover:bg-[#1c222a] hover:border-[#3c4857]'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs block text-white">{mode.title}</span>
                      {mode.badge && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-sm bg-emerald-950/80 text-emerald-300 border border-emerald-600/50 text-[9px] font-mono font-bold uppercase tracking-wide">
                          {mode.badge}
                        </span>
                      )}
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{mode.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Streamlined Table Setup Flow Note */}
            <div className="rounded-sm bg-[#12171e] border border-[#2b3440] p-4 space-y-2.5 text-xs text-slate-300">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26]">
                  Fast Table Setup (No Pre-Form Required)
                </span>
                <Link href="/armies" className="font-mono text-[10px] text-slate-400 hover:text-[#d99b26] underline">
                  Manage Saved Armies →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-sm bg-[#171d26] border border-[#28313d]">
                  <strong className="text-white block">1. Create Table</strong>
                  <span className="text-slate-400">
                    Your account joins Seat 1 automatically with a shareable Room Code.
                  </span>
                </div>
                <div className="p-2.5 rounded-sm bg-[#171d26] border border-[#28313d]">
                  <strong className="text-white block">2. Opponent Joins</strong>
                  <span className="text-slate-400">
                    Player 2 joins Seat 2 on their phone (or play single-device). Host can remove wrong joins.
                  </span>
                </div>
                <div className="p-2.5 rounded-sm bg-[#171d26] border border-[#28313d]">
                  <strong className="text-white block">3. Map &amp; Armies</strong>
                  <span className="text-slate-400">
                    Choose map, terrain guide, factions, and load saved armies inside the table.
                  </span>
                </div>
              </div>
            </div>

            {/* Submit */}
            <div className="pt-1">
              {isSignedIn ? (
                <button
                  type="submit"
                  className="w-full flex items-center justify-center space-x-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] py-3 text-xs font-mono font-black uppercase tracking-widest text-[#101418] border-b-2 border-[#9e6f14] transition-colors"
                >
                  <span>Create Table &amp; Get Room Code</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  href="/auth"
                  className="w-full flex items-center justify-center space-x-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] py-3 text-xs font-mono font-black uppercase tracking-widest text-[#101418] border-b-2 border-[#9e6f14] transition-colors"
                >
                  <span>Create Free Account to Start Match</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </form>
        </div>

        {/* Join Match by Room Code & Quick Log Shortcut */}
        <div className="space-y-5">
          {/* Join Panel */}
          <div className="tabletop-card rounded-md p-5">
            <div className="flex items-center space-x-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-[#202730] border border-[#3a4654] text-[#3b9ec4]">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Join Live Match</h3>
                <p className="text-xs text-slate-400">Enter opponent&apos;s Room Code</p>
              </div>
            </div>

            <form onSubmit={handleJoinMatch} className="space-y-3">
              <div>
                <input
                  type="text"
                  placeholder="e.g. ZERG-89 or RAYNOR-42"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  className="w-full rounded-sm border border-[#2c3743] bg-[#101418] px-3.5 py-2.5 text-xs text-white placeholder-slate-500 uppercase font-mono focus:border-[#d99b26] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!roomCodeInput.trim()}
                className="w-full py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] disabled:opacity-40 text-[#eceae4] text-xs font-mono font-bold uppercase border border-[#3a4654] transition-colors"
              >
                Connect to Room
              </button>
            </form>
          </div>

          {/* Quick Post-Game Logger Card */}
          <div className="tabletop-card rounded-md p-5">
            <h3 className="text-sm font-bold text-white mb-1">Fast Post-Game Log</h3>
            <p className="text-xs text-slate-400 mb-4">
              Finished a game on the table? Record final VP and Match Points in under 30 seconds.
            </p>
            <Link
              href="/quick-log"
              className="flex items-center justify-center space-x-2 w-full py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 text-xs font-mono font-bold uppercase border border-[#3a4654] transition-colors"
            >
              <span>Open Quick Log</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Matches & Active Sessions */}
      <div className="tabletop-card rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-[#2b3440]">
          <div className="flex items-center space-x-2">
            <Clock className="h-4 w-4 text-[#d99b26]" />
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200">
              Recent Matches
            </h2>
          </div>
          <div className="flex items-center space-x-2">
            <div className="flex items-center rounded-sm bg-[#101418] border border-[#2b3440] p-0.5 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setRecentFilter('all')}
                className={`px-2 py-0.5 rounded-sm font-bold ${
                  recentFilter === 'all' ? 'bg-[#202730] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All ({recentMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setRecentFilter('active_game')}
                className={`px-2 py-0.5 rounded-sm font-bold ${
                  recentFilter === 'active_game'
                    ? 'bg-[#202730] text-[#d99b26]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {activeGameDef.shortName}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredRecentMatches.map((m) => (
            <Link
              key={m.roomCode}
              href={`/match/${m.roomCode}`}
              className="p-4 rounded-sm border border-[#2b3440] bg-[#14181e] hover:border-[#d99b26] transition-colors group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-xs font-bold text-amber-400 bg-tactical-950 px-2 py-0.5 rounded border border-tactical-800">
                  {m.roomCode}
                </span>
                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                    m.gameSystem === 'w40k_11e'
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                  }`}
                >
                  {m.gameSystem === 'w40k_11e' ? '40k 11th' : 'SC: TMG'}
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

              <div className="mt-3 pt-2 border-t border-tactical-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>Round {m.roundNumber} of {m.maxRounds}</span>
                <span className="text-amber-400 group-hover:translate-x-1 transition-transform flex items-center space-x-1">
                  <span>Resume</span>
                  <ArrowRight className="h-3 w-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
