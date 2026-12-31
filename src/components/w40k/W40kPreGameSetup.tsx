'use client';

import React, { useState, useEffect } from 'react';
import {
  W40kGameState,
  W40kUnit,
  W40kMapConfig,
  PlayerIndex,
  SavedArmy,
} from '@/lib/types';
import {
  W40K_GAME_SIZES,
  W40K_PRIMARY_MISSIONS,
  W40K_MISSION_RULES,
  getAllW40kFactions,
  instantiateW40kDatasheet,
} from '@/lib/w40kCatalog';
import { getSavedArmies, getCurrentUser } from '@/lib/storage';
import { W40kRosterBuilder } from './W40kRosterBuilder';
import { W40kMapSetupModal } from './W40kMapSetupModal';
import { Shield, Map, Shuffle, Dices, ArrowRight, CheckCircle2, Layers } from 'lucide-react';

interface W40kPreGameSetupProps {
  state: W40kGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onCompleteSetup: (
    updatedState: W40kGameState,
    p1Faction: string,
    p2Faction: string
  ) => void;
}

const DEPLOYMENTS: W40kMapConfig['deploymentMap'][] = [
  'Crucible of Battle',
  'Dawn of War',
  'Hammer and Anvil',
  'Search and Destroy',
  'Tipping Point',
];

