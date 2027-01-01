'use client';

import React, { useState } from 'react';
import { Swords, MapPin, Flag, Shield, Radio, Flame, Play, Check } from 'lucide-react';
import { GameSystem, StarCraftMapConfig } from '@/lib/types';
import {
  FACTION_PORTRAITS,
  DEFAULT_PREFERRED_PORTRAITS,
  normalizeFaction,
  getPortraitForFaction,
} from '@/lib/portraits';
import { getCurrentUser, updateCurrentUser } from '@/lib/storage';

interface BattleSplashModalProps {
  gameSystem: GameSystem;
  roomCode: string;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  p1PortraitUrl?: string;
  p2PortraitUrl?: string;
  p1ArmySummary: string;
  p2ArmySummary: string;
  firstPlayerName: string;
  mapConfig?: StarCraftMapConfig;
  onStartBattle: (p1PortraitUrl: string, p2PortraitUrl: string) => void;
}

function getFactionAccent(faction: string): { border: string; text: string; glow: string } {
  const f = faction.toLowerCase();
  if (f.includes('terran')) {
    return { border: 'border-sky-400', text: 'text-sky-300', glow: 'from-sky-950/90' };
  }
  if (f.includes('zerg')) {
    return { border: 'border-purple-500', text: 'text-purple-300', glow: 'from-purple-950/90' };
  }
  if (f.includes('protoss')) {
    return { border: 'border-amber-400', text: 'text-amber-300', glow: 'from-amber-950/90' };
  }
  return { border: 'border-amber-500', text: 'text-amber-300', glow: 'from-amber-950/90' };
}

