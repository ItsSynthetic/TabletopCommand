'use client';

import React, { useState, useEffect } from 'react';
import {
  NecromundaFighter,
  NecromundaGameState,
  NecromundaMapConfig,
  PlayerIndex,
  SavedArmy,
} from '@/lib/types';
import { getCurrentUser, getSavedArmies } from '@/lib/storage';
import {
  BUILTIN_NECROMUNDA_GANGS,
  instantiateNecromundaArchetype,
} from '@/lib/necromundaCatalog';
import { NecromundaRosterBuilder } from './NecromundaRosterBuilder';
import { NecromundaMapSetupModal } from './NecromundaMapSetupModal';
import {
  Map as MapIcon,
  Users,
  Dices,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Bookmark,
  Wrench,
  Flame,
} from 'lucide-react';

interface NecromundaPreGameSetupProps {
  state: NecromundaGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onCompleteSetup: (
    updatedState: NecromundaGameState,
    p1GangName: string,
    p2GangName: string
  ) => void;
}

const SCENARIOS: NecromundaMapConfig['scenario'][] = [
  'Stand-Off',
  'Tunnel Skirmish',
  'Border Dispute',
  'Loot Caskets',
  'Ambush',
];

function buildQuickStarterCrew(gangId: string): { gangName: string; fighters: NecromundaFighter[] } {
  const pack =
    BUILTIN_NECROMUNDA_GANGS.find((g) => g.id === gangId) || BUILTIN_NECROMUNDA_GANGS[0];
  const leader = pack.archetypes.find((a) => a.role === 'Leader') || pack.archetypes[0];
  const champs = pack.archetypes.filter((a) => a.role === 'Champion').slice(0, 2);
  const gangers = pack.archetypes.filter((a) => a.role === 'Ganger');
  const juve = pack.archetypes.find((a) => ['Juve', 'Prospect'].includes(a.role));

  const list: NecromundaFighter[] = [];
  list.push(instantiateNecromundaArchetype(leader, pack.name));
  champs.forEach((c) => list.push(instantiateNecromundaArchetype(c, pack.name)));
  for (let i = 0; i < 3; i++) {
    const g = gangers[i % Math.max(1, gangers.length)] || pack.archetypes[pack.archetypes.length - 1];
    list.push(instantiateNecromundaArchetype(g, pack.name, `${g.name} #${i + 1}`));
  }
  if (juve) list.push(instantiateNecromundaArchetype(juve, pack.name));

  return { gangName: pack.name, fighters: list };
}

