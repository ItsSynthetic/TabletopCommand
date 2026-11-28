'use client';

import React, { useState } from 'react';
import {
  StarCraftGameState,
  StarCraftUnit,
  StarCraftFaction,
  StarCraftMapConfig,
  PlayerIndex,
} from '@/lib/types';
import { StarCraftArmyCatalogPicker } from './StarCraftArmyCatalogPicker';
import { MapSetupModal } from './MapSetupModal';
import {
  Dices,
  Flag,
  Target,
  ArrowRight,
  Sparkles,
  Map,
  Shuffle,
} from 'lucide-react';

const GAME_SIZES = [
  { id: 'skirmish', label: 'Skirmish', cap: 500, rounds: 4, mat: '36" x 36"', desc: 'Fast introductory engagement (D3 terrain)' },
  { id: 'standard', label: 'Standard', cap: 1000, rounds: 5, mat: '60" x 36"', desc: 'Official matched-play format (D6 terrain)' },
  { id: 'large', label: 'Large', cap: 1500, rounds: 5, mat: '60" x 36"', desc: 'Expanded strike force with heavy support' },
  { id: 'epic', label: 'Epic', cap: 2000, rounds: 5, mat: '60" x 44"', desc: 'Full-scale sector battle with centerpiece models' },
] as const;

const MAP_LAYOUTS = [
  {
    name: 'Lost Temple',
    rules: 'Features Level 2 High Ground platforms connected by Lost Temple Ramps, Obelisk LoS blockers, and chokepoints.',
  },
  {
    name: 'Abandoned Camp',
    rules: 'Symmetric outpost barricades and central clearing; balanced cover lanes for both entry edges.',
  },
  {
    name: 'Mar Sara Outpost',
    rules: 'Industrial bunkers (Level 1 Cover) and wide firing corridors rewarding Siege Tanks and Stalkers.',
  },
  {
    name: 'Char Volcanic Basin',
    rules: 'Impassable lava channels dividing the field into 3 strategic bridges and elevated ridges.',
  },
];

const MISSION_CARDS = [
  'Mineral Extraction (Hold mineral nodes for VP + Vespene Gas)',
  'Xel\'Naga Watchtower Dominance (Control the 4 VP central Watchtower)',
  'Frontline Push (Progressive midfield & enemy territory control)',
  'Supply Interdiction (Bonus VP for reducing enemy active Supply)',
];

const DEPLOYMENT_CARDS = [
  'Abandoned Camp — Opposite Long Edges (6" Entry Edge)',
  'Deep Advance — Opposite Short Edges (8" Entry Edge)',
  'Crossfire — Diagonal Table Quarters',
  'Reserves Escalation — Progressive Supply Waves from Entry Edge',
];

interface StarCraftPreGameSetupProps {
  state: StarCraftGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onCompleteSetup: (
    updatedState: StarCraftGameState,
    p1Roster: StarCraftUnit[],
    p2Roster: StarCraftUnit[],
    p1Faction: string,
    p2Faction: string,
    firstPlayer: PlayerIndex
  ) => void;
}

