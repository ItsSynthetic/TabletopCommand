'use client';

import React from 'react';
import { NecromundaFighter, NecromundaFighterStatus, NecromundaGameState, PlayerIndex } from '@/lib/types';
import {
  cloneNecromundaFighters,
  getEffectiveToughness,
  getNecromundaBottleThreshold,
  getNecromundaGangRating,
} from '@/lib/necromundaEngine';
import { NecromundaBattleReportCard } from './NecromundaBattleReportCard';
import {
  Plus,
  Minus,
  Crown,
  ShieldAlert,
  Trophy,
  Flame,
  Skull,
} from 'lucide-react';

interface NecromundaScorekeeperModeProps {
  state: NecromundaGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  lockedSeat?: PlayerIndex | null;
  onUpdateState: (newState: NecromundaGameState, logMessage?: string) => void;
  onRequestEndMatch?: () => void;
}

const STATUS_CYCLE: NecromundaFighterStatus[] = [
  'standing',
  'pinned',
  'seriously_injured',
  'broken',
  'out_of_action',
];

export function NecromundaScorekeeperMode({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  lockedSeat = null,
  onUpdateState,
  onRequestEndMatch,
}: NecromundaScorekeeperModeProps) {
  if (state.matchCompleted) {
    return (
      <NecromundaBattleReportCard
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onReopen={() =>
          onUpdateState({ ...state, matchCompleted: false }, 'Reopened Necromunda skirmish.')
        }
      />
    );
  }

  const p1Bottle = getNecromundaBottleThreshold(state.p1Fighters, state.p1StartingCrew);
  const p2Bottle = getNecromundaBottleThreshold(state.p2Fighters, state.p2StartingCrew);

  const adjustVp = (player: PlayerIndex, delta: number) => {
    const next = { ...state };
    if (player === 1) next.p1Vp = Math.max(0, next.p1Vp + delta);
    else next.p2Vp = Math.max(0, next.p2Vp + delta);
    onUpdateState(next, `P${player} Scenario VP adjusted to ${player === 1 ? next.p1Vp : next.p2Vp}`);
  };

  const toggleBottled = (player: PlayerIndex) => {
    const next = { ...state };
    if (player === 1) next.p1Bottled = !next.p1Bottled;
    else next.p2Bottled = !next.p2Bottled;
    const isNow = player === 1 ? next.p1Bottled : next.p2Bottled;
    onUpdateState(next, `Gang ${player} ${isNow ? 'BOTTLED OUT!' : 'Bottle status cleared.'}`);
  };

  const cycleFighterStatus = (player: PlayerIndex, fighterId: string) => {
    if (lockedSeat && lockedSeat !== player) return;
    const next: NecromundaGameState = {
      ...state,
      p1Fighters: cloneNecromundaFighters(state.p1Fighters),
      p2Fighters: cloneNecromundaFighters(state.p2Fighters),
    };
    const list = player === 1 ? next.p1Fighters : next.p2Fighters;
    const f = list.find((item) => item.id === fighterId);
    if (!f) return;
    const idx = STATUS_CYCLE.indexOf(f.status);
    const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    f.status = nextStatus;
    if (nextStatus === 'out_of_action') {
      f.isReady = false;
      f.currentWounds = 0;
    } else if (f.currentWounds === 0 && nextStatus === 'standing') {
      f.currentWounds = 1;
    }
    onUpdateState(next, `${f.name} status set to ${nextStatus.replace('_', ' ')}`);
  };

  const adjustFleshWound = (player: PlayerIndex, fighterId: string, delta: number) => {
    if (lockedSeat && lockedSeat !== player) return;
    const next: NecromundaGameState = {
      ...state,
      p1Fighters: cloneNecromundaFighters(state.p1Fighters),
      p2Fighters: cloneNecromundaFighters(state.p2Fighters),
    };
    const list = player === 1 ? next.p1Fighters : next.p2Fighters;
    const f = list.find((item) => item.id === fighterId);
    if (!f) return;
    f.fleshWounds = Math.max(0, (f.fleshWounds || 0) + delta);
    if (getEffectiveToughness(f) <= 0) {
      f.status = 'out_of_action';
      f.isReady = false;
      f.currentWounds = 0;
    }
    onUpdateState(
      next,
      `${f.name} Flesh Wounds: ${f.fleshWounds} (Eff T${getEffectiveToughness(f)})`
    );
  };

  const renderGangColumn = (
    player: PlayerIndex,
    name: string,
    faction: string,
    vp: number,
    bottled: boolean,
    bottleInfo: ReturnType<typeof getNecromundaBottleThreshold>,
    fighters: NecromundaFighter[]
  ) => {
    const canEditCrew = !lockedSeat || lockedSeat === player;
    return (
      <div className="rounded-2xl border border-orange-500/25 bg-[#120d0a] p-4 shadow-xl space-y-3">
        <div className="flex items-start justify-between border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-black text-white truncate">{name}</h3>
              {state.priorityPlayer === player && (
                <span className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/35">
                  <Crown className="w-2.5 h-2.5" /> Priority
                </span>
              )}
            </div>
            <p className="text-[11px] text-orange-300/90 font-semibold">
              {faction} · {getNecromundaGangRating(fighters)} Cr
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="font-mono text-3xl font-black text-orange-400">{vp}</span>
            <span className="block text-[9px] uppercase font-bold text-slate-400">VP</span>
          </div>
        </div>

        {/* Quick VP Controls */}
        <div className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 p-2">
          <span className="text-xs font-bold text-slate-300">Scenario VP</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => adjustVp(player, -1)}
              className="w-7 h-7 rounded-lg bg-tactical-900 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => adjustVp(player, 1)}
              className="px-2.5 h-7 rounded-lg bg-orange-500 text-tactical-950 font-black text-xs hover:bg-orange-400 flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" /> 1
            </button>
            <button
              onClick={() => adjustVp(player, 2)}
              className="px-2.5 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black text-xs hover:bg-amber-500/30"
            >
              +2
            </button>
          </div>
        </div>

        {/* Bottle Status Strip */}
        <div className="flex items-center justify-between rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs">
          <div>
            <span className="font-bold text-slate-200 block">
              Bottle Check ({bottleInfo.casualtiesCount}/{bottleInfo.startingCrew} down)
            </span>
            <span className="text-[10px] text-slate-400">
              {bottled
                ? 'Gang has Bottled — roll Cool each round!'
                : !bottleInfo.mustTest
                  ? 'No casualties — Safe'
                  : bottleInfo.autoFail
                    ? 'Auto-Bottle threshold reached!'
                    : `Pass on D6 ≤ ${bottleInfo.maxSafeRoll}`}
            </span>
          </div>
          <button
            onClick={() => toggleBottled(player)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border ${
              bottled
                ? 'bg-red-500 text-white border-red-400'
                : 'bg-tactical-900 text-slate-300 border-white/10 hover:border-red-500/40'
            }`}
          >
            {bottled ? 'BOTTLED' : 'Mark Bottle'}
          </button>
        </div>

        {/* Compact Fighter Tracker */}
        <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
          {fighters.map((f) => {
            const effT = getEffectiveToughness(f);
            const statusStyle =
              f.status === 'standing'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : f.status === 'pinned'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : f.status === 'seriously_injured'
                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                    : f.status === 'broken'
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                      : 'bg-red-500/20 text-red-400 border-red-500/40 line-through';

            return (
              <div
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] border border-white/5 px-2.5 py-2"
              >
                <div className="min-w-0">
                  <span
                    className={`text-xs font-bold block truncate ${
                      f.status === 'out_of_action' ? 'text-slate-500 line-through' : 'text-white'
                    }`}
                  >
                    {f.name}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {f.role} · Eff T{effT} · W{f.currentWounds}/{f.wounds}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    disabled={!canEditCrew}
                    onClick={() => adjustFleshWound(player, f.id, 1)}
                    title="Add Flesh Wound (-1 Toughness)"
                    className="px-1.5 py-1 rounded bg-red-950/50 border border-red-500/25 text-[10px] font-mono font-bold text-red-300 hover:bg-red-900/50 disabled:opacity-40"
                  >
                    FW:{f.fleshWounds}
                  </button>
                  <button
                    disabled={!canEditCrew}
                    onClick={() => cycleFighterStatus(player, f.id)}
                    title="Tap to cycle status"
                    className={`px-2 py-1 rounded text-[10px] font-black uppercase border ${statusStyle} disabled:opacity-50`}
                  >
                    {f.status === 'out_of_action'
                      ? 'OOA'
                      : f.status === 'seriously_injured'
                        ? 'Ser. Inj'
                        : f.status}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Round & Priority Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-500/25 bg-[#120d0a] p-3.5 shadow-xl">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-400" />
          <span className="text-xs font-black uppercase tracking-wider text-slate-300">
            Round:
          </span>
          <div className="flex gap-1.5">
            {Array.from({ length: state.maxRounds || 6 }, (_, i) => i + 1).map((r) => (
              <button
                key={r}
                onClick={() => onUpdateState({ ...state, round: r }, `Round set to ${r}`)}
                className={`h-8 w-8 rounded-lg font-mono text-xs font-black transition-all ${
                  state.round === r
                    ? 'bg-orange-500 text-tactical-950 shadow-md shadow-orange-500/25'
                    : 'bg-tactical-900 text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase text-slate-400">Priority:</span>
          {([1, 2] as PlayerIndex[]).map((p) => (
            <button
              key={p}
              onClick={() =>
                onUpdateState(
                  { ...state, priorityPlayer: p, activePlayer: p },
                  `Priority Marker assigned to Player ${p}`
                )
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-black border ${
                state.priorityPlayer === p
                  ? 'bg-amber-500 text-tactical-950 border-amber-400'
                  : 'bg-tactical-900 text-slate-400 border-white/10'
              }`}
            >
              P{p}
            </button>
          ))}
        </div>
      </div>

      {/* Dual Gang Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderGangColumn(1, p1Name, p1Faction, state.p1Vp, state.p1Bottled, p1Bottle, state.p1Fighters)}
        {renderGangColumn(2, p2Name, p2Faction, state.p2Vp, state.p2Bottled, p2Bottle, state.p2Fighters)}
      </div>

      {/* Finish Match CTA */}
      <div className="flex justify-end">
        <button
          onClick={() => {
            if (onRequestEndMatch) {
              onRequestEndMatch();
            } else {
              onUpdateState(
                { ...state, matchCompleted: true },
                `Necromunda skirmish concluded (${state.p1Vp}–${state.p2Vp} VP).`
              );
            }
          }}
          className="px-5 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-tactical-950 text-xs font-black flex items-center gap-2 shadow-lg shadow-orange-500/20"
        >
          <Trophy className="w-4 h-4" /> Conclude Skirmish & Battle Report
        </button>
      </div>
    </div>
  );
}
