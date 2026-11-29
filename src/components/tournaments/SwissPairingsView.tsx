'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { TournamentPairing, GameSystem } from '@/lib/types';
import { Trophy, Swords, CheckCircle2, Play, ExternalLink, ShieldAlert } from 'lucide-react';

interface SwissPairingsViewProps {
  pairings: TournamentPairing[];
  gameSystem: GameSystem;
  isTournamentAdmin?: boolean;
  onUpdateScore: (pairingId: string, p1Vp: number, p2Vp: number, winnerId: string) => void;
}

export function SwissPairingsView({
  pairings,
  gameSystem,
  isTournamentAdmin = false,
  onUpdateScore,
}: SwissPairingsViewProps) {
  const [editingPairingId, setEditingPairingId] = useState<string | null>(null);
  const [p1VpInput, setP1VpInput] = useState<number>(0);
  const [p2VpInput, setP2VpInput] = useState<number>(0);

  const startEdit = (p: TournamentPairing) => {
    setEditingPairingId(p.id);
    setP1VpInput(p.p1Vp || 0);
    setP2VpInput(p.p2Vp || 0);
  };

  const handleSave = (pairing: TournamentPairing) => {
    let winnerId = '';
    if (p1VpInput > p2VpInput) winnerId = pairing.player1.id;
    else if (p2VpInput > p1VpInput && pairing.player2) winnerId = pairing.player2.id;

    onUpdateScore(pairing.id, p1VpInput, p2VpInput, winnerId);
    setEditingPairingId(null);
  };

  return (
    <div className="space-y-3">
      {pairings.map((p) => {
        const isEditing = editingPairingId === p.id;
        const isConfirmed = p.status === 'confirmed';

        return (
          <div
            key={p.id}
            className={`p-4 rounded-2xl border transition-all ${
              isConfirmed
                ? 'border-emerald-500/30 bg-emerald-950/10'
                : 'border-tactical-800 bg-tactical-950'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-tactical-800">
              <div className="flex items-center space-x-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-tactical-900 text-amber-400 border border-tactical-800">
                  TABLE {p.tableNumber}
                </span>
                {p.matchRoomCode && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/match/${p.matchRoomCode}`}
                      className="flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] text-[11px] font-mono font-black uppercase"
                    >
                      <Play className="h-3 w-3" />
                      <span>Join Table {p.matchRoomCode}</span>
                    </Link>
                    {isTournamentAdmin && (
                      <Link
                        href={`/match/${p.matchRoomCode}`}
                        className="flex items-center space-x-1 px-2.5 py-1 rounded-sm bg-[#161b22] hover:bg-[#202730] text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold uppercase"
                        title="Enter this match room with Tournament Admin powers to remove players or override state"
                      >
                        <ShieldAlert className="h-3 w-3" />
                        <span>Admin Match</span>
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <div>
                {p.isBye ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-tactical-800 text-slate-400">
                    BYE ROUND
                  </span>
                ) : isConfirmed ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center space-x-1">
                    <CheckCircle2 className="h-3 w-3 inline" />
                    <span>VERIFIED SCORE</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                    IN PLAY
                  </span>
                )}
              </div>
            </div>

            {/* Combatants Matchup */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              {/* Player 1 */}
              <div className="p-3 rounded-xl bg-tactical-900 border border-tactical-800 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-xs text-white">{p.player1.name}</h4>
                  <span className="text-[10px] text-slate-400">{p.player1.faction}</span>
                </div>
                <div className="font-mono font-bold text-base text-amber-400">
                  {p.p1Vp !== undefined ? `${p.p1Vp} VP` : '-'}
                </div>
              </div>

              {/* Player 2 or Bye */}
              {p.player2 ? (
                <div className="p-3 rounded-xl bg-tactical-900 border border-tactical-800 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-xs text-white">{p.player2.name}</h4>
                    <span className="text-[10px] text-slate-400">{p.player2.faction}</span>
                  </div>
                  <div className="font-mono font-bold text-base text-cyan-400">
                    {p.p2Vp !== undefined ? `${p.p2Vp} VP` : '-'}
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-tactical-900/50 border border-tactical-800 text-center text-xs text-slate-500 italic">
                  Automatic Bye (Free Win Awarded)
                </div>
              )}
            </div>

            {/* Score Edit Drawer */}
            {isEditing ? (
              <div className="mt-3 p-3 rounded-xl bg-tactical-900 border border-tactical-700 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center space-x-3 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">{p.player1.name} VP</label>
                    <input
                      type="number"
                      value={p1VpInput}
                      onChange={(e) => setP1VpInput(parseInt(e.target.value, 10) || 0)}
                      className="w-20 rounded-lg bg-tactical-950 border border-tactical-700 px-2 py-1 font-mono text-white"
                    />
                  </div>
                  {p.player2 && (
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">{p.player2.name} VP</label>
                      <input
                        type="number"
                        value={p2VpInput}
                        onChange={(e) => setP2VpInput(parseInt(e.target.value, 10) || 0)}
                        className="w-20 rounded-lg bg-tactical-950 border border-tactical-700 px-2 py-1 font-mono text-white"
                      />
                    </div>
                  )}
                </div>

                <div className="flex space-x-2">
                  <button
                    onClick={() => setEditingPairingId(null)}
                    className="px-3 py-1 rounded-lg text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSave(p)}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-tactical-950 font-bold text-xs"
                  >
                    Confirm Score
                  </button>
                </div>
              </div>
            ) : (
              !p.isBye && (
                <div className="mt-3 flex justify-end">
                  <button
                    onClick={() => startEdit(p)}
                    className="text-xs text-amber-400 hover:text-amber-300 font-medium hover:underline"
                  >
                    {isConfirmed ? 'Edit Score' : 'Submit Match Result'}
                  </button>
                </div>
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