export function NecromundaPreGameSetup({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onCompleteSetup,
}: NecromundaPreGameSetupProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mapConfig, setMapConfig] = useState<NecromundaMapConfig>(
    state.mapConfig || {
      environment: 'zone_mortalis',
      creditsCap: state.creditsCap || 1000,
      maxRounds: 6,
      boardSize: '36" × 36" (9 Zone Mortalis Tiles)',
      scenario: 'Stand-Off',
      lighting: 'Standard',
    }
  );
  const [showMapGuide, setShowMapGuide] = useState(false);

  const [p1Fighters, setP1Fighters] = useState<NecromundaFighter[]>(state.p1Fighters || []);
  const [p2Fighters, setP2Fighters] = useState<NecromundaFighter[]>(state.p2Fighters || []);
  const [p1Gang, setP1Gang] = useState(p1Faction || 'House Escher');
  const [p2Gang, setP2Gang] = useState(p2Faction || 'House Goliath');
  const [editingPlayer, setEditingPlayer] = useState<PlayerIndex | null>(null);
  const [savedGangs, setSavedGangs] = useState<SavedArmy[]>([]);

  const [priorityPlayer, setPriorityPlayer] = useState<PlayerIndex>(1);
  const [rollResult, setRollResult] = useState<{ p1: number; p2: number } | null>(null);

  useEffect(() => {
    const u = getCurrentUser();
    setSavedGangs(getSavedArmies('necromunda', u?.id));
  }, []);

  const handleRollPriority = () => {
    const p1 = Math.floor(Math.random() * 6) + 1;
    let p2 = Math.floor(Math.random() * 6) + 1;
    while (p2 === p1) p2 = Math.floor(Math.random() * 6) + 1;
    setRollResult({ p1, p2 });
    setPriorityPlayer(p1 > p2 ? 1 : 2);
  };

  const handleFinish = () => {
    const finalP1 = p1Fighters.length > 0 ? p1Fighters : buildQuickStarterCrew('house_escher').fighters;
    const finalP2 = p2Fighters.length > 0 ? p2Fighters : buildQuickStarterCrew('house_goliath').fighters;

    const updated: NecromundaGameState = {
      ...state,
      phase: 'action',
      round: 1,
      maxRounds: mapConfig.maxRounds,
      creditsCap: mapConfig.creditsCap,
      mapConfig,
      priorityPlayer,
      activePlayer: priorityPlayer,
      p1GangName: p1Gang,
      p2GangName: p2Gang,
      p1Fighters: finalP1.map((f) => ({ ...f, isReady: true, actionsRemaining: 2 })),
      p2Fighters: finalP2.map((f) => ({ ...f, isReady: true, actionsRemaining: 2 })),
      p1StartingCrew: finalP1.length,
      p2StartingCrew: finalP2.length,
      setupCompleted: true,
      matchCompleted: false,
      lastActionLog: `Underhive skirmish deployed (${mapConfig.scenario}). Player ${priorityPlayer} won Round 1 Priority!`,
    };

    onCompleteSetup(updated, p1Gang, p2Gang);
  };

  if (editingPlayer !== null) {
    return (
      <NecromundaRosterBuilder
        currentFighters={editingPlayer === 1 ? p1Fighters : p2Fighters}
        initialGang={editingPlayer === 1 ? p1Gang : p2Gang}
        creditsCap={mapConfig.creditsCap}
        onSaveRoster={(fighters, _gName, houseName) => {
          if (editingPlayer === 1) {
            setP1Fighters(fighters);
            setP1Gang(houseName);
          } else {
            setP2Fighters(fighters);
            setP2Gang(houseName);
          }
          setEditingPlayer(null);
        }}
        onCancel={() => setEditingPlayer(null)}
      />
    );
  }

  return (
    <div className="tabletop-card-active rounded-xl p-5 sm:p-6 space-y-5">
      {/* Wizard Step Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-orange-400">
            Necromunda Pre-Game Sequence · Step {step} of 4
          </span>
          <h2 className="world-display-title text-xl font-bold text-white uppercase">
            {step === 1 && 'Sector Terrain, Credits & Scenario'}
            {step === 2 && `${p1Name} — Select Underhive Gang`}
            {step === 3 && `${p2Name} — Select Underhive Gang`}
            {step === 4 && 'Deployment & Round 1 Priority Roll-Off'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStep(s as 1 | 2 | 3 | 4)}
              className={`h-8 w-8 rounded-md font-mono text-xs font-black border transition-all ${
                step === s
                  ? 'bg-orange-500 text-[#120a05] border-orange-400'
                  : step > s
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                  : 'bg-black/40 text-slate-500 border-white/10'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* STEP 1: ENVIRONMENT & SCENARIO */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                id: 'zone_mortalis' as const,
                title: 'Zone Mortalis',
                board: '36" × 36" (9 Zone Mortalis Tiles)',
                desc: 'Claustrophobic corridors, Bulkhead Doors, Ductways & close-quarters shootouts.',
              },
              {
                id: 'sector_mechanicus' as const,
                title: 'Sector Mechanicus',
                board: '48" × 48" Multi-Level Gantries',
                desc: '3D vertical walkways, ladders, fall hazards, and high-ground firing lines.',
              },
              {
                id: 'ash_wastes' as const,
                title: 'Ash Wastes',
                board: '48" × 48" Wasteland Sector',
                desc: 'Open dust plains, hab-shacks, long-range duels & harsh visibility.',
              },
            ].map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() =>
                  setMapConfig({ ...mapConfig, environment: env.id, boardSize: env.board })
                }
                className={`p-4 rounded-lg border text-left transition-all ${
                  mapConfig.environment === env.id
                    ? 'border-orange-500 bg-orange-500/15 text-white ring-1 ring-orange-500/40'
                    : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-bold text-sm">{env.title}</div>
                <div className="font-mono text-[10px] text-orange-300 mt-0.5">{env.board}</div>
                <p className="text-[11px] text-slate-400 mt-1.5">{env.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1.5">
                Credits Budget
              </label>
              <div className="flex gap-1.5">
                {[1000, 1250, 1500].map((cr) => (
                  <button
                    key={cr}
                    type="button"
                    onClick={() => setMapConfig({ ...mapConfig, creditsCap: cr })}
                    className={`flex-1 py-2 rounded-md font-mono text-xs font-bold border ${
                      mapConfig.creditsCap === cr
                        ? 'bg-orange-500 text-[#120a05] border-orange-400'
                        : 'bg-black/40 text-slate-300 border-white/10'
                    }`}
                  >
                    {cr} Cr
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1.5">
                Scenario Mission
              </label>
              <select
                value={mapConfig.scenario}
                onChange={(e) =>
                  setMapConfig({
                    ...mapConfig,
                    scenario: e.target.value as NecromundaMapConfig['scenario'],
                  })
                }
                className="w-full rounded-md bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
              >
                {SCENARIOS.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1.5">
                Sector Lighting
              </label>
              <select
                value={mapConfig.lighting}
                onChange={(e) =>
                  setMapConfig({
                    ...mapConfig,
                    lighting: e.target.value as NecromundaMapConfig['lighting'],
                  })
                }
                className="w-full rounded-md bg-black/50 border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="Standard">Standard Visibility</option>
                <option value="Pitch Black (Visibility 12&quot;)">Pitch Black (Visibility 12&quot;)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowMapGuide(true)}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-md bg-white/10 hover:bg-white/15 border border-orange-500/40 text-orange-300 font-mono text-xs font-bold uppercase"
            >
              <MapIcon className="h-4 w-4" />
              <span>Open Underhive Map &amp; Terrain Guide</span>
            </button>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-md bg-orange-500 hover:bg-orange-400 text-[#120a05] font-mono text-xs font-black uppercase"
            >
              <span>Next: {p1Name} Gang</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 & 3: PLAYER GANG PICKER */}
      {(step === 2 || step === 3) && (() => {
        const isP1 = step === 2;
        const currentList = isP1 ? p1Fighters : p2Fighters;
        const currentHouse = isP1 ? p1Gang : p2Gang;
        const playerLabel = isP1 ? p1Name : p2Name;

        const applyGang = (fighters: NecromundaFighter[], house: string) => {
          if (isP1) {
            setP1Fighters(fighters);
            setP1Gang(house);
          } else {
            setP2Fighters(fighters);
            setP2Gang(house);
          }
        };

        return (
          <div className="space-y-4">
            {/* Saved User Gangs */}
            {savedGangs.length > 0 && (
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-lime-400 flex items-center space-x-1.5">
                  <Bookmark className="h-3.5 w-3.5" />
                  <span>Load From My Saved Necromunda Gangs</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {savedGangs.map((sg) => (
                    <button
                      key={sg.id}
                      type="button"
                      onClick={() => applyGang(sg.necromundaFighters || [], sg.faction)}
                      className="p-3 rounded-lg bg-black/45 border border-lime-500/40 hover:border-lime-400 text-left"
                    >
                      <div className="font-bold text-xs text-white">{sg.name}</div>
                      <div className="font-mono text-[10px] text-lime-300 mt-0.5">
                        {sg.faction} · {(sg.necromundaFighters || []).length} Fighters ·{' '}
                        {(sg.necromundaFighters || []).reduce((s, f) => s + f.credits, 0)} Cr
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 1-Tap Quick Starter Gangs */}
            <div className="space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-orange-300 block">
                Quick-Load Balanced Starter Gang (~{mapConfig.creditsCap} Cr)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BUILTIN_NECROMUNDA_GANGS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      const starter = buildQuickStarterCrew(g.id);
                      applyGang(starter.fighters, starter.gangName);
                    }}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      currentHouse === g.name && currentList.length > 0
                        ? 'border-orange-500 bg-orange-500/15 text-white'
                        : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="font-bold text-xs truncate">{g.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{g.houseTag.split('·')[1] || 'Underhive'}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Roster Summary + Custom Builder Trigger */}
            <div className="rounded-lg bg-black/45 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center space-x-2">
                  <Users className="h-4 w-4 text-orange-400" />
                  <span className="font-bold text-sm text-white">
                    {playerLabel}: {currentHouse} ({currentList.length} Fighters ·{' '}
                    {currentList.reduce((s, f) => s + f.credits, 0)} Cr)
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {currentList.length > 0
                    ? currentList.map((f) => f.name).join(' · ')
                    : 'Select a starter gang above or open the full Gang Builder.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPlayer(isP1 ? 1 : 2)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-mono font-bold text-white"
              >
                <Wrench className="h-3.5 w-3.5 text-orange-400" />
                <span>Customize Gang Roster</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setStep(isP1 ? 1 : 2)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-md bg-white/5 hover:bg-white/10 text-xs font-mono text-slate-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (currentList.length === 0) {
                    const fallback = buildQuickStarterCrew(isP1 ? 'house_escher' : 'house_goliath');
                    applyGang(fallback.fighters, fallback.gangName);
                  }
                  setStep(isP1 ? 3 : 4);
                }}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-md bg-orange-500 hover:bg-orange-400 text-[#120a05] font-mono text-xs font-black uppercase"
              >
                <span>{isP1 ? `Next: ${p2Name} Gang` : 'Next: Priority Roll-Off'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* STEP 4: PRIORITY ROLL-OFF & DEPLOY */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg bg-black/40 border border-orange-500/30 p-4">
              <div className="font-mono text-[10px] uppercase text-orange-400">Gang 1</div>
              <div className="font-bold text-base text-white">
                {p1Name} ({p1Gang})
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {p1Fighters.length} Fighters · {p1Fighters.reduce((s, f) => s + f.credits, 0)} Cr · Starting Bottle Threshold {p1Fighters.length}
              </div>
            </div>
            <div className="rounded-lg bg-black/40 border border-lime-500/30 p-4">
              <div className="font-mono text-[10px] uppercase text-lime-400">Gang 2</div>
              <div className="font-bold text-base text-white">
                {p2Name} ({p2Gang})
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {p2Fighters.length} Fighters · {p2Fighters.reduce((s, f) => s + f.credits, 0)} Cr · Starting Bottle Threshold {p2Fighters.length}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-black/45 border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-xs font-bold uppercase text-orange-300">
                  Round 1 Priority Roll-Off (D6)
                </div>
                <p className="text-xs text-slate-400">
                  Winner claims the Priority Marker, deploys first, and activates the first fighter in Round 1.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRollPriority}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-md bg-white/10 hover:bg-white/15 border border-orange-500/40 text-orange-300 font-mono text-xs font-bold uppercase"
              >
                <Dices className="h-4 w-4" />
                <span>Roll D6 Priority</span>
              </button>
            </div>

            {rollResult && (
              <div className="p-2.5 rounded bg-orange-950/40 border border-orange-500/40 font-mono text-xs text-orange-200">
                {p1Name} rolled <strong>{rollResult.p1}</strong> vs {p2Name} rolled{' '}
                <strong>{rollResult.p2}</strong> →{' '}
                <strong>{priorityPlayer === 1 ? p1Name : p2Name}</strong> takes Priority!
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPriorityPlayer(1)}
                className={`flex-1 py-2.5 rounded-md border text-xs font-mono font-bold ${
                  priorityPlayer === 1
                    ? 'bg-orange-500/20 border-orange-500 text-orange-200'
                    : 'bg-black/40 border-white/10 text-slate-400'
                }`}
              >
                {priorityPlayer === 1 && <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />}
                {p1Name} Has Priority
              </button>
              <button
                type="button"
                onClick={() => setPriorityPlayer(2)}
                className={`flex-1 py-2.5 rounded-md border text-xs font-mono font-bold ${
                  priorityPlayer === 2
                    ? 'bg-lime-500/20 border-lime-500 text-lime-200'
                    : 'bg-black/40 border-white/10 text-slate-400'
                }`}
              >
                {priorityPlayer === 2 && <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />}
                {p2Name} Has Priority
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-md bg-white/5 hover:bg-white/10 text-xs font-mono text-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-md bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:brightness-110 text-[#120a05] font-mono text-xs font-black uppercase tracking-widest shadow-lg"
            >
              <Flame className="h-4 w-4" />
              <span>Deploy Gangs to the Underhive</span>
            </button>
          </div>
        </div>
      )}

      <NecromundaMapSetupModal
        isOpen={showMapGuide}
        onClose={() => setShowMapGuide(false)}
        mapConfig={mapConfig}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Gang}
        p2Faction={p2Gang}
      />
    </div>
  );
}
