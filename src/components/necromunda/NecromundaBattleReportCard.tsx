'use client';

import React, { useState } from 'react';
import { NecromundaFighter, NecromundaGameState } from '@/lib/types';
import { getNecromundaGangRating } from '@/lib/necromundaEngine';
import {
  Trophy,
  Copy,
  Check,
  Share2,
  RotateCcw,
  Skull,
  ShieldAlert,
  Flame,
  Users,
} from 'lucide-react';

interface NecromundaBattleReportCardProps {
  state: NecromundaGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onReopen?: () => void;
}

export function NecromundaBattleReportCard({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onReopen,
}: NecromundaBattleReportCardProps) {
  const [copied, setCopied] = useState(false);

  const p1Wins = state.p1Vp > state.p2Vp || (state.p1Vp === state.p2Vp && !state.p1Bottled && state.p2Bottled);
  const p2Wins = state.p2Vp > state.p1Vp || (state.p1Vp === state.p2Vp && !state.p2Bottled && state.p1Bottled);
  const isDraw = !p1Wins && !p2Wins;

  const winnerLabel = isDraw
    ? 'Underhive Stalemate (Draw)'
    : p1Wins
      ? `${p1Name} (${p1Faction}) Claims the Turf!`
      : `${p2Name} (${p2Faction}) Claims the Turf!`;

  const summarizeGang = (fighters: NecromundaFighter[]) => {
    const ooa = fighters.filter((f) => f.status === 'out_of_action');
    const si = fighters.filter((f) => f.status === 'seriously_injured');
    const active = fighters.filter(
      (f) => f.status !== 'out_of_action' && f.status !== 'seriously_injured'
    );
    const totalFw = fighters.reduce((s, f) => s + (f.fleshWounds || 0), 0);
    return { ooa, si, active, totalFw, rating: getNecromundaGangRating(fighters) };
  };

  const p1Sum = summarizeGang(state.p1Fighters);
  const p2Sum = summarizeGang(state.p2Fighters);

  const reportMarkdown = [
    `🔥 **NECROMUNDA UNDERHIVE BATTLE REPORT**`,
    `Scenario: ${state.mapConfig?.scenario || 'Stand-Off'} (${state.mapConfig?.environment?.replace('_', ' ') || 'Zone Mortalis'}) · Round ${state.round}/${state.maxRounds}`,
    `**Result:** ${winnerLabel}`,
    ``,
    `• **${p1Name}** (${p1Faction} — ${p1Sum.rating} Cr): **${state.p1Vp} VP** ${state.p1Bottled ? '[BOTTLED OUT]' : '[HELD NERVE]'}`,
    `  Surviving: ${p1Sum.active.length} | Seriously Injured: ${p1Sum.si.length} | OOA: ${p1Sum.ooa.length}`,
    `• **${p2Name}** (${p2Faction} — ${p2Sum.rating} Cr): **${state.p2Vp} VP** ${state.p2Bottled ? '[BOTTLED OUT]' : '[HELD NERVE]'}`,
    `  Surviving: ${p2Sum.active.length} | Seriously Injured: ${p2Sum.si.length} | OOA: ${p2Sum.ooa.length}`,
    ``,
    `Tracked with Tabletop Command`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Necromunda Battle Report: ${p1Name} vs ${p2Name}`,
          text: reportMarkdown,
        });
      } catch {
        handleCopy();
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-orange-500/40 bg-gradient-to-br from-[#170f0a] via-[#110c09] to-[#0a0807] p-6 shadow-2xl space-y-5">
        {/* Victory Banner */}
        <div className="text-center space-y-2 border-b border-orange-500/20 pb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[10px] font-black uppercase tracking-widest">
            <Flame className="w-3.5 h-3.5" /> Underhive Post-Battle Debrief · Round {state.round}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white flex items-center justify-center gap-2.5">
            <Trophy className="w-7 h-7 text-amber-400" />
            <span>{winnerLabel}</span>
          </h2>
          <p className="text-xs text-slate-400">
            Scenario: <strong className="text-slate-200">{state.mapConfig?.scenario || 'Stand-Off'}</strong> · Cap:{' '}
            <strong className="text-orange-300">{state.creditsCap} Cr</strong> ·{' '}
            {state.mapConfig?.boardSize || '36" × 36"'}
          </p>
        </div>

        {/* Score Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { name: p1Name, faction: p1Faction, vp: state.p1Vp, bottled: state.p1Bottled, sum: p1Sum, won: p1Wins },
            { name: p2Name, faction: p2Faction, vp: state.p2Vp, bottled: state.p2Bottled, sum: p2Sum, won: p2Wins },
          ].map((g, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 space-y-3 ${
                g.won
                  ? 'border-orange-500/50 bg-orange-500/10'
                  : 'border-white/10 bg-white/[0.02]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Gang {idx + 1} · {g.sum.rating} Cr
                  </span>
                  <h3 className="text-base font-black text-white">{g.name}</h3>
                  <p className="text-xs text-orange-300 font-semibold">{g.faction}</p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-3xl font-black text-orange-400">{g.vp}</span>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Scenario VP</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10">
                <span className="text-slate-400">Gang Nerve:</span>
                {g.bottled ? (
                  <span className="inline-flex items-center gap-1 font-black text-red-400 bg-red-500/15 px-2 py-0.5 rounded">
                    <ShieldAlert className="w-3.5 h-3.5" /> BOTTLED OUT
                  </span>
                ) : (
                  <span className="font-bold text-lime-400 bg-lime-500/15 px-2 py-0.5 rounded">
                    Held Nerve
                  </span>
                )}
              </div>

              {/* Post-Battle Casualty Ledger (useful for Campaign Lasting Injuries!) */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-black/40 border border-white/5 p-2">
                  <span className="font-mono text-lg font-black text-emerald-400">{g.sum.active.length}</span>
                  <span className="block text-[9px] uppercase text-slate-400">Active</span>
                </div>
                <div className="rounded-lg bg-black/40 border border-white/5 p-2">
                  <span className="font-mono text-lg font-black text-amber-400">{g.sum.si.length}</span>
                  <span className="block text-[9px] uppercase text-slate-400">Ser. Injured</span>
                </div>
                <div className="rounded-lg bg-black/40 border border-white/5 p-2">
                  <span className="font-mono text-lg font-black text-red-400">{g.sum.ooa.length}</span>
                  <span className="block text-[9px] uppercase text-slate-400">Out of Action</span>
                </div>
              </div>

              {(g.sum.ooa.length > 0 || g.sum.si.length > 0) && (
                <div className="rounded-lg bg-black/50 border border-red-500/20 p-2.5 text-[11px] space-y-1">
                  <span className="text-[10px] font-black uppercase text-red-400 flex items-center gap-1">
                    <Skull className="w-3 h-3" /> Post-Battle Lasting Injury Ledger
                  </span>
                  {g.sum.ooa.map((f) => (
                    <div key={f.id} className="text-red-300 flex justify-between">
                      <span>{f.name} ({f.role})</span>
                      <span className="font-mono text-[10px]">OOA · Roll D66</span>
                    </div>
                  ))}
                  {g.sum.si.map((f) => (
                    <div key={f.id} className="text-amber-300 flex justify-between">
                      <span>{f.name} ({f.role})</span>
                      <span className="font-mono text-[10px]">Seriously Injured</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Share & Reopen Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            onClick={handleCopy}
            className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-tactical-950 text-xs font-black flex items-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied for Discord!' : 'Copy Battle Report'}
          </button>
          <button
            onClick={handleShare}
            className="px-4 py-2.5 rounded-xl border border-orange-500/35 bg-orange-500/10 hover:bg-orange-500/20 text-orange-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Share2 className="w-4 h-4" /> Share Debrief
          </button>
          {onReopen && (
            <button
              onClick={onReopen}
              className="px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Reopen Skirmish
            </button>
          )}
        </div>
      </div>

      {/* Campaign Reminder */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs text-slate-400 flex items-center gap-2.5">
        <Users className="w-4 h-4 text-lime-400 shrink-0" />
        <span>
          <strong>Campaign Post-Battle Tip:</strong> Roll Lasting Injuries (D66) for OOA fighters, collect Scenario Credits & Turf Rewards, award XP (+1 per OOA caused, +1 for Leader/Champ survival), and visit the Trading Post before your next game.
        </span>
      </div>
    </div>
  );
}
