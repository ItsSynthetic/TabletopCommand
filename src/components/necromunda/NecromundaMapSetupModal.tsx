'use client';

import React, { useState } from 'react';
import { NecromundaMapConfig } from '@/lib/types';
import { X, Map as MapIcon, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

interface NecromundaMapSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapConfig?: NecromundaMapConfig;
  p1Name?: string;
  p2Name?: string;
  p1Faction?: string;
  p2Faction?: string;
}

export function NecromundaMapSetupModal({
  isOpen,
  onClose,
  mapConfig,
  p1Name = 'Gang 1',
  p2Name = 'Gang 2',
  p1Faction = 'House Escher',
  p2Faction = 'House Goliath',
}: NecromundaMapSetupModalProps) {
  const [checked, setChecked] = useState<number[]>([]);

  if (!isOpen) return null;

  const env = mapConfig?.environment || 'zone_mortalis';
  const scenario = mapConfig?.scenario || 'Stand-Off';
  const boardSize = mapConfig?.boardSize || '36" × 36" (9 Tiles)';
  const lighting = mapConfig?.lighting || 'Standard';

  const tips =
    env === 'zone_mortalis'
      ? [
          `Lay out 9 Zone Mortalis 12"×12" tiles (${boardSize}) alternating open junctions and tight choke-point corridors.`,
          'Place 4–6 Bulkhead Doors (Closed at start; fighters spend a Simple Action to Open/Close or try to lock terminals).',
          'Add 2–4 Ductways / Vents linking adjacent rooms for stealthy fighters to slip past gunlines.',
          'Place 4 Loot Caskets across neutral central tiles — opening/carrying caskets awards scenario VP or extra ammo/creds.',
          lighting.includes('Pitch')
            ? 'Pitch Black active: Visibility is 12" unless target is lit by a Blaze marker, muzzle flash, or Photo-Goggles.'
            : 'Confirm Deployment Zones (6" from opposite board edges for Stand-Off / 12" corners for Border Dispute).',
        ]
      : env === 'sector_mechanicus'
      ? [
          `Set up dense multi-level Sector Mechanicus gantries across ${boardSize} with at least 2 elevated walkways bridging the center.`,
          'Clearly agree on Fall Hazard edges — fighters Pinned within 1/2" of a platform ledge must pass an Initiative check or fall!',
          'Place plenty of Barricades & Pipes on the ground level so advancing melee fighters have Partial (-1) and Full (-2) Cover.',
          'Place 4 Loot Caskets across both upper gantries and ground choke points to reward vertical movement.',
          'Confirm Climb & Ladder heights before deployment (climbing costs 2" per 1" without a ladder).',
        ]
      : [
          `Set up open Ash Wastes terrain across ${boardSize} with Hab Shacks, rocky ridges, and dust dunes breaking long firelanes.`,
          'Agree on Visibility / Dust Storm distance before Round 1.',
          'Place 4 Supply Crates / Objectives across central crossroads with clear 12" deployment zones on opposite edges.',
          'Confirm any Hazardous Sump / Acid Pool areas before deploying fighters.',
        ];

  const toggle = (i: number) =>
    setChecked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Necromunda Underhive Terrain & Map Guide"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-xl bg-[#130e0b] border border-orange-500/60 shadow-2xl overflow-hidden my-auto">
        <div className="h-1 w-full bg-gradient-to-r from-orange-700 via-orange-500 to-lime-500" />

        <div className="px-5 py-4 bg-[#1c140e] border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2 font-mono text-[10px] font-bold uppercase tracking-widest text-orange-400">
              <MapIcon className="h-3.5 w-3.5" />
              <span>Underhive Sector Terrain Guide</span>
            </div>
            <h2 className="world-display-title text-lg font-bold text-white mt-0.5 uppercase">
              {env === 'zone_mortalis'
                ? 'Zone Mortalis (Corridors & Doors)'
                : env === 'sector_mechanicus'
                ? 'Sector Mechanicus (Multi-Level Gantries)'
                : 'Ash Wastes (Wasteland Outpost)'}{' '}
              — {scenario}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Interactive SVG Underhive Map Diagram */}
          <div className="rounded-lg bg-[#0c0806] border border-orange-500/30 p-3">
            <svg viewBox="0 0 400 260" className="w-full h-auto rounded">
              {/* Background Grid */}
              <rect x="0" y="0" width="400" height="260" fill="#110c09" />
              {/* 3x3 Tile Dividers */}
              <line x1="133" y1="0" x2="133" y2="260" stroke="#3b2618" strokeDasharray="4 4" />
              <line x1="266" y1="0" x2="266" y2="260" stroke="#3b2618" strokeDasharray="4 4" />
              <line x1="0" y1="87" x2="400" y2="87" stroke="#3b2618" strokeDasharray="4 4" />
              <line x1="0" y1="173" x2="400" y2="173" stroke="#3b2618" strokeDasharray="4 4" />

              {/* Deployment Zones */}
              <rect x="4" y="4" width="66" height="252" fill="rgba(249,115,22,0.16)" stroke="#f97316" strokeWidth="1.5" />
              <text x="37" y="20" textAnchor="middle" fill="#fdba74" fontSize="8" fontFamily="monospace" fontWeight="bold">
                {p1Name.slice(0, 10).toUpperCase()}
              </text>
              <text x="37" y="31" textAnchor="middle" fill="#fb923c" fontSize="7" fontFamily="monospace">
                {p1Faction.slice(0, 12)}
              </text>

              <rect x="330" y="4" width="66" height="252" fill="rgba(132,204,22,0.14)" stroke="#84cc16" strokeWidth="1.5" />
              <text x="363" y="20" textAnchor="middle" fill="#bef264" fontSize="8" fontFamily="monospace" fontWeight="bold">
                {p2Name.slice(0, 10).toUpperCase()}
              </text>
              <text x="363" y="31" textAnchor="middle" fill="#a3e635" fontSize="7" fontFamily="monospace">
                {p2Faction.slice(0, 12)}
              </text>

              {/* Zone Mortalis Walls / Sector Mechanicus Gantries */}
              {env === 'zone_mortalis' ? (
                <>
                  <rect x="115" y="35" width="12" height="75" fill="#4b3526" stroke="#f97316" strokeWidth="1" />
                  <rect x="115" y="150" width="12" height="75" fill="#4b3526" stroke="#f97316" strokeWidth="1" />
                  <rect x="273" y="35" width="12" height="75" fill="#4b3526" stroke="#f97316" strokeWidth="1" />
                  <rect x="273" y="150" width="12" height="75" fill="#4b3526" stroke="#f97316" strokeWidth="1" />
                  <rect x="165" y="122" width="70" height="14" fill="#4b3526" stroke="#f97316" strokeWidth="1" />
                  {/* Bulkhead Doors */}
                  <rect x="114" y="114" width="14" height="32" fill="#eab308" opacity="0.85" />
                  <rect x="272" y="114" width="14" height="32" fill="#eab308" opacity="0.85" />
                  <text x="121" y="133" textAnchor="middle" fill="#120a05" fontSize="6" fontWeight="bold">DOOR</text>
                  <text x="279" y="133" textAnchor="middle" fill="#120a05" fontSize="6" fontWeight="bold">DOOR</text>
                </>
              ) : (
                <>
                  {/* Elevated Platforms & Gantries */}
                  <rect x="105" y="40" width="60" height="55" fill="#3a2a1e" stroke="#f97316" strokeWidth="1.5" />
                  <rect x="235" y="40" width="60" height="55" fill="#3a2a1e" stroke="#f97316" strokeWidth="1.5" />
                  <rect x="105" y="165" width="60" height="55" fill="#3a2a1e" stroke="#f97316" strokeWidth="1.5" />
                  <rect x="235" y="165" width="60" height="55" fill="#3a2a1e" stroke="#f97316" strokeWidth="1.5" />
                  {/* Connecting Walkways */}
                  <rect x="165" y="58" width="70" height="18" fill="#5c422c" stroke="#eab308" strokeDasharray="3 2" />
                  <rect x="165" y="184" width="70" height="18" fill="#5c422c" stroke="#eab308" strokeDasharray="3 2" />
                  <text x="200" y="70" textAnchor="middle" fill="#fde047" fontSize="7" fontFamily="monospace">GANTRY L2</text>
                  <text x="200" y="196" textAnchor="middle" fill="#fde047" fontSize="7" fontFamily="monospace">GANTRY L2</text>
                </>
              )}

              {/* 4 Loot Caskets */}
              {[
                { x: 200, y: 42 },
                { x: 200, y: 218 },
                { x: 162, y: 130 },
                { x: 238, y: 130 },
              ].map((c, idx) => (
                <g key={idx}>
                  <circle cx={c.x} cy={c.y} r="10" fill="rgba(132,204,22,0.22)" stroke="#84cc16" strokeWidth="1.5" />
                  <text x={c.x} y={c.y + 3} textAnchor="middle" fill="#d9f99d" fontSize="7" fontFamily="monospace" fontWeight="bold">
                    L{idx + 1}
                  </text>
                </g>
              ))}
            </svg>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <span>Board: <strong className="text-white">{boardSize}</strong></span>
              <span>Lighting: <strong className="text-orange-300">{lighting}</strong></span>
              <span>L1–L4 = Loot Caskets / Objectives</span>
            </div>
          </div>

          {/* Checkable Table Setup Tips */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase text-orange-300">
              <Info className="h-3.5 w-3.5" />
              <span>Underhive Setup Checklist</span>
            </div>
            {tips.map((tip, i) => {
              const done = checked.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggle(i)}
                  className={`w-full flex items-start space-x-2.5 p-2.5 rounded-lg border text-left text-xs transition-all ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200 line-through opacity-80'
                      : 'border-white/10 bg-black/40 text-slate-200 hover:border-orange-500/40'
                  }`}
                >
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      done ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span>{tip}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="flex items-center space-x-1.5 text-[11px] text-slate-400">
              <ShieldAlert className="h-3.5 w-3.5 text-orange-400" />
              <span>Cover: Partial = -1 to Hit · Full = -2 to Hit</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-md bg-orange-500 hover:bg-orange-400 text-[#120a05] font-mono text-xs font-black uppercase"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
