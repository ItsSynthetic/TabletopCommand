'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { StarCraftGameState, StarCraftUnit, PlayerIndex } from '@/lib/types';
import {
  applyDamageToStarCraftUnit,
  healStarCraftUnit,
  calculateTotalActiveSupply,
  declareStrategicPass,
  resolveStarCraftRoundEnd,
} from '@/lib/starcraftEngine';
import { calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import {
  Plus,
  Minus,
  Flag,
  Target,
  Trophy,
  Undo2,
  ArrowRight,
  CheckCircle2,
  Heart,
  Shield,
  Flame,
} from 'lucide-react';

interface StarCraftScorekeeperModeProps {
  state: StarCraftGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onUpdateState: (newState: StarCraftGameState, logMessage?: string) => void;
  onRequestEndMatch?: () => void;
}

export function StarCraftScorekeeperMode({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onUpdateState,
  onRequestEndMatch,
}: StarCraftScorekeeperModeProps) {
  const [undoStack, setUndoStack] = useState<StarCraftGameState[]>([]);
  const [roundNotice, setRoundNotice] = useState<string>('');

  const maxRounds = state.mapConfig?.maxRounds || state.maxRounds || 5;
  const p1Supply = calculateTotalActiveSupply(state.p1Units);
  const p2Supply = calculateTotalActiveSupply(state.p2Units);
  const mpPreview = calculateStarCraftMatchPoints(state.p1Vp, state.p2Vp);

  const commit = (next: StarCraftGameState, logMessage?: string) => {
    setUndoStack((prev) => [JSON.parse(JSON.stringify(state)), ...prev].slice(0, 20));
    onUpdateState(next, logMessage);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [prev, ...rest] = undoStack;
    setUndoStack(rest);
    onUpdateState(prev, 'Undo: Reverted last scorekeeper action.');
  };

  // Match Completed Victory Screen
  if (state.matchCompleted) {
    const winnerText =
      state.p1Vp > state.p2Vp
        ? `${p1Name} (${p1Faction}) Wins!`
        : state.p2Vp > state.p1Vp
        ? `${p2Name} (${p2Faction}) Wins!`
        : 'Match Ended in a Draw!';

    return (
      <div className="sc-console-active rounded-md p-6 sm:p-8 text-center space-y-6">
        <div className="flex justify-center">
          <div className="h-14 w-14 rounded-sm bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Trophy className="h-7 w-7" />
          </div>
        </div>
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-400">
            Scorekeeper Match Complete • {maxRounds} Rounds
          </span>
          <h2 className="text-2xl font-black text-white mt-1">{winnerText}</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto">
          <div className="p-4 rounded-sm bg-[#07131c] border border-cyan-500/40 space-y-1">
            <span className="text-xs font-bold text-white block">{p1Name}</span>
            <span className="text-[11px] text-cyan-400 block">{p1Faction}</span>
            <div className="font-mono text-3xl font-black text-cyan-400 pt-1">{state.p1Vp} VP</div>
            <div className="text-xs font-mono text-slate-300">
              {mpPreview.p1Mp} MP • {mpPreview.p1Tp} TP • Supply: {p1Supply}
            </div>
          </div>

          <div className="p-4 rounded-sm bg-[#07131c] border border-purple-500/40 space-y-1">
            <span className="text-xs font-bold text-white block">{p2Name}</span>
            <span className="text-[11px] text-purple-400 block">{p2Faction}</span>
            <div className="font-mono text-3xl font-black text-purple-400 pt-1">{state.p2Vp} VP</div>
            <div className="text-xs font-mono text-slate-300">
              {mpPreview.p2Mp} MP • {mpPreview.p2Tp} TP • Supply: {p2Supply}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono font-black text-xs uppercase"
          >
            Return to Command Hub
          </Link>
          <Link
            href="/tournaments"
            className="px-5 py-2.5 rounded-sm bg-[#0b2330] hover:bg-[#12384b] text-cyan-300 border border-cyan-500/40 font-mono font-bold text-xs uppercase"
          >
            View Tournaments
          </Link>
        </div>
      </div>
    );
  }

  const updateVp = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1Vp = Math.max(0, next.p1Vp + delta);
    else next.p2Vp = Math.max(0, next.p2Vp + delta);

    const res = calculateStarCraftMatchPoints(next.p1Vp, next.p2Vp);
    next.p1MatchPoints = res.p1Mp;
    next.p2MatchPoints = res.p2Mp;
    commit(next, `VP adjusted: ${p1Name} ${next.p1Vp} VP vs ${p2Name} ${next.p2Vp} VP.`);
  };

  const updateGas = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1Vespene = Math.max(0, next.p1Vespene + delta);
    else next.p2Vespene = Math.max(0, next.p2Vespene + delta);
    commit(next);
  };

  // 1-Tap Objective Control toggle (enforces living Supply check)
  const setObjectiveController = (objId: string, controller: 0 | 1 | 2) => {
    if (controller === 1 && p1Supply <= 0) return;
    if (controller === 2 && p2Supply <= 0) return;
    const next = {
      ...state,
      objectives: state.objectives.map((o) => {
        if (o.id !== objId) return o;
        return {
          ...o,
          controlledBy: controller,
          p1SupplyWithin3: controller === 1 ? Math.max(1, Math.min(2, p1Supply)) : 0,
          p2SupplyWithin3: controller === 2 ? Math.max(1, Math.min(2, p2Supply)) : 0,
        };
      }),
    };
    commit(next);
  };

  // Strategic Pass
  const handlePass = (player: PlayerIndex) => {
    if (state.passedPlayers.includes(player)) return;
    const res = declareStrategicPass(state, player);
    setRoundNotice(res.message);
    commit(res.newState, res.message);
  };

  // Sequential Round End & Harvest Gas (enforces StarCraft: TMG round-end rules)
  const handleScoreAndAdvanceRound = () => {
    const res = resolveStarCraftRoundEnd(state);
    setRoundNotice(res.message);
    commit(res.newState, res.message);
  };

  // Compact Squad Casualty / Heal handler
  const handleUnitDamage = (unit: StarCraftUnit, isP1: boolean, dmg: number) => {
    const res = applyDamageToStarCraftUnit(unit, dmg);
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1 && u.id === unit.id ? res.unit : { ...u })),
      p2Units: state.p2Units.map((u) => (!isP1 && u.id === unit.id ? res.unit : { ...u })),
    };
    commit(next, `${unit.name} took ${dmg} damage (${res.unit.modelCount} models left).`);
  };

  const handleUnitHeal = (unit: StarCraftUnit, isP1: boolean) => {
    const healed = healStarCraftUnit(unit, 1);
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => (isP1 && u.id === unit.id ? healed : { ...u })),
      p2Units: state.p2Units.map((u) => (!isP1 && u.id === unit.id ? healed : { ...u })),
    };
    commit(next, `Healed +1 HP/Shield on ${unit.name}.`);
  };

  const pendingP1RoundVp = state.objectives
    .filter((o) => o.controlledBy === 1)
    .reduce((s, o) => s + o.vpValue, 0);
  const pendingP2RoundVp = state.objectives
    .filter((o) => o.controlledBy === 2)
    .reduce((s, o) => s + o.vpValue, 0);

  return (
    <div className="space-y-4">
      {/* Round Progression & Strategic Pass Header (No Round Skipping!) */}
      <div className="sc-console rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400 block">
            Scorekeeper Mode • Rules-Enforced Fast Play
          </span>
          <div className="flex items-center space-x-2 mt-0.5">
            <span className="font-mono text-lg font-black text-white">
              ROUND {state.activeRound} / {maxRounds}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-amber-950/60 text-amber-300 border border-amber-500/40">
              First Player: {state.firstPlayerToken === 1 ? p1Name : p2Name}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {undoStack.length > 0 && (
            <button
              onClick={handleUndo}
              className="flex items-center space-x-1 px-2.5 py-2 rounded-sm bg-[#1a180d] hover:bg-[#292412] text-amber-300 text-xs font-mono font-bold border border-amber-500/40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo</span>
            </button>
          )}

          <button
            onClick={handleScoreAndAdvanceRound}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono font-black text-xs uppercase"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {state.activeRound >= maxRounds
                ? `Score Final Round ${state.activeRound} & Finish`
                : `Score Round ${state.activeRound} & Harvest Gas`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          {onRequestEndMatch && (
            <button
              onClick={onRequestEndMatch}
              className="flex items-center space-x-1 px-3 py-2 rounded-sm bg-[#240e13] hover:bg-[#36141b] text-rose-300 text-xs font-mono font-bold uppercase border border-rose-500/40"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>End / Cancel</span>
            </button>
          )}
        </div>
      </div>

      {roundNotice && (
        <div className="p-3 rounded-sm bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 font-medium">
          {roundNotice}
        </div>
      )}

      {/* Dual Player Score & Vespene Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          {
            idx: 1 as PlayerIndex,
            name: p1Name,
            faction: p1Faction,
            vp: state.p1Vp,
            mp: mpPreview.p1Mp,
            tp: mpPreview.p1Tp,
            gas: state.p1Vespene,
            supply: p1Supply,
            pendingVp: pendingP1RoundVp,
            passed: state.passedPlayers.includes(1),
            border: 'border-cyan-500/40',
            text: 'text-cyan-400',
          },
          {
            idx: 2 as PlayerIndex,
            name: p2Name,
            faction: p2Faction,
            vp: state.p2Vp,
            mp: mpPreview.p2Mp,
            tp: mpPreview.p2Tp,
            gas: state.p2Vespene,
            supply: p2Supply,
            pendingVp: pendingP2RoundVp,
            passed: state.passedPlayers.includes(2),
            border: 'border-purple-500/40',
            text: 'text-purple-400',
          },
        ].map((p) => (
          <div key={p.idx} className={`sc-console rounded-md p-4 border ${p.border} space-y-3`}>
            <div className="flex items-center justify-between border-b border-[#143042] pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-white">{p.name}</h3>
                <p className={`text-[11px] font-mono ${p.text}`}>
                  {p.faction} • Active Supply: {p.supply}
                </p>
              </div>
              <div className="text-right">
                <span className={`font-mono text-3xl font-black ${p.text}`}>{p.vp}</span>
                <span className="block text-[10px] font-mono text-slate-400 uppercase">
                  VP ({p.mp} MP • {p.tp} TP)
                </span>
              </div>
            </div>

            {/* VP Quick Adjust */}
            <div className="flex items-center justify-between p-2 rounded-sm bg-[#07131c] border border-[#143042]">
              <span className="text-xs text-slate-300">
                Bonus VP{' '}
                {p.pendingVp > 0 && (
                  <span className="text-[10px] font-mono text-emerald-400">(+{p.pendingVp} Obj pending)</span>
                )}
              </span>
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => updateVp(p.idx, -1)}
                  className="px-2 py-1 rounded-sm bg-[#0d2230] hover:bg-[#143042] text-xs font-mono text-slate-300"
                >
                  -1
                </button>
                <button
                  onClick={() => updateVp(p.idx, 1)}
                  className="px-2 py-1 rounded-sm bg-[#0d2230] hover:bg-[#143042] text-xs font-mono text-cyan-300"
                >
                  +1
                </button>
                <button
                  onClick={() => updateVp(p.idx, 3)}
                  className="px-2 py-1 rounded-sm bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-mono text-cyan-300 border border-cyan-500/30"
                >
                  +3
                </button>
              </div>
            </div>

            {/* Vespene Gas + Strategic Pass */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 flex items-center justify-between p-2 rounded-sm bg-[#07131c] border border-[#143042]">
                <span className="text-xs text-slate-300">Gas</span>
                <div className="flex items-center space-x-1.5">
                  <span className="font-mono font-bold text-emerald-400 text-sm">{p.gas}</span>
                  <button
                    onClick={() => updateGas(p.idx, -1)}
                    className="h-6 w-6 rounded-sm bg-[#0d2230] hover:bg-[#143042] flex items-center justify-center text-slate-300"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => updateGas(p.idx, 1)}
                    className="h-6 w-6 rounded-sm bg-[#0d2230] hover:bg-[#143042] flex items-center justify-center text-slate-300"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <button
                disabled={p.passed}
                onClick={() => handlePass(p.idx)}
                className={`px-3 py-2 rounded-sm text-xs font-mono font-bold border flex items-center space-x-1 ${
                  p.passed
                    ? 'bg-amber-950/50 text-amber-300 border-amber-500/40 cursor-default'
                    : 'bg-[#0b1824] hover:bg-[#132939] text-slate-300 border-[#1d3d52]'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{p.passed ? 'Passed' : 'Pass'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 4 Objectives Control Matrix */}
      <div className="sc-console rounded-md p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#143042] pb-2">
          <span className="text-xs font-mono font-black uppercase text-cyan-300 flex items-center space-x-1.5">
            <Target className="h-4 w-4" />
            <span>Objective Control (3&quot; Supply — Auto-Scored on Round End)</span>
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            Control grants VP + 1 Vespene Gas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {state.objectives.map((obj) => (
            <div
              key={obj.id}
              className="p-2.5 rounded-sm bg-[#07131c] border border-[#143042] flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-bold text-white block">{obj.name}</span>
                <span className="text-[10px] font-mono text-amber-400">+{obj.vpValue} VP / +1 Gas</span>
              </div>
              <div className="flex items-center space-x-1">
                <button
                  disabled={p1Supply <= 0}
                  onClick={() => setObjectiveController(obj.id, 1)}
                  className={`px-2 py-1 rounded-sm text-[10px] font-mono font-bold border disabled:opacity-30 ${
                    obj.controlledBy === 1
                      ? 'bg-cyan-500 text-[#050a0e] border-cyan-400'
                      : 'bg-[#0b1824] text-slate-400 border-[#1d3d52]'
                  }`}
                >
                  P1
                </button>
                <button
                  onClick={() => setObjectiveController(obj.id, 0)}
                  className={`px-2 py-1 rounded-sm text-[10px] font-mono font-bold border ${
                    obj.controlledBy === 0
                      ? 'bg-slate-600 text-white border-slate-500'
                      : 'bg-[#0b1824] text-slate-400 border-[#1d3d52]'
                  }`}
                >
                  Contested
                </button>
                <button
                  disabled={p2Supply <= 0}
                  onClick={() => setObjectiveController(obj.id, 2)}
                  className={`px-2 py-1 rounded-sm text-[10px] font-mono font-bold border disabled:opacity-30 ${
                    obj.controlledBy === 2
                      ? 'bg-purple-500 text-[#050a0e] border-purple-400'
                      : 'bg-[#0b1824] text-slate-400 border-[#1d3d52]'
                  }`}
                >
                  P2
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Compact Squad Casualty & Dynamic Supply Tracker */}
      {(state.p1Units.length > 0 || state.p2Units.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[
            { isP1: true, label: `${p1Name} Squads`, units: state.p1Units, accent: 'text-cyan-400' },
            { isP1: false, label: `${p2Name} Squads`, units: state.p2Units, accent: 'text-purple-400' },
          ].map((roster) => (
            <div key={roster.label} className="sc-console rounded-md p-4 space-y-2">
              <h4 className={`text-xs font-mono font-black uppercase ${roster.accent}`}>
                {roster.label} (Quick Casualty &amp; Supply)
              </h4>
              <div className="space-y-1.5">
                {roster.units.map((u) => {
                  const dead = u.modelCount <= 0;
                  return (
                    <div
                      key={u.id}
                      className={`p-2 rounded-sm border flex items-center justify-between text-xs ${
                        dead
                          ? 'bg-[#050a0e] border-[#14222c] opacity-50'
                          : 'bg-[#07131c] border-[#143042]'
                      }`}
                    >
                      <div>
                        <span className={`font-bold ${dead ? 'line-through text-slate-500' : 'text-white'}`}>
                          {u.name}
                        </span>
                        <div className="text-[10px] font-mono text-slate-400 flex items-center space-x-2">
                          <span>
                            {u.modelCount}/{u.initialModelCount} Models
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center space-x-0.5 text-rose-300">
                            <Heart className="h-2.5 w-2.5" />
                            <span>
                              {u.currentHealthOnActiveModel}/{u.healthPerModel}
                            </span>
                          </span>
                          {u.shieldsPerModel ? (
                            <span className="inline-flex items-center space-x-0.5 text-cyan-300">
                              <Shield className="h-2.5 w-2.5" />
                              <span>
                                {u.currentShieldsOnActiveModel ?? 0}/{u.shieldsPerModel}
                              </span>
                            </span>
                          ) : null}
                          <span>• Sup: {u.currentSupply}</span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1">
                        <button
                          disabled={dead}
                          onClick={() => handleUnitDamage(u, roster.isP1, 1)}
                          className="px-2 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900 text-rose-200 border border-rose-500/30 font-mono text-[10px] font-bold disabled:opacity-30"
                        >
                          -1 HP
                        </button>
                        <button
                          disabled={dead}
                          onClick={() => handleUnitDamage(u, roster.isP1, u.healthPerModel)}
                          className="px-2 py-1 rounded-sm bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-500/40 font-mono text-[10px] font-bold disabled:opacity-30"
                        >
                          -1 Mdl
                        </button>
                        <button
                          onClick={() => handleUnitHeal(u, roster.isP1)}
                          className="px-2 py-1 rounded-sm bg-emerald-950/60 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold"
                          title="Heal +1 HP / Shield"
                        >
                          +1
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active Board Effects indicator if any exist from switching from Guided Mode */}
      {state.activeBoardEffects && state.activeBoardEffects.length > 0 && (
        <div className="sc-console rounded-md p-3 border-l-4 border-l-amber-400 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-amber-300 font-mono font-bold">
            <Flame className="h-4 w-4" />
            <span>
              Active Board Tokens ({state.activeBoardEffects.length}):{' '}
              {state.activeBoardEffects.map((e) => e.name).join(', ')}
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">Auto-expires on Round End</span>
        </div>
      )}
    </div>
  );
}
