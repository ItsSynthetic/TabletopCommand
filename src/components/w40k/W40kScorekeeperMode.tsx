'use client';

import React from 'react';
import { W40kGameState, PlayerIndex } from '@/lib/types';
import { Plus, Minus, CheckCircle2, Shield, Zap, Target } from 'lucide-react';

interface W40kScorekeeperModeProps {
  state: W40kGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onUpdateState: (newState: W40kGameState, logMessage?: string) => void;
}

export function W40kScorekeeperMode({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onUpdateState,
}: W40kScorekeeperModeProps) {
  const p1Total = state.p1PrimaryVp + state.p1SecondaryVp + (state.p1PaintBonus ? 10 : 0);
  const p2Total = state.p2PrimaryVp + state.p2SecondaryVp + (state.p2PaintBonus ? 10 : 0);

  const updateCp = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1Cp = Math.max(0, next.p1Cp + delta);
    else next.p2Cp = Math.max(0, next.p2Cp + delta);
    onUpdateState(next, `Player ${player} CP adjusted to ${player === 1 ? next.p1Cp : next.p2Cp}`);
  };

  const updatePrimary = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1PrimaryVp = Math.max(0, Math.min(50, next.p1PrimaryVp + delta));
    else next.p2PrimaryVp = Math.max(0, Math.min(50, next.p2PrimaryVp + delta));
    onUpdateState(next);
  };

  const updateSecondary = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1SecondaryVp = Math.max(0, Math.min(40, next.p1SecondaryVp + delta));
    else next.p2SecondaryVp = Math.max(0, Math.min(40, next.p2SecondaryVp + delta));
    onUpdateState(next);
  };

  const togglePaintBonus = (player: PlayerIndex) => {
    const next = { ...state };
    if (player === 1) next.p1PaintBonus = !next.p1PaintBonus;
    else next.p2PaintBonus = !next.p2PaintBonus;
    onUpdateState(next);
  };

  const setRound = (round: number) => {
    const next = { ...state, battleRound: round };
    onUpdateState(next, `Battle Round set to ${round}`);
  };

  return (
    <div className="space-y-4">
      {/* Round Quick Selector */}
      <div className="flex items-center justify-between rounded-2xl border border-tactical-800 bg-tactical-950 p-3 shadow-xl">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Battle Round:</span>
        <div className="flex space-x-2">
          {[1, 2, 3, 4, 5].map((r) => (
            <button
              key={r}
              onClick={() => setRound(r)}
              className={`h-9 w-9 rounded-xl font-mono text-xs font-bold transition-all ${
                state.battleRound === r
                  ? 'bg-amber-500 text-tactical-950 shadow-md shadow-amber-500/20'
                  : 'bg-tactical-900 text-slate-400 hover:text-white border border-tactical-800'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* High-Contrast Score Matrix */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* Player 1 Card */}
        <div className="rounded-2xl border border-amber-500/30 bg-tactical-950 p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-tactical-800 pb-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-white truncate">{p1Name}</h3>
              <p className="text-[11px] text-amber-400/80">{p1Faction}</p>
            </div>
            <div className="text-right">
              <span className="font-mono text-3xl font-black text-amber-400">{p1Total}</span>
              <span className="block text-[10px] text-slate-400 uppercase font-semibold">Total VP</span>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="space-y-3">
            {/* CP */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-tactical-900 border border-tactical-800">
              <span className="text-xs font-medium text-slate-300">Command Points (CP)</span>
              <div className="flex items-center space-x-2">
                <span className="font-mono font-bold text-amber-400 text-base">{state.p1Cp}</span>
                <button
                  onClick={() => updateCp(1, -1)}
                  className="h-6 w-6 rounded bg-tactical-800 hover:bg-tactical-700 flex items-center justify-center text-slate-300"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  onClick={() => updateCp(1, 1)}
                  className="h-6 w-6 rounded bg-tactical-800 hover:bg-tactical-700 flex items-center justify-center text-slate-300"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Primary VP */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-tactical-900 border border-tactical-800">
              <div>
                <span className="text-xs font-medium text-slate-300 block">Primary VP</span>
                <span className="text-[10px] text-slate-500">Max 50 VP</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="font-mono font-bold text-slate-200 text-base mr-1">{state.p1PrimaryVp}</span>
                <button
                  onClick={() => updatePrimary(1, -4)}
                  className="px-2 py-1 rounded bg-tactical-800 hover:bg-tactical-700 text-xs font-mono text-slate-300"
                >
                  -4
                </button>
                <button
                  onClick={() => updatePrimary(1, 4)}
                  className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-xs font-mono text-amber-300 border border-amber-500/30"
                >
                  +4
                </button>
              </div>
            </div>

            {/* Secondary VP */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-tactical-900 border border-tactical-800">
              <div>
                <span className="text-xs font-medium text-slate-300 block">Secondary VP</span>
                <span className="text-[10px] text-slate-500">Max 40 VP</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="font-mono font-bold text-slate-200 text-base mr-1">{state.p1SecondaryVp}</span>
                <button
                  onClick={() => updateSecondary(1, -2)}
                  className="px-2 py-1 rounded bg-tactical-800 hover:bg-tactical-700 text-xs font-mono text-slate-300"
                >
                  -2
                </button>
                <button
                  onClick={() => updateSecondary(1, 2)}
                  className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-xs font-mono text-amber-300 border border-amber-500/30"
                >
                  +2
                </button>
              </div>
            </div>

            {/* Battle-Ready Paint Bonus (+10 VP) */}
            <button
              onClick={() => togglePaintBonus(1)}
              className={`w-full flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${
                state.p1PaintBonus
                  ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
                  : 'border-tactical-800 bg-tactical-900 text-slate-400'
              }`}
            >
              <span>Battle-Ready Paint (+10 VP)</span>
              <CheckCircle2 className={`h-4 w-4 ${state.p1PaintBonus ? 'text-emerald-400' : 'text-slate-600'}`} />
            </button>
          </div>
        </div>

        {/* Player 2 Card */}
        <div className="rounded-2xl border border-cyan-500/30 bg-tactical-950 p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-tactical-800 pb-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-white truncate">{p2Name}</h3>
              <p className="text-[11px] text-cyan-400/80">{p2Faction}</p>
            </div>
            <div className="text-right">
              <span className="font-mono text-3xl font-black text-cyan-400">{p2Total}</span>
              <span className="block text-[10px] text-slate-400 uppercase font-semibold">Total VP</span>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="space-y-3">
            {/* CP */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-tactical-900 border border-tactical-800">
              <span className="text-xs font-medium text-slate-300">Command Points (CP)</span>
              <div className="flex items-center space-x-2">
                <span className="font-mono font-bold text-cyan-400 text-base">{state.p2Cp}</span>
                <button
                  onClick={() => updateCp(2, -1)}
                  className="h-6 w-6 rounded bg-tactical-800 hover:bg-tactical-700 flex items-center justify-center text-slate-300"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  onClick={() => updateCp(2, 1)}
                  className="h-6 w-6 rounded bg-tactical-800 hover:bg-tactical-700 flex items-center justify-center text-slate-300"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Primary VP */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-tactical-900 border border-tactical-800">
              <div>
                <span className="text-xs font-medium text-slate-300 block">Primary VP</span>
                <span className="text-[10px] text-slate-500">Max 50 VP</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="font-mono font-bold text-slate-200 text-base mr-1">{state.p2PrimaryVp}</span>
                <button
                  onClick={() => updatePrimary(2, -4)}
                  className="px-2 py-1 rounded bg-tactical-800 hover:bg-tactical-700 text-xs font-mono text-slate-300"
                >
                  -4
                </button>
                <button
                  onClick={() => updatePrimary(2, 4)}
                  className="px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-mono text-cyan-300 border border-cyan-500/30"
                >
                  +4
                </button>
              </div>
            </div>

            {/* Secondary VP */}
            <div className="flex items-center justify-between p-2 rounded-xl bg-tactical-900 border border-tactical-800">
              <div>
                <span className="text-xs font-medium text-slate-300 block">Secondary VP</span>
                <span className="text-[10px] text-slate-500">Max 40 VP</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="font-mono font-bold text-slate-200 text-base mr-1">{state.p2SecondaryVp}</span>
                <button
                  onClick={() => updateSecondary(2, -2)}
                  className="px-2 py-1 rounded bg-tactical-800 hover:bg-tactical-700 text-xs font-mono text-slate-300"
                >
                  -2
                </button>
                <button
                  onClick={() => updateSecondary(2, 2)}
                  className="px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-xs font-mono text-cyan-300 border border-cyan-500/30"
                >
                  +2
                </button>
              </div>
            </div>

            {/* Battle-Ready Paint Bonus (+10 VP) */}
            <button
              onClick={() => togglePaintBonus(2)}
              className={`w-full flex items-center justify-between p-2 rounded-xl border text-xs transition-all ${
                state.p2PaintBonus
                  ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
                  : 'border-tactical-800 bg-tactical-900 text-slate-400'
              }`}
            >
              <span>Battle-Ready Paint (+10 VP)</span>
              <CheckCircle2 className={`h-4 w-4 ${state.p2PaintBonus ? 'text-emerald-400' : 'text-slate-600'}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
