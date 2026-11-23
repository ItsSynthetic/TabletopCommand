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
} from '@/lib/storage';
import {
  SAMPLE_W40K_ARMIES,
  SAMPLE_STARCRAFT_ARMIES,
  createDemoMatchRoom,
} from '@/lib/seedData';
import { createInitialW40kState } from '@/lib/w40kEngine';
import { createInitialStarCraftState } from '@/lib/starcraftEngine';
import { ENABLE_W40K_MODE } from '@/lib/constants';

export default function HomePage() {
  const router = useRouter();
  const [selectedSystem, setSelectedSystem] = useState<GameSystem>('starcraft_tmg');
  const [depthMode, setDepthMode] = useState<DepthMode>('guided');
  const [p1Name, setP1Name] = useState('Player 1');
  const [p2Name, setP2Name] = useState('Player 2');
  const [p1Faction, setP1Faction] = useState('Terran');
  const [p2Faction, setP2Faction] = useState('Zerg');
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);
  const [p1SavedArmyId, setP1SavedArmyId] = useState<string>('');
  const [p2SavedArmyId, setP2SavedArmyId] = useState<string>('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [recentMatches, setRecentMatches] = useState<MatchRoom[]>([]);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);

  // Dynamically switch global palette & theme based on selected game system
  useEffect(() => {
    document.documentElement.dataset.gameTheme =
      selectedSystem === 'starcraft_tmg' ? 'starcraft' : 'w40k';
  }, [selectedSystem]);

  useEffect(() => {
    const saved = getSavedMatches();
    setRecentMatches(
      Object.values(saved).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
    );
    setActiveMatch(getActiveMatch());
    const user = getCurrentUser();
    if (user?.displayName) {
      setP1Name(user.displayName);
    }
    setSavedArmies(getSavedArmies('starcraft_tmg'));
  }, []);

  // Create and launch new match
  const handleCreateMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (depthMode === 'quick_log') {
      router.push('/quick-log');
      return;
    }
    const code = generateRandomRoomCode(selectedSystem);

    const is40k = selectedSystem === 'w40k_11e';

    const p1Custom = savedArmies.find((a) => a.id === p1SavedArmyId);
    const p2Custom = savedArmies.find((a) => a.id === p2SavedArmyId);

    const p1ScArmy = SAMPLE_STARCRAFT_ARMIES.find((a) => a.faction === p1Faction) || SAMPLE_STARCRAFT_ARMIES[0];
    const p2ScArmy = SAMPLE_STARCRAFT_ARMIES.find((a) => a.faction === p2Faction) || SAMPLE_STARCRAFT_ARMIES[2];

    const cloneUnits = (units: StarCraftUnit[], prefix: string): StarCraftUnit[] =>
      units.map((u, idx) => ({
        ...u,
        id: `${prefix}_${Date.now()}_${idx}`,
        isActivatedThisRound: false,
        modelCount: u.initialModelCount,
        currentHealthOnActiveModel: u.healthPerModel,
        currentShieldsOnActiveModel: u.shieldsPerModel,
      }));

    const initialP1Units: StarCraftUnit[] = p1Custom?.scUnits
      ? cloneUnits(p1Custom.scUnits, 'p1')
      : depthMode === 'guided'
      ? []
      : cloneUnits(p1ScArmy.units, 'p1');

    const initialP2Units: StarCraftUnit[] = p2Custom?.scUnits
      ? cloneUnits(p2Custom.scUnits, 'p2')
      : depthMode === 'guided'
      ? []
      : cloneUnits(p2ScArmy.units, 'p2');

    const newRoom: MatchRoom = {
      id: `match_${Date.now()}`,
      roomCode: code,
      gameSystem: selectedSystem,
      status: 'in_progress',
      depthModeP1: depthMode,
      depthModeP2: depthMode,
      p1Name: p1Name.trim() || 'Player 1',
      p2Name: p2Name.trim() || 'Player 2',
      p1Faction: is40k ? 'Adeptus Astartes' : p1Custom ? p1Custom.faction : p1ScArmy.faction,
      p2Faction: is40k ? 'Necrons' : p2Custom ? p2Custom.faction : p2ScArmy.faction,
      elapsedSeconds: 0,
      timerRunning: true,
      p1TimerSeconds: 3600,
      p2TimerSeconds: 3600,
      timerActive: false,
      currentTurnTimerActivePlayer: 1,
      roundNumber: 1,
      maxRounds: 5,
      w40kState: is40k
        ? createInitialW40kState(SAMPLE_W40K_ARMIES[0].units, SAMPLE_W40K_ARMIES[1].units)
        : undefined,
      starcraftState: !is40k
        ? createInitialStarCraftState(
            initialP1Units,
            initialP2Units,
            Math.max(p1Custom?.cap || 1000, p2Custom?.cap || 1000),
            depthMode !== 'guided'
          )
        : undefined,
      logs: [
        {
          id: `log_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          round: 1,
          player: 1,
          title: 'Match Initialized',
          description: `Room ${code} created for ${is40k ? 'Warhammer 40k 11th Ed' : 'StarCraft: TMG'}.`,
          category: 'phase',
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
      {/* Return to Active Game Banner */}
      {activeMatch && (
        <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/60 via-tactical-900 to-tactical-950 p-4 sm:p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 shrink-0">
              <PlayCircle className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400">
                  Active Game In Progress
                </span>
                <span className="font-mono text-xs font-black text-amber-400 bg-tactical-950 px-2 py-0.5 rounded border border-tactical-800">
                  {activeMatch.roomCode}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white mt-0.5">
                {activeMatch.p1Name} ({activeMatch.p1Faction}) vs {activeMatch.p2Name} ({activeMatch.p2Faction})
              </h2>
              <p className="text-xs text-slate-400">
                {activeMatch.gameSystem === 'w40k_11e' ? 'Warhammer 40k (11th Ed)' : 'StarCraft: TMG'} • Round {activeMatch.roundNumber} of {activeMatch.maxRounds}
              </p>
            </div>
          </div>

          <Link
            href={`/match/${activeMatch.roomCode}`}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-tactical-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition-all"
          >
            <span>RETURN TO GAME</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Game-Adaptive Operations Briefing Header */}
      <div
        className={`relative overflow-hidden rounded-md p-6 sm:p-8 transition-all duration-300 ${
          selectedSystem === 'starcraft_tmg'
            ? 'sc-console border-t-2 border-t-cyan-400'
            : 'w40k-slate border-t-2 border-t-amber-500'
        }`}
      >
        <div className="relative z-10 max-w-3xl">
          <div
            className={`inline-flex items-center space-x-2 rounded-sm px-2.5 py-1 text-[11px] font-mono font-bold uppercase tracking-widest mb-3 border ${
              selectedSystem === 'starcraft_tmg'
                ? 'border-cyan-500/40 bg-[#0b2330] text-[#38f288]'
                : 'border-amber-600/50 bg-[#24180c] text-amber-300'
            }`}
          >
            {selectedSystem === 'starcraft_tmg' ? (
              <>
                <Radio className="h-3.5 w-3.5 text-cyan-400" />
                <span>KOPRULU SECTOR COMMAND TERMINAL // STARCRAFT: TMG</span>
              </>
            ) : (
              <>
                <Shield className="h-3.5 w-3.5 text-amber-400" />
                <span>IMPERIAL STRATEGIUM COGITATOR // WARHAMMER 40,000 (11TH)</span>
              </>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-[var(--text-primary)] leading-tight uppercase font-mono">
            {selectedSystem === 'starcraft_tmg'
              ? 'Deploy Forces. Control the Sector.'
              : 'In the Grim Darkness of the 41st Millennium.'}
          </h1>

          <p className="mt-2.5 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed max-w-2xl">
            {selectedSystem === 'starcraft_tmg'
              ? 'Step-by-step guided tabletop play for StarCraft: TMG — alternating activations, 3-pool D6 combat walkthroughs, dynamic Supply tracking, Lost Temple map setup, and saved custom armies.'
              : 'Structured IGOUGO turn engine for Warhammer 40,000 (11th Edition) — Command CP, Battle-shock tests, Fights First sequencing, secondary decks, and grounded rules adjudication.'}
          </p>

          {/* Quick Demo Launch Pills */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              onClick={() => handleLaunchDemo('starcraft_tmg')}
              className="flex items-center space-x-2 rounded-sm bg-[#0c2633] hover:bg-[#12384b] text-cyan-300 border border-cyan-500/50 px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider transition-all"
            >
              <Radio className="h-3.5 w-3.5 text-[#38f288]" />
              <span>Demo: StarCraft (ZERG-89)</span>
            </button>

            {ENABLE_W40K_MODE && (
              <button
                onClick={() => handleLaunchDemo('w40k_11e')}
                className="flex items-center space-x-2 rounded-sm bg-[#24180c] hover:bg-[#332211] text-amber-300 border border-amber-600/50 px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider transition-all"
              >
                <Shield className="h-3.5 w-3.5 text-amber-400" />
                <span>Demo: 40k 11th (WAAAGH-42)</span>
              </button>
            )}
          </div>
        </div>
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
            {/* 1. Game System Selection (40k hidden during SC:TMG Beta) */}
            {ENABLE_W40K_MODE && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Select Game System
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedSystem('w40k_11e')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    selectedSystem === 'w40k_11e'
                      ? 'border-amber-500 bg-amber-950/20 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500'
                      : 'border-tactical-800 bg-tactical-900/60 text-slate-400 hover:border-tactical-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm text-white">Warhammer 40,000</span>
                    <Shield className="h-4 w-4 text-amber-400" />
                  </div>
                  <span className="text-[11px] text-amber-400 font-semibold block">11th Edition (IGOUGO)</span>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Command CP, Battle-shock, Movement, Shooting, Charge, and Fights First combat steps.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedSystem('starcraft_tmg')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    selectedSystem === 'starcraft_tmg'
                      ? 'border-cyan-500 bg-cyan-950/20 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500'
                      : 'border-tactical-800 bg-tactical-900/60 text-slate-400 hover:border-tactical-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm text-white">StarCraft: TMG</span>
                    <Radio className="h-4 w-4 text-cyan-400" />
                  </div>
                  <span className="text-[11px] text-cyan-400 font-semibold block">Alternating Activations</span>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Dynamic Supply casualties, Strategic Passing, 3&quot; Objective Control, and Tactical Cards.
                  </p>
                </button>
              </div>
            </div>
            )}

            {/* 2. Three UX Depth Modes */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Interface Depth Mode
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'guided',
                    title: 'Guided Mode',
                    desc: 'Step-by-step turn checklists, triggered abilities, unit wound/supply tracking.',
                  },
                  {
                    id: 'scorekeeper',
                    title: 'Scorekeeper',
                    desc: 'Fast table play: rapid VP matrix, CP/Gas tallies, timers, compact layout.',
                  },
                  {
                    id: 'quick_log',
                    title: 'Quick Log',
                    desc: 'Fast post-game entry form into match history and club leaderboards.',
                  },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setDepthMode(mode.id as DepthMode)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      depthMode === mode.id
                        ? 'border-amber-500 bg-tactical-900 text-white shadow-sm'
                        : 'border-tactical-800 bg-tactical-950 text-slate-400 hover:bg-tactical-900'
                    }`}
                  >
                    <span className="font-bold text-xs block text-slate-200">{mode.title}</span>
                    <p className="text-[10px] text-slate-400 mt-1 leading-snug">{mode.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Player Names and Factions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-2xl bg-tactical-900 border border-tactical-800 space-y-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Player 1 Name</label>
                  <input
                    type="text"
                    value={p1Name}
                    onChange={(e) => setP1Name(e.target.value)}
                    className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3.5 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
                {selectedSystem === 'starcraft_tmg' ? (
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Player 1 Faction</label>
                      <select
                        value={p1Faction}
                        onChange={(e) => {
                          setP1Faction(e.target.value);
                          setP1SavedArmyId('');
                        }}
                        className="w-full rounded-sm border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none font-semibold"
                      >
                        <option value="Protoss">Protoss (Shields & Psionics)</option>
                        <option value="Terran">Terran (Range & Ballistics)</option>
                        <option value="Zerg">Zerg (Swarm & Regeneration)</option>
                      </select>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="flex items-center space-x-1 text-[11px] font-medium text-cyan-300">
                          <Layers className="h-3 w-3" />
                          <span>Saved Army Build (Optional)</span>
                        </label>
                        <Link href="/armies" className="text-[10px] text-slate-400 hover:text-cyan-300 underline">
                          Manage Builds
                        </Link>
                      </div>
                      <select
                        value={p1SavedArmyId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setP1SavedArmyId(id);
                          const chosen = savedArmies.find((a) => a.id === id);
                          if (chosen) setP1Faction(chosen.faction);
                        }}
                        className="w-full rounded-sm border border-cyan-500/30 bg-[#07151f] px-3 py-2 text-xs text-cyan-200 focus:border-cyan-400 focus:outline-none"
                      >
                        <option value="">Manual Setup in Pre-Game Wizard</option>
                        {savedArmies.map((army) => {
                          const totalM = (army.scUnits || []).reduce((sum, u) => sum + u.mineralCost, 0);
                          return (
                            <option key={army.id} value={army.id}>
                              {army.name} — {army.faction} ({totalM}/{army.cap}M • {(army.scUnits || []).length} squads)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Player 1 Faction</label>
                    <span className="text-xs font-bold text-amber-400 block pt-1">Adeptus Astartes (Space Marines)</span>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-2xl bg-tactical-900 border border-tactical-800 space-y-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Player 2 Name</label>
                  <input
                    type="text"
                    value={p2Name}
                    onChange={(e) => setP2Name(e.target.value)}
                    className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3.5 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
                {selectedSystem === 'starcraft_tmg' ? (
                  <div className="space-y-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Player 2 Faction</label>
                      <select
                        value={p2Faction}
                        onChange={(e) => {
                          setP2Faction(e.target.value);
                          setP2SavedArmyId('');
                        }}
                        className="w-full rounded-sm border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-purple-500 focus:outline-none font-semibold"
                      >
                        <option value="Zerg">Zerg (Swarm & Regeneration)</option>
                        <option value="Protoss">Protoss (Shields & Psionics)</option>
                        <option value="Terran">Terran (Range & Ballistics)</option>
                      </select>
                    </div>
                    <div>
                      <label className="flex items-center space-x-1 text-[11px] font-medium text-purple-300 mb-1">
                        <Layers className="h-3 w-3" />
                        <span>Saved Army Build (Optional)</span>
                      </label>
                      <select
                        value={p2SavedArmyId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setP2SavedArmyId(id);
                          const chosen = savedArmies.find((a) => a.id === id);
                          if (chosen) setP2Faction(chosen.faction);
                        }}
                        className="w-full rounded-sm border border-purple-500/30 bg-[#120b1f] px-3 py-2 text-xs text-purple-200 focus:border-purple-400 focus:outline-none"
                      >
                        <option value="">Manual Setup in Pre-Game Wizard</option>
                        {savedArmies.map((army) => {
                          const totalM = (army.scUnits || []).reduce((sum, u) => sum + u.mineralCost, 0);
                          return (
                            <option key={army.id} value={army.id}>
                              {army.name} — {army.faction} ({totalM}/{army.cap}M • {(army.scUnits || []).length} squads)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Player 2 Faction</label>
                    <span className="text-xs font-bold text-cyan-400 block pt-1">Necrons (Dynastic Legion)</span>
                  </div>
                )}
              </div>
            </div>

            {depthMode === 'guided' && (
              <div className="rounded-2xl bg-cyan-950/20 border border-cyan-500/30 p-3 text-xs text-cyan-300 flex items-center space-x-2">
                <Sparkles className="h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  <strong>Guided Mode:</strong> You will step through army definition, mission objectives, priority roll-off, and phased squad instructions.
                </span>
              </div>
            )}

            {/* Submit */}
            <div className="pt-2">
              <button
                type="submit"
                className="w-full flex items-center justify-center space-x-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 py-3 text-xs font-bold text-tactical-950 shadow-lg shadow-amber-500/20 transition-all"
              >
                <span>CREATE & LAUNCH ROOM</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>

        {/* Join Match by Room Code & Quick Log Shortcut */}
        <div className="space-y-6">
          {/* Join Panel */}
          <div className="rounded-3xl border border-tactical-800 bg-tactical-950 p-6 shadow-xl">
            <div className="flex items-center space-x-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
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
                  placeholder="e.g. WAAAGH-42 or ZERG-89"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 uppercase font-mono focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!roomCodeInput.trim()}
                className="w-full py-2.5 rounded-xl bg-tactical-800 hover:bg-tactical-700 disabled:opacity-40 text-cyan-300 text-xs font-bold border border-cyan-500/30 transition-all"
              >
                Connect to Room
              </button>
            </form>
          </div>

          {/* Quick Post-Game Logger Card */}
          <div className="rounded-3xl border border-tactical-800 bg-tactical-950 p-6 shadow-xl">
            <h3 className="text-sm font-bold text-white mb-1">Fast Post-Game Log</h3>
            <p className="text-xs text-slate-400 mb-4">
              Finished a game on the tabletop? Record final scores and VP differentials in under 30 seconds.
            </p>
            <Link
              href="/quick-log"
              className="flex items-center justify-center space-x-2 w-full py-2.5 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-slate-200 text-xs font-semibold border border-tactical-700 transition-all"
            >
              <span>Open Quick Log Form</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Matches & Active Sessions */}
      <div className="rounded-3xl border border-tactical-800 bg-tactical-950 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-tactical-800">
          <div className="flex items-center space-x-2">
            <Clock className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Recent Tabletop Sessions
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {recentMatches.length} Saved in Local-First Engine
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {recentMatches.map((m) => (
            <Link
              key={m.roomCode}
              href={`/match/${m.roomCode}`}
              className="p-4 rounded-2xl border border-tactical-800 bg-tactical-900 hover:border-amber-500/50 transition-all group shadow-md"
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