export function BattleSplashModal({
  gameSystem,
  roomCode,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  p1PortraitUrl,
  p2PortraitUrl,
  p1ArmySummary,
  p2ArmySummary,
  firstPlayerName,
  mapConfig,
  onStartBattle,
}: BattleSplashModalProps) {
  const currentUser = getCurrentUser();
  const p1Norm = normalizeFaction(p1Faction);
  const p2Norm = normalizeFaction(p2Faction);

  const p1Options = FACTION_PORTRAITS[p1Norm];
  const p2Options = FACTION_PORTRAITS[p2Norm];

  const [selectedP1Img, setSelectedP1Img] = useState<string>(
    () => getPortraitForFaction(p1Faction, currentUser?.preferredPortraits, p1PortraitUrl).imageUrl
  );
  const [selectedP2Img, setSelectedP2Img] = useState<string>(
    () => getPortraitForFaction(p2Faction, undefined, p2PortraitUrl).imageUrl
  );

  const p1Style = getFactionAccent(p1Faction);
  const p2Style = getFactionAccent(p2Faction);

  const handleSelectP1Portrait = (url: string) => {
    setSelectedP1Img(url);
    if (currentUser) {
      updateCurrentUser({
        preferredPortraits: {
          ...DEFAULT_PREFERRED_PORTRAITS,
          ...(currentUser.preferredPortraits || {}),
          [p1Norm]: url,
        },
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#03070b]/95 backdrop-blur-md p-2.5 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-5xl my-auto sc-console-active rounded-md overflow-hidden shadow-2xl border-2 border-cyan-500/60">
        {/* Top Broadcast Bar */}
        <div className="bg-[#050c12] border-b border-[#183446] px-4 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 font-mono text-[11px] sm:text-xs font-black uppercase tracking-widest text-[#38f288]">
            {gameSystem === 'necromunda' ? (
              <Flame className="h-4 w-4 text-orange-400 shrink-0" />
            ) : gameSystem === 'starcraft_tmg' ? (
              <Radio className="h-4 w-4 text-cyan-400 shrink-0" />
            ) : (
              <Shield className="h-4 w-4 text-amber-400 shrink-0" />
            )}
            <span>
              {gameSystem === 'necromunda'
                ? 'NECROMUNDA // UNDERHIVE GANG SKIRMISH'
                : gameSystem === 'starcraft_tmg'
                  ? 'STARCRAFT: TMG // SECTOR ENGAGEMENT'
                  : 'WARHAMMER 40,000 // BATTLEFIELD BRIEFING'}
            </span>
          </div>
          <span className="font-mono text-xs font-bold text-amber-400">ROOM: {roomCode}</span>
        </div>

        {/* Tekken-Style Fighter VS Arena */}
        <div className="relative grid grid-cols-1 md:grid-cols-2 md:min-h-[380px]">
          {/* PLAYER 1 SIDE */}
          <div className="relative overflow-hidden border-b md:border-b-0 md:border-r border-[#183446] min-h-[215px] sm:min-h-[270px] md:min-h-[360px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selectedP1Img}
              alt={p1Faction}
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75 scale-105 transition-all duration-300"
            />
            <div className={`absolute inset-0 bg-gradient-to-t ${p1Style.glow} via-[#050a0e]/50 to-transparent`} />
            <div className="relative z-10 h-full flex flex-col justify-between p-4 sm:p-5">
              {/* 3-Portrait Selector Strip for P1's Race */}
              <div className="flex items-center space-x-2">
                {p1Options.map((opt) => {
                  const isActive = selectedP1Img === opt.imageUrl;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectP1Portrait(opt.imageUrl)}
                      title={`${opt.name} — ${opt.title}`}
                      className={`relative h-10 w-10 sm:h-11 sm:w-11 rounded-sm overflow-hidden border-2 transition-all ${
                        isActive
                          ? 'border-[#38f288] scale-105 shadow-[0_0_12px_rgba(56,242,136,0.5)]'
                          : 'border-white/25 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={opt.imageUrl} alt={opt.name} className="h-full w-full object-cover" />
                      {isActive && (
                        <span className="absolute bottom-0 right-0 bg-[#38f288] text-[#050a0e] p-0.5">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <span className={`font-mono text-[11px] sm:text-xs font-black uppercase tracking-widest ${p1Style.text}`}>
                  PLAYER 1 // {p1Faction.toUpperCase()}
                </span>
                <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white drop-shadow-lg">
                  {p1Name}
                </h2>
                <p className="mt-1 text-[11px] sm:text-xs font-mono text-slate-200 bg-[#050a0e]/80 inline-block px-2.5 py-1 rounded-sm border border-white/15 w-fit">
                  {p1ArmySummary}
                </p>
              </div>
            </div>
          </div>

          {/* MOBILE CENTER "VS" DIVIDER */}
          <div className="flex md:hidden items-center justify-center bg-[#050c12] py-1.5 relative z-20 border-b border-[#183446]">
            <div className="h-10 w-14 -skew-x-12 bg-gradient-to-br from-amber-400 via-amber-500 to-rose-600 border-2 border-white shadow-[0_0_20px_rgba(245,158,11,0.5)] flex items-center justify-center">
              <span className="skew-x-12 font-mono text-lg font-black italic text-[#050a0e]">VS</span>
            </div>
          </div>

          {/* DESKTOP CENTER "VS" BADGE */}
          <div className="hidden md:flex absolute inset-y-0 left-1/2 -translate-x-1/2 z-20 items-center justify-center pointer-events-none">
            <div className="flex flex-col items-center">
              <div className="h-20 w-20 -skew-x-12 bg-gradient-to-br from-amber-400 via-amber-500 to-rose-600 border-2 border-white shadow-[0_0_35px_rgba(245,158,11,0.65)] flex items-center justify-center">
                <span className="skew-x-12 font-mono text-3xl font-black italic text-[#050a0e] tracking-tighter">
                  VS
                </span>
              </div>
            </div>
          </div>

          {/* PLAYER 2 SIDE */}
          <div className="relative overflow-hidden min-h-[215px] sm:min-h-[270px] md:min-h-[360px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selectedP2Img}
              alt={p2Faction}
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75 scale-105 transition-all duration-300"
            />
            <div className={`absolute inset-0 bg-gradient-to-t ${p2Style.glow} via-[#050a0e]/50 to-transparent`} />
            <div className="relative z-10 h-full flex flex-col justify-between items-end text-right p-4 sm:p-5">
              {/* 3-Portrait Selector Strip for P2's Race */}
              <div className="flex items-center space-x-2">
                {p2Options.map((opt) => {
                  const isActive = selectedP2Img === opt.imageUrl;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedP2Img(opt.imageUrl)}
                      title={`${opt.name} — ${opt.title}`}
                      className={`relative h-10 w-10 sm:h-11 sm:w-11 rounded-sm overflow-hidden border-2 transition-all ${
                        isActive
                          ? 'border-amber-400 scale-105 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                          : 'border-white/25 opacity-75 hover:opacity-100'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={opt.imageUrl} alt={opt.name} className="h-full w-full object-cover" />
                      {isActive && (
                        <span className="absolute bottom-0 right-0 bg-amber-400 text-[#050a0e] p-0.5">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col items-end">
                <span className={`font-mono text-[11px] sm:text-xs font-black uppercase tracking-widest ${p2Style.text}`}>
                  PLAYER 2 // {p2Faction.toUpperCase()}
                </span>
                <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white drop-shadow-lg">
                  {p2Name}
                </h2>
                <p className="mt-1 text-[11px] sm:text-xs font-mono text-slate-200 bg-[#050a0e]/80 inline-block px-2.5 py-1 rounded-sm border border-white/15 w-fit">
                  {p2ArmySummary}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Map, Mission & Priority Footer */}
        <div className="bg-[#07111a] border-t border-[#183446] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-sm bg-[#0b1824] border border-[#183446]">
              <span className="text-[10px] text-slate-400 uppercase block flex items-center space-x-1">
                <MapPin className="h-3 w-3 text-cyan-400" />
                <span>Battlefield Map</span>
              </span>
              <strong className="text-cyan-300 mt-0.5 block">
                {mapConfig ? `${mapConfig.mapName} (${mapConfig.playmatSize})` : 'Standard Tabletop'}
              </strong>
            </div>

            <div className="p-3 rounded-sm bg-[#0b1824] border border-[#183446]">
              <span className="text-[10px] text-slate-400 uppercase block flex items-center space-x-1">
                <Swords className="h-3 w-3 text-amber-400" />
                <span>Mission &amp; Cap</span>
              </span>
              <strong className="text-white mt-0.5 block truncate">
                {mapConfig ? `${mapConfig.missionCard.split(' (')[0]} • ${mapConfig.mineralCap}M` : 'Matched Play'}
              </strong>
            </div>

            <div className="p-3 rounded-sm bg-[#0b1824] border border-[#183446]">
              <span className="text-[10px] text-slate-400 uppercase block flex items-center space-x-1">
                <Flag className="h-3 w-3 text-[#38f288]" />
                <span>Round 1 First Player</span>
              </span>
              <strong className="text-[#38f288] mt-0.5 block">{firstPlayerName}</strong>
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              onClick={() => onStartBattle(selectedP1Img, selectedP2Img)}
              className="w-full sm:w-auto flex items-center justify-center space-x-3 px-10 py-3.5 rounded-sm bg-gradient-to-r from-amber-500 via-amber-400 to-cyan-400 hover:from-amber-400 hover:to-cyan-300 text-[#050a0e] font-mono font-black text-sm uppercase tracking-widest shadow-[0_0_25px_rgba(34,211,238,0.3)] transition-all"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>ENGAGE — START BATTLE</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
