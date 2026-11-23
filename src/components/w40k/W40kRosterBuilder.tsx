'use client';

import React, { useState } from 'react';
import { W40kUnit } from '@/lib/types';
import { SAMPLE_W40K_ARMIES } from '@/lib/seedData';
import { Shield, Plus, Upload, Trash2, Check, FileCode } from 'lucide-react';

interface W40kRosterBuilderProps {
  currentUnits: W40kUnit[];
  pointsCap?: number;
  onSaveRoster: (units: W40kUnit[], armyName: string, faction: string) => void;
  onCancel?: () => void;
}

export function W40kRosterBuilder({
  currentUnits,
  pointsCap = 2000,
  onSaveRoster,
  onCancel,
}: W40kRosterBuilderProps) {
  const [units, setUnits] = useState<W40kUnit[]>(currentUnits);
  const [armyName, setArmyName] = useState('Strike Force List');
  const [faction, setFaction] = useState('Adeptus Astartes');
  const [pasteInput, setPasteInput] = useState('');
  const [pasteMode, setPasteMode] = useState(false);

  const totalPoints = units.reduce((acc, u) => acc + (u.points || 0), 0);

  // Load sample army
  const handleLoadSample = (sample: typeof SAMPLE_W40K_ARMIES[0]) => {
    setUnits(sample.units.map((u) => ({ ...u })));
    setArmyName(sample.name);
    setFaction(sample.faction);
  };

  // Add custom unit
  const handleAddUnit = () => {
    const newUnit: W40kUnit = {
      id: `unit_${Date.now()}`,
      name: 'New Squad',
      role: 'Infantry',
      modelCount: 5,
      initialModelCount: 5,
      woundsPerModel: 2,
      currentWoundsOnActiveModel: 2,
      toughness: 4,
      save: '3+',
      points: 100,
      keywords: ['INFANTRY'],
      weapons: [
        { id: `w_${Date.now()}`, name: 'Standard Weapon', range: '24"', attacks: '2', bsWs: '3+', strength: 4, ap: 0, damage: '1', keywords: [] },
      ],
      isBattleShocked: false,
      hasFightsFirst: false,
      hasCharged: false,
      hasActedInPhase: false,
      inReserves: false,
      hasDeepStrike: false,
      advancedThisTurn: false,
      fellBackThisTurn: false,
      remainedStationary: true,
    };
    setUnits([...units, newUnit]);
  };

  // Remove unit
  const handleRemoveUnit = (id: string) => {
    setUnits(units.filter((u) => u.id !== id));
  };

  // Parse text or JSON paste
  const handleParsePaste = () => {
    if (!pasteInput.trim()) return;

    try {
      // Try JSON parse first
      const parsed = JSON.parse(pasteInput);
      if (Array.isArray(parsed)) {
        setUnits(parsed);
        setPasteMode(false);
        return;
      }
      if (parsed.units && Array.isArray(parsed.units)) {
        setUnits(parsed.units);
        if (parsed.name) setArmyName(parsed.name);
        if (parsed.faction) setFaction(parsed.faction);
        setPasteMode(false);
        return;
      }
    } catch {
      // Line-by-line text parser (New Recruit / BattleScribe style)
      const lines = pasteInput.split('\n').filter((l) => l.trim().length > 0);
      const newUnits: W40kUnit[] = [];

      lines.forEach((line, idx) => {
        // e.g. "Captain in Terminator Armour [95 pts]: Relic Weapon, Storm Bolter"
        const ptsMatch = line.match(/\[(\d+)\s*pts\]/i) || line.match(/\((\d+)\s*pts\)/i);
        const points = ptsMatch ? parseInt(ptsMatch[1], 10) : 100;
        const namePart = line.split('[')[0].split('(')[0].replace(/^[\+\-\*]\s*/, '').trim();

        if (namePart.length > 2) {
          newUnits.push({
            id: `imported_${idx}_${Date.now()}`,
            name: namePart,
            role: namePart.toLowerCase().includes('captain') ? 'Character' : 'Infantry',
            modelCount: 5,
            initialModelCount: 5,
            woundsPerModel: 2,
            currentWoundsOnActiveModel: 2,
            toughness: 4,
            save: '3+',
            points,
            keywords: ['INFANTRY'],
            weapons: [],
            isBattleShocked: false,
            hasFightsFirst: false,
            hasCharged: false,
            hasActedInPhase: false,
            inReserves: false,
            hasDeepStrike: namePart.toLowerCase().includes('terminator'),
            advancedThisTurn: false,
            fellBackThisTurn: false,
            remainedStationary: true,
          });
        }
      });

      if (newUnits.length > 0) {
        setUnits(newUnits);
        setPasteMode(false);
      }
    }
  };

  return (
    <div className="rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
      <div className="flex flex-wrap items-center justify-between pb-3 border-b border-tactical-800 gap-2 mb-4">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center space-x-2">
            <Shield className="h-4 w-4 text-amber-400" />
            <span>Warhammer 40k Roster Logger</span>
          </h3>
          <p className="text-xs text-slate-400">Build, paste, or import BattleScribe/New Recruit lists</p>
        </div>

        {/* Quick Sample Presets */}
        <div className="flex items-center space-x-2">
          <span className="text-[11px] text-slate-400">Sample:</span>
          {SAMPLE_W40K_ARMIES.map((s, idx) => (
            <button
              key={idx}
              onClick={() => handleLoadSample(s)}
              className="px-2 py-1 rounded-lg bg-tactical-900 hover:bg-tactical-800 text-[11px] font-medium text-amber-400 border border-tactical-700"
            >
              {s.name.split(' ')[0]}
            </button>
          ))}
          <button
            onClick={() => setPasteMode(!pasteMode)}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-tactical-900 hover:bg-tactical-800 text-[11px] font-medium text-slate-300 border border-tactical-700"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Paste / Import</span>
          </button>
        </div>
      </div>

      {/* Paste / Text Import View */}
      {pasteMode && (
        <div className="mb-4 p-3 rounded-xl bg-tactical-900 border border-tactical-700 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="font-semibold flex items-center space-x-1.5">
              <FileCode className="h-4 w-4 text-cyan-400" />
              <span>Paste Text List or JSON</span>
            </span>
            <button onClick={() => setPasteMode(false)} className="text-slate-500 hover:text-white">
              Cancel
            </button>
          </div>
          <textarea
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            rows={5}
            placeholder={`Paste your list here...
Example:
+ Captain in Terminator Armour [95 pts]
+ Terminator Squad [175 pts]
+ Intercessor Squad [80 pts]`}
            className="w-full rounded-xl border border-tactical-700 bg-tactical-950 p-2.5 text-xs text-white placeholder-slate-500 font-mono focus:border-amber-500 focus:outline-none"
          />
          <button
            onClick={handleParsePaste}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-tactical-950 text-xs font-bold"
          >
            Import Roster
          </button>
        </div>
      )}

      {/* Roster Header Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">Roster Title</label>
          <input
            type="text"
            value={armyName}
            onChange={(e) => setArmyName(e.target.value)}
            className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">Faction</label>
          <input
            type="text"
            value={faction}
            onChange={(e) => setFaction(e.target.value)}
            className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">Points Tally</label>
          <div className="flex items-center space-x-2 rounded-xl border border-tactical-700 bg-tactical-900 px-3 py-2 text-xs font-mono">
            <span className={`font-bold ${totalPoints > pointsCap ? 'text-rose-400' : 'text-amber-400'}`}>
              {totalPoints}
            </span>
            <span className="text-slate-500">/ {pointsCap} pts</span>
          </div>
        </div>
      </div>

      {/* Units Table */}
      <div className="space-y-2 mb-4">
        {units.map((unit, idx) => (
          <div
            key={unit.id}
            className="flex items-center justify-between p-3 rounded-xl bg-tactical-900 border border-tactical-800 text-xs"
          >
            <div className="flex items-center space-x-3">
              <span className="font-mono text-slate-500 w-4">{idx + 1}.</span>
              <div>
                <span className="font-bold text-white block">{unit.name}</span>
                <span className="text-[10px] text-slate-400">
                  {unit.modelCount} Models • T{unit.toughness} • Sv {unit.save}
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <span className="font-mono font-bold text-amber-400">{unit.points} pts</span>
              <button
                onClick={() => handleRemoveUnit(unit.id)}
                className="p-1 rounded text-slate-500 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-3 border-t border-tactical-800">
        <button
          onClick={handleAddUnit}
          className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-tactical-800 hover:bg-tactical-700 text-slate-300 text-xs font-medium border border-tactical-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Unit</span>
        </button>

        <div className="flex space-x-2">
          {onCancel && (
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          )}
          <button
            onClick={() => onSaveRoster(units, armyName, faction)}
            className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-tactical-950 text-xs font-bold shadow-md shadow-amber-500/20"
          >
            <Check className="h-4 w-4" />
            <span>Save & Deploy Roster</span>
          </button>
        </div>
      </div>
    </div>
  );
}
