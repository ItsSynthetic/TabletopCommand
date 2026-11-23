'use client';

import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Clock, AlertTriangle } from 'lucide-react';
import { PlayerIndex } from '@/lib/types';

interface ChessClockProps {
  p1Name: string;
  p2Name: string;
  p1TimeSeconds: number;
  p2TimeSeconds: number;
  activePlayer: PlayerIndex;
  isRunning: boolean;
  onTimeUpdate: (p1Time: number, p2Time: number, activePlayer: PlayerIndex, isRunning: boolean) => void;
}

export function ChessClock({
  p1Name,
  p2Name,
  p1TimeSeconds,
  p2TimeSeconds,
  activePlayer,
  isRunning,
  onTimeUpdate,
}: ChessClockProps) {
  const [p1Time, setP1Time] = useState(p1TimeSeconds);
  const [p2Time, setP2Time] = useState(p2TimeSeconds);
  const [running, setRunning] = useState(isRunning);
  const [currentActive, setCurrentActive] = useState<PlayerIndex>(activePlayer);

  useEffect(() => {
    setP1Time(p1TimeSeconds);
    setP2Time(p2TimeSeconds);
    setRunning(isRunning);
    setCurrentActive(activePlayer);
  }, [p1TimeSeconds, p2TimeSeconds, isRunning, activePlayer]);

  // Interval timer tick
  useEffect(() => {
    if (!running) return;

    const interval = setInterval(() => {
      if (currentActive === 1) {
        setP1Time((prev) => {
          const next = Math.max(0, prev - 1);
          onTimeUpdate(next, p2Time, 1, true);
          return next;
        });
      } else {
        setP2Time((prev) => {
          const next = Math.max(0, prev - 1);
          onTimeUpdate(p1Time, next, 2, true);
          return next;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [running, currentActive, p1Time, p2Time, onTimeUpdate]);

  const toggleRun = () => {
    const nextRunning = !running;
    setRunning(nextRunning);
    onTimeUpdate(p1Time, p2Time, currentActive, nextRunning);
  };

  const switchActivePlayer = (target: PlayerIndex) => {
    setCurrentActive(target);
    onTimeUpdate(p1Time, p2Time, target, running);
  };

  const setPreset = (minutes: number) => {
    const sec = minutes * 60;
    setP1Time(sec);
    setP2Time(sec);
    setRunning(false);
    onTimeUpdate(sec, sec, currentActive, false);
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Clock className="h-4 w-4 text-amber-400" />
          <span>Tabletop Chess Clock</span>
        </div>
        <div className="flex items-center space-x-1.5 text-[11px]">
          <button
            onClick={() => setPreset(30)}
            className="px-2 py-0.5 rounded bg-tactical-900 hover:bg-tactical-800 text-slate-400 hover:text-white border border-tactical-800"
          >
            30m
          </button>
          <button
            onClick={() => setPreset(60)}
            className="px-2 py-0.5 rounded bg-tactical-900 hover:bg-tactical-800 text-slate-400 hover:text-white border border-tactical-800"
          >
            60m
          </button>
          <button
            onClick={() => setPreset(90)}
            className="px-2 py-0.5 rounded bg-tactical-900 hover:bg-tactical-800 text-slate-400 hover:text-white border border-tactical-800"
          >
            90m
          </button>
        </div>
      </div>

      {/* Dual Clocks */}
      <div className="grid grid-cols-2 gap-3">
        {/* Player 1 Clock */}
        <button
          onClick={() => {
            if (currentActive === 1 && running) switchActivePlayer(2);
            else if (currentActive !== 1) switchActivePlayer(1);
          }}
          className={`relative p-4 rounded-xl border text-center transition-all ${
            currentActive === 1
              ? 'border-amber-500 bg-amber-950/20 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500'
              : 'border-tactical-800 bg-tactical-900/60 opacity-80 hover:opacity-100'
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-400 truncate mb-1">
            {p1Name || 'Player 1'}
          </div>
          <div
            className={`font-mono text-3xl sm:text-4xl font-black tracking-tight ${
              p1Time < 300 ? 'text-rose-400 animate-pulse' : 'text-slate-100'
            }`}
          >
            {formatTime(p1Time)}
          </div>
          {currentActive === 1 && running && (
            <div className="mt-1 flex items-center justify-center space-x-1 text-[10px] text-amber-400 font-bold uppercase tracking-wider">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
              <span>ACTIVE TURN</span>
            </div>
          )}
        </button>

        {/* Player 2 Clock */}
        <button
          onClick={() => {
            if (currentActive === 2 && running) switchActivePlayer(1);
            else if (currentActive !== 2) switchActivePlayer(2);
          }}
          className={`relative p-4 rounded-xl border text-center transition-all ${
            currentActive === 2
              ? 'border-cyan-500 bg-cyan-950/20 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500'
              : 'border-tactical-800 bg-tactical-900/60 opacity-80 hover:opacity-100'
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-400 truncate mb-1">
            {p2Name || 'Player 2'}
          </div>
          <div
            className={`font-mono text-3xl sm:text-4xl font-black tracking-tight ${
              p2Time < 300 ? 'text-rose-400 animate-pulse' : 'text-slate-100'
            }`}
          >
            {formatTime(p2Time)}
          </div>
          {currentActive === 2 && running && (
            <div className="mt-1 flex items-center justify-center space-x-1 text-[10px] text-cyan-400 font-bold uppercase tracking-wider">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
              <span>ACTIVE TURN</span>
            </div>
          )}
        </button>
      </div>

      {/* Control Bar */}
      <div className="mt-3 flex items-center justify-center space-x-3">
        <button
          onClick={toggleRun}
          className={`flex items-center space-x-2 px-5 py-2 rounded-xl text-xs font-bold transition-all ${
            running
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
              : 'bg-emerald-500 text-tactical-950 hover:bg-emerald-400 shadow-md shadow-emerald-500/20'
          }`}
        >
          {running ? (
            <>
              <Pause className="h-4 w-4" />
              <span>PAUSE CLOCK</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              <span>START CLOCK</span>
            </>
          )}
        </button>

        <button
          onClick={() => {
            const nextTarget: PlayerIndex = currentActive === 1 ? 2 : 1;
            switchActivePlayer(nextTarget);
          }}
          className="px-3.5 py-2 rounded-xl bg-tactical-800 hover:bg-tactical-700 text-slate-300 text-xs font-medium border border-tactical-700"
          title="Switch Active Turn"
        >
          Pass Turn
        </button>
      </div>
    </div>
  );
}
