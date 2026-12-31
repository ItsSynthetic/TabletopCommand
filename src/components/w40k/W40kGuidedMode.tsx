'use client';

import React, { useState } from 'react';
import {
  W40kGameState,
  W40kUnit,
  PlayerIndex,
  W40kActiveEffect,
} from '@/lib/types';
import { W40K_PHASES, SAMPLE_W40K_SECONDARIES } from '@/lib/constants';
import {
  advanceW40kPhase,
  applyDamageToW40kUnit,
  healW40kUnit,
  restoreW40kModel,
  resolveBattleShockTest,
  scoreW40kSecondary,
  discardW40kSecondaryForCp,
  getW40kTotalVp,
  isW40kUnitBelowHalfStrength,
  getW40kUnitEffectiveOc,
} from '@/lib/w40kEngine';
import { W40kPreGameSetup } from './W40kPreGameSetup';
import { W40kCombatResolver } from './W40kCombatResolver';
import { W40kBattleReportCard } from './W40kBattleReportCard';
import {
  Shield,
  Zap,
  Sword,
  Target,
  Skull,
  ChevronRight,
  AlertTriangle,
  Sparkles,
  Plus,
  Minus,
  CheckCircle2,
  Undo2,
  Crosshair,
  Footprints,
  Flame,
  Trophy,
  Info,
  Trash2,
  BookOpen,
} from 'lucide-react';

interface W40kGuidedModeProps {
  state: W40kGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  lockedSeat?: PlayerIndex | null;
  onOpenMapGuide?: () => void;
  onRequestEndMatch?: () => void;
  onUpdateState: (
    newState: W40kGameState,
    logEntry?: string,
    newFactions?: { p1Faction?: string; p2Faction?: string }
  ) => void;
  onSelectUnitForContext?: (unitName: string) => void;
}

const PRESET_W40K_EFFECTS = [
  { name: 'Oath of Moment', effectText: 'Re-roll all Hit rolls against marked enemy unit.', expiresAt: 'end_of_round' as const },
  { name: 'Armour of Contempt', effectText: 'Worsen AP of incoming attacks by 1.', expiresAt: 'end_of_phase' as const },
  { name: 'Waaagh! Active', effectText: 'Advance & Charge, +1S/+1A melee, 5++ Invuln army-wide.', expiresAt: 'end_of_round' as const },
  { name: 'Smokescreen (-1 Hit & Cover)', effectText: 'Unit has Stealth (-1 to Hit) & Benefit of Cover.', expiresAt: 'end_of_phase' as const },
];