export function StarCraftPreGameSetup({
  state,
  p1Name,
  p2Name,
  p1Faction: initialP1Faction,
  p2Faction: initialP2Faction,
  onCompleteSetup,
}: StarCraftPreGameSetupProps) {
  // Steps: 1 = Map & Game Size, 2 = P1 Army, 3 = P2 Army, 4 = Objectives, 5 = Roll-off, 6 = Deployment
  const [setupStep, setSetupStep] = useState<number>(state.setupStep || 1);

  // Step 1: Game Size, Map, Mission & Deployment
  const [gameSize, setGameSize] = useState<StarCraftMapConfig['gameSize']>(
    state.mapConfig?.gameSize || 'standard'
  );
  const [mineralCap, setMineralCap] = useState<number>(state.mineralCap || 1000);
  const [maxRounds, setMaxRounds] = useState<number>(state.mapConfig?.maxRounds || 5);
  const [playmatSize, setPlaymatSize] = useState<string>(state.mapConfig?.playmatSize || '60" x 36"');
  const [selectedMap, setSelectedMap] = useState<string>(state.mapConfig?.mapName || MAP_LAYOUTS[0].name);
  const [showMapGuideModal, setShowMapGuideModal] = useState<boolean>(false);
  const [selectedMission, setSelectedMission] = useState<string>(
    state.mapConfig?.missionCard || MISSION_CARDS[0]
  );
  const [selectedDeployment, setSelectedDeployment] = useState<string>(
    state.mapConfig?.deploymentCard || DEPLOYMENT_CARDS[0]
  );
  const [diceMode, setDiceMode] = useState<'physical' | 'digital'>(
    state.mapConfig?.diceMode || 'physical'
  );

  // Step 2 & 3: Armies
  const [p1Faction, setP1Faction] = useState<StarCraftFaction>(
    (initialP1Faction as StarCraftFaction) || 'Terran'
  );
  const [p1Units, setP1Units] = useState<StarCraftUnit[]>(() =>
    state.p1Units ? state.p1Units.map((u) => ({ ...u })) : []
  );

  const [p2Faction, setP2Faction] = useState<StarCraftFaction>(
    (initialP2Faction as StarCraftFaction) || 'Zerg'
  );
  const [p2Units, setP2Units] = useState<StarCraftUnit[]>(() =>
    state.p2Units ? state.p2Units.map((u) => ({ ...u })) : []
  );

  // Step 5: Roll-Off
  const [p1Roll, setP1Roll] = useState<number | null>(state.p1RollOffResult ?? null);
  const [p2Roll, setP2Roll] = useState<number | null>(state.p2RollOffResult ?? null);
  const [firstPlayer, setFirstPlayer] = useState<PlayerIndex>(state.firstPlayerToken || 1);
  const [rollingDice, setRollingDice] = useState(false);

  const handleSelectGameSize = (sizeId: StarCraftMapConfig['gameSize']) => {
    setGameSize(sizeId);
    const preset = GAME_SIZES.find((g) => g.id === sizeId);
    if (preset) {
      setMineralCap(preset.cap);
      setMaxRounds(preset.rounds);
      setPlaymatSize(preset.mat);
    }
  };

  const handleRandomDraft = () => {
    setSelectedMap(MAP_LAYOUTS[Math.floor(Math.random() * MAP_LAYOUTS.length)].name);
    setSelectedMission(MISSION_CARDS[Math.floor(Math.random() * MISSION_CARDS.length)]);
    setSelectedDeployment(DEPLOYMENT_CARDS[Math.floor(Math.random() * DEPLOYMENT_CARDS.length)]);
  };

  const handleRollInitiative = () => {
    setRollingDice(true);
    setTimeout(() => {
      const r1 = Math.floor(Math.random() * 6) + 1;
      let r2 = Math.floor(Math.random() * 6) + 1;
      while (r1 === r2) {
        r2 = Math.floor(Math.random() * 6) + 1;
      }
      setP1Roll(r1);
      setP2Roll(r2);
      setFirstPlayer(r1 > r2 ? 1 : 2);
      setRollingDice(false);
    }, 400);
  };

  const handleFinishDeployment = () => {
    const mapMeta = MAP_LAYOUTS.find((m) => m.name === selectedMap) || MAP_LAYOUTS[0];
    const mapConfig: StarCraftMapConfig = {
      gameSize,
      mineralCap,
      maxRounds,
      mapName: selectedMap,
      playmatSize,
      missionCard: selectedMission,
      deploymentCard: selectedDeployment,
      terrainRules: mapMeta.rules,
      diceMode,
    };

    const updatedState: StarCraftGameState = {
      ...state,
      mineralCap,
      maxRounds,
      mapConfig,
      p1Minerals: mineralCap,
      p2Minerals: mineralCap,
      p1Units,
      p2Units,
      firstPlayerToken: firstPlayer,
      activeActivationPlayer: firstPlayer,
      setupCompleted: true,
      matchCompleted: false,
      currentGuidedStep: 'select_unit',
      actionsTakenCount: 0,
      p1RollOffResult: p1Roll || undefined,
      p2RollOffResult: p2Roll || undefined,
    };

    onCompleteSetup(updatedState, p1Units, p2Units, p1Faction, p2Faction, firstPlayer);
  };

  const activeMapMeta = MAP_LAYOUTS.find((m) => m.name === selectedMap) || MAP_LAYOUTS[0];

  return (
    <div className="rounded-3xl border border-cyan-500/30 bg-tactical-950 p-5 sm:p-8 shadow-2xl space-y-6">
      {/* Pre-Game Stepper Header */}
      <div className="border-b border-tactical-800 pb-4">
        <div className="flex items-center space-x-2 text-xs font-mono font-semibold text-cyan-400 uppercase tracking-widest mb-1.5">
          <Sparkles className="h-4 w-4" />
          <span>StarCraft: TMG Guided Pre-Game Setup</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-white">
          {setupStep === 1 && 'Step 1 of 6: Game Size, Map & Scenario Draft'}
          {setupStep === 2 && `Step 2 of 6: Build ${p1Name}'s Army (${mineralCap} Minerals)`}
          {setupStep === 3 && `Step 3 of 6: Build ${p2Name}'s Army (${mineralCap} Minerals)`}
          {setupStep === 4 && 'Step 4 of 6: Objectives & Tactical Cards Briefing'}
          {setupStep === 5 && 'Step 5 of 6: Priority Roll-Off (First Player Token)'}
          {setupStep === 6 && 'Step 6 of 6: Deployment & Reserves Entry'}
        </h2>

        {/* 6 Step Pills */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-4">
          {[
            { num: 1, label: 'Map & Cap' },
            { num: 2, label: `${p1Name.split(' ')[0]} Army` },
            { num: 3, label: `${p2Name.split(' ')[0]} Army` },
            { num: 4, label: 'Objectives' },
            { num: 5, label: 'Roll-Off' },
            { num: 6, label: 'Deploy' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < setupStep) setSetupStep(s.num);
              }}
              className={`py-1.5 px-2 rounded-xl text-center text-[10px] font-bold uppercase tracking-wider transition-all ${
                setupStep === s.num
                  ? 'bg-cyan-500 text-tactical-950 shadow-md shadow-cyan-500/20'
                  : setupStep > s.num
                  ? 'bg-tactical-900 text-emerald-400 border border-emerald-500/30 hover:bg-tactical-800 cursor-pointer'
                  : 'bg-tactical-950 text-slate-600 border border-tactical-800 cursor-default'
              }`}
            >
              {s.num}. {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* STEP 1: GAME SIZE, MAP, MISSION & DEPLOYMENT */}
      {setupStep === 1 && (
        <div className="space-y-6">
          {/* Game Size / Mineral Cap */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              1. Choose Game Size & Mineral Limit
            </label>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {GAME_SIZES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGameSize(g.id)}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    gameSize === g.id
                      ? 'border-cyan-500 bg-cyan-950/30 ring-1 ring-cyan-500'
                      : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-white">{g.label}</span>
                    <span className="font-mono text-xs font-black text-cyan-400">{g.cap} M</span>
                  </div>
                  <span className="text-[10px] text-amber-400 font-mono block mt-0.5">
                    {g.rounds} Rounds • {g.mat}
                  </span>
                  <p className="text-[10px] text-slate-400 mt-1 leading-snug">{g.desc}</p>
                </button>
              ))}
            </div>

            {/* Custom Mineral Cap Option */}
            <div className="mt-3 flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-tactical-900 border border-tactical-800 text-xs">
              <span className="text-slate-300 font-semibold">Custom Mineral Limit:</span>
              <input
                type="number"
                min={250}
                max={5000}
                step={50}
                value={mineralCap}
                onChange={(e) => {
                  setGameSize('custom');
                  setMineralCap(parseInt(e.target.value, 10) || 1000);
                }}
                className="w-28 rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-1.5 font-mono text-cyan-400 font-bold focus:border-cyan-500 focus:outline-none"
              />
              <span className="text-slate-400 text-[11px]">
                Minerals (Standard = 1,000 M, Large/Epic = 1,500–2,000 M)
              </span>
            </div>
          </div>

          {/* Map, Mission & Deployment Draft */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                <Map className="h-4 w-4 text-cyan-400" />
                <span>2. Map Terrain, Mission Card &amp; Deployment Card</span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMapGuideModal(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[#d99b26] text-xs font-mono font-bold border border-[#d99b26]/50"
                >
                  <Map className="h-3.5 w-3.5" />
                  <span>Optional: Map Setup Guide</span>
                </button>
                <button
                  type="button"
                  onClick={handleRandomDraft}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-amber-300 text-xs font-bold border border-amber-500/30"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Random Draft</span>
                </button>
              </div>
            </div>

            <MapSetupModal
              isOpen={showMapGuideModal}
              onClose={() => setShowMapGuideModal(false)}
              mapConfig={{
                gameSize,
                mineralCap,
                maxRounds,
                mapName: selectedMap,
                playmatSize,
                missionCard: selectedMission,
                deploymentCard: selectedDeployment,
                terrainRules:
                  MAP_LAYOUTS.find((m) => m.name === selectedMap)?.rules || '',
              }}
              p1Name={p1Name}
              p2Name={p2Name}
              p1Faction={p1Faction}
              p2Faction={p2Faction}
            />

            {/* Map Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MAP_LAYOUTS.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => setSelectedMap(m.name)}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    selectedMap === m.name
                      ? 'border-cyan-500 bg-cyan-950/20 ring-1 ring-cyan-500'
                      : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                  }`}
                >
                  <span className="font-bold text-xs text-white block">{m.name}</span>
                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">{m.rules}</p>
                </button>
              ))}
            </div>

            {/* Mission & Deployment Card Dropdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Mission Card</label>
                <select
                  value={selectedMission}
                  onChange={(e) => setSelectedMission(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {MISSION_CARDS.map((mc) => (
                    <option key={mc} value={mc}>
                      {mc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Deployment Card</label>
                <select
                  value={selectedDeployment}
                  onChange={(e) => setSelectedDeployment(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  {DEPLOYMENT_CARDS.map((dc) => (
                    <option key={dc} value={dc}>
                      {dc}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 3. Dice Rolling Mode (Physical Tabletop vs Digital) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2 flex items-center space-x-2">
              <Dices className="h-4 w-4 text-amber-400" />
              <span>3. Dice Rolling Preference</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDiceMode('physical')}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  diceMode === 'physical'
                    ? 'border-amber-500 bg-amber-950/20 ring-1 ring-amber-500'
                    : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white">Physical Tabletop Dice (Recommended)</span>
                  <span className="text-[10px] font-mono text-amber-400 font-bold">MANUAL</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                  Roll your real dice on the table. The app tells you exactly how many D6 to roll and lets you tap how many beat the target number (`4+`, etc.).
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDiceMode('digital')}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  diceMode === 'digital'
                    ? 'border-cyan-500 bg-cyan-950/20 ring-1 ring-cyan-500'
                    : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white">In-App Digital Dice Roller</span>
                  <span className="text-[10px] font-mono text-cyan-400 font-bold">AUTO</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                  Provides 1-tap digital D6 rollers inside the app alongside manual result entry.
                </p>
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-tactical-800">
            <button
              type="button"
              onClick={() => setSetupStep(2)}
              className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-tactical-950 font-bold text-xs shadow-lg shadow-cyan-500/20"
            >
              <span>Confirm Map & Build {p1Name}&apos;s Army</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: PLAYER 1 ARMY */}
      {setupStep === 2 && (
        <StarCraftArmyCatalogPicker
          faction={p1Faction}
          playerName={p1Name}
          currentUnits={p1Units}
          mineralCap={mineralCap}
          onSaveRoster={(customizedUnits, newFaction) => {
            setP1Units(customizedUnits);
            setP1Faction(newFaction);
            setSetupStep(3);
          }}
          onCancel={() => setSetupStep(1)}
        />
      )}

      {/* STEP 3: PLAYER 2 ARMY */}
      {setupStep === 3 && (
        <StarCraftArmyCatalogPicker
          faction={p2Faction}
          playerName={p2Name}
          currentUnits={p2Units}
          mineralCap={mineralCap}
          onSaveRoster={(customizedUnits, newFaction) => {
            setP2Units(customizedUnits);
            setP2Faction(newFaction);
            setSetupStep(4);
          }}
          onCancel={() => setSetupStep(2)}
        />
      )}

      {/* STEP 4: MISSION OBJECTIVES & TACTICAL CARDS */}
      {setupStep === 4 && (
        <div className="space-y-5">
          {/* Selected Scenario Summary */}
          <div className="p-4 rounded-2xl bg-tactical-900 border border-cyan-500/30 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Battlefield Map</span>
              <strong className="text-cyan-300">{selectedMap} ({playmatSize})</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Mission Card</span>
              <strong className="text-white">{selectedMission.split(' (')[0]}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-mono block">Deployment</span>
              <strong className="text-amber-300">{selectedDeployment.split(' — ')[0]}</strong>
            </div>
          </div>

          <div className="rounded-2xl bg-cyan-950/20 border border-cyan-500/30 p-4 text-xs text-cyan-300 space-y-2">
            <div className="flex items-center space-x-2 font-bold">
              <Target className="h-4 w-4 text-cyan-400" />
              <span>Battlefield Mission Markers & 3&quot; Radius Control:</span>
            </div>
            <p className="text-slate-200 leading-relaxed">
              Place the 4 Objective Markers symmetrically on your {selectedMap} table.
              At the end of each round, objective control is scored:
              <strong> Whichever player has more surviving Supply within 3 inches of a marker controls it!</strong>{' '}
              Units tagged <code>[Massive]</code> count as +2 additional Supply.
            </p>
            <p className="text-[11px] text-slate-400 italic">Terrain Note: {activeMapMeta.rules}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {state.objectives.map((obj) => (
              <div key={obj.id} className="p-3.5 rounded-2xl bg-tactical-900 border border-tactical-800 text-xs">
                <div className="flex items-center justify-between font-bold text-white mb-1">
                  <span>{obj.name}</span>
                  <span className="text-amber-400 font-mono text-[11px]">+{obj.vpValue} VP / +1 Gas</span>
                </div>
                <p className="text-slate-400 text-[11px]">
                  Scored at Round End. Controlling player also harvests +1 Vespene Gas!
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-tactical-800">
            <button onClick={() => setSetupStep(3)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
              Back
            </button>
            <button
              onClick={() => setSetupStep(5)}
              className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-tactical-950 font-bold text-xs shadow-lg shadow-cyan-500/20"
            >
              <span>Continue to Priority Roll-Off</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: PRIORITY ROLL-OFF */}
      {setupStep === 5 && (
        <div className="space-y-6 text-center py-4">
          <div className="max-w-md mx-auto space-y-2">
            <div className="flex justify-center mb-2">
              <div className="h-12 w-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Dices className="h-6 w-6" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-white">Priority Roll-Off</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Both players roll a D6. The higher roll claims the <strong>First Player Token</strong>,
              picks their Entry Edge, and takes the very first activation in Round 1!
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto">
            <div className="p-4 rounded-2xl bg-tactical-900 border border-tactical-800 space-y-3">
              <span className="text-xs font-semibold text-slate-300 block">{p1Name} — Roll 1 D6</span>
              <div className="font-mono text-4xl font-black text-cyan-400">
                {p1Roll !== null ? p1Roll : '-'}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setP1Roll(n);
                      if (p2Roll !== null && n !== p2Roll) {
                        setFirstPlayer(n > p2Roll ? 1 : 2);
                      }
                    }}
                    className={`py-1.5 rounded-lg font-mono text-xs font-bold border transition-all ${
                      p1Roll === n
                        ? 'bg-cyan-500 text-tactical-950 border-cyan-400'
                        : 'bg-tactical-950 text-slate-400 border-tactical-800 hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-tactical-900 border border-tactical-800 space-y-3">
              <span className="text-xs font-semibold text-slate-300 block">{p2Name} — Roll 1 D6</span>
              <div className="font-mono text-4xl font-black text-purple-400">
                {p2Roll !== null ? p2Roll : '-'}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setP2Roll(n);
                      if (p1Roll !== null && p1Roll !== n) {
                        setFirstPlayer(p1Roll > n ? 1 : 2);
                      }
                    }}
                    className={`py-1.5 rounded-lg font-mono text-xs font-bold border transition-all ${
                      p2Roll === n
                        ? 'bg-purple-500 text-tactical-950 border-purple-400'
                        : 'bg-tactical-950 text-slate-400 border-tactical-800 hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {diceMode === 'digital' && (
            <div>
              <button
                onClick={handleRollInitiative}
                disabled={rollingDice}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-tactical-950 font-bold text-xs shadow-lg shadow-amber-500/20"
              >
                {rollingDice ? 'Rolling Dice...' : p1Roll === null ? 'Roll Digital D6 for Priority' : 'Re-roll Priority'}
              </button>
            </div>
          )}

          {p1Roll !== null && p2Roll !== null && p1Roll === p2Roll && (
            <div className="max-w-sm mx-auto p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-300 font-semibold">
              Tie ({p1Roll} vs {p2Roll})! Both players re-roll 1 D6 and tap the new results.
            </div>
          )}

          {p1Roll !== null && p2Roll !== null && p1Roll !== p2Roll && (
            <div className="max-w-sm mx-auto p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-300 font-semibold">
              {firstPlayer === 1 ? p1Name : p2Name} rolled higher ({Math.max(p1Roll, p2Roll)} vs {Math.min(p1Roll, p2Roll)}) and claims the First Player Token!
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-tactical-800">
            <button onClick={() => setSetupStep(4)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
              Back
            </button>
            <button
              onClick={() => setSetupStep(6)}
              disabled={p1Roll === null || p2Roll === null || p1Roll === p2Roll}
              className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-tactical-950 font-bold text-xs shadow-lg shadow-cyan-500/20"
            >
              <span>Proceed to Deployment</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 6: DEPLOYMENT ZONE & RESERVES */}
      {setupStep === 6 && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-cyan-950/20 border border-cyan-500/30 p-4 text-xs text-cyan-300 space-y-2">
            <div className="flex items-center space-x-2 font-bold">
              <Flag className="h-4 w-4 text-cyan-400" />
              <span>Deployment Instructions ({selectedDeployment}):</span>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-200 leading-relaxed pl-1">
              <li>
                <strong>{firstPlayer === 1 ? p1Name : p2Name}</strong> chooses their Entry Edge on the {selectedMap} ({playmatSize}) battlefield.
              </li>
              <li>
                Starting with <strong>{firstPlayer === 1 ? p1Name : p2Name}</strong>, players alternate deploying forward squads within their deployment zone (or keep units in <strong>Reserves</strong> to enter along their Entry Edge as Supply unlocks).
              </li>
              <li>
                Both players keep their 3 drafted Tactical Cards hidden in hand until played with Vespene Gas.
              </li>
            </ol>
          </div>

          <div className="p-4 rounded-2xl bg-tactical-900 border border-tactical-800 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-white mb-2">
              <span>Match Summary Ready</span>
              <span className="text-cyan-400 font-mono">
                {mineralCap} M • {maxRounds} Rounds • First Turn: {firstPlayer === 1 ? p1Name : p2Name}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              Once your table and starting squads are placed, click below to begin <strong>Battle Round 1</strong>.
              Guided Mode will walk both players step by step through alternating activations, combat, dynamic Supply casualties, Strategic Passing, and end-of-round objective scoring all the way to match completion!
            </p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-tactical-800">
            <button onClick={() => setSetupStep(5)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
              Back
            </button>
            <button
              onClick={handleFinishDeployment}
              className="flex items-center space-x-2 px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-tactical-950 font-extrabold text-sm shadow-xl shadow-cyan-500/20 transition-all"
            >
              <span>START BATTLE ROUND 1</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
