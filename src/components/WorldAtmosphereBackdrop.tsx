'use client';

import React, { useEffect, useState } from 'react';
import { GameSystem, VisualMode } from '@/lib/types';
import {
  GAME_CHANGED_EVENT,
  VISUAL_MODE_CHANGED_EVENT,
  applyGameTheme,
  applyVisualMode,
  getActiveGameSystem,
  getGameSystemDef,
  getVisualMode,
} from '@/lib/gameSystems';
import { getSiteSettings } from '@/lib/storage';

/**
 * Full-viewport ambient atmospheric world backdrop behind every page.
 * Cross-fades smoothly between StarCraft: TMG and Warhammer 40,000 worlds.
 * Automatically disabled in Simple Mode for maximum contrast & battery savings.
 */
export function WorldAtmosphereBackdrop() {
  const [activeGame, setActiveGame] = useState<GameSystem>('starcraft_tmg');
  const [visualMode, setVisualMode] = useState<VisualMode>('immersive');

  useEffect(() => {
    const sync = () => {
      const sys = getActiveGameSystem(getSiteSettings());
      const mode = getVisualMode();
      setActiveGame(sys);
      setVisualMode(mode);
      applyGameTheme(sys);
      applyVisualMode(mode);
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
  }, []);

  if (visualMode === 'simple') return null;

  const def = getGameSystemDef(activeGame);
  const is40k = activeGame === 'w40k_11e';
  const isNecro = activeGame === 'necromunda';

  return (
    <div
      aria-hidden="true"
      className="immersive-only pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Painted World Atmosphere Image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={def.artwork.heroBackdrop}
        src={def.artwork.heroBackdrop}
        alt=""
        className="h-full w-full object-cover object-center opacity-[0.22] scale-105 transition-opacity duration-700"
      />

      {/* Cinematic Vignette dissolving smoothly into obsidian */}
      <div
        className="absolute inset-0"
        style={{
          background: isNecro
            ? 'radial-gradient(ellipse 80% 55% at 65% 0%, rgba(249,115,22,0.16) 0%, transparent 65%), radial-gradient(ellipse 50% 40% at 25% 100%, rgba(132,204,22,0.08) 0%, transparent 60%), linear-gradient(180deg, rgba(12,9,7,0.45) 0%, rgba(12,9,7,0.84) 52%, #0c0907 95%)'
            : is40k
            ? 'radial-gradient(ellipse 80% 55% at 65% 0%, rgba(217,155,38,0.14) 0%, transparent 65%), linear-gradient(180deg, rgba(11,8,6,0.45) 0%, rgba(11,8,6,0.82) 52%, #0b0806 95%)'
            : 'radial-gradient(ellipse 80% 55% at 65% 0%, rgba(56,189,248,0.14) 0%, transparent 65%), linear-gradient(180deg, rgba(8,12,18,0.42) 0%, rgba(8,12,18,0.82) 52%, #080c12 95%)',
        }}
      />
    </div>
  );
}
