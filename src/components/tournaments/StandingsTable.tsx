'use client';

import React from 'react';
import { TournamentParticipant, GameSystem } from '@/lib/types';
import { sortTournamentStandings } from '@/lib/swissEngine';
import { getAvatarForPlayerName } from '@/lib/portraits';
import { Trophy } from 'lucide-react';

interface StandingsTableProps {
  participants: TournamentParticipant[];
  gameSystem: GameSystem;
  canViewRealNames?: boolean;
}

export function StandingsTable({
  participants,
  gameSystem,
  canViewRealNames = false,
}: StandingsTableProps) {
  const sorted = sortTournamentStandings(participants, gameSystem);

  return (
    <div className="overflow-x-auto rounded-2xl border border-tactical-800 bg-tactical-950 shadow-xl">
      <table className="w-full text-left text-xs text-slate-300">
        <thead className="border-b border-tactical-800 bg-tactical-900/60 font-mono text-[11px] uppercase tracking-wider text-slate-400 whitespace-nowrap">
          <tr>
            <th className="px-4 py-3">Rank</th>
            <th className="px-4 py-3">Player</th>
            <th className="px-4 py-3">Faction</th>
            <th className="px-4 py-3">Record (W-L-D)</th>
            {gameSystem === 'w40k_11e' || gameSystem === 'necromunda' ? (
              <>
                <th className="px-4 py-3">Total VP</th>
                <th className="px-4 py-3">OWP</th>
              </>
            ) : (
              <>
                <th className="px-4 py-3">TP (Wins)</th>
                <th className="px-4 py-3">MP (Diff)</th>
                <th className="px-4 py-3">Total VP</th>
              </>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-tactical-800">
          {sorted.map((p, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const isThird = idx === 2;

            return (
              <tr
                key={p.id}
                className={`hover:bg-tactical-900/40 transition-colors ${
                  isFirst ? 'bg-amber-500/5' : ''
                }`}
              >
                <td className="px-4 py-3 font-mono font-bold">
                  {isFirst ? (
                    <span className="flex items-center space-x-1 text-amber-400">
                      <Trophy className="h-4 w-4" />
                      <span>1</span>
                    </span>
                  ) : isSecond ? (
                    <span className="text-slate-300 font-bold">2</span>
                  ) : isThird ? (
                    <span className="text-amber-600 font-bold">3</span>
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </td>
                <td className="px-4 py-3 font-bold text-white">
                  <div className="flex items-center space-x-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getAvatarForPlayerName(p.name, p.avatarUrl)}
                      alt={p.name}
                      className="h-7 w-7 rounded-sm object-cover border border-cyan-500/40 shrink-0"
                    />
                    <div>
                      <span>{p.name}</span>
                      {canViewRealNames && p.realName && (
                        <div className="text-[10px] font-mono font-normal text-amber-300/90 mt-0.5">
                          TO Only · {p.realName}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-400">{p.faction}</td>
                <td className="px-4 py-3 font-mono">
                  {p.wins}-{p.losses}-{p.draws}
                </td>
                {gameSystem === 'w40k_11e' || gameSystem === 'necromunda' ? (
                  <>
                    <td className="px-4 py-3 font-mono font-bold text-amber-400">{p.totalVp}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">
                      {(p.opponentsWinRate * 100).toFixed(1)}%
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-4 py-3 font-mono font-bold text-cyan-400">{p.tournamentPoints} TP</td>
                    <td className="px-4 py-3 font-mono text-cyan-300">{p.matchPoints} MP</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{p.totalVp} VP</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
