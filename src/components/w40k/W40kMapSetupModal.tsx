'use client';

import React, { useState } from 'react';
import { W40kMapConfig } from '@/lib/types';
import { X, Map as MapIcon, Compass, Ruler, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

interface W40kMapSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapConfig?: W40kMapConfig;
  p1Name?: string;
  p2Name?: string;
  p1Faction?: string;
  p2Faction?: string;
}

export function W40kMapSetupModal({
  isOpen,
  onClose,
  mapConfig,
  p1Name = 'Attacker',
  p2Name = 'Defender',
  p1Faction = 'Adeptus Astartes',
  p2Faction = 'Necrons',
}: W40kMapSetupModalProps) {
  const [checked, setChecked] = useState<number[]>([]);

  if (!isOpen) return null;

  const deployment = mapConfig?.deploymentMap || 'Crucible of Battle';
  const boardSize = mapConfig?.boardSize || '44" × 60"';

  const objectives =
    deployment === 'Dawn of War'
      ? [
          { x: 200, y: 42, label: 'HOME 1' },
          { x: 80, y: 150, label: 'NML W' },
          { x: 200, y: 150, label: 'CENTER' },
          { x: 320, y: 150, label: 'NML E' },
          { x: 200, y: 258, label: 'HOME 2' },
        ]
      : deployment === 'Search and Destroy'
      ? [
          { x: 85, y: 65, label: 'HOME 1' },
          { x: 305, y: 75, label: 'NML NE' },
          { x: 200, y: 150, label: 'CENTER' },
          { x: 95, y: 225, label: 'NML SW' },
          { x: 315, y: 235, label: 'HOME 2' },
        ]
      : [
          { x: 64, y: 150, label: 'HOME 1' },
          { x: 200, y: 64, label: 'NML N' },
          { x: 200, y: 150, label: 'CENTER' },
          { x: 200, y: 236, label: 'NML S' },
          { x: 336, y: 150, label: 'HOME 2' },
        ];

  const tips = [
    `Set up a ${boardSize} battlefield and confirm deployment zones for ${deployment} before placing models.`,
    'Place 5 Objective Markers (40mm tokens) with 3" control range measured from the edge of each marker (7.57" total diameter).',
    'Treat all Ruins footprints as Obscuring (models behind a Ruin footprint cannot be seen through it; models wholly within can see out normally).',
    'Tournament Standard: Treat ground-floor windows of L-shaped Ruins as closed/blocked so Turn 1 alpha-strikes cannot wipe hidden units.',
    'Confirm Deep Strike & Strategic Reserves limits (max 50% of points/units in Reserves; max 25% in Strategic Reserves).',
  ];

  const toggle = (i: number) =>
    setChecked((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Warhammer 40k Map & Terrain Setup Guide"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-md bg-[#161b22] border border-[#d99b26]/60 shadow-2xl overflow-hidden my-auto">
        <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

        <div className="px-5 py-4 bg-[#1d242d] border-b border-[#2b3440] flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-widest text-[#d99b26]">
              <MapIcon className="h-3.5 w-3.5" />
              <span>Optional Warhammer 40k Battlefield Setup</span>
            </div>
            <h2 className="text-lg font-black text-white mt-0.5">{deployment}</h2>
            <p className="text-xs text-slate-400">
              Board: <span className="font-mono text-slate-200">{boardSize}</span> ·{' '}
              Terrain: <span className="font-mono text-slate-200">{mapConfig?.terrainPreset || 'Chapter Approved Ruins'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close 40k map setup guide"
            className="p-1.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-400 hover:text-white border border-[#323d4b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* SVG Map Diagram */}
          <div className="md:col-span-7 space-y-3">
            <div className="rounded-md bg-[#0e1318] border border-[#2f3a47] p-3">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2">
                <span className="flex items-center space-x-1">
                  <Compass className="h-3 w-3 text-[#d99b26]" />
                  <span>MATCHED PLAY DEPLOYMENT &amp; RUINS</span>
                </span>
                <span className="flex items-center space-x-1 text-[#d99b26]">
                  <Ruler className="h-3 w-3" />
                  <span>{boardSize}</span>
                </span>
              </div>

              <svg
                viewBox="0 0 400 300"
                className="w-full h-auto rounded-sm border border-[#3a4654] bg-[#151b22]"
                role="img"
                aria-label={`${deployment} 40k map layout`}
              >
                <defs>
                  <pattern id="w40kGrid" width="25" height="25" patternUnits="userSpaceOnUse">
                    <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#232c37" strokeWidth="0.7" />
                  </pattern>
                </defs>
                <rect width="400" height="300" fill="url(#w40kGrid)" />

                {/* Deployment Zones by Layout */}
                {deployment === 'Dawn of War' ? (
                  <>
                    <rect x="0" y="0" width="400" height="72" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeDasharray="5 3" strokeWidth="1.2" />
                    <rect x="0" y="228" width="400" height="72" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeDasharray="5 3" strokeWidth="1.2" />
                    <text x="200" y="20" textAnchor="middle" fill="#7dd3fc" fontSize="9" fontFamily="monospace" fontWeight="bold">
                      {p1Name.toUpperCase()} ({p1Faction.toUpperCase()}) · 12&quot; NORTH EDGE
                    </text>
                    <text x="200" y="288" textAnchor="middle" fill="#fda4af" fontSize="9" fontFamily="monospace" fontWeight="bold">
                      {p2Name.toUpperCase()} ({p2Faction.toUpperCase()}) · 12&quot; SOUTH EDGE
                    </text>
                  </>
                ) : deployment === 'Search and Destroy' ? (
                  <>
                    <rect x="0" y="0" width="200" height="150" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeDasharray="5 3" strokeWidth="1.2" />
                    <rect x="200" y="150" width="200" height="150" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeDasharray="5 3" strokeWidth="1.2" />
                    <circle cx="200" cy="150" r="48" fill="#151b22" stroke="#d99b26" strokeDasharray="4 3" strokeWidth="1.2" />
                    <text x="95" y="24" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                      {p1Name.toUpperCase()} QUARTER
                    </text>
                    <text x="305" y="284" textAnchor="middle" fill="#fda4af" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                      {p2Name.toUpperCase()} QUARTER
                    </text>
                  </>
                ) : deployment === 'Crucible of Battle' ? (
                  <>
                    <polygon points="0,0 190,0 0,300" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeDasharray="5 3" strokeWidth="1.2" />
                    <polygon points="400,0 400,300 210,300" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeDasharray="5 3" strokeWidth="1.2" />
                    <text x="68" y="30" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                      {p1Name.toUpperCase()}
                    </text>
                    <text x="332" y="280" textAnchor="middle" fill="#fda4af" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                      {p2Name.toUpperCase()}
                    </text>
                  </>
                ) : (
                  <>
                    {/* Hammer & Anvil / Tipping Point */}
                    <rect x="0" y="0" width="110" height="300" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" strokeDasharray="5 3" strokeWidth="1.2" />
                    <rect x="290" y="0" width="110" height="300" fill="rgba(244,63,94,0.14)" stroke="#f43f5e" strokeDasharray="5 3" strokeWidth="1.2" />
                    <text x="55" y="24" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                      {p1Name.toUpperCase()}
                    </text>
                    <text x="345" y="24" textAnchor="middle" fill="#fda4af" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                      {p2Name.toUpperCase()}
                    </text>
                  </>
                )}

                {/* Symmetric Chapter Approved L-Ruins */}
                {[
                  { x: 120, y: 80, w: 46, h: 36, label: 'Ruin (LoS)' },
                  { x: 234, y: 184, w: 46, h: 36, label: 'Ruin (LoS)' },
                  { x: 238, y: 74, w: 42, h: 28, label: 'L-Ruin' },
                  { x: 120, y: 198, w: 42, h: 28, label: 'L-Ruin' },
                  { x: 174, y: 132, w: 52, h: 36, label: 'Center Cover' },
                ].map((r, i) => (
                  <g key={i}>
                    <rect
                      x={r.x}
                      y={r.y}
                      width={r.w}
                      height={r.h}
                      rx="3"
                      fill="#2a2438"
                      stroke="#a855f7"
                      strokeWidth="1.3"
                    />
                    <text
                      x={r.x + r.w / 2}
                      y={r.y + r.h / 2 + 3}
                      textAnchor="middle"
                      fill="#d8b4fe"
                      fontSize="7"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {r.label}
                    </text>
                  </g>
                ))}

                {/* 5 Objectives + 3" Control Rings */}
                {objectives.map((o, idx) => (
                  <g key={idx}>
                    <circle
                      cx={o.x}
                      cy={o.y}
                      r="20"
                      fill="rgba(217,155,38,0.09)"
                      stroke="#d99b26"
                      strokeDasharray="3 2"
                      strokeWidth="1"
                    />
                    <circle cx={o.x} cy={o.y} r="9" fill="#161b22" stroke="#d99b26" strokeWidth="1.6" />
                    <text
                      x={o.x}
                      y={o.y + 2.5}
                      textAnchor="middle"
                      fill="#fbbf24"
                      fontSize="6"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {idx + 1}
                    </text>
                  </g>
                ))}
              </svg>

              <div className="mt-2.5 flex flex-wrap gap-3 text-[10px] font-mono text-slate-300">
                <span className="flex items-center space-x-1">
                  <span className="h-2.5 w-2.5 bg-[#2a2438] border border-purple-500 inline-block" />
                  <span>Obscuring Ruin Footprint</span>
                </span>
                <span className="flex items-center space-x-1">
                  <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#d99b26] inline-block" />
                  <span>3&quot; Objective Control Zone</span>
                </span>
              </div>
            </div>
          </div>

          {/* Checklist */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              {mapConfig?.primaryMission && (
                <div className="p-2.5 rounded-sm bg-[#11151b] border border-[#28313d] text-xs text-slate-300 flex items-start space-x-2">
                  <Info className="h-4 w-4 text-[#d99b26] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Primary:</strong> {mapConfig.primaryMission}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  40k Table Setup Checklist
                </span>
                {tips.map((tip, idx) => {
                  const done = checked.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggle(idx)}
                      className={`w-full text-left p-2.5 rounded-sm border text-xs flex items-start space-x-2 transition-colors ${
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

              {mapConfig?.missionRule && (
                <div className="p-2.5 rounded-sm bg-amber-950/30 border border-amber-600/40 text-[11px] text-amber-200 flex items-start space-x-2">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Mission Rule:</strong> {mapConfig.missionRule}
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