export function W40kGuidedMode({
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
}: W40kGuidedModeProps) {
  const [undoStack, setUndoStack] = useState<W40kGameState[]>([]);
  const [combatAttackerId, setCombatAttackerId] = useState<string | null>(null);
  const [seatLockNotice, setSeatLockNotice] = useState<string | null>(null);
  const [shockRollInput, setShockRollInput] = useState<number>(7);
  const [chargeRollResult, setChargeRollResult] = useState<{ unitName: string; roll: number } | null>(null);
  const [customEffectName, setCustomEffectName] = useState('');
  const [customEffectTarget, setCustomEffectTarget] = useState('');

  // Pre-Game Setup Wizard
  if (!state.setupCompleted) {
    return (
      <W40kPreGameSetup
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onCompleteSetup={(updatedState, newP1Fac, newP2Fac) => {
          onUpdateState(
            updatedState,
            `Warhammer 40k setup complete: ${p1Name} (${newP1Fac}) vs ${p2Name} (${newP2Fac}) on ${updatedState.mapConfig?.deploymentMap}.`,
            { p1Faction: newP1Fac, p2Faction: newP2Fac }
          );
        }}
      />
    );
  }

  // Shareable Post-Game Battle Report Card
  if (state.matchCompleted) {
    return (
      <W40kBattleReportCard
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onReopen={
          !lockedSeat
            ? () => onUpdateState({ ...state, matchCompleted: false }, 'Reopened 40k match.')
            : undefined
        }
      />
    );
  }

  const commitState = (next: W40kGameState, logMsg?: string) => {
    setUndoStack((prev) => [state, ...prev].slice(0, 10));
    onUpdateState(next, logMsg);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [previous, ...rest] = undoStack;
    setUndoStack(rest);
    onUpdateState(previous, 'Undid previous action.');
  };

  const canManuallyEditUnit = (isP1Unit: boolean): boolean => {
    if (!lockedSeat) return true;
    const isOwn = (lockedSeat === 1 && isP1Unit) || (lockedSeat === 2 && !isP1Unit);
    if (!isOwn) {
      setSeatLockNotice(
        `Anti-cheat lock: Only ${isP1Unit ? p1Name : p2Name} can manually edit their own unit wounds/models.`
      );
      setTimeout(() => setSeatLockNotice(null), 4000);
      return false;
    }
    return true;
  };

  const activePlayer = state.activePlayer;
  const activePlayerName = activePlayer === 1 ? p1Name : p2Name;
  const defenderPlayer: PlayerIndex = activePlayer === 1 ? 2 : 1;
  const defenderName = defenderPlayer === 1 ? p1Name : p2Name;
  const activeUnits = activePlayer === 1 ? state.p1Units : state.p2Units;
  const opponentUnits = activePlayer === 1 ? state.p2Units : state.p1Units;
  const activeSecondaries = activePlayer === 1 ? state.p1Secondaries : state.p2Secondaries;

  const p1TotalVp = getW40kTotalVp(state, 1);
  const p2TotalVp = getW40kTotalVp(state, 2);
  const maxRounds = state.maxRounds || state.mapConfig?.maxRounds || 5;

  const p1SurvivingModels = state.p1Units.reduce((s, u) => s + u.modelCount, 0);
  const p2SurvivingModels = state.p2Units.reduce((s, u) => s + u.modelCount, 0);
  const isWipeout =
    (state.p1Units.length > 0 && p1SurvivingModels === 0) ||
    (state.p2Units.length > 0 && p2SurvivingModels === 0);

  const isWaitingForOpponentTurn = Boolean(lockedSeat && state.activePlayer !== lockedSeat);
  const belowHalfUnits = activeUnits.filter((u) => isW40kUnitBelowHalfStrength(u) && !u.inReserves);
  const reserveUnits = activeUnits.filter((u) => u.inReserves && u.modelCount > 0);
  const combatAttacker =
    activeUnits.find((u) => u.id === combatAttackerId) ||
    opponentUnits.find((u) => u.id === combatAttackerId) ||
    null;

  const currentPhaseIndex = W40K_PHASES.findIndex((p) => p.id === state.phase);
  const currentPhaseMeta = W40K_PHASES[currentPhaseIndex];

  const handleAdvancePhase = () => {
    setCombatAttackerId(null);
    const result = advanceW40kPhase(state);
    commitState(result.newState, result.logMessage);
  };

  const handleModifyCp = (player: PlayerIndex, delta: number) => {
    if (lockedSeat && lockedSeat !== player) {
      setSeatLockNotice(`Anti-cheat lock: You can only adjust your own Command Points.`);
      setTimeout(() => setSeatLockNotice(null), 3500);
      return;
    }
    const next = { ...state };
    if (player === 1) next.p1Cp = Math.max(0, next.p1Cp + delta);
    else next.p2Cp = Math.max(0, next.p2Cp + delta);
    commitState(next, `Player ${player} CP adjusted to ${player === 1 ? next.p1Cp : next.p2Cp}`);
  };

  const handleModifyPrimaryVp = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1PrimaryVp = Math.max(0, Math.min(50, next.p1PrimaryVp + delta));
    else next.p2PrimaryVp = Math.max(0, Math.min(50, next.p2PrimaryVp + delta));
    commitState(
      next,
      `${player === 1 ? p1Name : p2Name} Primary VP ${delta >= 0 ? `+${delta}` : delta} (Total Primary: ${player === 1 ? next.p1PrimaryVp : next.p2PrimaryVp}/50)`
    );
  };

  const handleManualDamage = (unit: W40kUnit, isP1Unit: boolean, dmg: number) => {
    if (!canManuallyEditUnit(isP1Unit)) return;
    const { unit: updated, modelsLost, isDestroyed } = applyDamageToW40kUnit(unit, dmg);
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1Unit && u.id === unit.id ? updated : u)),
      p2Units: state.p2Units.map((u) => (!isP1Unit && u.id === unit.id ? updated : u)),
    };
    commitState(
      next,
      `${unit.name} took ${dmg} dmg${modelsLost > 0 ? ` (-${modelsLost} model${modelsLost > 1 ? 's' : ''})` : ''}${isDestroyed ? ' — DESTROYED!' : ''}.`
    );
  };

  const handleHealWound = (unit: W40kUnit, isP1Unit: boolean) => {
    if (!canManuallyEditUnit(isP1Unit)) return;
    const updated = healW40kUnit(unit, 1);
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1Unit && u.id === unit.id ? updated : u)),
      p2Units: state.p2Units.map((u) => (!isP1Unit && u.id === unit.id ? updated : u)),
    };
    commitState(next, `Healed +1 wound on ${unit.name}.`);
  };

  const handleRestoreModel = (unit: W40kUnit, isP1Unit: boolean) => {
    if (!canManuallyEditUnit(isP1Unit)) return;
    const updated = restoreW40kModel(unit);
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1Unit && u.id === unit.id ? updated : u)),
      p2Units: state.p2Units.map((u) => (!isP1Unit && u.id === unit.id ? updated : u)),
    };
    commitState(next, `Restored 1 model to ${unit.name} (Reanimation / Apothecary).`);
  };

  const handleCombatDamage = (targetUnitId: string, totalDamage: number, summary: string) => {
    const isTargetP1 = state.p1Units.some((u) => u.id === targetUnitId);
    const list = isTargetP1 ? state.p1Units : state.p2Units;
    const target = list.find((u) => u.id === targetUnitId);
    if (!target) return;

    const { unit: updatedTarget, modelsLost, isDestroyed } = applyDamageToW40kUnit(target, totalDamage);
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) =>
        isTargetP1 && u.id === targetUnitId
          ? updatedTarget
          : !isTargetP1 && u.id === combatAttackerId
          ? { ...u, hasActedInPhase: true }
          : u
      ),
      p2Units: state.p2Units.map((u) =>
        !isTargetP1 && u.id === targetUnitId
          ? updatedTarget
          : isTargetP1 && u.id === combatAttackerId
          ? { ...u, hasActedInPhase: true }
          : u
      ),
    };
    setCombatAttackerId(null);
    commitState(
      next,
      `${summary} ${modelsLost > 0 ? `Remove ${modelsLost} model(s).` : ''}${isDestroyed ? ' UNIT DESTROYED!' : ''}`
    );
  };

  const handleBattleShock = (unit: W40kUnit, isP1Unit: boolean, roll: number) => {
    const { unit: updated, passed, targetLd } = resolveBattleShockTest(unit, roll, unit.leadership);
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1Unit && u.id === unit.id ? updated : u)),
      p2Units: state.p2Units.map((u) => (!isP1Unit && u.id === unit.id ? updated : u)),
    };
    commitState(
      next,
      `${unit.name} Battle-shock test (Rolled ${roll} vs Ld ${targetLd}+): ${
        passed ? 'PASSED' : 'FAILED — OC becomes 0 and cannot be targeted by Stratagems!'
      }`
    );
  };

  const handleSetMovementState = (
    unit: W40kUnit,
    mode: 'normal' | 'advance' | 'fallback' | 'arrive_reserves'
  ) => {
    const isP1 = activePlayer === 1;
    const updated: W40kUnit = {
      ...unit,
      hasActedInPhase: true,
      remainedStationary: false,
      advancedThisTurn: mode === 'advance',
      fellBackThisTurn: mode === 'fallback',
      inReserves: mode === 'arrive_reserves' ? false : unit.inReserves,
    };
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1 && u.id === unit.id ? updated : u)),
      p2Units: state.p2Units.map((u) => (!isP1 && u.id === unit.id ? updated : u)),
    };
    const label =
      mode === 'arrive_reserves'
        ? 'arrived from Reserves (>9" from enemies)'
        : mode === 'advance'
        ? 'Advanced (+D6" — only [ASSAULT] weapons may shoot)'
        : mode === 'fallback'
        ? 'Fell Back (no shooting or charging unless unit rule allows)'
        : 'made a Normal Move';
    commitState(next, `${unit.name} ${label}.`);
  };

  const handleChargeRoll = (unit: W40kUnit, succeeded: boolean, rolledVal?: number) => {
    const isP1 = activePlayer === 1;
    const updated: W40kUnit = {
      ...unit,
      hasActedInPhase: true,
      hasCharged: succeeded,
      hasFightsFirst: succeeded ? true : unit.hasFightsFirst,
    };
    const next: W40kGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1 && u.id === unit.id ? updated : u)),
      p2Units: state.p2Units.map((u) => (!isP1 && u.id === unit.id ? updated : u)),
    };
    commitState(
      next,
      `${unit.name} Charge${rolledVal ? ` (2D6 = ${rolledVal})` : ''}: ${
        succeeded ? 'SUCCESS — gains Fights First!' : 'FAILED — remains stationary.'
      }`
    );
  };

  const handleScoreSecondary = (player: PlayerIndex, secId: string, vp: number) => {
    const list = player === 1 ? state.p1Secondaries : state.p2Secondaries;
    const res = scoreW40kSecondary(list, secId, vp);
    const next = { ...state };
    if (player === 1) {
      next.p1Secondaries = res.secondaries;
      next.p1SecondaryVp = Math.min(40, next.p1SecondaryVp + res.totalSecondaryVpAdded);
    } else {
      next.p2Secondaries = res.secondaries;
      next.p2SecondaryVp = Math.min(40, next.p2SecondaryVp + res.totalSecondaryVpAdded);
    }
    commitState(next, `${player === 1 ? p1Name : p2Name} scored +${res.totalSecondaryVpAdded} Secondary VP.`);
  };

  const handleDiscardSecondary = (player: PlayerIndex, secId: string) => {
    const list = player === 1 ? state.p1Secondaries : state.p2Secondaries;
    const cp = player === 1 ? state.p1Cp : state.p2Cp;
    const res = discardW40kSecondaryForCp(list, secId, cp);
    const next = { ...state };
    if (player === 1) {
      next.p1Secondaries = res.secondaries;
      next.p1Cp = res.newCp;
    } else {
      next.p2Secondaries = res.secondaries;
      next.p2Cp = res.newCp;
    }
    commitState(next, `${player === 1 ? p1Name : p2Name} discarded Secondary Mission for +1 CP.`);
  };

  const handleDrawSecondary = (player: PlayerIndex) => {
    const current = player === 1 ? state.p1Secondaries : state.p2Secondaries;
    const usedIds = new Set(current.map((s) => s.id));
    const available = SAMPLE_W40K_SECONDARIES.filter((s) => !usedIds.has(s.id));
    if (available.length === 0) return;
    const drawn = { ...available[Math.floor(Math.random() * available.length)] };
    const next = { ...state };
    if (player === 1) next.p1Secondaries = [...next.p1Secondaries.filter((s) => !s.isDiscarded), drawn];
    else next.p2Secondaries = [...next.p2Secondaries.filter((s) => !s.isDiscarded), drawn];
    commitState(next, `${player === 1 ? p1Name : p2Name} drew Tactical Secondary: ${drawn.title}.`);
  };

  const handleAddEffect = (name: string, effectText: string, expiresAt: W40kActiveEffect['expiresAt'], target = 'Army / Target Unit') => {
    const newEff: W40kActiveEffect = {
      id: `eff_${Date.now()}`,
      name,
      ownerPlayer: activePlayer,
      targetDescription: target,
      effectText,
      expiresAt,
      createdRound: state.battleRound,
    };
    commitState(
      { ...state, activeEffects: [...(state.activeEffects || []), newEff] },
      `Activated ${name} (${target}).`
    );
  };

  const handleRemoveEffect = (id: string) => {
    commitState(
      { ...state, activeEffects: (state.activeEffects || []).filter((e) => e.id !== id) },
      'Removed active battlefield effect.'
    );
  };

  const renderUnitCard = (unit: W40kUnit, isP1Unit: boolean) => {
    const isDestroyed = unit.modelCount <= 0;
    const belowHalf = isW40kUnitBelowHalfStrength(unit);
    const effOc = getW40kUnitEffectiveOc(unit);
    const canAttackThisPhase =
      !isDestroyed &&
      !unit.inReserves &&
      ((state.phase === 'shooting' && isP1Unit === (activePlayer === 1)) ||
        state.phase === 'fight');

    return (
      <div
        key={unit.id}
        className={`p-3 rounded-sm border transition-all space-y-2 ${
          isDestroyed
            ? 'bg-[#0d1014] border-[#1f262e] opacity-50'
            : unit.isBattleShocked
            ? 'bg-rose-950/20 border-rose-500/50'
            : 'bg-[#12171e] border-[#2b3440]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`font-bold text-xs ${isDestroyed ? 'line-through text-slate-500' : 'text-white'}`}>
                {unit.name}
              </span>
              {unit.isWarlord && (
                <span className="px-1 py-0.5 rounded-sm bg-[#d99b26]/20 border border-[#d99b26]/60 text-[9px] font-mono text-[#d99b26] font-bold">
                  WL
                </span>
              )}
              {unit.inReserves && !isDestroyed && (
                <span className="px-1.5 py-0.5 rounded-sm bg-sky-950/70 border border-sky-500/40 text-[9px] font-mono text-sky-300 uppercase">
                  Reserves
                </span>
              )}
              {unit.isBattleShocked && !isDestroyed && (
                <span className="px-1.5 py-0.5 rounded-sm bg-rose-950/80 border border-rose-500/50 text-[9px] font-mono text-rose-300 uppercase">
                  Battle-Shocked (OC 0)
                </span>
              )}
              {belowHalf && !isDestroyed && (
                <span className="px-1.5 py-0.5 rounded-sm bg-amber-950/70 border border-amber-500/40 text-[9px] font-mono text-amber-300 uppercase">
                  Below Half
                </span>
              )}
              {unit.hasCharged && !isDestroyed && (
                <span className="px-1.5 py-0.5 rounded-sm bg-emerald-950/70 border border-emerald-500/40 text-[9px] font-mono text-emerald-300 uppercase">
                  Charged · Fights First
                </span>
              )}
            </div>
            <div className="font-mono text-[10px] text-slate-400 mt-0.5">
              Models: <strong className="text-white">{unit.modelCount}/{unit.initialModelCount}</strong> ·
              W: <strong className="text-white">{unit.currentWoundsOnActiveModel}/{unit.woundsPerModel}</strong> ·
              T{unit.toughness} · Sv {unit.save}{unit.invulnerableSave ? `/${unit.invulnerableSave}++` : ''} ·
              OC <strong className={effOc === 0 ? 'text-rose-400' : 'text-emerald-400'}>{effOc}</strong>
            </div>
          </div>

          {onSelectUnitForContext && !isDestroyed && (
            <button
              type="button"
              onClick={() => onSelectUnitForContext(unit.name)}
              title="Ask AI Rules Referee about this unit"
              className="p-1 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-[#d99b26] border border-[#323d4b] shrink-0"
            >
              <BookOpen className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Manual Wound / Model Controls + Phase Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#202730]">
          <div className="flex items-center space-x-1">
            <button
              type="button"
              disabled={isDestroyed}
              onClick={() => handleManualDamage(unit, isP1Unit, 1)}
              className="px-2 py-1 rounded-sm bg-[#241216] hover:bg-[#381920] text-rose-300 border border-rose-500/30 font-mono text-[10px] font-bold disabled:opacity-30"
            >
              -1 W
            </button>
            <button
              type="button"
              disabled={isDestroyed}
              onClick={() => handleManualDamage(unit, isP1Unit, unit.woundsPerModel)}
              className="px-2 py-1 rounded-sm bg-[#241216] hover:bg-[#381920] text-rose-300 border border-rose-500/30 font-mono text-[10px] font-bold disabled:opacity-30"
            >
              -1 Model
            </button>
            <button
              type="button"
              disabled={isDestroyed || unit.currentWoundsOnActiveModel >= unit.woundsPerModel}
              onClick={() => handleHealWound(unit, isP1Unit)}
              className="px-2 py-1 rounded-sm bg-[#14241c] hover:bg-[#1d3529] text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold disabled:opacity-30"
            >
              +1 W
            </button>
            {unit.modelCount < unit.initialModelCount && (
              <button
                type="button"
                onClick={() => handleRestoreModel(unit, isP1Unit)}
                className="px-2 py-1 rounded-sm bg-[#14241c] hover:bg-[#1d3529] text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold"
              >
                +1 Model
              </button>
            )}
          </div>

          {canAttackThisPhase && (
            <button
              type="button"
              onClick={() => setCombatAttackerId(unit.id)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-[10px] font-black uppercase"
            >
              {state.phase === 'fight' ? <Sword className="h-3 w-3" /> : <Crosshair className="h-3 w-3" />}
              <span>{state.phase === 'fight' ? 'Fight' : 'Shoot'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {seatLockNotice && (
        <div className="p-3 rounded-sm bg-amber-950/60 border border-amber-500/50 text-xs text-amber-200 font-mono flex items-center space-x-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{seatLockNotice}</span>
        </div>
      )}

      {/* 2-Device Turn Lock Banner */}
      {isWaitingForOpponentTurn && (
        <div className="tabletop-card-active rounded-md p-4 border-l-4 border-l-sky-400 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400 animate-pulse shrink-0" />
            <div>
              <span className="font-mono text-[10px] font-black uppercase tracking-widest text-sky-300 block">
                2-DEVICE TURN LOCK · WATCHING LIVE
              </span>
              <p className="text-xs sm:text-sm font-bold text-white">
                {activePlayerName}&apos;s {currentPhaseMeta.name} Phase — your controls unlock automatically on your turn.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-sm bg-[#101418] border border-[#2b3440] font-mono text-[10px] text-slate-300 uppercase">
            Seat {lockedSeat} Standby
          </span>
        </div>
      )}

      {/* Battlefield Wipeout (Tabling) Banner */}
      {isWipeout && (
        <div className="tabletop-card-active rounded-md p-4 border-l-4 border-l-emerald-400 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] font-black uppercase tracking-widest text-emerald-400 block">
              ARMY WIPED OUT (TABLED)
            </span>
            <p className="text-xs text-slate-200">
              One army has 0 surviving models. Score any remaining rounds or conclude the match now!
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              commitState(
                { ...state, matchCompleted: true },
                'Army tabled! Match concluded and final VP locked.'
              )
            }
            className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono text-xs font-black uppercase"
          >
            <Trophy className="h-4 w-4" />
            <span>Conclude &amp; View Battle Report</span>
          </button>
        </div>
      )}

      {/* Top Scoreboard & Phase Stepper */}
      <div className="tabletop-card-active rounded-md p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2b3440]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[10px] font-black uppercase">
                BATTLE ROUND {state.battleRound} / {maxRounds}
              </span>
              <span className="font-mono text-xs font-bold text-white">
                {activePlayerName}&apos;s Turn ({activePlayer === 1 ? p1Faction : p2Faction})
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                · {state.mapConfig?.deploymentMap || 'Crucible of Battle'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#1a180d] hover:bg-[#292412] text-amber-300 border border-amber-500/40 font-mono text-[10px] font-bold uppercase"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo ({undoStack.length})</span>
              </button>
            )}
            {onOpenMapGuide && (
              <button
                type="button"
                onClick={onOpenMapGuide}
                className="px-2.5 py-1.5 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[#d99b26] border border-[#d99b26]/40 font-mono text-[10px] font-bold uppercase"
              >
                Map Guide
              </button>
            )}
            <button
              type="button"
              disabled={isWaitingForOpponentTurn}
              onClick={handleAdvancePhase}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase disabled:opacity-40"
            >
              <span>
                {state.phase === 'fight' && state.fightStep === 'fights_first'
                  ? 'Next: Remaining Combats'
                  : state.phase === 'fight'
                  ? state.turnCompletedInRound === 0
                    ? `End Turn → ${defenderName}`
                    : state.battleRound >= maxRounds
                    ? 'Finish Battle Round 5'
                    : `Start Battle Round ${state.battleRound + 1}`
                  : `Next: ${W40K_PHASES[currentPhaseIndex + 1]?.name} Phase`}
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 5-Phase Progress Bar */}
        <div className="grid grid-cols-5 gap-1.5">
          {W40K_PHASES.map((ph, idx) => {
            const active = ph.id === state.phase;
            const done = idx < currentPhaseIndex;
            return (
              <div
                key={ph.id}
                className={`p-2 rounded-sm border text-center font-mono text-[10px] font-bold uppercase ${
                  active
                    ? 'bg-[#d99b26]/20 border-[#d99b26] text-[#d99b26]'
                    : done
                    ? 'bg-emerald-950/30 border-emerald-700/40 text-emerald-300'
                    : 'bg-[#101418] border-[#242c36] text-slate-500'
                }`}
              >
                <span className="hidden sm:inline">{idx + 1}. </span>
                {ph.name}
              </div>
            );
          })}
        </div>

        {/* Live Compact Score & CP Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {([1, 2] as const).map((pl) => {
            const isP1 = pl === 1;
            const name = isP1 ? p1Name : p2Name;
            const fac = isP1 ? p1Faction : p2Faction;
            const cp = isP1 ? state.p1Cp : state.p2Cp;
            const prim = isP1 ? state.p1PrimaryVp : state.p2PrimaryVp;
            const sec = isP1 ? state.p1SecondaryVp : state.p2SecondaryVp;
            const tot = isP1 ? p1TotalVp : p2TotalVp;
            return (
              <div
                key={pl}
                className={`p-3 rounded-sm border flex items-center justify-between gap-2 ${
                  activePlayer === pl
                    ? 'bg-[#171e27] border-[#d99b26]/60'
                    : 'bg-[#11151b] border-[#242c36]'
                }`}
              >
                <div>
                  <div className="font-bold text-white flex items-center space-x-1.5">
                    <span>{name}</span>
                    {activePlayer === pl && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {fac} · Pri {prim}/50 · Sec {sec}/40
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-1 bg-[#0b0f14] px-2 py-1 rounded-sm border border-[#28313d] font-mono">
                    <span className="text-[10px] text-slate-400">CP</span>
                    <button type="button" onClick={() => handleModifyCp(pl, -1)} className="text-slate-400 hover:text-white px-1">-</button>
                    <strong className="text-[#d99b26]">{cp}</strong>
                    <button type="button" onClick={() => handleModifyCp(pl, 1)} className="text-slate-400 hover:text-white px-1">+</button>
                  </div>
                  <div className="text-right font-mono">
                    <strong className="text-xl text-white leading-none">{tot}</strong>
                    <span className="block text-[9px] text-slate-400 uppercase">VP</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ================================================================ */}
      {/* ACTIVE PHASE GUIDED COACHING PANEL                               */}
      {/* ================================================================ */}
      <div
        className={`tabletop-card rounded-md p-5 space-y-4 ${
          isWaitingForOpponentTurn ? 'opacity-65 pointer-events-none select-none' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#242c36] pb-3">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26]">
              GUIDED PHASE ASSISTANT · {currentPhaseMeta.name.toUpperCase()} PHASE
            </span>
            <p className="text-xs text-slate-300 mt-1">{currentPhaseMeta.description}</p>
          </div>
        </div>

        {/* PHASE 1: COMMAND PHASE (Battle-shock + Primary Mission Scoring Guide) */}
        {state.phase === 'command' && (
          <div className="space-y-4">
            {/* Step 1: Battle-shock */}
            <div className="p-3.5 rounded-sm bg-[#11151b] border border-[#2b3440] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase text-amber-300 flex items-center space-x-1.5">
                  <Skull className="h-4 w-4" />
                  <span>1. Battle-Shock Step (Below Half-Strength Units: {belowHalfUnits.length})</span>
                </span>
                <div className="flex items-center space-x-1.5 text-xs font-mono">
                  <span className="text-slate-400">2D6 Roll:</span>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={shockRollInput}
                    onChange={(e) => setShockRollInput(parseInt(e.target.value, 10) || 7)}
                    className="w-14 px-2 py-1 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white text-center"
                  />
                </div>
              </div>
              {belowHalfUnits.length === 0 ? (
                <p className="text-xs text-emerald-300 font-mono">
                  ✓ No units are Below Half-strength — skip Battle-shock tests!
                </p>
              ) : (
                <div className="space-y-2">
                  {belowHalfUnits.map((u) => (
                    <div
                      key={u.id}
                      className="p-2.5 rounded-sm bg-[#181e26] border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <strong className="text-white">{u.name}</strong>{' '}
                        <span className="font-mono text-[11px] text-amber-300">
                          (Need {u.leadership || 7}+ on 2D6)
                        </span>
                      </div>
                      <div className="flex space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleBattleShock(u, activePlayer === 1, shockRollInput)}
                          className="px-2.5 py-1 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[10px] font-black uppercase"
                        >
                          Apply Roll ({shockRollInput})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleBattleShock(
                              u,
                              activePlayer === 1,
                              Math.floor(1 + Math.random() * 6) + Math.floor(1 + Math.random() * 6)
                            )
                          }
                          className="px-2.5 py-1 rounded-sm bg-[#202730] text-slate-200 border border-[#3a4654] font-mono text-[10px] font-bold uppercase"
                        >
                          Roll 2D6
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Guided Primary Mission VP Scoring */}
            <div className="p-3.5 rounded-sm bg-[#11151b] border border-emerald-600/40 space-y-2.5">
              <div className="flex items-center space-x-1.5 font-mono text-xs font-bold uppercase text-emerald-400">
                <Target className="h-4 w-4" />
                <span>2. Primary Mission VP Scoring (Rounds 2–5)</span>
              </div>
              {state.battleRound === 1 ? (
                <p className="text-xs text-slate-300">
                  <strong>Battle Round 1:</strong> Primary Missions do not score in Round 1. Focus on positioning your units onto Objectives and preparing Secondaries!
                </p>
              ) : (
                <div className="space-y-2.5 text-xs text-slate-300">
                  <div className="p-2.5 rounded-sm bg-[#0b0f14] border border-[#242c36] text-[11px] space-y-1">
                    <div className="flex items-center space-x-1 text-[#d99b26] font-mono font-bold">
                      <Info className="h-3.5 w-3.5" />
                      <span>How to Calculate Primary VP ({state.mapConfig?.primaryMission.split('(')[0].trim()}):</span>
                    </div>
                    <p>
                      Count total <strong>OC</strong> of non-Battle-shocked models within 3&quot; of each Objective edge. Strictly higher OC controls the objective (usually <strong>+5 VP per objective, max +15 VP per round, max 50 Primary VP total</strong>).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-white font-bold">
                      {activePlayerName} Primary VP: {activePlayer === 1 ? state.p1PrimaryVp : state.p2PrimaryVp} / 50
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[5, 10, 15].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => handleModifyPrimaryVp(activePlayer, pts)}
                          className="px-3 py-1.5 rounded-sm bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-500/50 font-mono text-xs font-black"
                        >
                          +{pts} VP
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleModifyPrimaryVp(activePlayer, -5)}
                        className="px-2.5 py-1.5 rounded-sm bg-[#202730] text-slate-300 border border-[#323d4b] font-mono text-xs"
                      >
                        -5
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PHASE 2: MOVEMENT PHASE */}
        {state.phase === 'movement' && (
          <div className="space-y-3">
            <div className="p-3 rounded-sm bg-[#11151b] border border-[#28313d] text-[11px] text-slate-300 flex items-start space-x-2">
              <Footprints className="h-4 w-4 text-[#d99b26] shrink-0 mt-0.5" />
              <span>
                Track unit moves below so the Shooting &amp; Charge phases remember which squads <strong>Advanced</strong> (only [ASSAULT] weapons) or <strong>Fell Back</strong>. Remember: Opponent may use <strong>Fire Overwatch (1 CP)</strong> after any move within 24&quot;!
              </span>
            </div>

            {reserveUnits.length > 0 && (
              <div className="p-3 rounded-sm bg-sky-950/30 border border-sky-500/40 space-y-2 text-xs">
                <span className="font-mono text-[10px] font-bold uppercase text-sky-300 block">
                  Reinforcements Step ({state.battleRound >= 2 ? 'Eligible to Arrive Now!' : 'Locked in Round 1'})
                </span>
                {reserveUnits.map((u) => (
                  <div key={u.id} className="flex items-center justify-between">
                    <span className="font-bold text-white">{u.name}</span>
                    <button
                      type="button"
                      disabled={state.battleRound < 2}
                      onClick={() => handleSetMovementState(u, 'arrive_reserves')}
                      className="px-3 py-1 rounded-sm bg-sky-500 hover:bg-sky-400 text-[#050a0e] font-mono text-[10px] font-black uppercase disabled:opacity-40"
                    >
                      Deploy from Reserves (&gt;9&quot; away)
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeUnits
                .filter((u) => u.modelCount > 0 && !u.inReserves)
                .map((u) => (
                  <div
                    key={u.id}
                    className="p-2.5 rounded-sm bg-[#11151b] border border-[#2b3440] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <strong className="text-white">{u.name}</strong>
                      <span className="font-mono text-[10px] text-slate-400 ml-1.5">
                        M {u.movement || '6"'}
                      </span>
                    </div>
                    <div className="flex space-x-1">
                      <button
                        type="button"
                        onClick={() => handleSetMovementState(u, 'normal')}
                        className="px-2 py-1 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-slate-200 font-mono text-[10px]"
                      >
                        Move
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetMovementState(u, 'advance')}
                        className={`px-2 py-1 rounded-sm font-mono text-[10px] ${
                          u.advancedThisTurn
                            ? 'bg-amber-500 text-[#101418] font-bold'
                            : 'bg-[#1b222c] text-amber-300'
                        }`}
                      >
                        Advance
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetMovementState(u, 'fallback')}
                        className={`px-2 py-1 rounded-sm font-mono text-[10px] ${
                          u.fellBackThisTurn
                            ? 'bg-rose-500 text-white font-bold'
                            : 'bg-[#1b222c] text-rose-300'
                        }`}
                      >
                        Fall Back
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* PHASE 3: SHOOTING PHASE */}
        {state.phase === 'shooting' && (
          <div className="space-y-3">
            {combatAttacker ? (
              <W40kCombatResolver
                phase="shooting"
                attacker={combatAttacker}
                enemyUnits={opponentUnits}
                onApplyDamage={handleCombatDamage}
                onCancel={() => setCombatAttackerId(null)}
              />
            ) : (
              <div className="p-3 rounded-sm bg-[#11151b] border border-[#28313d] text-xs text-slate-300 flex items-center space-x-2">
                <Crosshair className="h-4 w-4 text-[#d99b26] shrink-0" />
                <span>
                  Click <strong>Shoot</strong> on any of {activePlayerName}&apos;s squads below to open the guided To-Wound, AP/Cover/Invuln Save, and Casualty Resolver.
                </span>
              </div>
            )}
          </div>
        )}

        {/* PHASE 4: CHARGE PHASE */}
        {state.phase === 'charge' && (
          <div className="space-y-3">
            <div className="p-3 rounded-sm bg-[#11151b] border border-[#28313d] text-[11px] text-slate-300">
              Declare charges against enemy units within 12&quot;, then roll <strong>2D6</strong>. Successful chargers gain <strong>Fights First</strong> in the upcoming Fight Phase!
            </div>
            {chargeRollResult && (
              <div className="p-2.5 rounded-sm bg-[#1a222c] border border-[#d99b26]/50 text-xs font-mono text-[#d99b26]">
                2D6 Charge Roll for <strong>{chargeRollResult.unitName}</strong>: Rolled{' '}
                <strong className="text-white text-sm">{chargeRollResult.roll}&quot;</strong>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeUnits
                .filter((u) => u.modelCount > 0 && !u.inReserves && !u.fellBackThisTurn)
                .map((u) => (
                  <div
                    key={u.id}
                    className="p-2.5 rounded-sm bg-[#11151b] border border-[#2b3440] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <strong className="text-white">{u.name}</strong>
                    <div className="flex space-x-1">
                      <button
                        type="button"
                        onClick={() => {
                          const r = Math.floor(1 + Math.random() * 6) + Math.floor(1 + Math.random() * 6);
                          setChargeRollResult({ unitName: u.name, roll: r });
                        }}
                        className="px-2 py-1 rounded-sm bg-[#1b222c] text-amber-300 border border-[#323d4b] font-mono text-[10px]"
                      >
                        Roll 2D6
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChargeRoll(u, true, chargeRollResult?.unitName === u.name ? chargeRollResult.roll : undefined)}
                        className="px-2 py-1 rounded-sm bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 font-mono text-[10px] font-bold"
                      >
                        Succeeded
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChargeRoll(u, false)}
                        className="px-2 py-1 rounded-sm bg-[#241216] text-rose-300 border border-rose-500/40 font-mono text-[10px]"
                      >
                        Failed
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* PHASE 5: FIGHT PHASE (Fights First -> Remaining Combats) */}
        {state.phase === 'fight' && (
          <div className="space-y-3">
            <div className="p-3 rounded-sm bg-rose-950/25 border border-rose-500/40 text-xs text-slate-200 space-y-1">
              <div className="font-mono text-[11px] font-black uppercase text-rose-300">
                {state.fightStep === 'fights_first'
                  ? 'Step 1 of 2: FIGHTS FIRST (Chargers & Native Fights First)'
                  : 'Step 2 of 2: REMAINING COMBATS'}
              </div>
              <p className="text-[11px] text-slate-300">
                Official Order: <strong>{defenderName} (non-active player)</strong> selects the first eligible unit to Pile In (3&quot;), Fight, and Consolidate (3&quot;), then alternate back and forth.
              </p>
            </div>

            {combatAttacker ? (
              <W40kCombatResolver
                phase="fight"
                attacker={combatAttacker}
                enemyUnits={state.p1Units.some((u) => u.id === combatAttacker.id) ? state.p2Units : state.p1Units}
                onApplyDamage={handleCombatDamage}
                onCancel={() => setCombatAttackerId(null)}
              />
            ) : (
              <p className="text-xs text-slate-400">
                Click <strong>Fight</strong> on any engaged unit in either army below to resolve melee wounds.
              </p>
            )}
          </div>
        )}
      </div>

      {/* ================================================================ */}
      {/* ACTIVE STRATAGEMS, BUFFS & ARMY RULE EFFECTS TRACKER             */}
      {/* ================================================================ */}
      <div className="tabletop-card rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#d99b26] flex items-center space-x-1.5">
            <Flame className="h-3.5 w-3.5" />
            <span>Active Stratagems, Oath &amp; Battlefield Effects ({state.activeEffects?.length || 0})</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_W40K_EFFECTS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => handleAddEffect(p.name, p.effectText, p.expiresAt)}
                className="px-2 py-1 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[10px] font-mono text-slate-200 border border-[#323d4b]"
              >
                + {p.name}
              </button>
            ))}
          </div>
        </div>

        {(state.activeEffects || []).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(state.activeEffects || []).map((eff) => (
              <div
                key={eff.id}
                className="p-2.5 rounded-sm bg-[#11151b] border border-amber-500/40 flex items-start justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-amber-300">{eff.name}</span>{' '}
                  <span className="font-mono text-[9px] uppercase text-slate-400">
                    ({eff.expiresAt.replace(/_/g, ' ')})
                  </span>
                  <p className="text-[11px] text-slate-300 mt-0.5">{eff.effectText}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveEffect(eff.id)}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!customEffectName.trim()) return;
            handleAddEffect(
              customEffectName.trim(),
              customEffectTarget.trim() || 'Active buff/debuff',
              'end_of_turn',
              customEffectTarget.trim() || 'Target Unit'
            );
            setCustomEffectName('');
            setCustomEffectTarget('');
          }}
          className="flex flex-wrap gap-2 text-xs"
        >
          <input
            type="text"
            value={customEffectName}
            onChange={(e) => setCustomEffectName(e.target.value)}
            placeholder="Custom Stratagem / Debuff..."
            className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-sm bg-[#101418] border border-[#2b3440] text-white"
          />
          <input
            type="text"
            value={customEffectTarget}
            onChange={(e) => setCustomEffectTarget(e.target.value)}
            placeholder="Target unit or note..."
            className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-sm bg-[#101418] border border-[#2b3440] text-white"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-[#d99b26] border border-[#3a4654] font-mono text-[11px] font-bold uppercase"
          >
            + Add
          </button>
        </form>
      </div>

      {/* ================================================================ */}
      {/* SECONDARY MISSIONS PANEL                                         */}
      {/* ================================================================ */}
      <div className="tabletop-card rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase text-white flex items-center space-x-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
            <span>{activePlayerName}&apos;s Secondary Missions (Max 40 Secondary VP)</span>
          </span>
          <button
            type="button"
            onClick={() => handleDrawSecondary(activePlayer)}
            className="px-2.5 py-1 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-[#d99b26] border border-[#d99b26]/40 font-mono text-[10px] font-bold uppercase"
          >
            + Draw Tactical Secondary
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activeSecondaries
            .filter((s) => !s.isDiscarded)
            .map((sec) => (
              <div
                key={sec.id}
                className="p-3 rounded-sm bg-[#11151b] border border-[#2b3440] space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-white">{sec.title}</strong>
                  <span className="font-mono font-bold text-[#d99b26]">
                    {sec.currentVp} / {sec.vpAvailable} VP
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{sec.description}</p>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex space-x-1">
                    {[2, 3, 4].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => handleScoreSecondary(activePlayer, sec.id, v)}
                        className="px-2 py-1 rounded-sm bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-600/40 font-mono text-[10px] font-bold"
                      >
                        +{v} VP
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDiscardSecondary(activePlayer, sec.id)}
                    className="px-2 py-1 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-amber-300 border border-[#323d4b] font-mono text-[10px]"
                  >
                    Discard (+1 CP)
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* ================================================================ */}
      {/* BOTH ARMIES UNIT TRACKERS                                        */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="tabletop-card rounded-md p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#242c36] pb-2">
            <span className="font-mono text-xs font-black uppercase text-sky-400">
              {p1Name} · {p1Faction}
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {state.p1Units.filter((u) => u.modelCount > 0).length}/{state.p1Units.length} Units Alive
            </span>
          </div>
          <div className="space-y-2">{state.p1Units.map((u) => renderUnitCard(u, true))}</div>
        </div>

        <div className="tabletop-card rounded-md p-4 space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#242c36] pb-2">
            <span className="font-mono text-xs font-black uppercase text-rose-400">
              {p2Name} · {p2Faction}
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {state.p2Units.filter((u) => u.modelCount > 0).length}/{state.p2Units.length} Units Alive
            </span>
          </div>
          <div className="space-y-2">{state.p2Units.map((u) => renderUnitCard(u, false))}</div>
        </div>
      </div>

      {onRequestEndMatch && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onRequestEndMatch}
            className="text-xs font-mono text-slate-400 hover:text-rose-300 underline"
          >
            End, Concede, or Restart Setup →
          </button>
        </div>
      )}
    </div>
  );
}
