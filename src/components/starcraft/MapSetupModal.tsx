'use client';

import React, { useState } from 'react';
import { X, Map as MapIcon, CheckCircle2, Compass, Ruler, ShieldAlert, Info } from 'lucide-react';
import { StarCraftMapConfig } from '@/lib/types';

interface MapSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapConfig?: StarCraftMapConfig;
  p1Name?: string;
  p2Name?: string;
  p1Faction?: string;
  p2Faction?: string;
}

interface MapPresetLayout {
  title: string;
  dimensions: string;
  deploymentDepth: string;
  summary: string;
  tips: string[];
  objectives: Array<{ x: number; y: number; label: string }>;
  terrain: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'high_ground' | 'obscuring' | 'cover' | 'mineral';
    label: string;
  }>;
}

function getMapPreset(mapName?: string, playmatSize?: string): MapPresetLayout {
  const name = (mapName || '').toLowerCase();
  const dims = playmatSize || '36" × 36"';

  if (name.includes('fighting spirit') || name.includes('char')) {
    return {
      title: mapName || 'Fighting Spirit / Ashlands',
      dimensions: dims,
      deploymentDepth: '6" from North & South edges',
      summary:
        'Symmetric twin-flank layout with a contested central ridge and two flanking mineral lines. Encourages mobile skirmishes and high-ground control.',
      tips: [
        'Measure 6" inward from the North (P1) and South (P2) board edges to mark both deployment zones.',
        'Place the two Obscuring Ruins diagonally across the midline, leaving at least 3.5" corridors for large bases and vehicles.',
        'Center Objective 2 sits in open fire lanes — place two low Light Cover barricades 4" from it so infantry can stage safely.',
        'Agree with your opponent before Round 1 which terrain pieces are Obscuring (blocks LoS) vs Light Cover (+1 save/cover).',
      ],
      objectives: [
        { x: 95, y: 150, label: 'OBJ 1' },
        { x: 200, y: 150, label: 'OBJ 2' },
        { x: 305, y: 150, label: 'OBJ 3' },
      ],
      terrain: [
        { x: 155, y: 78, w: 90, h: 28, kind: 'high_ground', label: 'North Ridge' },
        { x: 155, y: 194, w: 90, h: 28, kind: 'high_ground', label: 'South Ridge' },
        { x: 112, y: 110, w: 38, h: 32, kind: 'obscuring', label: 'Ruin (LoS)' },
        { x: 250, y: 158, w: 38, h: 32, kind: 'obscuring', label: 'Ruin (LoS)' },
        { x: 46, y: 122, w: 28, h: 56, kind: 'mineral', label: 'Minerals' },
        { x: 326, y: 122, w: 28, h: 56, kind: 'mineral', label: 'Minerals' },
      ],
    };
  }

  if (name.includes('shakuras') || name.includes('aiur') || name.includes('plateau')) {
    return {
      title: mapName || 'Shakuras Plateau',
      dimensions: dims,
      deploymentDepth: '6" from North & South edges',
      summary:
        'Elevated Protoss temple ruins with tight central sightline blockers and wide outer lanes ideal for flanking squads and blink/jump units.',
      tips: [
        'Set the central Obscuring Temple Monolith dead-center so neither player can shoot directly across deployment on Turn 1.',
        'Place Objectives 1 and 3 at 12" from the West and East table edges along the centerline, with 3" control rings clear of impassable walls.',
        'Ensure every High Ground plateau has at least one accessible ramp or climbable edge agreed by both players.',
        'Keep at least 2" clearance between terrain edges and the outer table boundary.',
      ],
      objectives: [
        { x: 88, y: 150, label: 'OBJ 1' },
        { x: 200, y: 150, label: 'OBJ 2' },
        { x: 312, y: 150, label: 'OBJ 3' },
      ],
      terrain: [
        { x: 174, y: 124, w: 52, h: 52, kind: 'obscuring', label: 'Monolith' },
        { x: 75, y: 80, w: 60, h: 30, kind: 'high_ground', label: 'NW Plateau' },
        { x: 265, y: 190, w: 60, h: 30, kind: 'high_ground', label: 'SE Plateau' },
        { x: 270, y: 84, w: 46, h: 24, kind: 'cover', label: 'Light Cover' },
        { x: 84, y: 192, w: 46, h: 24, kind: 'cover', label: 'Light Cover' },
      ],
    };
  }

  // Default: Lost Temple (Classic Balanced SC:TMG Tournament Layout)
  return {
    title: mapName || 'Lost Temple (Standard)',
    dimensions: dims,
    deploymentDepth: '6" from North & South edges',
    summary:
      'Classic tournament-balanced StarCraft: TMG layout with mirrored natural expansions, central high-ground choke, and 3 evenly spaced objectives.',
    tips: [
      'Measure 6" from the North edge (Player 1) and 6" from the South edge (Player 2) for your deployment zones.',
      'Place Objective 2 in the exact center of the mat (18" from each edge on a 36" × 36" mat), and Objectives 1 & 3 at 9" from the Left/Right edges.',
      'Place 2 Obscuring Terrain pieces offsetting the center so Turn 1 alpha-strikes cannot wipe exposed deployment units.',
      'Add 2–4 small Scatter / Mineral Crystal pieces near the flanks for Light Cover, leaving 3"+ walkways for squads.',
    ],
    objectives: [
      { x: 92, y: 150, label: 'OBJ 1' },
      { x: 200, y: 150, label: 'OBJ 2' },
      { x: 308, y: 150, label: 'OBJ 3' },
    ],
    terrain: [
      { x: 128, y: 98, w: 48, h: 34, kind: 'obscuring', label: 'Obscuring' },
      { x: 224, y: 168, w: 48, h: 34, kind: 'obscuring', label: 'Obscuring' },
      { x: 238, y: 88, w: 56, h: 26, kind: 'high_ground', label: 'High Ground' },
      { x: 106, y: 186, w: 56, h: 26, kind: 'high_ground', label: 'High Ground' },
      { x: 46, y: 100, w: 26, h: 34, kind: 'mineral', label: 'Minerals' },
      { x: 328, y: 166, w: 26, h: 34, kind: 'mineral', label: 'Minerals' },
    ],
  };
}