export function W40kPreGameSetup({
  state,
  p1Name,
  p2Name,
  p1Faction: initialP1Faction,
  p2Faction: initialP2Faction,
  onCompleteSetup,
}: W40kPreGameSetupProps) {
  const [step, setStep] = useState<number>(state.setupStep || 1);
  const factions = getAllW40kFactions();

  const [gameSize, setGameSize] = useState<W40kMapConfig['gameSize']>(
    state.mapConfig?.gameSize || 'strike_force'
  );
  const [pointsCap, setPointsCap] = useState<number>(state.pointsCap || 2000);
  const [boardSize, setBoardSize] = useState<string>(state.mapConfig?.boardSize || '44" × 60"');
  const [deploymentMap, setDeploymentMap] = useState<W40kMapConfig['deploymentMap']>(
    state.mapConfig?.deploymentMap || 'Crucible of Battle'
  );
  const [primaryMission, setPrimaryMission] = useState<string>(
    state.mapConfig?.primaryMission || W40K_PRIMARY_MISSIONS[0]
  );
  const [missionRule, setMissionRule] = useState<string>(
    state.mapConfig?.missionRule || W40K_MISSION_RULES[0]
  );
  const [showMapModal, setShowMapModal] = useState(false);

  const [p1Faction, setP1Faction] = useState<string>(initialP1Faction || 'Adeptus Astartes');
  const [p2Faction, setP2Faction] = useState<string>(initialP2Faction || 'Necrons');
  const [p1Detachment, setP1Detachment] = useState<string>(state.p1Detachment || 'Gladius Task Force');
  const [p2Detachment, setP2Detachment] = useState<string>(state.p2Detachment || 'Awakened Dynasty');
  const [p1Units, setP1Units] = useState<W40kUnit[]>(state.p1Units || []);
  const [p2Units, setP2Units] = useState<W40kUnit[]>(state.p2Units || []);
  const [saved40kArmies, setSaved40kArmies] = useState<SavedArmy[]>([]);

  const [attackerPlayer, setAttackerPlayer] = useState<PlayerIndex>(1);
  const [p1Roll, setP1Roll] = useState<number>(4);
  const [p2Roll, setP2Roll] = useState<number>(3);

  useEffect(() => {
    const u = getCurrentUser();
    setSaved40kArmies(getSavedArmies('w40k_11e', u?.id));
  }, []);

  const buildStarterForce = (factionName: string): W40kUnit[] => {
    const fac =
      factions.find((f) => f.name.toLowerCase() === factionName.toLowerCase()) || factions[0];
    const picked: W40kUnit[] = [];
    let pts = 0;
    for (const ds of fac.datasheets) {
      if (pts + ds.points <= pointsCap) {
        const inst = instantiateW40kDatasheet(ds, fac.name);
        if (picked.length === 0 && (inst.role === 'Character' || inst.keywords.includes('CHARACTER'))) {
          inst.isWarlord = true;
        }
        picked.push(inst);
        pts += ds.points;
      }
      if (picked.length >= 6) break;
    }
    return picked;
  };

  const handleRandomMission = () => {
    setDeploymentMap(DEPLOYMENTS[Math.floor(Math.random() * DEPLOYMENTS.length)]);
    setPrimaryMission(W40K_PRIMARY_MISSIONS[Math.floor(Math.random() * W40K_PRIMARY_MISSIONS.length)]);
    setMissionRule(W40K_MISSION_RULES[Math.floor(Math.random() * W40K_MISSION_RULES.length)]);
  };

  const handleRollOff = () => {
    let r1 = Math.floor(1 + Math.random() * 6);
    let r2 = Math.floor(1 + Math.random() * 6);
    while (r1 === r2) {
      r1 = Math.floor(1 + Math.random() * 6);
      r2 = Math.floor(1 + Math.random() * 6);
    }
    setP1Roll(r1);
    setP2Roll(r2);
    setAttackerPlayer(r1 > r2 ? 1 : 2);
  };

  const handleFinish = () => {
    const finalP1 = p1Units.length > 0 ? p1Units : buildStarterForce(p1Faction);
    const finalP2 = p2Units.length > 0 ? p2Units : buildStarterForce(p2Faction);

    const mapConfig: W40kMapConfig = {
      gameSize,
      pointsCap,
      maxRounds: 5,
      boardSize,
      deploymentMap,
      primaryMission,
      missionRule,
      terrainPreset: 'Chapter Approved Balanced Ruins',
    };

    const next: W40kGameState = {
      ...state,
      setupCompleted: true,
      matchCompleted: false,
      pointsCap,
      maxRounds: 5,
      mapConfig,
      p1Detachment,
      p2Detachment,
      p1Units: finalP1,
      p2Units: finalP2,
      attackerPlayer,
      activePlayer: attackerPlayer,
      phase: 'command',
      battleRound: 1,
      turnCompletedInRound: 0,
      p1Cp: 1,
      p2Cp: 1,
    };

    onCompleteSetup(next, p1Faction, p2Faction);
  };

  return (
    <div className="tabletop-card-active rounded-md p-5 sm:p-6 space-y-6">
      {/* Header & Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2b3440] pb-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26] flex items-center space-x-1.5">
            <Shield className="h-3.5 w-3.5" />
            <span>Warhammer 40,000 Pre-Game Setup Wizard</span>
          </span>
          <h2 className="text-xl font-black text-white mt-0.5">
            {step === 1
              ? 'Step 1: Battle Size, Mission & Battlefield Layout'
              : step === 2
              ? `Step 2: ${p1Name} — Faction & Army Roster`
              : step === 3
              ? `Step 3: ${p2Name} — Faction & Army Roster`
              : 'Step 4: First Turn Roll-Off & Reserves'}
          </h2>
        </div>

        <div className="flex items-center space-x-1.5 font-mono text-[11px]">
          {[1, 2, 3, 4].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStep(s)}
              className={`h-8 w-8 rounded-sm font-bold border ${
                step === s
                  ? 'bg-[#d99b26] text-[#101418] border-[#d99b26]'
                  : step > s
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-600/50'
                  : 'bg-[#101418] text-slate-400 border-[#2b3440]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* STEP 1: SIZE, DEPLOYMENT & MISSION */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {W40K_GAME_SIZES.map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => {
                  setGameSize(sz.id);
                  setPointsCap(sz.pointsCap);
                  setBoardSize(sz.boardSize);
                }}
                className={`p-3 rounded-sm border text-left transition-all ${
                  gameSize === sz.id
                    ? 'border-[#d99b26] bg-[#202730] ring-1 ring-[#d99b26]/40'
                    : 'border-[#2b3440] bg-[#11151b] hover:border-[#3d4a5a]'
                }`}
              >
                <span className="font-bold text-xs text-white block">{sz.label}</span>
                <span className="font-mono text-xs font-black text-[#d99b26] block mt-0.5">
                  {sz.pointsCap} pts
                </span>
                <span className="text-[10px] font-mono text-slate-400 block">{sz.boardSize}</span>
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold uppercase text-slate-300">
                Deployment Map &amp; Mission Pack
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowMapModal(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[#d99b26] text-xs font-mono font-bold border border-[#d99b26]/50"
                >
                  <Map className="h-3.5 w-3.5" />
                  <span>Optional: Map &amp; Terrain Guide</span>
                </button>
                <button
                  type="button"
                  onClick={handleRandomMission}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-slate-200 text-xs font-mono font-bold border border-[#323d4b]"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[#d99b26]" />
                  <span>Random Mission</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DEPLOYMENTS.map((dep) => (
                <button
                  key={dep}
                  type="button"
                  onClick={() => setDeploymentMap(dep)}
                  className={`p-2.5 rounded-sm border text-xs font-bold text-center ${
                    deploymentMap === dep
                      ? 'bg-[#d99b26]/20 border-[#d99b26] text-[#d99b26]'
                      : 'bg-[#11151b] border-[#2b3440] text-slate-300 hover:text-white'
                  }`}
                >
                  {dep}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Primary Mission
                </label>
                <select
                  value={primaryMission}
                  onChange={(e) => setPrimaryMission(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#323d4b] text-white"
                >
                  {W40K_PRIMARY_MISSIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Mission Rule
                </label>
                <select
                  value={missionRule}
                  onChange={(e) => setMissionRule(e.target.value)}
                  className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#323d4b] text-white"
                >
                  {W40K_MISSION_RULES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase"
            >
              <span>Next: {p1Name} Army</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 & STEP 3: P1 / P2 ARMY ROSTERS */}
      {(step === 2 || step === 3) && (
        <div className="space-y-4">
          {saved40kArmies.length > 0 && (
            <div className="p-3 rounded-sm bg-[#11151b] border border-[#2b3440] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono text-[11px] font-bold text-[#d99b26] flex items-center space-x-1.5">
                <Layers className="h-3.5 w-3.5" />
                <span>Quick-Load Saved 40k List:</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {saved40kArmies.map((army) => (
                  <button
                    key={army.id}
                    type="button"
                    onClick={() => {
                      const cloned = (army.w40kUnits || []).map((u) => ({ ...u }));
                      if (step === 2) {
                        setP1Units(cloned);
                        setP1Faction(army.faction);
                        if (army.detachment) setP1Detachment(army.detachment);
                        setStep(3);
                      } else {
                        setP2Units(cloned);
                        setP2Faction(army.faction);
                        if (army.detachment) setP2Detachment(army.detachment);
                        setStep(4);
                      }
                    }}
                    className="px-2.5 py-1 rounded-sm bg-[#1b222c] hover:bg-[#d99b26] text-slate-200 hover:text-[#101418] border border-[#323d4b] font-mono text-[11px] font-bold"
                  >
                    {army.name} ({army.faction})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (step === 2) {
                  setP1Units(buildStarterForce(p1Faction));
                  setStep(3);
                } else {
                  setP2Units(buildStarterForce(p2Faction));
                  setStep(4);
                }
              }}
              className="text-xs font-mono text-[#d99b26] hover:underline"
            >
              Skip &amp; Auto-Fill Starter {step === 2 ? p1Faction : p2Faction} Roster →
            </button>
          </div>

          <W40kRosterBuilder
            key={step === 2 ? 'p1_builder' : 'p2_builder'}
            currentUnits={step === 2 ? p1Units : p2Units}
            initialFaction={step === 2 ? p1Faction : p2Faction}
            initialDetachment={step === 2 ? p1Detachment : p2Detachment}
            pointsCap={pointsCap}
            onSaveRoster={(units, _name, faction, det) => {
              if (step === 2) {
                setP1Units(units);
                setP1Faction(faction);
                if (det) setP1Detachment(det);
                setStep(3);
              } else {
                setP2Units(units);
                setP2Faction(faction);
                if (det) setP2Detachment(det);
                setStep(4);
              }
            }}
          />
        </div>
      )}

      {/* STEP 4: ROLL-OFF & DEPLOY */}
      {step === 4 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-sm bg-[#11151b] border border-[#2b3440] space-y-1.5">
              <span className="font-mono text-[10px] uppercase text-sky-400 font-bold">
                Player 1 · {p1Name}
              </span>
              <div className="text-base font-black text-white">
                {p1Faction} · {p1Detachment}
              </div>
              <div className="font-mono text-slate-400">
                {p1Units.length || 'Starter'} units ·{' '}
                {p1Units.reduce((s, u) => s + u.points, 0)} / {pointsCap} pts
              </div>
            </div>

            <div className="p-4 rounded-sm bg-[#11151b] border border-[#2b3440] space-y-1.5">
              <span className="font-mono text-[10px] uppercase text-rose-400 font-bold">
                Player 2 · {p2Name}
              </span>
              <div className="text-base font-black text-white">
                {p2Faction} · {p2Detachment}
              </div>
              <div className="font-mono text-slate-400">
                {p2Units.length || 'Starter'} units ·{' '}
                {p2Units.reduce((s, u) => s + u.points, 0)} / {pointsCap} pts
              </div>
            </div>
          </div>

          <div className="p-4 rounded-sm bg-[#11151b] border border-[#d99b26]/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase text-[#d99b26] block">
                  Determine First Turn (Roll-Off)
                </span>
                <p className="text-xs text-slate-300">
                  Roll off after deploying alternating units (or choose who takes Turn 1).
                </p>
              </div>
              <button
                type="button"
                onClick={handleRollOff}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-sm bg-[#202730] hover:bg-[#2c3643] text-[#d99b26] border border-[#d99b26]/50 font-mono text-xs font-bold uppercase"
              >
                <Dices className="h-4 w-4" />
                <span>Roll Digital D6 ({p1Roll} vs {p2Roll})</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAttackerPlayer(1)}
                className={`py-2.5 px-3 rounded-sm font-mono text-xs font-black uppercase border ${
                  attackerPlayer === 1
                    ? 'bg-[#d99b26] text-[#101418] border-[#d99b26]'
                    : 'bg-[#161b22] text-slate-300 border-[#2b3440]'
                }`}
              >
                {p1Name} Goes First
              </button>
              <button
                type="button"
                onClick={() => setAttackerPlayer(2)}
                className={`py-2.5 px-3 rounded-sm font-mono text-xs font-black uppercase border ${
                  attackerPlayer === 2
                    ? 'bg-[#d99b26] text-[#101418] border-[#d99b26]'
                    : 'bg-[#161b22] text-slate-300 border-[#2b3440]'
                }`}
              >
                {p2Name} Goes First
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#28313d]">
            <button
              type="button"
              onClick={() => setShowMapModal(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[#d99b26] border border-[#d99b26]/50 font-mono text-xs font-bold uppercase"
            >
              <Map className="h-4 w-4" />
              <span>Review Map &amp; Terrain Guide</span>
            </button>

            <button
              type="button"
              onClick={handleFinish}
              className="flex items-center space-x-2 px-7 py-3 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono font-black text-xs uppercase tracking-wider"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Start Battle Round 1</span>
            </button>
          </div>
        </div>
      )}

      <W40kMapSetupModal
        isOpen={showMapModal}
        onClose={() => setShowMapModal(false)}
        mapConfig={{
          gameSize,
          pointsCap,
          maxRounds: 5,
          boardSize,
          deploymentMap,
          primaryMission,
          missionRule,
          terrainPreset: 'Chapter Approved Balanced Ruins',
        }}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
      />
    </div>
  );
}
