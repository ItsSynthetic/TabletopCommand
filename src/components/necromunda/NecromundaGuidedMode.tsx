'use client';

import React, { useState } from 'react';
import {
  NecromundaFighter,
  NecromundaGameState,
  NecromundaPhase,
  PlayerIndex,
} from '@/lib/types';
import {
  SAMPLE_NECROMUNDA_TACTICS,
  advanceNecromundaPhase,
  cloneNecromundaFighters,
  completeFighterActivation,
  getEffectiveToughness,
  getNecromundaBottleThreshold,
  getNecromundaGangRating,
  getNecromundaReadyCount,
  resolveRecoveryOutcome,
  rollNecromundaInjuryDie,
} from '@/lib/necromundaEngine';
import { NecromundaPreGameSetup } from './NecromundaPreGameSetup';
import { NecromundaCombatResolver } from './NecromundaCombatResolver';
import { NecromundaBattleReportCard } from './NecromundaBattleReportCard';
import {
  Flame,
  Crown,
  Dices,
  ChevronRight,
  Undo2,
  Map as MapIcon,
  Flag,
  Crosshair,
  Sword,
  Footprints,
  Eye,
  RotateCcw,
  Skull,
  ShieldAlert,
  Sparkles,
  Users,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  Info,
  HelpCircle,
  Layers,
  Lock,
} from 'lucide-react';

interface NecromundaGuidedModeProps {
  state: NecromundaGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  lockedSeat?: PlayerIndex | null;
  onOpenMapGuide?: () => void;
  onRequestEndMatch?: () => void;
  onUpdateState: (
    newState: NecromundaGameState,
    logEntry?: string,
    newFactions?: { p1Faction?: string; p2Faction?: string }
  ) => void;
  onSelectUnitForContext?: (unitName: string) => void;
}

const PHASE_META: Array<{ id: NecromundaPhase; label: string; short: string }> = [
  { id: 'priority', label: '1. Priority Phase', short: 'Priority' },
  { id: 'action', label: '2. Action Phase', short: 'Action' },
  { id: 'end', label: '3. End Phase', short: 'End Phase' },
];

const SCENARIO_VP_GUIDE: Record<string, string> = {
  'Stand-Off': 'Score +1 VP for each enemy fighter taken Out of Action (Leader/Champion = +2 VP) and +2 VP if opponent Bottles Out and flees.',
  'Tunnel Skirmish': 'Score +2 VP for holding central bulkhead intersections at End Phase and +1 VP per enemy taken Out of Action.',
  'Border Dispute': 'Score +2 VP for desecrating/controlling the opponent’s Relic marker and +1 VP per enemy Leader/Champion OOA.',
  'Loot Caskets': 'Score +2 VP for each Loot Casket opened or carried off your board edge, plus +1 VP per enemy OOA.',
  'Ambush': 'Defenders score +2 VP per fighter escaping off the opposite edge; Attackers score +2 VP per enemy taken Out of Action.',
};

