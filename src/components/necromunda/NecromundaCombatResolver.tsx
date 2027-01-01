'use client';

import React, { useState, useMemo } from 'react';
import { NecromundaFighter, NecromundaWeapon, PlayerIndex } from '@/lib/types';
import {
  NecromundaInjuryOutcome,
  applyNecromundaDamage,
  applyNecromundaInjury,
  calculateNecromundaEffectiveSave,
  calculateNecromundaWoundTarget,
  getEffectiveToughness,
  rollNecromundaInjuryDie,
} from '@/lib/necromundaEngine';
import {
  Crosshair,
  Sword,
  Dices,
  Shield,
  Skull,
  AlertTriangle,
  X,
  CheckCircle2,
  Flame,
  Info,
} from 'lucide-react';

interface NecromundaCombatResolverProps {
  attacker: NecromundaFighter;
  attackerPlayer: PlayerIndex;
  enemyFighters: NecromundaFighter[];
  initialMode?: 'ranged' | 'melee';
  initialAimBonus?: boolean;
  initialCharged?: boolean;
  onClose: () => void;
  onApplyCombatResult: (payload: {
    targetId: string;
    updatedTarget: NecromundaFighter;
    weaponId: string;
    weaponOutOfAmmo: boolean;
    summaryLog: string;
  }) => void;
}

