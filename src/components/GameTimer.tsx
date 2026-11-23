'use client';

import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Clock, Timer } from 'lucide-react';

interface GameTimerProps {
  elapsedSeconds: number;
  isRunning: boolean;
  onTimerUpdate: (newSeconds: number, running: boolean) => void;
}

export function GameTimer({ elapsedSeconds, isRunning, onTimerUpdate }: GameTimerProps) {
  const [seconds, setSeconds] = useState(elapsedSeconds || 0);
  const [running, setRunning] = useState(isRunning ?? true);

  useEffect(() => {
    setSeconds(elapsedSeconds || 0);
    setRunning(isRunning ?? true);
  }, [elapsedSeconds, isRunning]);

  useEffect(() => {
    if (!running) return;

    const interval = setInterval(() => {
      setSeconds((prev) => {
        const next = prev + 1;
        onTimerUpdate(next, true);
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [running, onTimerUpdate]);

  const toggleRun = () => {
    const nextRunning = !running;
    setRunning(nextRunning);
    onTimerUpdate(seconds, nextRunning);
  };

  const handleReset = () => {
    if (confirm('Reset match timer to 00:00?')) {
      setSeconds(0);
      setRunning(false);
      onTimerUpdate(0, false);
    }
  };

  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center justify-between rounded-2xl border border-tactical-800 bg-tactical-950 px-4 py-2.5 shadow-md">
      <div className="flex items-center space-x-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
          <Timer className="h-4 w-4" />
        </div>
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 block leading-tight">
            Match Duration
          </span>
          <span className="font-mono text-base font-black tracking-tight text-white">
            {formatTime(seconds)}
          </span>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <button
          onClick={toggleRun}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
            running
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
              : 'bg-emerald-500 hover:bg-emerald-400 text-tactical-950 shadow-sm'
          }`}
          title={running ? 'Pause match timer' : 'Resume match timer'}
        >
          {running ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </>
          )}
        </button>

        <button
          onClick={handleReset}
          className="p-1.5 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-slate-400 hover:text-white border border-tactical-800 transition-colors"
          title="Reset timer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