export function NecromundaGuidedMode({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  lockedSeat = null,
  onOpenMapGuide,
  onRequestEndMatch,
  onUpdateState,
  onSelectUnitForContext,
}: NecromundaGuidedModeProps) {
  const [undoStack, setUndoStack] = useState<NecromundaGameState[]>([]);
  const [seatLockNotice, setSeatLockNotice] = useState<string | null>(null);
  const [priorityRollResult, setPriorityRollResult] = useState<{
    p1: number;
    p2: number;
    winner: PlayerIndex;
    note: string;
  } | null>(null);
  const [aimedFighterId, setAimedFighterId] = useState<string | null>(null);
  const [chargedFighterId, setChargedFighterId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [combatModal, setCombatModal] = useState<{
    attackerId: string;
    mode: 'ranged' | 'melee';
  } | null>(null);
  const [showTactics, setShowTactics] = useState<boolean>(false);
  const [bottleRollLog, setBottleRollLog] = useState<Record<number, string>>({});
  const [recoveryRollLog, setRecoveryRollLog] = useState<Record<string, string>>({});

  // Pre-Game Setup Wizard
  if (!state.setupCompleted) {
    return (
      <NecromundaPreGameSetup
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onCompleteSetup={(updatedState, newP1Gang, newP2Gang) => {
          onUpdateState(
            updatedState,
            `Necromunda skirmish ready: ${p1Name} (${newP1Gang}) vs ${p2Name} (${newP2Gang}) — ${updatedState.mapConfig?.scenario || 'Stand-Off'}.`,
            { p1Faction: newP1Gang, p2Faction: newP2Gang }
          );
        }}
      />
    );
  }

  // Post-Battle Report Card
  if (state.matchCompleted) {
    return (
      <NecromundaBattleReportCard
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onReopen={() =>
          onUpdateState({ ...state, matchCompleted: false }, 'Reopened Necromunda Underhive skirmish.')
        }
      />
    );
  }

  const commit = (
    nextState: NecromundaGameState,
    logEntry?: string
  ) => {
    setUndoStack((prev) => [...prev.slice(-14), state]);
    onUpdateState(nextState, logEntry);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    onUpdateState(prev, 'Undid last Necromunda action.');
  };

  const checkSeatPermission = (targetPlayer: PlayerIndex, actionName: string): boolean => {
    if (lockedSeat && lockedSeat !== targetPlayer) {
      setSeatLockNotice(
        `2-Device Fair Play Lock: You are seated as Player ${lockedSeat}, so only Player ${targetPlayer} can ${actionName}.`
      );
      setTimeout(() => setSeatLockNotice(null), 4000);
      return false;
    }
    return true;
  };

  const activePlayer = state.activePlayer;
  const activePlayerName = activePlayer === 1 ? p1Name : p2Name;
  const activeGangName = activePlayer === 1 ? p1Faction : p2Faction;
  const activeFighters = activePlayer === 1 ? state.p1Fighters : state.p2Fighters;
  const enemyFighters = activePlayer === 1 ? state.p2Fighters : state.p1Fighters;
  const activeFighter = state.activeFighterId
    ? activeFighters.find((f) => f.id === state.activeFighterId) || null
    : null;

  const p1ReadyCount = getNecromundaReadyCount(state.p1Fighters);
  const p2ReadyCount = getNecromundaReadyCount(state.p2Fighters);
  const allFightersActed = p1ReadyCount === 0 && p2ReadyCount === 0;

  const p1Bottle = getNecromundaBottleThreshold(state.p1Fighters, state.p1StartingCrew);
  const p2Bottle = getNecromundaBottleThreshold(state.p2Fighters, state.p2StartingCrew);

  // --- PRIORITY PHASE HANDLERS ---
  const handleRollPriority = () => {
    const r1 = Math.floor(Math.random() * 6) + 1;
    const r2 = Math.floor(Math.random() * 6) + 1;
    let winner: PlayerIndex;
    let note: string;
    if (r1 > r2) {
      winner = 1;
      note = `${p1Name} wins Priority (${r1} vs ${r2})!`;
    } else if (r2 > r1) {
      winner = 2;
      note = `${p2Name} wins Priority (${r2} vs ${r1})!`;
    } else {
      winner = state.priorityPlayer === 1 ? 2 : 1;
      note = `Tie (${r1}-${r2})! By Necromunda rules, the gang without Priority last round (${winner === 1 ? p1Name : p2Name}) takes Priority!`;
    }
    setPriorityRollResult({ p1: r1, p2: r2, winner, note });
    commit(
      { ...state, priorityPlayer: winner, activePlayer: winner, lastActionLog: note },
      `Round ${state.round} Priority: ${note}`
    );
  };

  const handleSetPriorityManual = (winner: PlayerIndex) => {
    const note = `Priority Marker given to Player ${winner} (${winner === 1 ? p1Name : p2Name}).`;
    setPriorityRollResult(null);
    commit({ ...state, priorityPlayer: winner, activePlayer: winner, lastActionLog: note }, note);
  };

  const handleAdvancePhase = () => {
    setActionBanner(null);
    setAimedFighterId(null);
    setChargedFighterId(null);
    setPriorityRollResult(null);
    const { nextState, logMessage } = advanceNecromundaPhase(state);
    commit(nextState, logMessage);
  };

  // --- ACTION PHASE HANDLERS ---
  const handleSelectFighterToActivate = (player: PlayerIndex, fighter: NecromundaFighter) => {
    if (state.phase !== 'action') return;
    if (player !== activePlayer) return;
    if (!checkSeatPermission(player, 'activate this fighter')) return;
    if (!fighter.isReady || fighter.status === 'out_of_action') return;

    setAimedFighterId(null);
    setChargedFighterId(null);
    setActionBanner(
      `${fighter.name} activated! (${fighter.status === 'seriously_injured' ? '1 Double Action: Crawl' : `${fighter.actionsRemaining || 2} Actions available`})`
    );
    commit(
      {
        ...state,
        activeFighterId: fighter.id,
        lastActionLog: `Player ${player} begins activating ${fighter.name}.`,
      },
      `P${player} selected ${fighter.name} to activate.`
    );
  };

  const handleTriggerGroupActivation = () => {
    if (!activeFighter || activeFighter.groupActivation <= 0) return;
    if (!checkSeatPermission(activePlayer, 'declare Group Activation')) return;
    const readyOthers = getNecromundaReadyCount(activeFighters) - 1;
    const count = Math.min(activeFighter.groupActivation, Math.max(0, readyOthers));
    if (count <= 0) return;

    const msg = `GROUP ACTIVATION declared by ${activeFighter.name}! Up to ${count} Ready friendly fighter(s) within 4" will activate consecutively.`;
    setActionBanner(msg);
    commit({ ...state, groupActivationsLeft: count, lastActionLog: msg }, msg);
  };

  const spendActionsOnActiveFighter = (
    cost: number,
    mutator: (f: NecromundaFighter) => void,
    logText: string
  ) => {
    if (!activeFighter) return;
    if (!checkSeatPermission(activePlayer, 'spend actions for this fighter')) return;

    const next: NecromundaGameState = {
      ...state,
      p1Fighters: cloneNecromundaFighters(state.p1Fighters),
      p2Fighters: cloneNecromundaFighters(state.p2Fighters),
    };
    const list = activePlayer === 1 ? next.p1Fighters : next.p2Fighters;
    const f = list.find((item) => item.id === activeFighter.id);
    if (!f) return;

    f.actionsRemaining = Math.max(0, (f.actionsRemaining || 2) - cost);
    mutator(f);
    next.lastActionLog = logText;
    setActionBanner(logText);
    commit(next, logText);
  };

  const handleChargeHelper = () => {
    if (!activeFighter) return;
    const d3 = Math.floor(Math.random() * 3) + 1;
    const totalMove = activeFighter.movement + d3;
    setChargedFighterId(activeFighter.id);
    spendActionsOnActiveFighter(
      2,
      (f) => {
        f.isEngaged = true;
      },
      `${activeFighter.name} declares CHARGE (Double): M${activeFighter.movement}" + D3(${d3}") = ${totalMove}"! Gets free Fight (Basic) with +1 Attack if reaching Base-to-Base.`
    );
  };

  const handleReloadWeapon = (weaponId: string) => {
    if (!activeFighter) return;
    const weapon = activeFighter.weapons.find((w) => w.id === weaponId);
    if (!weapon) return;
    const targetVal = parseInt(weapon.ammo, 10) || 4;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const passed = total >= targetVal;

    spendActionsOnActiveFighter(
      1,
      (f) => {
        const w = f.weapons.find((x) => x.id === weaponId);
        if (w && passed) w.isOutOfAmmo = false;
      },
      passed
        ? `${activeFighter.name} RELOADED ${weapon.name}! (Rolled ${d1}+${d2}=${total} vs ${weapon.ammo})`
        : `${activeFighter.name} failed Reload for ${weapon.name} (${d1}+${d2}=${total} vs ${weapon.ammo} — still Out of Ammo).`
    );
  };

  const handleCoupDeGrace = (targetEnemy: NecromundaFighter) => {
    if (!activeFighter) return;
    if (!checkSeatPermission(activePlayer, 'perform Coup de Grace')) return;

    const next: NecromundaGameState = {
      ...state,
      p1Fighters: cloneNecromundaFighters(state.p1Fighters),
      p2Fighters: cloneNecromundaFighters(state.p2Fighters),
    };
    const ownList = activePlayer === 1 ? next.p1Fighters : next.p2Fighters;
    const oppList = activePlayer === 1 ? next.p2Fighters : next.p1Fighters;
    const self = ownList.find((f) => f.id === activeFighter.id);
    const victim = oppList.find((f) => f.id === targetEnemy.id);
    if (!self || !victim) return;

    self.actionsRemaining = Math.max(0, self.actionsRemaining - 1);
    victim.status = 'out_of_action';
    victim.currentWounds = 0;
    victim.isReady = false;

    const msg = `COUP DE GRACE! ${self.name} finishes Seriously Injured ${victim.name} — Out of Action!`;
    next.lastActionLog = msg;
    setActionBanner(msg);
    commit(next, msg);
  };

  const handleFinishFighterActivation = () => {
    if (!activeFighter) return;
    if (!checkSeatPermission(activePlayer, 'finish activation')) return;
    const continueGroup = (state.groupActivationsLeft || 0) > 0;
    const { nextState, logMessage } = completeFighterActivation(
      state,
      activePlayer,
      activeFighter.id,
      continueGroup
    );
    setAimedFighterId(null);
    setChargedFighterId(null);
    setActionBanner(logMessage);
    commit(nextState, logMessage);
  };

  // --- END PHASE HANDLERS ---
  const handleRollBottleTest = (player: PlayerIndex) => {
    const info = player === 1 ? p1Bottle : p2Bottle;
    const gangLabel = player === 1 ? p1Name : p2Name;
    if (!info.mustTest) {
      setBottleRollLog((prev) => ({ ...prev, [player]: `${gangLabel} has 0 casualties — no Bottle Test needed!` }));
      return;
    }
    const d6 = Math.floor(Math.random() * 6) + 1;
    const total = d6 + info.casualtiesCount;
    const failed = total > info.startingCrew;

    const msg = failed
      ? `${gangLabel} BOTTLED OUT! Rolled D6(${d6}) + ${info.casualtiesCount} down = ${total} > Starting Crew (${info.startingCrew}). Surviving fighters must pass Cool checks each round or flee!`
      : `${gangLabel} PASSED Bottle Test! Rolled D6(${d6}) + ${info.casualtiesCount} down = ${total} ≤ Starting Crew (${info.startingCrew}).`;

    setBottleRollLog((prev) => ({ ...prev, [player]: msg }));
    if (failed) {
      const next = {
        ...state,
        p1Bottled: player === 1 ? true : state.p1Bottled,
        p2Bottled: player === 2 ? true : state.p2Bottled,
        lastActionLog: msg,
      };
      commit(next, msg);
    } else {
      commit({ ...state, lastActionLog: msg }, msg);
    }
  };

  const handleToggleBottle = (player: PlayerIndex) => {
    const next = {
      ...state,
      p1Bottled: player === 1 ? !state.p1Bottled : state.p1Bottled,
      p2Bottled: player === 2 ? !state.p2Bottled : state.p2Bottled,
    };
    const isNow = player === 1 ? next.p1Bottled : next.p2Bottled;
    commit(
      next,
      `Player ${player} (${player === 1 ? p1Name : p2Name}) ${isNow ? 'Voluntarily Bottled Out!' : 'Bottle status cleared.'}`
    );
  };

  const handleRollRecovery = (player: PlayerIndex, fighter: NecromundaFighter) => {
    const { outcome } = rollNecromundaInjuryDie();
    const updated = resolveRecoveryOutcome(fighter, outcome);
    const next: NecromundaGameState = {
      ...state,
      p1Fighters: cloneNecromundaFighters(state.p1Fighters),
      p2Fighters: cloneNecromundaFighters(state.p2Fighters),
    };
    const list = player === 1 ? next.p1Fighters : next.p2Fighters;
    const idx = list.findIndex((f) => f.id === fighter.id);
    if (idx !== -1) list[idx] = updated;

    const note =
      updated.status === 'out_of_action'
        ? `${fighter.name} rolled ${outcome.replace('_', ' ').toUpperCase()} — succumbs and goes OUT OF ACTION!`
        : updated.status === 'pinned'
          ? `${fighter.name} RECOVERED (Flesh Wound: Eff T${getEffectiveToughness(updated)}) → now Prone & Pinned!`
          : `${fighter.name} rolled Serious Injury — stays Seriously Injured (+1 FW, Eff T${getEffectiveToughness(updated)}).`;

    setRecoveryRollLog((prev) => ({ ...prev, [fighter.id]: note }));
    next.lastActionLog = note;
    commit(next, note);
  };

  const handleRallyFighter = (player: PlayerIndex, fighter: NecromundaFighter) => {
    const targetCool = parseInt(fighter.cool, 10) || 7;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const passed = total >= targetCool;

    const next: NecromundaGameState = {
      ...state,
      p1Fighters: cloneNecromundaFighters(state.p1Fighters),
      p2Fighters: cloneNecromundaFighters(state.p2Fighters),
    };
    const list = player === 1 ? next.p1Fighters : next.p2Fighters;
    const target = list.find((f) => f.id === fighter.id);
    if (target && passed) {
      target.status = 'standing';
    }
    const note = passed
      ? `${fighter.name} RALLIED! (Cool ${d1}+${d2}=${total} vs ${fighter.cool}) → Standing.`
      : `${fighter.name} failed Rally (${d1}+${d2}=${total} vs ${fighter.cool}) — remains Broken!`;
    next.lastActionLog = note;
    commit(next, note);
  };

  const handleAdjustVp = (player: PlayerIndex, delta: number) => {
    const next = {
      ...state,
      p1Vp: player === 1 ? Math.max(0, state.p1Vp + delta) : state.p1Vp,
      p2Vp: player === 2 ? Math.max(0, state.p2Vp + delta) : state.p2Vp,
    };
    commit(next, `P${player} Scenario VP updated to ${player === 1 ? next.p1Vp : next.p2Vp}.`);
  };

  const handlePlayTacticsCard = (player: PlayerIndex, cardId: string) => {
    if (!checkSeatPermission(player, 'play a Gang Tactics card')) return;
    const listKey = player === 1 ? 'p1Tactics' : 'p2Tactics';
    const cards = (state[listKey] || []).map((c) =>
      c.id === cardId ? { ...c, isPlayed: !c.isPlayed } : c
    );
    const card = cards.find((c) => c.id === cardId);
    commit(
      {
        ...state,
        [listKey]: cards,
        lastActionLog: `P${player} ${card?.isPlayed ? 'played' : 'reset'} Tactics Card: ${card?.title}.`,
      },
      `P${player} ${card?.isPlayed ? 'played' : 'reset'} Tactics Card "${card?.title}".`
    );
  };

  const handleDrawExtraTactics = (player: PlayerIndex) => {
    if (!checkSeatPermission(player, 'draw a Tactics card')) return;
    const listKey = player === 1 ? 'p1Tactics' : 'p2Tactics';
    const existingIds = new Set((state[listKey] || []).map((c) => c.id));
    const available = SAMPLE_NECROMUNDA_TACTICS.filter((c) => !existingIds.has(c.id));
    const pick =
      available.length > 0
        ? available[Math.floor(Math.random() * available.length)]
        : SAMPLE_NECROMUNDA_TACTICS[Math.floor(Math.random() * SAMPLE_NECROMUNDA_TACTICS.length)];
    const drawn = { ...pick, id: `${pick.id}_${Date.now()}`, isPlayed: false };
    commit(
      {
        ...state,
        [listKey]: [...(state[listKey] || []), drawn],
        lastActionLog: `P${player} drew Gang Tactics card: ${drawn.title}.`,
      },
      `P${player} drew Tactics Card "${drawn.title}".`
    );
  };

  const seriouslyInjuredBoth: Array<{ player: PlayerIndex; fighter: NecromundaFighter }> = [
    ...state.p1Fighters
      .filter((f) => f.status === 'seriously_injured')
      .map((fighter) => ({ player: 1 as PlayerIndex, fighter })),
    ...state.p2Fighters
      .filter((f) => f.status === 'seriously_injured')
      .map((fighter) => ({ player: 2 as PlayerIndex, fighter })),
  ];

  const brokenFightersBoth: Array<{ player: PlayerIndex; fighter: NecromundaFighter }> = [
    ...state.p1Fighters
      .filter((f) => f.status === 'broken')
      .map((fighter) => ({ player: 1 as PlayerIndex, fighter })),
    ...state.p2Fighters
      .filter((f) => f.status === 'broken')
      .map((fighter) => ({ player: 2 as PlayerIndex, fighter })),
  ];

  const adjacentSeriouslyInjuredEnemies = enemyFighters.filter(
    (f) => f.status === 'seriously_injured'
  );

  return (
    <div className="space-y-4">
      {/* Seat Lock Toast */}
      {seatLockNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{seatLockNotice}</span>
        </div>
      )}

      {/* Top Underhive Command Strip */}
      <div className="rounded-2xl border border-orange-500/30 bg-gradient-to-br from-[#170f0a] via-[#110c09] to-[#0a0807] p-4 shadow-2xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/35 flex items-center justify-center">
              <Flame className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-widest text-orange-400">
                  Round {state.round} / {state.maxRounds}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300">
                  {state.mapConfig?.scenario || 'Stand-Off'}
                </span>
                {state.mapConfig?.lighting?.includes('Pitch') && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-purple-500/20 border border-purple-500/35 text-purple-300">
                    Pitch Black (12&quot;)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {state.lastActionLog || 'Underhive gang skirmish in progress.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/10 text-xs font-bold text-slate-300 disabled:opacity-35 flex items-center gap-1"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button
              onClick={() => setShowTactics((s) => !s)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${
                showTactics
                  ? 'border-lime-500/40 bg-lime-500/15 text-lime-300'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Tactics
            </button>
            {onOpenMapGuide && (
              <button
                onClick={onOpenMapGuide}
                className="px-2.5 py-1.5 rounded-lg border border-orange-500/30 bg-orange-500/10 hover:bg-orange-500/20 text-xs font-bold text-orange-300 flex items-center gap-1"
              >
                <MapIcon className="w-3.5 h-3.5" /> Map
              </button>
            )}
            {onRequestEndMatch && (
              <button
                onClick={onRequestEndMatch}
                className="px-2.5 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-bold text-red-300 flex items-center gap-1"
              >
                <Flag className="w-3.5 h-3.5" /> End
              </button>
            )}
          </div>
        </div>

        {/* 3-Phase Necromunda Rail */}
        <div className="grid grid-cols-3 gap-2">
          {PHASE_META.map((p) => {
            const isCurrent = state.phase === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-xl px-3 py-2 text-center border transition-all ${
                  isCurrent
                    ? 'border-orange-500 bg-orange-500/20 text-orange-200 shadow-lg shadow-orange-500/15'
                    : 'border-white/5 bg-black/35 text-slate-500'
                }`}
              >
                <span className="text-[11px] font-black uppercase tracking-wider block">
                  {p.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Score & Priority Banner */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          {[
            {
              player: 1 as PlayerIndex,
              name: p1Name,
              faction: p1Faction,
              vp: state.p1Vp,
              ready: p1ReadyCount,
              total: state.p1Fighters.filter((f) => f.status !== 'out_of_action').length,
              bottled: state.p1Bottled,
              rating: getNecromundaGangRating(state.p1Fighters),
            },
            {
              player: 2 as PlayerIndex,
              name: p2Name,
              faction: p2Faction,
              vp: state.p2Vp,
              ready: p2ReadyCount,
              total: state.p2Fighters.filter((f) => f.status !== 'out_of_action').length,
              bottled: state.p2Bottled,
              rating: getNecromundaGangRating(state.p2Fighters),
            },
          ].map((g) => {
            const isActiveTurn = state.phase === 'action' && activePlayer === g.player;
            return (
              <div
                key={g.player}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-all ${
                  isActiveTurn
                    ? 'border-orange-500 bg-orange-500/10'
                    : 'border-white/10 bg-black/35'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-black text-white truncate">{g.name}</span>
                    {state.priorityPlayer === g.player && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/35">
                        <Crown className="w-2.5 h-2.5" /> Priority
                      </span>
                    )}
                    {g.bottled && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-red-500/25 text-red-300 border border-red-500/40">
                        BOTTLED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 block truncate">
                    {g.faction} · {g.ready}/{g.total} Ready · {g.rating} Cr
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-2xl font-black text-orange-400">{g.vp}</span>
                  <span className="block text-[9px] uppercase text-slate-400">VP</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Collapsible Gang Tactics Cards Drawer */}
      {showTactics && (
        <div className="rounded-2xl border border-lime-500/30 bg-[#0d120b] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-lime-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Gang Tactics Cards
            </span>
            <button
              onClick={() => setShowTactics(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Hide
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {([1, 2] as PlayerIndex[]).map((p) => {
              const cards = p === 1 ? state.p1Tactics : state.p2Tactics;
              return (
                <div key={p} className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">
                      {p === 1 ? p1Name : p2Name} ({p === 1 ? p1Faction : p2Faction})
                    </span>
                    <button
                      onClick={() => handleDrawExtraTactics(p)}
                      className="text-[10px] font-bold px-2 py-0.5 rounded bg-lime-500/15 border border-lime-500/35 text-lime-300 hover:bg-lime-500/25"
                    >
                      + Draw Card
                    </button>
                  </div>
                  {(cards || []).map((card) => (
                    <div
                      key={card.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        card.isPlayed
                          ? 'border-white/5 bg-black/30 opacity-50'
                          : 'border-lime-500/25 bg-lime-950/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-lime-300">{card.title}</span>
                        <button
                          onClick={() => handlePlayTacticsCard(p, card.id)}
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                            card.isPlayed
                              ? 'bg-slate-800 text-slate-400'
                              : 'bg-lime-500 text-tactical-950'
                          }`}
                        >
                          {card.isPlayed ? 'Played (Undo)' : 'Play Card'}
                        </button>
                      </div>
                      <span className="text-[10px] text-amber-300/90 block mt-0.5">
                        Timing: {card.timing}
                      </span>
                      <p className="text-[11px] text-slate-300 mt-1">{card.effect}</p>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* PHASE 1: PRIORITY PHASE                                 */}
      {/* ======================================================= */}
      {state.phase === 'priority' && (
        <div className="rounded-2xl border border-orange-500/35 bg-[#130d09] p-5 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                Round {state.round} · Phase 1 of 3
              </span>
              <h3 className="text-xl font-black text-white mt-0.5 flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-400" /> Roll for the Priority Marker
              </h3>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/40 p-3.5 text-xs text-slate-300 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
            <span>
              <strong>New Player Guide:</strong> Both players roll a D6. The highest roll claims the{' '}
              <strong className="text-amber-300">Priority Marker</strong> and activates the first fighter this round. On a{' '}
              <strong>tie</strong>, the player who did <em>not</em> have Priority last round wins it!
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={handleRollPriority}
              className="py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-tactical-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
            >
              <Dices className="w-4 h-4" /> Roll D6 Priority Off
            </button>
            <button
              onClick={() => handleSetPriorityManual(1)}
              className={`py-3 px-3 rounded-xl border text-xs font-bold ${
                state.priorityPlayer === 1
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-amber-500/40'
              }`}
            >
              Physical Dice: {p1Name} Wins
            </button>
            <button
              onClick={() => handleSetPriorityManual(2)}
              className={`py-3 px-3 rounded-xl border text-xs font-bold ${
                state.priorityPlayer === 2
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-amber-500/40'
              }`}
            >
              Physical Dice: {p2Name} Wins
            </button>
          </div>

          {priorityRollResult && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs font-bold text-amber-200 flex items-center justify-between">
              <span>{priorityRollResult.note}</span>
              <span className="font-mono text-amber-400 shrink-0 ml-2">
                P1: {priorityRollResult.p1} · P2: {priorityRollResult.p2}
              </span>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              onClick={handleAdvancePhase}
              className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-tactical-950 text-xs font-black flex items-center gap-2 shadow-lg shadow-orange-500/25"
            >
              Ready All Fighters & Start Action Phase <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* PHASE 2: ACTION PHASE (ALTERNATING & GROUP ACTIVATIONS) */}
      {/* ======================================================= */}
      {state.phase === 'action' && (
        <div className="space-y-4">
          {/* Active Turn / Group Activation Banner */}
          <div className="rounded-2xl border border-orange-500/35 bg-[#150e0a] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-orange-400 block">
                  Alternating Activation · {activePlayerName} ({activeGangName})
                </span>
                <h3 className="text-base font-black text-white">
                  {allFightersActed
                    ? 'All Fighters Have Activated — Ready for End Phase!'
                    : activeFighter
                      ? `Activating: ${activeFighter.name} (${activeFighter.role})`
                      : `Select a READY fighter from ${activePlayerName}'s gang below`}
                </h3>
              </div>

              {(state.groupActivationsLeft || 0) > 0 && (
                <span className="px-3 py-1 rounded-full bg-lime-500/20 border border-lime-500/40 text-lime-300 text-xs font-black flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Group Activation Chain: {state.groupActivationsLeft} more!
                </span>
              )}
            </div>

            {actionBanner && (
              <div className="rounded-xl bg-black/50 border border-orange-500/25 px-3.5 py-2 text-xs text-orange-200">
                {actionBanner}
              </div>
            )}

            {/* Active Fighter Command Console */}
            {activeFighter && (
              <div className="rounded-xl border border-orange-500/40 bg-black/55 p-4 space-y-3.5">
                {/* 12-Stat Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-black text-white">{activeFighter.name}</span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/35">
                        {activeFighter.status.replace('_', ' ')}
                      </span>
                      {aimedFighterId === activeFighter.id && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-lime-500/20 text-lime-300 border border-lime-500/40">
                          Aimed (+1 Hit)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2 font-mono text-[10px]">
                      {[
                        ['M', `${activeFighter.movement}"`],
                        ['WS', activeFighter.ws],
                        ['BS', activeFighter.bs],
                        ['S', activeFighter.strength],
                        ['T', `${getEffectiveToughness(activeFighter)}${activeFighter.fleshWounds ? `(-${activeFighter.fleshWounds})` : ''}`],
                        ['W', `${activeFighter.currentWounds}/${activeFighter.wounds}`],
                        ['I', activeFighter.initiative],
                        ['A', activeFighter.attacks],
                        ['Cl', activeFighter.cool],
                        ['Sv', activeFighter.armourSave],
                      ].map(([k, v]) => (
                        <span
                          key={String(k)}
                          className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-slate-200"
                        >
                          <strong className="text-orange-400">{k}</strong> {v}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 2-Action Pips */}
                  <div className="flex items-center gap-2 bg-orange-950/40 border border-orange-500/30 rounded-xl px-3 py-2">
                    <span className="text-[10px] font-black uppercase text-orange-300">Actions:</span>
                    <div className="flex gap-1.5">
                      {[1, 2].map((pip) => (
                        <span
                          key={pip}
                          className={`w-4 h-4 rounded-full border ${
                            pip <= (activeFighter.actionsRemaining || 0)
                              ? 'bg-orange-400 border-orange-300 shadow shadow-orange-500/50'
                              : 'bg-black/60 border-white/15'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-xs font-black text-white">
                      {activeFighter.actionsRemaining}
                    </span>
                  </div>
                </div>

                {/* Group Activation Button for Leaders / Champions */}
                {activeFighter.groupActivation > 0 &&
                  (state.groupActivationsLeft || 0) === 0 &&
                  getNecromundaReadyCount(activeFighters) > 1 && (
                    <button
                      onClick={handleTriggerGroupActivation}
                      className="w-full py-2 px-3 rounded-xl border border-lime-500/40 bg-lime-500/15 hover:bg-lime-500/25 text-lime-200 text-xs font-black flex items-center justify-center gap-2"
                    >
                      <Users className="w-4 h-4" /> Declare Group Activation ({activeFighter.role}: Chain up to{' '}
                      {activeFighter.groupActivation} Ready fighter(s) within 4&quot;)
                    </button>
                  )}

                {/* Context-Aware Necromunda Actions */}
                {activeFighter.status === 'seriously_injured' ? (
                  <div className="space-y-2">
                    <p className="text-xs text-orange-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0" />
                      Seriously Injured fighters can only perform a <strong>Crawl (Double)</strong> up to half their Movement ({Math.ceil(activeFighter.movement / 2)}&quot;).
                    </p>
                    <button
                      disabled={activeFighter.actionsRemaining < 1}
                      onClick={() =>
                        spendActionsOnActiveFighter(
                          2,
                          () => {},
                          `${activeFighter.name} Crawls up to ${Math.ceil(activeFighter.movement / 2)}" (Seriously Injured Double Action).`
                        )
                      }
                      className="px-4 py-2.5 rounded-xl bg-orange-500/20 border border-orange-500/40 text-orange-200 text-xs font-black disabled:opacity-40"
                    >
                      Crawl (Double · {Math.ceil(activeFighter.movement / 2)}&quot;)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeFighter.status === 'pinned' && (
                      <div className="rounded-xl border border-amber-500/45 bg-amber-500/15 p-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-amber-200">
                          <strong>Fighter is PINNED!</strong> Spend 1 Basic Action to Stand Up before moving or shooting normally.
                        </span>
                        <button
                          disabled={activeFighter.actionsRemaining < 1}
                          onClick={() =>
                            spendActionsOnActiveFighter(
                              1,
                              (f) => {
                                f.status = 'standing';
                              },
                              `${activeFighter.name} spent 1 Action to STAND UP (now Standing & Active).`
                            )
                          }
                          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-tactical-950 text-xs font-black disabled:opacity-40"
                        >
                          Stand Up (Basic · 1 Act)
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <button
                        disabled={activeFighter.actionsRemaining < 1 || activeFighter.status === 'pinned'}
                        onClick={() =>
                          spendActionsOnActiveFighter(
                            1,
                            () => {},
                            `${activeFighter.name} Moves up to ${activeFighter.movement}" (Simple Action).`
                          )
                        }
                        className="p-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:border-orange-500/45 text-left disabled:opacity-35"
                      >
                        <span className="text-xs font-black text-white flex items-center gap-1.5">
                          <Footprints className="w-3.5 h-3.5 text-orange-400" /> Move (1 Act)
                        </span>
                        <span className="text-[10px] text-slate-400">Simple · Up to {activeFighter.movement}&quot;</span>
                      </button>

                      <button
                        disabled={activeFighter.actionsRemaining < 1 || activeFighter.status === 'pinned'}
                        onClick={() => {
                          setAimedFighterId(activeFighter.id);
                          spendActionsOnActiveFighter(
                            1,
                            () => {},
                            `${activeFighter.name} takes AIM (Basic Action) → +1 to Hit on next Shoot this activation!`
                          );
                        }}
                        className="p-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:border-lime-500/45 text-left disabled:opacity-35"
                      >
                        <span className="text-xs font-black text-white flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-lime-400" /> Aim +1 (1 Act)
                        </span>
                        <span className="text-[10px] text-slate-400">Basic · +1 Hit next shot</span>
                      </button>

                      <button
                        disabled={activeFighter.actionsRemaining < 1 || activeFighter.status === 'pinned'}
                        onClick={() =>
                          setCombatModal({ attackerId: activeFighter.id, mode: 'ranged' })
                        }
                        className="p-2.5 rounded-xl border border-orange-500/40 bg-orange-500/15 hover:bg-orange-500/25 text-left disabled:opacity-35"
                      >
                        <span className="text-xs font-black text-orange-200 flex items-center gap-1.5">
                          <Crosshair className="w-3.5 h-3.5 text-orange-400" /> Shoot (1 Act)
                        </span>
                        <span className="text-[10px] text-orange-300/80">Basic · Combat Resolver</span>
                      </button>

                      <button
                        disabled={activeFighter.actionsRemaining < 2 || activeFighter.status === 'pinned'}
                        onClick={handleChargeHelper}
                        className="p-2.5 rounded-xl border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-left disabled:opacity-35"
                      >
                        <span className="text-xs font-black text-red-200 flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-red-400" /> Charge (2 Acts)
                        </span>
                        <span className="text-[10px] text-red-300/80">Double · M+D3&quot; + Free Fight</span>
                      </button>

                      <button
                        disabled={
                          (activeFighter.actionsRemaining < 1 && chargedFighterId !== activeFighter.id) ||
                          activeFighter.status === 'pinned'
                        }
                        onClick={() =>
                          setCombatModal({ attackerId: activeFighter.id, mode: 'melee' })
                        }
                        className="p-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-left disabled:opacity-35"
                      >
                        <span className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                          <Sword className="w-3.5 h-3.5 text-amber-400" />{' '}
                          {chargedFighterId === activeFighter.id ? 'Charge Fight (Free)' : 'Fight (1 Act)'}
                        </span>
                        <span className="text-[10px] text-amber-300/80">Melee Combat Resolver</span>
                      </button>

                      {/* Reload button if any weapon is Out of Ammo */}
                      {activeFighter.weapons.some((w) => w.isOutOfAmmo) && (
                        <button
                          disabled={activeFighter.actionsRemaining < 1}
                          onClick={() => {
                            const ooaWep = activeFighter.weapons.find((w) => w.isOutOfAmmo);
                            if (ooaWep) handleReloadWeapon(ooaWep.id);
                          }}
                          className="p-2.5 rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-left disabled:opacity-35"
                        >
                          <span className="text-xs font-black text-sky-200 flex items-center gap-1.5">
                            <RotateCcw className="w-3.5 h-3.5 text-sky-400" /> Reload (1 Act)
                          </span>
                          <span className="text-[10px] text-sky-300/80">Simple · Roll 2D6 ≥ Ammo</span>
                        </button>
                      )}
                    </div>

                    {/* Coup de Grace helper if an enemy is Seriously Injured */}
                    {adjacentSeriouslyInjuredEnemies.length > 0 && activeFighter.actionsRemaining >= 1 && (
                      <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-red-200 flex items-center gap-1.5">
                          <Skull className="w-3.5 h-3.5 text-red-400" />
                          Within 1&quot; of a Seriously Injured enemy? Perform <strong>Coup de Grace (Simple)</strong>:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {adjacentSeriouslyInjuredEnemies.map((enemy) => (
                            <button
                              key={enemy.id}
                              onClick={() => handleCoupDeGrace(enemy)}
                              className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-black"
                            >
                              Finish {enemy.name} (OOA)
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <button
                    onClick={() =>
                      onUpdateState({ ...state, activeFighterId: null }, 'Deselected active fighter.')
                    }
                    className="text-xs font-bold text-slate-400 hover:text-white"
                  >
                    Switch Fighter
                  </button>
                  <button
                    onClick={handleFinishFighterActivation}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-tactical-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-orange-500/20"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {(state.groupActivationsLeft || 0) > 0
                      ? 'Done — Next Group Fighter'
                      : 'Complete Activation & Pass Turn'}
                  </button>
                </div>
              </div>
            )}

            {/* End Action Phase CTA */}
            <div className="flex justify-end">
              <button
                onClick={handleAdvancePhase}
                className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
                  allFightersActed
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-tactical-950 shadow-lg shadow-orange-500/25'
                    : 'border border-white/15 bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
              >
                {allFightersActed ? 'All Fighters Acted → Proceed to End Phase' : 'Skip Ahead to End Phase'}{' '}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Dual Gang Fighter Rosters */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {([1, 2] as PlayerIndex[]).map((player) => {
              const fighters = player === 1 ? state.p1Fighters : state.p2Fighters;
              const isTurn = activePlayer === player;
              return (
                <div
                  key={player}
                  className={`rounded-2xl border p-4 space-y-2.5 ${
                    isTurn
                      ? 'border-orange-500/45 bg-[#150e0a]'
                      : 'border-white/10 bg-[#0e0a08]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <div>
                      <h4 className="text-sm font-black text-white">
                        {player === 1 ? p1Name : p2Name}{' '}
                        <span className="text-orange-400 font-semibold">
                          ({player === 1 ? p1Faction : p2Faction})
                        </span>
                      </h4>
                      <span className="text-[10px] text-slate-400">
                        {getNecromundaReadyCount(fighters)} Ready · {fighters.filter((f) => f.status === 'out_of_action').length} OOA
                      </span>
                    </div>
                    {isTurn && !allFightersActed && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-orange-500 text-tactical-950">
                        Active Turn
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {fighters.map((f) => {
                      const effT = getEffectiveToughness(f);
                      const isSelected = state.activeFighterId === f.id && isTurn;
                      const canActivate =
                        isTurn && f.isReady && f.status !== 'out_of_action' && !isSelected;

                      const statusBadge =
                        f.status === 'standing'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : f.status === 'pinned'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : f.status === 'seriously_injured'
                              ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                              : f.status === 'broken'
                                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                                : 'bg-red-500/20 text-red-400 border-red-500/40';

                      return (
                        <div
                          key={f.id}
                          className={`rounded-xl border p-3 transition-all ${
                            isSelected
                              ? 'border-orange-400 bg-orange-500/15 shadow-md shadow-orange-500/15'
                              : f.status === 'out_of_action'
                                ? 'border-white/5 bg-black/40 opacity-50'
                                : 'border-white/10 bg-black/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-xs font-black ${
                                    f.status === 'out_of_action'
                                      ? 'line-through text-slate-500'
                                      : 'text-white'
                                  }`}
                                >
                                  {f.name}
                                </span>
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/5 text-slate-300">
                                  {f.role}
                                </span>
                                <span
                                  className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${statusBadge}`}
                                >
                                  {f.status.replace('_', ' ')}
                                </span>
                                {f.isReady && f.status !== 'out_of_action' && (
                                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-300 border border-lime-500/35">
                                    ● READY
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 mt-1 flex flex-wrap gap-x-2.5">
                                <span>M{f.movement}&quot;</span>
                                <span>WS{f.ws}</span>
                                <span>BS{f.bs}</span>
                                <span className={f.fleshWounds > 0 ? 'text-red-400 font-bold' : ''}>
                                  T{effT}
                                  {f.fleshWounds > 0 ? ` (${f.fleshWounds} FW)` : ''}
                                </span>
                                <span>
                                  W{f.currentWounds}/{f.wounds}
                                </span>
                                <span>Sv{f.armourSave}</span>
                              </div>
                              {f.weapons.some((w) => w.isOutOfAmmo) && (
                                <span className="inline-block mt-1 text-[9px] font-black uppercase text-red-300 bg-red-500/15 px-1.5 py-0.5 rounded">
                                  Out of Ammo:{' '}
                                  {f.weapons
                                    .filter((w) => w.isOutOfAmmo)
                                    .map((w) => w.name)
                                    .join(', ')}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {onSelectUnitForContext && (
                                <button
                                  onClick={() => onSelectUnitForContext(`${f.gang} ${f.name} (${f.role})`)}
                                  title="Ask AI Rules Referee about this fighter"
                                  className="p-1.5 rounded-lg bg-white/5 hover:bg-orange-500/20 text-slate-400 hover:text-orange-300"
                                >
                                  <HelpCircle className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canActivate && (
                                <button
                                  onClick={() => handleSelectFighterToActivate(player, f)}
                                  className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-tactical-950 text-[11px] font-black"
                                >
                                  Activate
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* PHASE 3: END PHASE (BOTTLE, RECOVERY, RALLY & VP)       */}
      {/* ======================================================= */}
      {state.phase === 'end' && (
        <div className="space-y-4">
          {/* Step 1: Bottle Tests */}
          <div className="rounded-2xl border border-red-500/30 bg-[#150c0a] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-400" />
              <h3 className="text-base font-black text-white">
                End Phase Step 1 — Bottle Tests (Gang Nerve)
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              If a gang has 1+ Seriously Injured or Out of Action fighters, roll <strong>D6 + (SI + OOA)</strong>. If the total exceeds the gang&apos;s <strong>Starting Crew Size</strong>, the gang <strong>Bottles Out</strong>! (A gang may also voluntarily Bottle Out.)
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { player: 1 as PlayerIndex, name: p1Name, faction: p1Faction, info: p1Bottle, bottled: state.p1Bottled },
                { player: 2 as PlayerIndex, name: p2Name, faction: p2Faction, info: p2Bottle, bottled: state.p2Bottled },
              ].map((g) => (
                <div
                  key={g.player}
                  className={`rounded-xl border p-3.5 space-y-2.5 ${
                    g.bottled
                      ? 'border-red-500/50 bg-red-950/30'
                      : 'border-white/10 bg-black/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-sm font-black text-white">{g.name}</span>
                      <span className="block text-[11px] text-slate-400">
                        {g.info.casualtiesCount} SI/OOA vs Starting Crew {g.info.startingCrew}
                      </span>
                    </div>
                    {g.bottled ? (
                      <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-red-500 text-white">
                        BOTTLED OUT
                      </span>
                    ) : !g.info.mustTest ? (
                      <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300">
                        Safe (No Test)
                      </span>
                    ) : (
                      <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300">
                        {g.info.autoFail ? 'Auto-Fail!' : `Pass on D6 ≤ ${g.info.maxSafeRoll}`}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!g.bottled && g.info.mustTest && (
                      <button
                        onClick={() => handleRollBottleTest(g.player)}
                        className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-tactical-950 text-xs font-black flex items-center gap-1"
                      >
                        <Dices className="w-3.5 h-3.5" /> Roll Bottle Test (D6)
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleBottle(g.player)}
                      className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300"
                    >
                      {g.bottled ? 'Clear Bottle Flag' : 'Voluntary Bottle'}
                    </button>
                  </div>

                  {bottleRollLog[g.player] && (
                    <div className="text-[11px] font-semibold text-amber-200 bg-black/50 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                      {bottleRollLog[g.player]}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Step 2: Recovery Tests for Seriously Injured Fighters */}
          <div className="rounded-2xl border border-orange-500/30 bg-[#140e0a] p-5 space-y-3">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Skull className="w-5 h-5 text-orange-400" />
              End Phase Step 2 — Recovery Tests ({seriouslyInjuredBoth.length} Seriously Injured)
            </h3>
            {seriouslyInjuredBoth.length === 0 ? (
              <p className="text-xs text-slate-400">
                No fighters are currently Seriously Injured — skip straight to Scenario VP!
              </p>
            ) : (
              <div className="space-y-2">
                {seriouslyInjuredBoth.map(({ player, fighter }) => (
                  <div
                    key={fighter.id}
                    className="rounded-xl border border-orange-500/25 bg-black/40 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-xs font-black text-white">
                        {fighter.name}{' '}
                        <span className="text-orange-400">
                          (P{player} · Eff T{getEffectiveToughness(fighter)})
                        </span>
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        Roll 1 Injury Die: Flesh Wound = Recover to Pinned (+1 FW) · Serious Injury = Stay SI (+1 FW) · OOA = Removed
                      </span>
                    </div>
                    <button
                      onClick={() => handleRollRecovery(player, fighter)}
                      className="px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-tactical-950 text-xs font-black flex items-center gap-1.5"
                    >
                      <Dices className="w-3.5 h-3.5" /> Roll Recovery Die
                    </button>
                  </div>
                ))}
              </div>
            )}
            {Object.values(recoveryRollLog).length > 0 && (
              <div className="space-y-1">
                {Object.entries(recoveryRollLog).map(([id, text]) => (
                  <div
                    key={id}
                    className="text-[11px] font-semibold text-orange-200 bg-black/50 border border-orange-500/25 rounded-lg px-3 py-1.5"
                  >
                    {text}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 3: Broken Rally Checks (if any) */}
          {brokenFightersBoth.length > 0 && (
            <div className="rounded-2xl border border-purple-500/30 bg-[#120b15] p-5 space-y-2.5">
              <h3 className="text-sm font-black text-purple-300">
                End Phase Step 3 — Rally Broken Fighters ({brokenFightersBoth.length})
              </h3>
              {brokenFightersBoth.map(({ player, fighter }) => (
                <div
                  key={fighter.id}
                  className="flex items-center justify-between rounded-xl bg-black/40 border border-purple-500/25 p-3"
                >
                  <span className="text-xs font-bold text-white">
                    {fighter.name} (P{player} · Cool {fighter.cool})
                  </span>
                  <button
                    onClick={() => handleRallyFighter(player, fighter)}
                    className="px-3 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-white text-xs font-black"
                  >
                    Roll Cool Rally (2D6 ≥ {fighter.cool})
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Step 4: Scenario Victory Points & Next Round */}
          <div className="rounded-2xl border border-lime-500/30 bg-[#10140c] p-5 space-y-4">
            <div>
              <h3 className="text-base font-black text-white">
                End Phase Step {brokenFightersBoth.length > 0 ? '4' : '3'} — Apply Round {state.round} Scenario VP
              </h3>
              <p className="text-xs text-lime-200/85 mt-1">
                <strong>{state.mapConfig?.scenario || 'Stand-Off'} Scoring Guide:</strong>{' '}
                {SCENARIO_VP_GUIDE[state.mapConfig?.scenario || 'Stand-Off'] ||
                  SCENARIO_VP_GUIDE['Stand-Off']}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([1, 2] as PlayerIndex[]).map((p) => {
                const vp = p === 1 ? state.p1Vp : state.p2Vp;
                return (
                  <div
                    key={p}
                    className="rounded-xl bg-black/45 border border-white/10 p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <span className="text-xs font-black text-white block">
                        {p === 1 ? p1Name : p2Name}
                      </span>
                      <span className="text-[11px] text-orange-300">
                        {p === 1 ? p1Faction : p2Faction} · Current: <strong>{vp} VP</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleAdjustVp(p, -1)}
                        className="w-8 h-8 rounded-lg bg-tactical-900 border border-white/10 flex items-center justify-center text-slate-300"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleAdjustVp(p, 1)}
                        className="px-3 h-8 rounded-lg bg-lime-500 text-tactical-950 font-black text-xs flex items-center gap-0.5"
                      >
                        <Plus className="w-3 h-3" /> 1 VP
                      </button>
                      <button
                        onClick={() => handleAdjustVp(p, 2)}
                        className="px-3 h-8 rounded-lg bg-orange-500/20 border border-orange-500/40 text-orange-300 font-black text-xs"
                      >
                        +2
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  if (onRequestEndMatch) {
                    onRequestEndMatch();
                  } else {
                    commit(
                      { ...state, matchCompleted: true },
                      `Skirmish ended early after Round ${state.round} (${state.p1Vp}–${state.p2Vp} VP).`
                    );
                  }
                }}
                className="px-4 py-2.5 rounded-xl border border-red-500/35 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-bold"
              >
                End Skirmish Now (Gang Fled / Conceded)
              </button>

              <button
                onClick={handleAdvancePhase}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-tactical-950 text-xs font-black flex items-center gap-2 shadow-lg shadow-orange-500/25"
              >
                {state.round >= state.maxRounds
                  ? 'Conclude Final Round & Open Battle Report'
                  : `Advance to Round ${state.round + 1} Priority Phase`}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Combat Resolver Modal */}
      {combatModal && activeFighter && (
        <NecromundaCombatResolver
          attacker={activeFighter}
          attackerPlayer={activePlayer}
          enemyFighters={enemyFighters}
          initialMode={combatModal.mode}
          initialAimBonus={aimedFighterId === activeFighter.id}
          initialCharged={chargedFighterId === activeFighter.id}
          onClose={() => setCombatModal(null)}
          onApplyCombatResult={({
            targetId,
            updatedTarget,
            weaponId,
            weaponOutOfAmmo,
            summaryLog,
          }) => {
            const next: NecromundaGameState = {
              ...state,
              p1Fighters: cloneNecromundaFighters(state.p1Fighters),
              p2Fighters: cloneNecromundaFighters(state.p2Fighters),
            };
            const ownList = activePlayer === 1 ? next.p1Fighters : next.p2Fighters;
            const oppList = activePlayer === 1 ? next.p2Fighters : next.p1Fighters;

            const self = ownList.find((f) => f.id === activeFighter.id);
            if (self) {
              // Charge's follow-up Fight is free; otherwise spend 1 Basic Action
              const isFreeChargeFight =
                combatModal.mode === 'melee' && chargedFighterId === activeFighter.id;
              if (!isFreeChargeFight) {
                self.actionsRemaining = Math.max(0, (self.actionsRemaining || 1) - 1);
              }
              if (weaponOutOfAmmo) {
                const w = self.weapons.find((x) => x.id === weaponId);
                if (w) w.isOutOfAmmo = true;
              }
            }

            const tIdx = oppList.findIndex((f) => f.id === targetId);
            if (tIdx !== -1) oppList[tIdx] = updatedTarget;

            next.lastActionLog = summaryLog;
            setAimedFighterId(null);
            setChargedFighterId(null);
            setCombatModal(null);
            setActionBanner(summaryLog);
            commit(next, summaryLog);
          }}
        />
      )}
    </div>
  );
}