export function NecromundaCombatResolver({
  attacker,
  attackerPlayer,
  enemyFighters,
  initialMode = 'ranged',
  initialAimBonus = false,
  initialCharged = false,
  onClose,
  onApplyCombatResult,
}: NecromundaCombatResolverProps) {
  const validTargets = useMemo(
    () => enemyFighters.filter((f) => f.status !== 'out_of_action'),
    [enemyFighters]
  );

  const defaultWeapon = useMemo(() => {
    const preferred = attacker.weapons.find((w) =>
      initialMode === 'melee' ? w.isMelee : !w.isMelee && !w.isOutOfAmmo
    );
    return preferred || attacker.weapons[0];
  }, [attacker.weapons, initialMode]);

  const [selectedWeaponId, setSelectedWeaponId] = useState<string>(defaultWeapon?.id || '');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(validTargets[0]?.id || '');

  // Ranged & Melee modifiers
  const [rangeBand, setRangeBand] = useState<'short' | 'long'>('short');
  const [cover, setCover] = useState<'none' | 'partial' | 'full'>('none');
  const [aimBonus, setAimBonus] = useState<boolean>(initialAimBonus);
  const [charged, setCharged] = useState<boolean>(initialCharged);
  const [extraMod, setExtraMod] = useState<number>(0);

  // Resolution state
  const [unsavedHits, setUnsavedHits] = useState<number>(1);
  const [didHitAtAll, setDidHitAtAll] = useState<boolean>(true);
  const [weaponOutOfAmmo, setWeaponOutOfAmmo] = useState<boolean>(false);
  const [ammoRollNote, setAmmoRollNote] = useState<string | null>(null);
  const [digitalRollLog, setDigitalRollLog] = useState<string | null>(null);
  const [injuryOutcomes, setInjuryOutcomes] = useState<NecromundaInjuryOutcome[]>([]);

  const weapon: NecromundaWeapon | undefined =
    attacker.weapons.find((w) => w.id === selectedWeaponId) || attacker.weapons[0];
  const target: NecromundaFighter | undefined =
    validTargets.find((f) => f.id === selectedTargetId) || validTargets[0];

  const isMelee = Boolean(weapon?.isMelee);
  const isToxin = Boolean(weapon?.traits.some((t) => t.toLowerCase().includes('toxin')));
  const isTemplate = Boolean(weapon?.traits.some((t) => t.toLowerCase().includes('template')));
  const isBlast = Boolean(weapon?.traits.some((t) => t.toLowerCase().includes('blast')));
  const isBlaze = Boolean(weapon?.traits.some((t) => t.toLowerCase().includes('blaze')));

  // Calculate Target Hit Number
  const baseSkill = parseInt(isMelee ? attacker.ws : attacker.bs, 10) || 4;
  const rangeAccMod = !isMelee && weapon
    ? parseInt(rangeBand === 'short' ? weapon.shortAcc : weapon.longAcc, 10) || 0
    : 0;
  const coverMod = !isMelee ? (cover === 'partial' ? -1 : cover === 'full' ? -2 : 0) : 0;
  const aimMod = !isMelee && aimBonus ? 1 : 0;
  const totalHitMod = rangeAccMod + coverMod + aimMod + extraMod;
  const neededToHit = Math.max(2, Math.min(6, baseSkill - totalHitMod));

  // Wound Target (S vs Effective Toughness)
  const effectiveToughness = target ? getEffectiveToughness(target) : 3;
  const weaponStrength = weapon
    ? weapon.strength > 0
      ? weapon.strength
      : attacker.strength
    : attacker.strength;
  const woundTarget = calculateNecromundaWoundTarget(weaponStrength, effectiveToughness);

  // Armour Save after AP
  const effectiveSave = target
    ? calculateNecromundaEffectiveSave(target.armourSave, weapon?.ap || 0)
    : null;

  // Compute expected Injury Dice count if damage drops W to 0
  const totalDamageDealt = didHitAtAll ? unsavedHits * (weapon?.damage || 1) : 0;
  const requiredInjuryDice = useMemo(() => {
    if (!target || totalDamageDealt <= 0) return 0;
    if (isToxin && unsavedHits > 0) return unsavedHits;
    if (target.currentWounds > totalDamageDealt) return 0;
    return Math.max(1, totalDamageDealt - target.currentWounds + 1);
  }, [target, totalDamageDealt, isToxin, unsavedHits]);

  const handleRollAmmoCheck = () => {
    if (!weapon || weapon.ammo === '-' || weapon.ammo.toLowerCase() === 'auto') {
      setAmmoRollNote('Weapon does not require an Ammo Check.');
      return;
    }
    const targetVal = parseInt(weapon.ammo, 10) || 4;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const total = d1 + d2;
    const passed = total >= targetVal;
    if (!passed) {
      setWeaponOutOfAmmo(true);
      setAmmoRollNote(`Ammo Check FAILED (${d1}+${d2} = ${total} vs ${weapon.ammo}) — Weapon is OUT OF AMMO!`);
    } else {
      setWeaponOutOfAmmo(false);
      setAmmoRollNote(`Ammo Check PASSED (${d1}+${d2} = ${total} vs ${weapon.ammo}) — Still loaded!`);
    }
  };

  const handleDigitalAttack = () => {
    if (!weapon || !target) return;

    const attacksCount = isMelee
      ? attacker.attacks + (charged ? 1 : 0)
      : weapon.traits.some((t) => t.toLowerCase().includes('rapid fire'))
        ? Math.floor(Math.random() * 3) + 1
        : 1;

    const hitRolls: number[] = [];
    let hits = 0;

    if (isTemplate) {
      hits = 1;
    } else {
      for (let i = 0; i < attacksCount; i++) {
        const r = Math.floor(Math.random() * 6) + 1;
        hitRolls.push(r);
        if (r === 6 || (r !== 1 && r >= neededToHit)) hits++;
      }
    }

    // Firepower die ammo check simulation on ranged
    let ammoTriggered = false;
    if (!isMelee && weapon.ammo !== '-' && weapon.ammo.toLowerCase() !== 'auto') {
      const fpDie = Math.floor(Math.random() * 6) + 1;
      if (fpDie === 1) {
        ammoTriggered = true;
        handleRollAmmoCheck();
      }
    }

    if (hits === 0) {
      setDidHitAtAll(false);
      setUnsavedHits(0);
      setInjuryOutcomes([]);
      setDigitalRollLog(
        `Rolled ${attacksCount} attack(s) [${hitRolls.join(', ')}] needing ${neededToHit}+ → MISSED.${ammoTriggered ? ' (Ammo Check triggered!)' : ''}`
      );
      return;
    }

    setDidHitAtAll(true);

    // Wound rolls
    const woundRolls: number[] = [];
    let wounds = 0;
    for (let i = 0; i < hits; i++) {
      const r = Math.floor(Math.random() * 6) + 1;
      woundRolls.push(r);
      if (r >= woundTarget) wounds++;
    }

    // Save rolls
    const saveRolls: number[] = [];
    let unsaved = 0;
    if (effectiveSave === null) {
      unsaved = wounds;
    } else {
      for (let i = 0; i < wounds; i++) {
        const r = Math.floor(Math.random() * 6) + 1;
        saveRolls.push(r);
        if (r < effectiveSave) unsaved++;
      }
    }

    setUnsavedHits(unsaved);

    // Auto-roll injury dice if target drops to 0W
    const dmg = unsaved * weapon.damage;
    const neededInjury =
      dmg > 0 && target.currentWounds <= dmg ? Math.max(1, dmg - target.currentWounds + 1) : 0;

    if (neededInjury > 0) {
      const rolled: NecromundaInjuryOutcome[] = [];
      for (let i = 0; i < neededInjury; i++) {
        rolled.push(rollNecromundaInjuryDie().outcome);
      }
      setInjuryOutcomes(rolled);
    } else {
      setInjuryOutcomes([]);
    }

    setDigitalRollLog(
      `${isTemplate ? 'Template Auto-Hit' : `Hits [${hitRolls.join(', ')}] (${hits}/${attacksCount} on ${neededToHit}+)`} → Wounds [${woundRolls.join(', ')}] (${wounds} on ${woundTarget}+) → ${
        effectiveSave === null ? 'No Save' : `Saves [${saveRolls.join(', ')}] on ${effectiveSave}+`
      } → ${unsaved} unsaved (${dmg} dmg).`
    );
  };

  const handleRollInjuryDice = () => {
    const count = Math.max(1, requiredInjuryDice);
    const results: NecromundaInjuryOutcome[] = [];
    for (let i = 0; i < count; i++) {
      results.push(rollNecromundaInjuryDie().outcome);
    }
    setInjuryOutcomes(results);
  };

  const handleCommitResult = () => {
    if (!target || !weapon) return;

    let updated = { ...target };
    let notes: string[] = [];

    if (!didHitAtAll) {
      notes.push(`${attacker.name} missed ${target.name} with ${weapon.name}.`);
    } else {
      const { updated: afterDmg, injuryDiceCount, pinnedNow } = applyNecromundaDamage(
        updated,
        totalDamageDealt,
        !isMelee
      );
      updated = afterDmg;

      if (pinnedNow) notes.push('PINNED');
      if (isBlaze) {
        updated.isBlazing = true;
        notes.push('BLAZE check required');
      }

      if (injuryDiceCount > 0 || (isToxin && unsavedHits > 0)) {
        const outcomesToApply =
          injuryOutcomes.length > 0
            ? injuryOutcomes
            : Array.from({ length: Math.max(1, injuryDiceCount) }, () => 'flesh_wound' as NecromundaInjuryOutcome);

        for (const outcome of outcomesToApply) {
          updated = applyNecromundaInjury(updated, outcome);
        }

        const pretty = outcomesToApply.map((o) =>
          o === 'out_of_action' ? 'OUT OF ACTION' : o === 'serious_injury' ? 'SERIOUS INJURY' : 'FLESH WOUND (-1 T)'
        );
        notes.push(`Injury Dice: ${pretty.join(', ')}`);
      } else if (totalDamageDealt > 0) {
        notes.push(`-${totalDamageDealt} W (${updated.currentWounds}/${updated.wounds} W left)`);
      } else {
        notes.push('0 unsaved damage');
      }
    }

    if (weaponOutOfAmmo) {
      notes.push(`${weapon.name} OUT OF AMMO`);
    }

    onApplyCombatResult({
      targetId: target.id,
      updatedTarget: updated,
      weaponId: weapon.id,
      weaponOutOfAmmo,
      summaryLog: `P${attackerPlayer} ${attacker.name} (${weapon.name}) vs ${target.name}: ${notes.join(' · ')}`,
    });
  };

  if (validTargets.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <div className="w-full max-w-md rounded-2xl border border-orange-500/30 bg-tactical-950 p-6 text-center space-y-4">
          <Skull className="w-10 h-10 text-orange-400 mx-auto" />
          <h3 className="text-lg font-black text-white">No Standing or Injured Targets</h3>
          <p className="text-sm text-slate-400">
            All enemy fighters are already Out of Action! Proceed to the End Phase or conclude the skirmish.
          </p>
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-orange-500 py-2.5 text-sm font-black text-tactical-950"
          >
            Close Resolver
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-orange-500/35 bg-[#0f0b09] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-orange-500/20 bg-gradient-to-r from-orange-950/60 via-[#160f0b] to-tactical-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center">
              {isMelee ? (
                <Sword className="w-5 h-5 text-orange-400" />
              ) : (
                <Crosshair className="w-5 h-5 text-orange-400" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-orange-400 block">
                Necromunda Underhive Combat Resolver
              </span>
              <h3 className="text-base font-black text-white">
                {attacker.name} ({isMelee ? `WS ${attacker.ws}` : `BS ${attacker.bs}`})
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Step 1: Weapon & Target */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                1. Select Weapon
              </label>
              <div className="space-y-1.5">
                {attacker.weapons.map((w) => {
                  const selected = weapon?.id === w.id;
                  const disabled = !w.isMelee && Boolean(w.isOutOfAmmo);
                  return (
                    <button
                      key={w.id}
                      disabled={disabled}
                      onClick={() => {
                        setSelectedWeaponId(w.id);
                        setWeaponOutOfAmmo(false);
                        setAmmoRollNote(null);
                      }}
                      className={`w-full text-left rounded-xl p-2.5 border transition-all ${
                        disabled
                          ? 'border-red-500/20 bg-red-950/15 opacity-50 cursor-not-allowed'
                          : selected
                            ? 'border-orange-500 bg-orange-500/15'
                            : 'border-white/10 bg-white/[0.02] hover:border-orange-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          {w.isMelee ? (
                            <Sword className="w-3.5 h-3.5 text-amber-400" />
                          ) : (
                            <Crosshair className="w-3.5 h-3.5 text-orange-400" />
                          )}
                          {w.name}
                        </span>
                        {disabled ? (
                          <span className="text-[9px] font-black uppercase text-red-400 bg-red-500/15 px-1.5 py-0.5 rounded">
                            OUT OF AMMO
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-orange-300">
                            S{w.strength || attacker.strength} AP{w.ap} D{w.damage}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 flex flex-wrap gap-x-2">
                        <span>
                          Rng: {w.shortRange}/{w.longRange}
                        </span>
                        <span>Am: {w.ammo}</span>
                        {w.traits.length > 0 && (
                          <span className="text-lime-400">{w.traits.join(', ')}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                2. Select Enemy Target
              </label>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {validTargets.map((f) => {
                  const selected = target?.id === f.id;
                  const effT = getEffectiveToughness(f);
                  return (
                    <button
                      key={f.id}
                      onClick={() => setSelectedTargetId(f.id)}
                      className={`w-full text-left rounded-xl p-2.5 border transition-all ${
                        selected
                          ? 'border-red-500 bg-red-500/15'
                          : 'border-white/10 bg-white/[0.02] hover:border-red-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{f.name}</span>
                        <span
                          className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                            f.status === 'standing'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : f.status === 'pinned'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-red-500/20 text-red-300'
                          }`}
                        >
                          {f.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-300 mt-1 flex items-center gap-2.5">
                        <span>
                          T{effT}
                          {f.fleshWounds > 0 && (
                            <span className="text-red-400"> (-{f.fleshWounds} FW)</span>
                          )}
                        </span>
                        <span>
                          W{f.currentWounds}/{f.wounds}
                        </span>
                        <span>Sv {f.armourSave}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 2: Modifiers */}
          {weapon && target && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-orange-400">
                  3. {isMelee ? 'Close Combat Modifiers' : 'Shooting Modifiers & Cover'}
                </span>
                {!isMelee && weapon.ammo !== '-' && weapon.ammo.toLowerCase() !== 'auto' && (
                  <button
                    onClick={handleRollAmmoCheck}
                    className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 flex items-center gap-1"
                  >
                    <Flame className="w-3 h-3" /> Roll Ammo Check ({weapon.ammo})
                  </button>
                )}
              </div>

              {!isMelee ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Range Band</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        onClick={() => setRangeBand('short')}
                        className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                          rangeBand === 'short'
                            ? 'bg-orange-500 text-tactical-950 border-orange-400'
                            : 'bg-tactical-900 text-slate-300 border-white/10'
                        }`}
                      >
                        Short ({weapon.shortAcc || '0'})
                      </button>
                      <button
                        onClick={() => setRangeBand('long')}
                        className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                          rangeBand === 'long'
                            ? 'bg-orange-500 text-tactical-950 border-orange-400'
                            : 'bg-tactical-900 text-slate-300 border-white/10'
                        }`}
                      >
                        Long ({weapon.longAcc || '0'})
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Target Cover</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['none', 'partial', 'full'] as const).map((c) => (
                        <button
                          key={c}
                          onClick={() => setCover(c)}
                          className={`py-1.5 rounded-lg text-[10px] font-bold border capitalize ${
                            cover === c
                              ? 'bg-orange-500 text-tactical-950 border-orange-400'
                              : 'bg-tactical-900 text-slate-300 border-white/10'
                          }`}
                        >
                          {c === 'none' ? 'Open' : c === 'partial' ? 'Part -1' : 'Full -2'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 block mb-1">Aim & Extra Mod</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setAimBonus(!aimBonus)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border ${
                          aimBonus
                            ? 'bg-lime-500/20 text-lime-300 border-lime-500/40'
                            : 'bg-tactical-900 text-slate-400 border-white/10'
                        }`}
                      >
                        Aim +1
                      </button>
                      <button
                        onClick={() => setExtraMod((m) => Math.max(-2, m - 1))}
                        className="px-2 py-1.5 rounded-lg bg-tactical-900 border border-white/10 text-xs text-slate-300"
                      >
                        -
                      </button>
                      <span className="text-xs font-mono text-white w-5 text-center">
                        {extraMod >= 0 ? `+${extraMod}` : extraMod}
                      </span>
                      <button
                        onClick={() => setExtraMod((m) => Math.min(2, m + 1))}
                        className="px-2 py-1.5 rounded-lg bg-tactical-900 border border-white/10 text-xs text-slate-300"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setCharged(!charged)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      charged
                        ? 'bg-orange-500 text-tactical-950 border-orange-400'
                        : 'bg-tactical-900 text-slate-300 border-white/10'
                    }`}
                  >
                    Charged This Activation (+1 Attack)
                  </button>
                  <div className="flex items-center gap-1.5 text-xs text-slate-300">
                    <span>Assist / Interference:</span>
                    <button
                      onClick={() => setExtraMod((m) => Math.max(-2, m - 1))}
                      className="px-2 py-1 rounded bg-tactical-900 border border-white/10"
                    >
                      -1
                    </button>
                    <span className="font-mono font-bold text-orange-300">
                      {extraMod >= 0 ? `+${extraMod}` : extraMod}
                    </span>
                    <button
                      onClick={() => setExtraMod((m) => Math.min(2, m + 1))}
                      className="px-2 py-1 rounded bg-tactical-900 border border-white/10"
                    >
                      +1
                    </button>
                  </div>
                </div>
              )}

              {ammoRollNote && (
                <div
                  className={`text-xs font-semibold px-3 py-2 rounded-lg border ${
                    weaponOutOfAmmo
                      ? 'bg-red-500/15 border-red-500/35 text-red-300'
                      : 'bg-lime-500/15 border-lime-500/35 text-lime-300'
                  }`}
                >
                  {ammoRollNote}
                </div>
              )}

              {/* Live Target Numbers Strip */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-lg bg-black/50 border border-white/10 p-2.5 text-center">
                  <span className="text-[10px] text-slate-400 uppercase block">1. To Hit</span>
                  <span className="font-mono text-xl font-black text-orange-400">
                    {isTemplate ? 'AUTO' : `${neededToHit}+`}
                  </span>
                  <span className="block text-[9px] text-slate-500">
                    {isBlast ? 'Blast Marker' : isMelee ? `WS ${attacker.ws}` : `BS ${attacker.bs}`}
                  </span>
                </div>
                <div className="rounded-lg bg-black/50 border border-white/10 p-2.5 text-center">
                  <span className="text-[10px] text-slate-400 uppercase block">2. To Wound</span>
                  <span className="font-mono text-xl font-black text-amber-400">
                    {isToxin ? 'TOXIN' : `${woundTarget}+`}
                  </span>
                  <span className="block text-[9px] text-slate-500">
                    {isToxin ? `2D6 >= T${effectiveToughness}` : `S${weaponStrength} vs Eff T${effectiveToughness}`}
                  </span>
                </div>
                <div className="rounded-lg bg-black/50 border border-white/10 p-2.5 text-center">
                  <span className="text-[10px] text-slate-400 uppercase block">3. Armour Save</span>
                  <span className="font-mono text-xl font-black text-sky-400">
                    {effectiveSave === null ? 'NONE' : `${effectiveSave}+`}
                  </span>
                  <span className="block text-[9px] text-slate-500">
                    Sv {target.armourSave} (AP {weapon.ap})
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Digital Roller or Physical Dice Entry */}
          {weapon && target && (
            <div className="rounded-xl border border-orange-500/25 bg-orange-950/15 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-orange-300">
                  4. Resolve Hits, Pinning & Injury Dice
                </span>
                <button
                  onClick={handleDigitalAttack}
                  className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-tactical-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-orange-500/20"
                >
                  <Dices className="w-3.5 h-3.5" /> Roll Digital Attack
                </button>
              </div>

              {digitalRollLog && (
                <div className="text-xs font-mono text-amber-200 bg-black/60 border border-amber-500/25 rounded-lg px-3 py-2">
                  {digitalRollLog}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between rounded-lg bg-black/40 border border-white/10 px-3 py-2">
                  <div>
                    <span className="text-xs font-bold text-white block">Did Attack Hit?</span>
                    <span className="text-[10px] text-slate-400">
                      {!isMelee ? 'Ranged hits always PIN Standing targets!' : 'Melee hits do not Pin'}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      const nextHit = !didHitAtAll;
                      setDidHitAtAll(nextHit);
                      if (!nextHit) {
                        setUnsavedHits(0);
                        setInjuryOutcomes([]);
                      }
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-black ${
                      didHitAtAll
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border border-white/10'
                    }`}
                  >
                    {didHitAtAll ? 'HIT' : 'MISS'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-black/40 border border-white/10 px-3 py-2">
                  <div>
                    <span className="text-xs font-bold text-white block">Unsaved Wounds</span>
                    <span className="text-[10px] text-slate-400">
                      Damage = {totalDamageDealt} ({weapon.damage} dmg each)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setUnsavedHits((n) => Math.max(0, n - 1))}
                      className="w-7 h-7 rounded-lg bg-tactical-900 border border-white/10 text-white font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-black text-base text-orange-400 w-6 text-center">
                      {didHitAtAll ? unsavedHits : 0}
                    </span>
                    <button
                      onClick={() => {
                        setDidHitAtAll(true);
                        setUnsavedHits((n) => Math.min(8, n + 1));
                      }}
                      className="w-7 h-7 rounded-lg bg-tactical-900 border border-white/10 text-white font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Manual Out of Ammo Toggle for Physical Dice Players */}
              {!isMelee && weapon.ammo !== '-' && weapon.ammo.toLowerCase() !== 'auto' && (
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={weaponOutOfAmmo}
                    onChange={(e) => setWeaponOutOfAmmo(e.target.checked)}
                    className="rounded border-orange-500/40 bg-black text-orange-500"
                  />
                  <span>Mark <strong>{weapon.name}</strong> as Out of Ammo (failed physical Ammo Check)</span>
                </label>
              )}

              {/* Injury Dice Section when Wounds Drop to 0 */}
              {requiredInjuryDice > 0 && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Skull className="w-4 h-4 text-red-400" />
                      <span className="text-xs font-black text-red-300 uppercase">
                        Wounds Reduced to 0! Roll {requiredInjuryDice} Injury Die(s)
                      </span>
                    </div>
                    <button
                      onClick={handleRollInjuryDice}
                      className="px-2.5 py-1 rounded-lg bg-red-500 hover:bg-red-400 text-white text-[11px] font-black flex items-center gap-1"
                    >
                      <Dices className="w-3.5 h-3.5" /> Roll Injury Dice
                    </button>
                  </div>

                  <p className="text-[11px] text-red-200/80 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                    <span>
                      Tap physical Injury Die results below (or click Roll): <strong>Flesh Wound</strong> (-1 T; T=0 = OOA), <strong>Serious Injury</strong> (Prone), or <strong>Out of Action</strong> (Removed).
                    </span>
                  </p>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => setInjuryOutcomes((prev) => [...prev, 'flesh_wound'])}
                      className="py-2 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold"
                    >
                      + Flesh Wound
                    </button>
                    <button
                      onClick={() => setInjuryOutcomes((prev) => [...prev, 'serious_injury'])}
                      className="py-2 rounded-lg border border-orange-500/40 bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 text-xs font-bold"
                    >
                      + Serious Injury
                    </button>
                    <button
                      onClick={() => setInjuryOutcomes((prev) => [...prev, 'out_of_action'])}
                      className="py-2 rounded-lg border border-red-500/40 bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-bold"
                    >
                      + Out of Action
                    </button>
                  </div>

                  {injuryOutcomes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Queued:</span>
                      {injuryOutcomes.map((o, idx) => (
                        <button
                          key={idx}
                          onClick={() =>
                            setInjuryOutcomes((prev) => prev.filter((_, i) => i !== idx))
                          }
                          title="Click to remove"
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                            o === 'out_of_action'
                              ? 'bg-red-500/25 text-red-200 border-red-500/50'
                              : o === 'serious_injury'
                                ? 'bg-orange-500/25 text-orange-200 border-orange-500/50'
                                : 'bg-amber-500/25 text-amber-200 border-amber-500/50'
                          }`}
                        >
                          {o.replace('_', ' ')} ×
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/[0.03] text-xs font-bold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleCommitResult}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-tactical-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-orange-500/25"
            >
              <CheckCircle2 className="w-4 h-4" /> Apply Outcome to Battlefield
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
