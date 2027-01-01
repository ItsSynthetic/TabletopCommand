'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Tournament, TournamentPairing } from '@/lib/types';
import { Clock, Trophy, ExternalLink, Activity, Tv } from 'lucide-react';
import { StandingsTable } from './StandingsTable';

interface LiveEventWallProps {
  tournament: Tournament;
}

export function LiveEventWall({ tournament }: LiveEventWallProps) {
  const [roundSecondsLeft, setRoundSecondsLeft] = useState(60 * 75); // 75 min round default
  const [isTimerRunning, setIsTimerRunning] = useState(true);

  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => {
      setRoundSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const formatTimer = (total: number) => {
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Event Wall Top Marquee */}
      <div className="relative overflow-hidden rounded-3xl border border-tactical-800 bg-gradient-to-br from-tactical-950 via-tactical-900 to-tactical-950 p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono font-semibold text-amber-400 uppercase tracking-widest">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              <span>LIVE EVENT BROADCAST</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">
              {tournament.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Round {tournament.currentRound} of {tournament.roundsCount} •{' '}
              {tournament.gameSystem === 'necromunda'
                ? 'Necromunda (Underhive)'
                : tournament.gameSystem === 'w40k_11e'
                  ? 'Warhammer 40,000 (11th Ed)'
                  : 'StarCraft: TMG'}
            </p>
          </div>

          {/* Big Round Timer */}
          <div className="rounded-2xl border border-tactical-700 bg-tactical-950/90 px-6 py-4 text-center shadow-inner">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              Round Countdown
            </span>
            <div
              className={`font-mono text-4xl sm:text-5xl font-black tracking-tight ${
                roundSecondsLeft < 300 ? 'text-rose-400 animate-pulse' : 'text-amber-400'
              }`}
            >
              {formatTimer(roundSecondsLeft)}
            </div>
            <div className="mt-1 flex items-center justify-center space-x-2 text-[10px] text-slate-500">
              <button
                onClick={() => setIsTimerRunning(!isTimerRunning)}
                className="hover:text-slate-300 underline"
              >
                {isTimerRunning ? 'Pause' : 'Resume'}
              </button>
              <span>•</span>
              <button
                onClick={() => setRoundSecondsLeft(60 * 75)}
                className="hover:text-slate-300 underline"
              >
                Reset 75m
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Table Matrix */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center space-x-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            <span>Active Table Pairings</span>
          </h2>
          <span className="text-xs text-slate-400 font-mono">
            {tournament.pairings.filter((p) => p.status === 'confirmed').length} / {tournament.pairings.length} Tables Finished
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tournament.pairings.map((p) => (
            <div
              key={p.id}
              className="p-4 rounded-2xl border border-tactical-800 bg-tactical-950 hover:border-tactical-700 transition-all shadow-lg"
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-tactical-800 text-xs">
                <span className="font-mono font-bold text-amber-400">TABLE {p.tableNumber}</span>
                {p.matchRoomCode && (
                  <Link
                    href={`/match/${p.matchRoomCode}`}
                    className="text-cyan-400 hover:underline flex items-center space-x-1 font-mono text-[11px]"
                  >
                    <span>Room: {p.matchRoomCode}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white truncate max-w-[140px]">{p.player1.name}</span>
                  <span className="font-mono font-bold text-amber-400">{p.p1Vp ?? '-'} VP</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white truncate max-w-[140px]">
                    {p.player2 ? p.player2.name : 'BYE'}
                  </span>
                  <span className="font-mono font-bold text-cyan-400">
                    {p.player2 ? (p.p2Vp ?? '-') : '-'} VP
                  </span>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-tactical-800 text-right">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    p.status === 'confirmed'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : 'bg-tactical-900 text-amber-400'
                  }`}
                >
                  {p.status === 'confirmed' ? 'COMPLETED' : 'IN PLAY'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Standings Table */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3 flex items-center space-x-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <span>Current Standings & Tiebreakers</span>
        </h2>
        <StandingsTable participants={tournament.participants} gameSystem={tournament.gameSystem} />
      </div>
    </div>
  );
}
