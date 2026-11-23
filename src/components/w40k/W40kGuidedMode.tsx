'use client';

import React, { useState } from 'react';
import {
  W40kGameState,
  W40kUnit,
  W40kPhase,
  PlayerIndex,
  W40kSecondaryMission,
} from '@/lib/types';
import { W40K_PHASES } from '@/lib/constants';
import {
  advanceW40kPhase,
  applyDamageToW40kUnit,
  resolveBattleShockTest,
  scoreW40kSecondary,
  discardW40kSecondaryForCp,
} from '@/lib/w40kEngine';
import {
  Shield,
  Zap,
  Sword,
  Target,
  Skull,
  ChevronRight,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Plus,
  Minus,
  CheckCircle,
  Clock,
} from 'lucide-react';

interface W40kGuidedModeProps {
  state: W40kGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onUpdateState: (newState: W40kGameState, logEntry?: string) => void;
  onSelectUnitForContext?: (unitName: string) => void;
}

export function W40kGuidedMode({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onUpdateState,
  onSelectUnitForContext,
}: W40kGuidedModeProps) {
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [diceInput, setDiceInput] = useState<number>(7);

  const activePlayer = state.activePlayer;
  const activePlayerName = activePlayer === 1 ? p1Name : p2Name;
  const activeUnits = activePlayer === 1 ? state.p1Units : state.p2Units;
  const opponentUnits = activePlayer === 1 ? state.p2Units : state.p1Units;

  const currentPhaseIndex = W40K_PHASES.findIndex((p) => p.id === state.phase);
  const currentPhaseMeta = W40K_PHASES[currentPhaseIndex];

  // Advance Phase
  const handleAdvancePhase = () => {
    const result = advanceW40kPhase(state);
    onUpdateState(result.newState, result.logMessage);
  };

  // Modify CP
  const handleModifyCp = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1Cp = Math.max(0, next.p1Cp + delta);
    else next.p2Cp = Math.max(0, next.p2Cp + delta);
    onUpdateState(next, `Player ${player} CP adjusted to ${player === 1 ? next.p1Cp : next.p2Cp}`);
  };

  // Modify Primary VP
  const handleModifyPrimaryVp = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1PrimaryVp = Math.max(0, next.p1PrimaryVp + delta);
    else next.p2PrimaryVp = Math.max(0, next.p2PrimaryVp + delta);
    onUpdateState(next, `Player ${player} Primary VP updated to ${player === 1 ? next.p1PrimaryVp : next.p2PrimaryVp}`);
  };

  // Unit Damage Allocation
  const handleDamageUnit = (unit: W40kUnit, isP1Unit: boolean, damagePoints: number) => {
    const { unit: updatedUnit, modelsLost, isDestroyed } = applyDamageToW40kUnit(unit, damagePoints);
    const next = { ...state };
    const list = isP1Unit ? next.p1Units : next.p2Units;
    const idx = list.findIndex((u) => u.id === unit.id);
    if (idx !== -1) {
      list[idx] = updatedUnit;
      let log = `${unit.name} suffered ${damagePoints} damage.`;
      if (modelsLost > 0) log += ` Lost ${modelsLost} model(s).`;
      if (isDestroyed) log += ` Unit destroyed!`;
      onUpdateState(next, log);
    }
  };

  // Battle-shock roll resolution
  const handleBattleShockTest = (unit: W40kUnit, isP1Unit: boolean, roll: number) => {
    const { unit: updatedUnit, passed } = resolveBattleShockTest(unit, roll, 7);
    const next = { ...state };
    const list = isP1Unit ? next.p1Units : next.p2Units;
    const idx = list.findIndex((u) => u.id === unit.id);
    if (idx !== -1) {
      list[idx] = updatedUnit;
      const log = `${unit.name} Battle-shock test (Roll ${roll}): ${passed ? 'PASSED' : 'FAILED - OC 0 and no Stratagems'}`;
      onUpdateState(next, log);
    }
  };

  // Score Secondary
  const handleScoreSecondary = (player: PlayerIndex, secondaryId: string, vp: number) => {
    const next = { ...state };
    const secondaries = player === 1 ? next.p1Secondaries : next.p2Secondaries;
    const res = scoreW40kSecondary(secondaries, secondaryId, vp);
    if (player === 1) {
      next.p1Secondaries = res.secondaries;
      next.p1SecondaryVp += vp;
    } else {
      next.p2Secondaries = res.secondaries;
      next.p2SecondaryVp += vp;
    }
    onUpdateState(next, `Player ${player} scored +${vp} Secondary VP`);
  };

  // Discard Secondary for 1 CP
  const handleDiscardSecondary = (player: PlayerIndex, secondaryId: string) => {
    const next = { ...state };
    const secondaries = player === 1 ? next.p1Secondaries : next.p2Secondaries;
    const currentCp = player === 1 ? next.p1Cp : next.p2Cp;
    const res = discardW40kSecondaryForCp(secondaries, secondaryId, currentCp);
    if (player === 1) {
      next.p1Secondaries = res.secondaries;
      next.p1Cp = res.newCp;
    } else {
      next.p2Secondaries = res.secondaries;
      next.p2Cp = res.newCp;
    }
    onUpdateState(next, `Player ${player} discarded Secondary mission for +1 CP`);
  };

  return (
    <div className="space-y-4">
      {/* Active Phase Banner & Stepper */}
      <div className="rounded-2xl border border-w40k-border/40 bg-tactical-950 p-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-tactical-800">
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs uppercase tracking-wider text-w40k-amber font-bold">
                BATTLE ROUND {state.battleRound} of 5
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-xs font-semibold text-slate-300">
                Turn {state.turnCompletedInRound === 0 ? '1' : '2'} ({activePlayerName})
              </span>
            </div>
            <h2 className="text-xl font-black tracking-tight text-white capitalize mt-0.5">
              {state.phase} Phase
              {state.phase === 'fight' && (
                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {state.fightStep === 'fights_first' ? 'Step 1: Fights First' : 'Step 2: Remaining Combats'}
                </span>
              )}
            </h2>
          </div>

          {/* Advance Phase Button */}
          <button
            onClick={handleAdvancePhase}
            className="flex items-center space-x-2 rounded-xl bg-gradient-to-r from-w40k-amber to-amber-500 hover:from-amber-400 hover:to-amber-300 px-4 py-2.5 text-xs font-bold text-tactical-950 shadow-lg shadow-w40k-amber/20 transition-all"
          >
            <span>NEXT PHASE</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Phase Stepper Pills */}
        <div className="grid grid-cols-5 gap-1.5 pt-3">
          {W40K_PHASES.map((p, idx) => {
            const isCurrent = p.id === state.phase;
            const isPassed = idx < currentPhaseIndex;
            return (
              <div
                key={p.id}
                className={`py-1.5 px-1 rounded-lg text-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                  isCurrent
                    ? 'bg-w40k-amber text-tactical-950 shadow-md shadow-w40k-amber/30'
                    : isPassed
                    ? 'bg-tactical-900 text-slate-400 border border-tactical-800'
                    : 'bg-tactical-950 text-slate-600 border border-tactical-900'
                }`}
              >
                {p.name}
              </div>
            );
          })}
        </div>

        {/* Guided Phase Description & Checklist */}
        <div className="mt-3 rounded-xl bg-tactical-900/70 border border-tactical-800 p-3 text-xs">
          <p className="text-slate-300 font-medium">{currentPhaseMeta?.description}</p>

          {state.phase === 'command' && (
            <div className="mt-2 text-amber-300 text-[11px] flex items-center space-x-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Prompt: Any unit Below Half-strength must take a Battle-shock test (2D6 vs Ld).</span>
            </div>
          )}

          {state.phase === 'shooting' && (
            <div className="mt-2 text-cyan-300 text-[11px] flex items-center space-x-2">
              <Target className="h-4 w-4 shrink-0 text-cyan-400" />
              <span>Reminder: Check [HAZARDOUS] tests (1s deal 3 mortal wounds to Character or destroy model). Indirect Fire rolls of 1-3 always fail.</span>
            </div>
          )}

          {state.phase === 'fight' && state.fightStep === 'fights_first' && (
            <div className="mt-2 text-amber-300 text-[11px] flex items-center space-x-2">
              <Sword className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Fights First Step: Active player ({activePlayerName}) chooses first among charging or Fights First units.</span>
            </div>
          )}
        </div>
      </div>

      {/* Resource & Score Dashboard */}
      <div className="grid grid-cols-2 gap-3">
        {/* Player 1 Resource Bar */}
        <div className={`p-3 rounded-2xl border ${activePlayer === 1 ? 'border-amber-500/50 bg-amber-950/10' : 'border-tactical-800 bg-tactical-950'}`}>
          <div className="flex items-center justify-between text-xs mb-2">
            <div>
              <span className="font-bold text-white">{p1Name}</span>
              <span className="text-[10px] text-slate-400 block">{p1Faction}</span>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono font-bold text-amber-400">
                {state.p1PrimaryVp + state.p1SecondaryVp + (state.p1PaintBonus ? 10 : 0)} VP
              </span>
              <span className="text-[10px] text-slate-400 block">Total</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-tactical-800 text-xs">
            {/* CP Counter */}
            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-slate-400 font-medium">CP:</span>
              <span className="font-mono font-bold text-amber-400 text-sm">{state.p1Cp}</span>
              <div className="flex space-x-1">
                <button
                  onClick={() => handleModifyCp(1, -1)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  onClick={() => handleModifyCp(1, 1)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Primary VP */}
            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-slate-400 font-medium">Primary:</span>
              <span className="font-mono font-bold text-slate-200 text-sm">{state.p1PrimaryVp}</span>
              <div className="flex space-x-1">
                <button
                  onClick={() => handleModifyPrimaryVp(1, -4)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  -4
                </button>
                <button
                  onClick={() => handleModifyPrimaryVp(1, 4)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  +4
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Player 2 Resource Bar */}
        <div className={`p-3 rounded-2xl border ${activePlayer === 2 ? 'border-amber-500/50 bg-amber-950/10' : 'border-tactical-800 bg-tactical-950'}`}>
          <div className="flex items-center justify-between text-xs mb-2">
            <div>
              <span className="font-bold text-white">{p2Name}</span>
              <span className="text-[10px] text-slate-400 block">{p2Faction}</span>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono font-bold text-cyan-400">
                {state.p2PrimaryVp + state.p2SecondaryVp + (state.p2PaintBonus ? 10 : 0)} VP
              </span>
              <span className="text-[10px] text-slate-400 block">Total</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-tactical-800 text-xs">
            {/* CP Counter */}
            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-slate-400 font-medium">CP:</span>
              <span className="font-mono font-bold text-cyan-400 text-sm">{state.p2Cp}</span>
              <div className="flex space-x-1">
                <button
                  onClick={() => handleModifyCp(2, -1)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  onClick={() => handleModifyCp(2, 1)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Primary VP */}
            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-slate-400 font-medium">Primary:</span>
              <span className="font-mono font-bold text-slate-200 text-sm">{state.p2PrimaryVp}</span>
              <div className="flex space-x-1">
                <button
                  onClick={() => handleModifyPrimaryVp(2, -4)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  -4
                </button>
                <button
                  onClick={() => handleModifyPrimaryVp(2, 4)}
                  className="h-5 w-5 flex items-center justify-center rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300"
                >
                  +4
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Unit Datasheet & Wound Tracker */}
      <div className="rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-tactical-800 mb-3">
          <div className="flex items-center space-x-2">
            <Shield className="h-4 w-4 text-w40k-amber" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Active Combatants ({activePlayerName})
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">Tap unit to allocate wounds or check Battle-shock</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {activeUnits.map((unit) => {
            const isBelowHalf = unit.modelCount < Math.ceil(unit.initialModelCount / 2);
            const isDestroyed = unit.modelCount <= 0;
            return (
              <div
                key={unit.id}
                className={`p-3 rounded-xl border transition-all ${
                  isDestroyed
                    ? 'border-tactical-900 bg-tactical-950/40 opacity-40'
                    : unit.isBattleShocked
                    ? 'border-rose-500/60 bg-rose-950/20 shadow-md shadow-rose-950/20'
                    : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-1.5">
                      <span className="font-bold text-xs text-white">{unit.name}</span>
                      {unit.hasDeepStrike && (
                        <span className="text-[9px] px-1 rounded bg-purple-950 text-purple-300 border border-purple-800">
                          Deep Strike
                        </span>
                      )}
                      {unit.hasFightsFirst && (
                        <span className="text-[9px] px-1 rounded bg-amber-950 text-amber-300 border border-amber-800">
                          Fights First
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400">
                      T{unit.toughness} • Sv {unit.save} {unit.invulnerableSave ? `(${unit.invulnerableSave})` : ''} • {unit.points} pts
                    </span>
                  </div>

                  <div className="text-right">
                    <span className={`text-xs font-mono font-bold ${isDestroyed ? 'text-rose-500' : 'text-slate-200'}`}>
                      {unit.modelCount} / {unit.initialModelCount} Models
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      Active Model: {unit.currentWoundsOnActiveModel}/{unit.woundsPerModel} W
                    </span>
                  </div>
                </div>

                {/* Status Badges */}
                {unit.isBattleShocked && (
                  <div className="mt-2 flex items-center space-x-1 text-[10px] text-rose-400 font-bold bg-rose-950/40 px-2 py-0.5 rounded border border-rose-800">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    <span>BATTLE-SHOCKED (OC 0, No Stratagems)</span>
                  </div>
                )}

                {/* Wound Allocation Controls */}
                {!isDestroyed && (
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-tactical-800">
                    <div className="flex items-center space-x-1">
                      <span className="text-[10px] text-slate-400 mr-1">Allocate:</span>
                      <button
                        onClick={() => handleDamageUnit(unit, activePlayer === 1, 1)}
                        className="px-2 py-0.5 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-300 text-xs font-mono border border-tactical-700"
                      >
                        -1 W
                      </button>
                      <button
                        onClick={() => handleDamageUnit(unit, activePlayer === 1, unit.woundsPerModel)}
                        className="px-2 py-0.5 rounded bg-rose-950 hover:bg-rose-900 text-rose-300 text-xs font-mono border border-rose-800"
                        title="Destroy 1 full model"
                      >
                        -1 Model
                      </button>
                    </div>

                    {/* Battle-shock test button */}
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => {
                          const roll = Math.floor(Math.random() * 6 + 1) + Math.floor(Math.random() * 6 + 1);
                          handleBattleShockTest(unit, activePlayer === 1, roll);
                        }}
                        className={`text-[10px] px-2 py-1 rounded font-medium border ${
                          isBelowHalf
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                            : 'bg-tactical-800 text-slate-400 border-tactical-700 hover:text-white'
                        }`}
                      >
                        Roll Ld (2D6)
                      </button>
                      {onSelectUnitForContext && (
                        <button
                          onClick={() => onSelectUnitForContext(unit.name)}
                          className="p-1 rounded bg-tactical-800 hover:bg-tactical-700 text-amber-400"
                          title="Ask Referee about this unit"
                        >
                          <Sparkles className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Secondary Missions Tracker */}
      <div className="rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-tactical-800 mb-3">
          <div className="flex items-center space-x-2">
            <Target className="h-4 w-4 text-cyan-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Active Secondary Missions ({activePlayerName})
            </h3>
          </div>
          <span className="text-[11px] text-cyan-400 font-mono font-bold">
            Secondary VP: {activePlayer === 1 ? state.p1SecondaryVp : state.p2SecondaryVp}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(activePlayer === 1 ? state.p1Secondaries : state.p2Secondaries).map((sec) => (
            <div
              key={sec.id}
              className={`p-3 rounded-xl border ${
                sec.isDiscarded
                  ? 'border-tactical-900 bg-tactical-950/40 opacity-40'
                  : sec.isCompleted
                  ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
                  : 'border-tactical-800 bg-tactical-900'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">{sec.title}</h4>
                  <span className="text-[10px] text-slate-400">{sec.category}</span>
                </div>
                <span className="text-xs font-mono font-bold text-amber-400">
                  {sec.currentVp}/{sec.vpAvailable} VP
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300 leading-snug">{sec.description}</p>

              {!sec.isDiscarded && (
                <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-tactical-800">
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleScoreSecondary(activePlayer, sec.id, 2)}
                      className="px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-[10px] font-bold border border-emerald-800"
                    >
                      +2 VP
                    </button>
                    <button
                      onClick={() => handleScoreSecondary(activePlayer, sec.id, 4)}
                      className="px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 text-[10px] font-bold border border-emerald-800"
                    >
                      +4 VP
                    </button>
                  </div>

                  <button
                    onClick={() => handleDiscardSecondary(activePlayer, sec.id)}
                    className="text-[10px] text-slate-400 hover:text-amber-300 hover:underline"
                  >
                    Discard for +1 CP
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
