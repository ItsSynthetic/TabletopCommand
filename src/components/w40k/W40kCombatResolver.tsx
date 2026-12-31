'use client';

import React, { useState, useMemo } from 'react';
import { W40kUnit, W40kPhase } from '@/lib/types';
import { calculateW40kWoundTarget, calculateW40kEffectiveSave } from '@/lib/w40kEngine';
import { Crosshair, Sword, Shield, AlertTriangle, CheckCircle2, Flame } from 'lucide-react';

interface W40kCombatResolverProps {
  phase: W40kPhase;
  attacker: W40kUnit;
  enemyUnits: W40kUnit[];
  onApplyDamage: (targetUnitId: string, totalDamage: number, summary: string) => void;
  onCancel: () => void;
}

export function W40kCombatResolver({
  phase,
  attacker,
  enemyUnits,
  onApplyDamage,
  onCancel,
}: W40kCombatResolverProps) {
  const isMelee = phase === 'fight';
  const eligibleWeapons = useMemo(() => {
    const filtered = attacker.weapons.filter((w) =>
      isMelee ? w.range.toLowerCase() === 'melee' : w.range.toLowerCase() !== 'melee'
    );
    return filtered.length > 0 ? filtered : attacker.weapons;
  }, [attacker.weapons, isMelee]);

  const survivingEnemies = enemyUnits.filter((u) => u.modelCount > 0 && !u.inReserves);
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>(eligibleWeapons[0]?.id || '');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(survivingEnemies[0]?.id || '');
  const [targetHasCover, setTargetHasCover] = useState<boolean>(!isMelee);
  const [armourOfContempt, setArmourOfContempt] = useState<boolean>(false);
  const [unsavedDamage, setUnsavedDamage] = useState<number>(2);

  const weapon = eligibleWeapons.find((w) => w.id === selectedWeaponId) || eligibleWeapons[0];
  const target = survivingEnemies.find((u) => u.id === selectedTargetId) || survivingEnemies[0];

  if (!weapon || !target) {
    return (
      <div className="p-4 rounded-sm bg-[#11151b] border border-[#2b3440] text-xs text-slate-300 space-y-3">
        <p>No eligible weapons or surviving enemy targets available for this combat step.</p>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-sm bg-[#202730] text-white font-mono text-xs"
        >
          Close
        </button>
      </div>
    );
  }

  const woundTarget = calculateW40kWoundTarget(weapon.strength, target.toughness);
  const effectiveAp = Math.max(0, Math.abs(weapon.ap) - (armourOfContempt ? 1 : 0));
  const ignoresCover = weapon.keywords.some((k) => k.toUpperCase().includes('IGNORES COVER'));
  const hasTorrent = weapon.keywords.some((k) => k.toUpperCase().includes('TORRENT'));
  const hasHazardous = weapon.keywords.some((k) => k.toUpperCase().includes('HAZARDOUS'));
  const hasDevastating = weapon.keywords.some((k) => k.toUpperCase().includes('DEVASTATING'));
  const hasLethal = weapon.keywords.some((k) => k.toUpperCase().includes('LETHAL HITS'));
  const hasSustained = weapon.keywords.find((k) => k.toUpperCase().includes('SUSTAINED HITS'));
  const hasBlast = weapon.keywords.some((k) => k.toUpperCase().includes('BLAST'));
  const blastBonus = hasBlast ? Math.floor(target.modelCount / 5) : 0;

  const saveCalc = calculateW40kEffectiveSave(
    target.save,
    target.invulnerableSave,
    effectiveAp,
    targetHasCover && !isMelee,
    ignoresCover
  );

  return (
    <div className="rounded-sm bg-[#12171e] border border-[#d99b26]/60 p-4 space-y-4">
      <div className="flex items-center justify-between border-b border-[#28313d] pb-2.5">
        <div className="flex items-center space-x-2">
          {isMelee ? (
            <Sword className="h-4 w-4 text-rose-400" />
          ) : (
            <Crosshair className="h-4 w-4 text-[#d99b26]" />
          )}
          <span className="font-mono text-xs font-black uppercase tracking-wider text-white">
            {isMelee ? 'Melee' : 'Shooting'} Attack Resolver · {attacker.name}
          </span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] font-mono text-slate-400 hover:text-white"
        >
          Close
        </button>
      </div>

      {/* Weapon & Target Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
            1. Select Weapon Profile
          </label>
          <select
            value={weapon.id}
            onChange={(e) => setSelectedWeaponId(e.target.value)}
            className="w-full px-2.5 py-2 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-semibold"
          >
            {eligibleWeapons.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.range} · A:{w.attacks} S:{w.strength} AP:-{Math.abs(w.ap)} D:{w.damage})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
            2. Select Enemy Target
          </label>
          <select
            value={target.id}
            onChange={(e) => setSelectedTargetId(e.target.value)}
            className="w-full px-2.5 py-2 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-semibold"
          >
            {survivingEnemies.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.modelCount} models · T{u.toughness} · Sv {u.save}
                {u.invulnerableSave ? `/${u.invulnerableSave}++` : ''})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live 40k Dice Math Breakdown */}
      <div className="grid grid-cols-3 gap-2 text-center font-mono">
        <div className="p-2.5 rounded-sm bg-[#0b0f14] border border-[#28313d]">
          <span className="text-[10px] text-slate-400 block uppercase">To Hit</span>
          <strong className="text-lg text-white">
            {hasTorrent ? 'AUTO' : weapon.bsWs}
          </strong>
          <span className="block text-[9px] text-slate-400">
            A: {weapon.attacks}
            {blastBonus > 0 ? ` (+${blastBonus} Blast)` : ''}
          </span>
        </div>

        <div className="p-2.5 rounded-sm bg-[#0b0f14] border border-[#d99b26]/50">
          <span className="text-[10px] text-[#d99b26] block uppercase">To Wound</span>
          <strong className="text-lg text-[#d99b26]">{woundTarget}+</strong>
          <span className="block text-[9px] text-slate-400">
            S{weapon.strength} vs T{target.toughness}
          </span>
        </div>

        <div className="p-2.5 rounded-sm bg-[#0b0f14] border border-[#28313d]">
          <span className="text-[10px] text-slate-400 block uppercase">Target Save</span>
          <strong className="text-lg text-sky-300">
            {saveCalc.target ? `${saveCalc.target}+` : 'NONE'}
          </strong>
          <span className="block text-[9px] text-slate-400">
            {saveCalc.usedInvuln
              ? 'Invuln Used'
              : saveCalc.coverApplied
              ? `Sv ${target.save} / AP-${effectiveAp} + Cover`
              : `Sv ${target.save} / AP-${effectiveAp}`}
          </span>
        </div>
      </div>

      {/* Weapon Keywords & Modifiers */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap gap-1.5">
          {!isMelee && (
            <button
              type="button"
              onClick={() => setTargetHasCover((v) => !v)}
              className={`px-2 py-1 rounded-sm font-mono text-[10px] border ${
                targetHasCover
                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                  : 'bg-[#0b0f14] border-[#2b3440] text-slate-400'
              }`}
            >
              Benefit of Cover: {targetHasCover ? 'ON' : 'OFF'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setArmourOfContempt((v) => !v)}
            className={`px-2 py-1 rounded-sm font-mono text-[10px] border ${
              armourOfContempt
                ? 'bg-sky-950/60 border-sky-500/50 text-sky-300'
                : 'bg-[#0b0f14] border-[#2b3440] text-slate-400'
            }`}
          >
            -1 AP (AoC): {armourOfContempt ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {weapon.keywords.map((kw) => (
            <span
              key={kw}
              className="px-1.5 py-0.5 rounded-sm bg-amber-950/60 border border-amber-500/40 font-mono text-[9px] font-bold text-amber-300"
            >
              [{kw}]
            </span>
          ))}
        </div>
      </div>

      {/* Keyword Reminders */}
      {(hasLethal || hasSustained || hasDevastating || hasHazardous || target.fnp) && (
        <div className="p-2.5 rounded-sm bg-[#0d1117] border border-[#242c36] text-[11px] text-slate-300 space-y-1">
          {hasLethal && (
            <p>• <strong className="text-amber-300">[LETHAL HITS]:</strong> Unmodified Hit rolls of 6 automatically wound.</p>
          )}
          {hasSustained && (
            <p>• <strong className="text-amber-300">[{hasSustained}]:</strong> Unmodified Hit rolls of 6 score extra hits.</p>
          )}
          {hasDevastating && (
            <p>• <strong className="text-rose-300">[DEVASTATING WOUNDS]:</strong> Unmodified Wound rolls of 6 skip saves entirely (normal damage, does not spill unless Mortal).</p>
          )}
          {target.fnp && (
            <p>• <strong className="text-emerald-300">Target Feel No Pain ({target.fnp}):</strong> Roll 1D6 per point of damage taken; ignore on {target.fnp}.</p>
          )}
          {hasHazardous && (
            <p className="text-orange-300 flex items-center space-x-1">
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span><strong>[HAZARDOUS]:</strong> After attacking, roll 1D6 per Hazardous weapon fired — on a 1, suffer 3 Mortal Wounds (or destroy 1 non-Character model).</span>
            </p>
          )}
        </div>
      )}

      {/* Apply Damage Stepper */}
      <div className="pt-2 border-t border-[#28313d] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <span className="font-mono text-xs text-slate-300">Total Unsaved Damage:</span>
          <button
            type="button"
            onClick={() => setUnsavedDamage((v) => Math.max(0, v - 1))}
            className="h-8 w-8 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-white font-mono font-bold border border-[#323d4b]"
          >
            -
          </button>
          <span className="w-8 text-center font-mono text-base font-black text-rose-400">
            {unsavedDamage}
          </span>
          <button
            type="button"
            onClick={() => setUnsavedDamage((v) => v + 1)}
            className="h-8 w-8 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-white font-mono font-bold border border-[#323d4b]"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onApplyDamage(
              target.id,
              unsavedDamage,
              `${attacker.name} (${weapon.name}) dealt ${unsavedDamage} unsaved damage to ${target.name} (To-Wound ${woundTarget}+, Save ${saveCalc.target ? saveCalc.target + '+' : 'None'}).`
            )
          }
          className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>Apply {unsavedDamage} Damage to {target.name}</span>
        </button>
      </div>
    </div>
  );
}