export function MapSetupModal({
  isOpen,
  onClose,
  mapConfig,
  p1Name = 'Player 1',
  p2Name = 'Player 2',
  p1Faction = 'Terran',
  p2Faction = 'Zerg',
}: MapSetupModalProps) {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);

  if (!isOpen) return null;

  const preset = getMapPreset(mapConfig?.mapName, mapConfig?.playmatSize);

  const toggleStep = (idx: number) => {
    setCheckedSteps((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Map & Terrain Setup Guide"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-md bg-[#161b22] border border-[#d99b26]/60 shadow-2xl overflow-hidden my-auto">
        <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

        {/* Header */}
        <div className="px-5 py-4 bg-[#1d242d] border-b border-[#2b3440] flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-widest text-[#d99b26]">
              <MapIcon className="h-3.5 w-3.5" />
              <span>Optional Tabletop Setup Guide</span>
            </div>
            <h2 className="text-lg font-black text-white mt-0.5">{preset.title}</h2>
            <p className="text-xs text-slate-400">
              Mat Size: <span className="font-mono text-slate-200">{preset.dimensions}</span> ·{' '}
              Deployment: <span className="font-mono text-slate-200">{preset.deploymentDepth}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close map setup guide"
            className="p-1.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-400 hover:text-white border border-[#323d4b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Top-Down SVG Battlemat Diagram */}
          <div className="md:col-span-7 space-y-3">
            <div className="rounded-md bg-[#0e1318] border border-[#2f3a47] p-3">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2">
                <span className="flex items-center space-x-1">
                  <Compass className="h-3 w-3 text-[#d99b26]" />
                  <span>TOP-DOWN BATTLEMAT DIAGRAM</span>
                </span>
                <span className="flex items-center space-x-1 text-[#d99b26]">
                  <Ruler className="h-3 w-3" />
                  <span>{preset.dimensions}</span>
                </span>
              </div>

              <svg
                viewBox="0 0 400 300"
                className="w-full h-auto rounded-sm border border-[#3a4654] bg-[#151b22]"
                role="img"
                aria-label={`${preset.title} tactical map layout`}
              >
                {/* Subtle Grid */}
                <defs>
                  <pattern id="tcMapGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                    <path
                      d="M 25 0 L 0 0 0 25"
                      fill="none"
                      stroke="#232c37"
                      strokeWidth="0.7"
                    />
                  </pattern>
                </defs>
                <rect width="400" height="300" fill="url(#tcMapGrid)" />

                {/* North Edge / P1 Deployment Zone (6") */}
                <rect
                  x="0"
                  y="0"
                  width="400"
                  height="52"
                  fill="rgba(56, 189, 248, 0.14)"
                  stroke="#38bdf8"
                  strokeDasharray="5 3"
                  strokeWidth="1.2"
                />
                <text
                  x="200"
                  y="22"
                  textAnchor="middle"
                  fill="#7dd3fc"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  NORTH EDGE · {p1Name.toUpperCase()} ({p1Faction.toUpperCase()}) DEPLOYMENT (6&quot;)
                </text>
                <text
                  x="200"
                  y="38"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  Keep all starting models wholly within 6&quot; of North table edge
                </text>

                {/* South Edge / P2 Deployment Zone (6") */}
                <rect
                  x="0"
                  y="248"
                  width="400"
                  height="52"
                  fill="rgba(244, 63, 94, 0.14)"
                  stroke="#f43f5e"
                  strokeDasharray="5 3"
                  strokeWidth="1.2"
                />
                <text
                  x="200"
                  y="272"
                  textAnchor="middle"
                  fill="#fda4af"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  SOUTH EDGE · {p2Name.toUpperCase()} ({p2Faction.toUpperCase()}) DEPLOYMENT (6&quot;)
                </text>
                <text
                  x="200"
                  y="287"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  Keep all starting models wholly within 6&quot; of South table edge
                </text>

                {/* Centerline */}
                <line
                  x1="0"
                  y1="150"
                  x2="400"
                  y2="150"
                  stroke="#334155"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />

                {/* Terrain Pieces */}
                {preset.terrain.map((t, i) => {
                  const style =
                    t.kind === 'obscuring'
                      ? { fill: '#2a2438', stroke: '#a855f7', text: '#d8b4fe' }
                      : t.kind === 'high_ground'
                      ? { fill: '#2d261a', stroke: '#d99b26', text: '#fcd34d' }
                      : t.kind === 'mineral'
                      ? { fill: '#122b36', stroke: '#22d3ee', text: '#67e8f9' }
                      : { fill: '#1c2b22', stroke: '#34d399', text: '#6ee7b7' };
                  return (
                    <g key={i}>
                      <rect
                        x={t.x}
                        y={t.y}
                        width={t.w}
                        height={t.h}
                        rx="3"
                        fill={style.fill}
                        stroke={style.stroke}
                        strokeWidth="1.4"
                      />
                      <text
                        x={t.x + t.w / 2}
                        y={t.y + t.h / 2 + 3}
                        textAnchor="middle"
                        fill={style.text}
                        fontSize="7.5"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {t.label}
                      </text>
                    </g>
                  );
                })}

                {/* Objectives + 3" Control Rings */}
                {preset.objectives.map((obj, idx) => (
                  <g key={idx}>
                    <circle
                      cx={obj.x}
                      cy={obj.y}
                      r="26"
                      fill="rgba(217, 155, 38, 0.08)"
                      stroke="#d99b26"
                      strokeDasharray="3 2"
                      strokeWidth="1"
                    />
                    <circle
                      cx={obj.x}
                      cy={obj.y}
                      r="11"
                      fill="#161b22"
                      stroke="#d99b26"
                      strokeWidth="1.8"
                    />
                    <text
                      x={obj.x}
                      y={obj.y + 3}
                      textAnchor="middle"
                      fill="#fbbf24"
                      fontSize="7"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {obj.label}
                    </text>
                    <text
                      x={obj.x}
                      y={obj.y + 35}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="7"
                      fontFamily="monospace"
                    >
                      3&quot; ring
                    </text>
                  </g>
                ))}
              </svg>

              {/* Legend */}
              <div className="mt-2.5 flex flex-wrap gap-3 text-[10px] font-mono text-slate-300">
                <span className="flex items-center space-x-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#2a2438] border border-purple-500 inline-block" />
                  <span>Obscuring (Blocks LoS)</span>
                </span>
                <span className="flex items-center space-x-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#2d261a] border border-[#d99b26] inline-block" />
                  <span>High Ground</span>
                </span>
                <span className="flex items-center space-x-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#122b36] border border-cyan-400 inline-block" />
                  <span>Minerals / Scatter Cover</span>
                </span>
                <span className="flex items-center space-x-1">
                  <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#d99b26] inline-block" />
                  <span>3&quot; Objective Zone</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Interactive Setup Checklist & Tips */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="p-3 rounded-sm bg-[#11151b] border border-[#28313d] text-xs text-slate-300 leading-relaxed flex items-start space-x-2">
                <Info className="h-4 w-4 text-[#d99b26] shrink-0 mt-0.5" />
                <span>{preset.summary}</span>
              </div>

              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Table Setup Checklist (Optional)
                </span>
                {preset.tips.map((tip, idx) => {
                  const done = checkedSteps.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleStep(idx)}
                      className={`w-full text-left p-2.5 rounded-sm border text-xs flex items-start space-x-2.5 transition-colors ${
                        done
                          ? 'bg-emerald-950/30 border-emerald-600/40 text-slate-400 line-through'
                          : 'bg-[#11151b] border-[#2b3440] text-slate-200 hover:border-[#3d4a5a]'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          done ? 'text-emerald-400' : 'text-slate-600'
                        }`}
                      />
                      <span className="leading-snug">{tip}</span>
                    </button>
                  );
                })}
              </div>

              {mapConfig?.terrainRules && (
                <div className="p-2.5 rounded-sm bg-amber-950/30 border border-amber-600/40 text-[11px] text-amber-200 flex items-start space-x-2">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Mission Terrain Note:</strong> {mapConfig.terrainRules}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-[#9e6f14]"
            >
              Got It — Back to Table
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
