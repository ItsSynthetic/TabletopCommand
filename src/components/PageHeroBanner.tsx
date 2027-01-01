'use client';

import React, { useEffect, useState } from 'react';
import { GameSystem, VisualMode } from '@/lib/types';
import {
  GAME_CHANGED_EVENT,
  VISUAL_MODE_CHANGED_EVENT,
  getActiveGameSystem,
  getGameSystemDef,
  getVisualMode,
} from '@/lib/gameSystems';
import { getSiteSettings } from '@/lib/storage';

interface PageHeroBannerProps {
  /** Which artwork slot from the active game to display */
  scene?: 'hero' | 'table' | 'armory';
  /** Optional explicit game override (defaults to active workspace game) */
  gameOverride?: GameSystem;
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}

/**
 * Reusable Option C Cinematic Header Banner for inner pages (/armies, /clubs,
 * /community, /tournaments, /referee, /quick-log, /admin).
 * Renders an atmospheric art-backed banner in Immersive Mode, or a clean flat
 * utility card in Simple Mode.
 */
export function PageHeroBanner({
  scene = 'hero',
  gameOverride,
  eyebrow,
  title,
  description,
  actions,
}: PageHeroBannerProps) {
  const [activeGame, setActiveGame] = useState<GameSystem>(gameOverride || 'starcraft_tmg');
  const [visualMode, setVisualMode] = useState<VisualMode>('immersive');

  useEffect(() => {
    const sync = () => {
      setActiveGame(gameOverride || getActiveGameSystem(getSiteSettings()));
      setVisualMode(getVisualMode());
    };
    sync();
    window.addEventListener(GAME_CHANGED_EVENT, sync);
    window.addEventListener(VISUAL_MODE_CHANGED_EVENT, sync);
    window.addEventListener('tabletop-settings-changed', sync);
    return () => {
      window.removeEventListener(GAME_CHANGED_EVENT, sync);
      window.removeEventListener(VISUAL_MODE_CHANGED_EVENT, sync);
      window.removeEventListener('tabletop-settings-changed', sync);
    };
  }, [gameOverride]);

  const def = getGameSystemDef(activeGame);
  const is40k = activeGame === 'w40k_11e';
  const isNecro = activeGame === 'necromunda';
  const imageSrc =
    scene === 'armory'
      ? def.artwork.armoryScene
      : scene === 'table'
      ? def.artwork.tableScene
      : def.artwork.heroBackdrop;

  if (visualMode === 'simple') {
    return (
      <div className="tabletop-card-active rounded-md p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#d99b26] mb-1">
            {eyebrow}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">{title}</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    );
  }

  return (
    <div className="relative rounded-xl overflow-hidden border border-white/15 shadow-2xl">
      {/* Painted World Scene */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageSrc}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
      />
      {/* Cinematic Dark Vignette Scrim */}
      <div
        className="absolute inset-0"
        style={{
          background: isNecro
            ? 'linear-gradient(95deg, rgba(12,9,7,0.94) 0%, rgba(12,9,7,0.78) 52%, rgba(12,9,7,0.38) 100%), linear-gradient(180deg, rgba(12,9,7,0.2) 0%, rgba(12,9,7,0.88) 100%)'
            : is40k
            ? 'linear-gradient(95deg, rgba(11,8,6,0.94) 0%, rgba(11,8,6,0.78) 52%, rgba(11,8,6,0.38) 100%), linear-gradient(180deg, rgba(11,8,6,0.2) 0%, rgba(11,8,6,0.85) 100%)'
            : 'linear-gradient(95deg, rgba(8,12,18,0.94) 0%, rgba(8,12,18,0.76) 52%, rgba(8,12,18,0.35) 100%), linear-gradient(180deg, rgba(8,12,18,0.2) 0%, rgba(8,12,18,0.85) 100%)',
        }}
      />

      <div className="relative z-10 px-6 py-7 sm:px-8 sm:py-8 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl space-y-1.5">
          <div
            className={`font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] ${
              isNecro ? 'text-orange-400' : is40k ? 'text-[#f0c05a]' : 'text-cyan-300'
            }`}
          >
            {eyebrow}
          </div>
          <h1 className="world-display-title text-2xl sm:text-4xl font-bold text-white uppercase leading-tight [text-shadow:0_3px_14px_rgba(0,0,0,0.88)]">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-200/85 leading-relaxed max-w-xl">
            {description}
          </p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </div>
  );
}
