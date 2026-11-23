'use client';

import React, { useState, useMemo } from 'react';
import { ActiveBoardEffect, StarCraftUnit } from '@/lib/types';
import { STARCRAFT_COMBAT_TAGS } from '@/lib/constants';
import { applyDamageToStarCraftUnit } from '@/lib/starcraftEngine';
import { getAbilityResolutionProfile, AbilityResolutionProfile } from '@/lib/scAbilityRules';
import {
  Swords,
  Footprints,
  Flame,
  Zap,
  Shield,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Plus,
  Minus,
  Dices,
  Clock,
  Crosshair,
  AlertTriangle,
} from 'lucide-react';

export type PendingActionType = 'move' | 'attack' | 'surge' | 'ability';

export interface AbilityResolutionPayload {
  damageHits?: Array<{
    unitId: string;
    unitName: string;
    damage: number;
    stripShields?: boolean;
  }>;
  newBoardEffect?: Omit<ActiveBoardEffect, 'id' | 'ownerPlayer' | 'placedOnRound'>;
}

interface StarCraftActionResolverProps {
  actionType: PendingActionType;
  stepNumber: 1 | 2;
  attacker: StarCraftUnit;
  activePlayerName: string;
  opponentPlayerName: string;
  opponentUnits: StarCraftUnit[];
  availableGas: number;
  diceMode?: 'physical' | 'digital';
  onResolveAttack: (targetUnit: StarCraftUnit | null, totalDamage: number, summary: string) => void;
  onResolveNonAttack: (
    summary: string,
    gasSpent?: number,
    payload?: AbilityResolutionPayload
  ) => void;
  onBack: () => void;
}

// Helper to derive clear D6 combat target numbers from unit profile
function getAttackProfile(unit: StarCraftUnit) {
  const isHero = unit.name.toLowerCase().includes('hero');
  const isMassive = unit.tags.includes('Massive');
  const hitTarget = isHero ? 3 : 4; // 3+ for Heroes, 4+ standard
  const dicePerModel = isHero || isMassive ? 4 : unit.modelCount >= 5 ? 1 : 2;
  const totalAttackDice = Math.max(2, unit.modelCount * dicePerModel);
  return { hitTarget, totalAttackDice };
}

function getArmorTarget(unit: StarCraftUnit, inCover: boolean) {
  const isMassive = unit.tags.includes('Massive');
  const isArmoured = unit.tags.includes('Armoured');
  const baseArmor = isMassive ? 3 : isArmoured ? 4 : 5; // 3+ Massive, 4+ Armoured, 5+ Light
  return Math.max(2, inCover ? baseArmor - 1 : baseArmor);
}

export function StarCraftActionResolver({
  actionType,
  stepNumber,
  attacker,
  activePlayerName,
  opponentPlayerName,
  opponentUnits,
  availableGas,
  diceMode = 'physical',
  onResolveAttack,
  onResolveNonAttack,
  onBack,
}: StarCraftActionResolverProps) {
  const survivingTargets = opponentUnits.filter((u) => u.modelCount > 0);
  const [targetId, setTargetId] = useState<string>(survivingTargets[0]?.id || '');

  // 3-Pool StarCraft: TMG Combat State
  const [hitsRolled, setHitsRolled] = useState<number>(2);
  const [surgeBypassHits, setSurgeBypassHits] = useState<number>(0);
  const [armorBlocks, setArmorBlocks] = useState<number>(1);
  const [defenderInCover, setDefenderInCover] = useState<boolean>(false);
  const [attackingUphill, setAttackingUphill] = useState<boolean>(false);
  const [lastAttackRolls, setLastAttackRolls] = useState<number[] | null>(null);
  const [lastArmorRolls, setLastArmorRolls] = useState<number[] | null>(null);

  // AoE / Template / Multi-Squad Ability Validation State
  const [selectedAbilityIdx, setSelectedAbilityIdx] = useState<number>(0);
  // Maps unitId -> models hit (for per_model) or 1/0 (for per_squad / strip_shields)
  const [aoeModelsHit, setAoeModelsHit] = useState<Record<string, number>>({});
  // Optional manual damage override per unitId (in case of cover/special modifiers)
  const [aoeDamageOverride, setAoeDamageOverride] = useState<Record<string, number>>({});
  // For single-target persistent debuffs (e.g., Void Prison, Optical Flare)
  const [debuffTargetId, setDebuffTargetId] = useState<string>(survivingTargets[0]?.id || '');

  const selectedTarget = survivingTargets.find((u) => u.id === targetId) || null;
  const attackProfile = useMemo(() => getAttackProfile(attacker), [attacker]);
  const armorTarget = useMemo(
    () => (selectedTarget ? getArmorTarget(selectedTarget, defenderInCover) : 4),
    [selectedTarget, defenderInCover]
  );

  // Detect if weapon abilities/upgrades trigger Surge against target's Combat Tags
  const detectedSurgeMatch = useMemo(() => {
    if (!selectedTarget) return null;
    const textPool = [
      ...attacker.abilities.map((a) => `${a.name} ${a.description}`),
      ...(attacker.upgrades || []).map((u) => `${u.name} ${u.effect}`),
      attacker.surge ? `${attacker.surge.name} ${attacker.surge.effect}` : '',
    ]
      .join(' ')
      .toLowerCase();

    for (const tag of selectedTarget.tags) {
      if (textPool.includes(tag.toLowerCase())) {
        return tag;
      }
    }
    return null;
  }, [attacker, selectedTarget]);

  // Pool math:
  // 1. Clamped surge hits cannot exceed hitsRolled
  const effectiveSurgeHits = Math.min(hitsRolled, Math.max(0, surgeBypassHits));
  // 2. Armour Pool = Hits that defender is allowed to try to block
  const armourPoolDice = Math.max(0, hitsRolled - effectiveSurgeHits);
  // 3. Clamped armor blocks cannot exceed armourPoolDice
  const effectiveArmorBlocks = Math.min(armourPoolDice, Math.max(0, armorBlocks));
  // 4. Damage Pool (Hits that got through armor) = Surge Hits + Failed Armor Rolls
  const hitsGettingThrough = effectiveSurgeHits + (armourPoolDice - effectiveArmorBlocks);

  const damagePerHit = Math.max(1, attacker.damage - (attackingUphill ? 1 : 0));
  const totalDamage = hitsGettingThrough * damagePerHit;

  // Pure preview of exact damage deduction on selected target
  const damagePreview = useMemo(() => {
    if (!selectedTarget) return null;
    return applyDamageToStarCraftUnit(selectedTarget, totalDamage);
  }, [selectedTarget, totalDamage]);

  // Optional in-app dice roller helpers
  const handleRollAttackDice = () => {
    const rolls = Array.from({ length: attackProfile.totalAttackDice }, () => Math.floor(Math.random() * 6) + 1);
    const successes = rolls.filter((r) => r >= attackProfile.hitTarget && r !== 1).length;
    setLastAttackRolls(rolls);
    setHitsRolled(successes);
    setLastArmorRolls(null);
    setArmorBlocks(0);
    if (detectedSurgeMatch && successes > 0) {
      const surgeRoll = Math.floor(Math.random() * 3) + 1;
      setSurgeBypassHits(Math.min(successes, surgeRoll));
    } else {
      setSurgeBypassHits(0);
    }
  };

  const handleRollArmorDice = () => {
    if (armourPoolDice <= 0) {
      setLastArmorRolls([]);
      setArmorBlocks(0);
      return;
    }
    const rolls = Array.from({ length: armourPoolDice }, () => Math.floor(Math.random() * 6) + 1);
    const blocks = rolls.filter((r) => r >= armorTarget && r !== 1).length;
    setLastArmorRolls(rolls);
    setArmorBlocks(blocks);
  };

  // ==========================================
  // 1. MOVE ACTION WALKTHROUGH
  // ==========================================
  if (actionType === 'move') {
    return (
      <div className="rounded-2xl border border-cyan-500/40 bg-cyan-950/15 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
          <div className="flex items-center space-x-2.5">
            <Footprints className="h-5 w-5 text-cyan-400" />
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-cyan-400">
                Resolving Action {stepNumber} — Move
              </span>
              <h4 className="text-sm font-bold text-white">Move {attacker.name} on the Table</h4>
            </div>
          </div>
          <button onClick={onBack} className="text-xs text-slate-400 hover:text-white flex items-center space-x-1">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Change Action</span>
          </button>
        </div>

        <ol className="list-decimal list-inside space-y-2 text-xs text-slate-200 leading-relaxed">
          <li>
            Measure and move each model in <strong>{attacker.name}</strong> up to{' '}
            <strong className="text-cyan-300 font-mono">{attacker.speed} inches</strong> from its base.
          </li>
          <li>
            Keep all models in the squad within <strong>2&quot; coherency</strong> of another model in the same squad.
          </li>
          <li>
            <strong>Terrain reminder:</strong> Moving behind Level 1 hills/barricades grants <strong>Cover (-1 easier Armour Save)</strong>.
          </li>
          <li>
            <strong>Objectives:</strong> If you finish within <strong>3 inches</strong> of an Objective Marker, update your Supply on the Objective Scanner below!
          </li>
        </ol>

        <div className="flex justify-end pt-2">
          <button
            onClick={() => onResolveNonAttack(`Moved up to ${attacker.speed}"`)}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-tactical-950 font-black text-xs shadow-md shadow-cyan-500/20"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Models Moved — Continue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Helper: Render AoE / Template Hit Validation + Persistent Token Info for Surges & Abilities
  const renderAbilityValidationPanel = (
    abilityName: string,
    profile: AbilityResolutionProfile,
    accent: 'purple' | 'emerald'
  ) => {
    const computeDamageForUnit = (u: StarCraftUnit): number => {
      if (aoeDamageOverride[u.id] !== undefined) return aoeDamageOverride[u.id];
      const count = aoeModelsHit[u.id] || 0;
      if (count <= 0) return 0;
      if (profile.damageMode === 'strip_shields') return 0;
      const bonus =
        profile.bonusVsTag && u.tags.includes(profile.bonusVsTag.tag)
          ? profile.bonusVsTag.bonusDamage
          : 0;
      const perHit = profile.baseDamage + bonus;
      return profile.damageMode === 'per_model' ? count * perHit : perHit;
    };

    const hitSquads = survivingTargets
      .map((u) => {
        const count = aoeModelsHit[u.id] || 0;
        const dmg = computeDamageForUnit(u);
        return { unit: u, count, damage: dmg };
      })
      .filter((entry) => entry.count > 0 || entry.damage > 0);

    const buildPayload = (): { payload: AbilityResolutionPayload; summarySuffix: string } => {
      const damageHits = hitSquads.map((entry) => ({
        unitId: entry.unit.id,
        unitName: entry.unit.name,
        damage: entry.damage,
        stripShields: profile.damageMode === 'strip_shields',
      }));

      const targetUnitForDebuff =
        profile.persistentEffect?.kind === 'buff_debuff'
          ? survivingTargets.find((u) => u.id === debuffTargetId)?.name
          : undefined;

      const newBoardEffect = profile.persistentEffect
        ? {
            name: profile.persistentEffect.name,
            sourceUnitName: attacker.name,
            kind: profile.persistentEffect.kind,
            templateDesc: profile.templateDesc,
            tabletopRule: profile.persistentEffect.tabletopRule,
            triggerDamage: profile.persistentEffect.triggerDamage,
            bonusVsTag: profile.persistentEffect.bonusVsTag,
            durationRounds: profile.persistentEffect.durationRounds,
            roundsRemaining: profile.persistentEffect.durationRounds,
            targetUnitName: targetUnitForDebuff,
          }
        : undefined;

      let summarySuffix = '';
      if (damageHits.length > 0) {
        if (profile.damageMode === 'strip_shields') {
          summarySuffix = ` — Stripped Shields on ${damageHits.map((d) => d.unitName).join(', ')}`;
        } else {
          summarySuffix = ` — Hit ${damageHits
            .map((d) => `${d.unitName} (${d.damage} dmg)`)
            .join(', ')}`;
        }
      } else if (profile.needsTargetValidation) {
        summarySuffix = ' — 0 enemy units caught in template';
      }
      if (newBoardEffect) {
        summarySuffix += ` [Token placed: ${profile.persistentEffect?.durationLabel}]`;
      }

      return {
        payload: {
          damageHits: damageHits.length > 0 ? damageHits : undefined,
          newBoardEffect,
        },
        summarySuffix,
      };
    };

    const borderClass = accent === 'purple' ? 'border-purple-500/30' : 'border-emerald-500/30';
    const headingClass = accent === 'purple' ? 'text-purple-300' : 'text-emerald-300';

    return {
      hitSquads,
      buildPayload,
      content: (
        <div className="space-y-4">
          {/* Step 1: Plain-English Tabletop Instructions & Duration */}
          <div className={`p-3.5 rounded-xl bg-tactical-900 border ${borderClass} space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-[11px] font-mono font-bold uppercase tracking-wider ${headingClass}`}>
                Step 1: How {abilityName} Works on the Table
              </span>
              {profile.persistentEffect ? (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-sm bg-amber-950/70 text-amber-300 border border-amber-500/40 text-[10px] font-mono font-bold uppercase">
                  <Clock className="h-3 w-3" />
                  <span>{profile.persistentEffect.durationLabel}</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-sm bg-tactical-950 text-slate-400 border border-tactical-800 text-[10px] font-mono uppercase">
                  <span>Instant Effect</span>
                </span>
              )}
            </div>

            <p className="text-[11px] font-mono text-cyan-300">
              Template / Area: {profile.templateDesc}
            </p>

            <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-200 leading-relaxed">
              {profile.tabletopSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>

            {profile.persistentEffect && (
              <div className="mt-2 p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200 flex items-start space-x-2">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Multi-Turn Tracking Enabled:</strong> When you confirm below,{' '}
                  <strong>{profile.persistentEffect.name}</strong> will be added to your{' '}
                  <strong>Active Board Tokens &amp; Hazards</strong> tracker and automatically{' '}
                  {profile.persistentEffect.durationRounds === -1
                    ? 'stay active until destroyed.'
                    : `expire after ${profile.persistentEffect.durationRounds} round(s).`}
                </span>
              </div>
            )}
          </div>

          {/* Step 2: Interactive Hit Validation for AoE / Template / Chain / Direct Damage */}
          {profile.needsTargetValidation && (
            <div className="p-4 rounded-xl bg-tactical-900 border border-amber-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-bold uppercase text-amber-400 flex items-center space-x-1.5">
                    <Crosshair className="h-3.5 w-3.5" />
                    <span>
                      Step 2: Validate Which Enemy Units Were Hit ({opponentPlayerName})
                    </span>
                  </span>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {profile.damageMode === 'per_model'
                      ? 'Look at your tabletop template/token and set how many models from each enemy squad were touched or inside it:'
                      : profile.damageMode === 'strip_shields'
                      ? 'Select every enemy squad caught in the EMP shockwave to strip their Shields to 0:'
                      : 'Select every enemy squad caught in the blast/line/ability below:'}
                  </p>
                </div>
              </div>

              {survivingTargets.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No surviving enemy squads on the board.</p>
              ) : (
                <div className="space-y-2">
                  {survivingTargets.map((u) => {
                    const count = aoeModelsHit[u.id] || 0;
                    const totalDmg = computeDamageForUnit(u);
                    const hasBonus =
                      profile.bonusVsTag && u.tags.includes(profile.bonusVsTag.tag);
                    const perHitDmg =
                      profile.baseDamage + (hasBonus ? profile.bonusVsTag!.bonusDamage : 0);
                    const preview =
                      totalDmg > 0 ? applyDamageToStarCraftUnit(u, totalDmg) : null;

                    return (
                      <div
                        key={u.id}
                        className={`p-3 rounded-xl border transition-all ${
                          count > 0 || totalDmg > 0
                            ? 'border-rose-500/50 bg-rose-950/20'
                            : 'border-tactical-800 bg-tactical-950/70'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-xs text-white">{u.name}</span>
                              <span className="text-[10px] font-mono text-slate-400">
                                ({u.modelCount}/{u.initialModelCount} models • {u.currentHealthOnActiveModel}/{u.healthPerModel} HP
                                {u.currentShieldsOnActiveModel ? ` • ${u.currentShieldsOnActiveModel} Shld` : ''})
                              </span>
                              {hasBonus && (
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40">
                                  [{profile.bonusVsTag!.tag}] +{profile.bonusVsTag!.bonusDamage} BONUS DMG ({perHitDmg} dmg/hit)
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Per-Model Stepper vs Per-Squad Toggle */}
                          {profile.damageMode === 'per_model' ? (
                            <div className="flex items-center space-x-1.5">
                              <span className="text-[10px] text-slate-400 font-mono mr-1">
                                Models in token:
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAoeModelsHit((prev) => ({
                                    ...prev,
                                    [u.id]: Math.max(0, (prev[u.id] || 0) - 1),
                                  }));
                                  setAoeDamageOverride((prev) => {
                                    const copy = { ...prev };
                                    delete copy[u.id];
                                    return copy;
                                  });
                                }}
                                className="h-7 w-7 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-200 flex items-center justify-center border border-tactical-700"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono text-xs font-black text-white">
                                {count}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAoeModelsHit((prev) => ({
                                    ...prev,
                                    [u.id]: Math.min(u.modelCount, (prev[u.id] || 0) + 1),
                                  }));
                                  setAoeDamageOverride((prev) => {
                                    const copy = { ...prev };
                                    delete copy[u.id];
                                    return copy;
                                  });
                                }}
                                className="h-7 w-7 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-200 flex items-center justify-center border border-tactical-700"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                              {u.modelCount > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAoeModelsHit((prev) => ({
                                      ...prev,
                                      [u.id]: count === u.modelCount ? 0 : u.modelCount,
                                    }));
                                    setAoeDamageOverride((prev) => {
                                      const copy = { ...prev };
                                      delete copy[u.id];
                                      return copy;
                                    });
                                  }}
                                  className="px-2 py-1 rounded text-[10px] font-mono font-bold bg-tactical-800 hover:bg-tactical-700 text-cyan-300 border border-tactical-700"
                                >
                                  {count === u.modelCount ? 'Clear' : `All (${u.modelCount})`}
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center space-x-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setAoeModelsHit((prev) => {
                                    const nextVal = prev[u.id] ? 0 : 1;
                                    if (!profile.isMultiSquadAoE && nextVal === 1) {
                                      return { [u.id]: 1 };
                                    }
                                    return { ...prev, [u.id]: nextVal };
                                  });
                                  setAoeDamageOverride((prev) => {
                                    const copy = { ...prev };
                                    delete copy[u.id];
                                    return copy;
                                  });
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                  count > 0
                                    ? 'bg-rose-500 text-tactical-950 border-rose-400'
                                    : 'bg-tactical-900 text-slate-300 border-tactical-700 hover:border-amber-400'
                                }`}
                              >
                                {count > 0
                                  ? profile.damageMode === 'strip_shields'
                                    ? '✓ Shields Stripped'
                                    : `✓ Hit (${totalDmg} Dmg)`
                                  : 'Mark as Hit'}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Live Casualty Preview + Fine-Tune Damage */}
                        {count > 0 && profile.damageMode !== 'strip_shields' && preview && (
                          <div className="mt-2 pt-2 border-t border-rose-500/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <div className="text-rose-200 font-medium">
                              {preview.isDestroyed ? (
                                <strong className="text-rose-300">
                                  SQUAD ELIMINATED! Remove all {u.modelCount} model(s) from table!
                                </strong>
                              ) : preview.modelsLost > 0 ? (
                                <span>
                                  <strong className="text-rose-300">
                                    Remove {preview.modelsLost} model(s)
                                  </strong>{' '}
                                  ({preview.unit.modelCount} left, {preview.unit.currentHealthOnActiveModel}/{u.healthPerModel} HP)
                                </span>
                              ) : (
                                <span>
                                  Deduct <strong>{totalDmg} dmg</strong> — active model drops to{' '}
                                  <strong>{preview.unit.currentHealthOnActiveModel}/{u.healthPerModel} HP</strong>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center space-x-1 font-mono">
                              <span className="text-[10px] text-slate-400">Dmg:</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setAoeDamageOverride((prev) => ({
                                    ...prev,
                                    [u.id]: Math.max(0, totalDmg - 1),
                                  }))
                                }
                                className="h-5 w-5 rounded bg-tactical-800 text-slate-200 flex items-center justify-center"
                              >
                                -
                              </button>
                              <span className="w-6 text-center font-bold text-rose-300">
                                {totalDmg}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setAoeDamageOverride((prev) => ({
                                    ...prev,
                                    [u.id]: totalDmg + 1,
                                  }))
                                }
                                className="h-5 w-5 rounded bg-tactical-800 text-slate-200 flex items-center justify-center"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {hitSquads.length === 0 && (
                <p className="text-[11px] text-slate-400 italic">
                  No enemy models caught right now? Leave all counts at 0 —{' '}
                  {profile.persistentEffect
                    ? `the ${profile.persistentEffect.name} token will still be placed and tracked on the board!`
                    : 'you can still confirm the ability below.'}
                </p>
              )}
            </div>
          )}

          {/* Optional Target Picker for Single-Squad Persistent Debuffs (e.g., Void Prison, Optical Flare) */}
          {!profile.needsTargetValidation &&
            profile.persistentEffect?.kind === 'buff_debuff' &&
            survivingTargets.length > 0 && (
              <div className="p-3.5 rounded-xl bg-tactical-900 border border-amber-500/30 space-y-2">
                <label className="block text-xs font-bold text-amber-300">
                  Step 2: Which enemy squad is affected by {profile.persistentEffect.name}?
                </label>
                <select
                  value={debuffTargetId}
                  onChange={(e) => setDebuffTargetId(e.target.value)}
                  className="w-full rounded-lg border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  {survivingTargets.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.modelCount}/{u.initialModelCount} models)
                    </option>
                  ))}
                </select>
              </div>
            )}
        </div>
      ),
    };
  };

  // ==========================================
  // 2. SURGE ACTION WALKTHROUGH
  // ==========================================
  if (actionType === 'surge' && attacker.surge) {
    const costsGas = attacker.surge.cost.toLowerCase().includes('gas');
    const canAfford = !costsGas || availableGas >= 1;
    const surgeProfile = getAbilityResolutionProfile(
      attacker.surge.name,
      attacker.surge.effect,
      attacker
    );
    const { hitSquads, buildPayload, content } = renderAbilityValidationPanel(
      attacker.surge.name,
      surgeProfile,
      'purple'
    );

    return (
      <div className="rounded-2xl border border-purple-500/40 bg-purple-950/15 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
          <div className="flex items-center space-x-2.5">
            <Flame className="h-5 w-5 text-purple-400" />
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-purple-400">
                Resolving Action {stepNumber} — Tactical Surge
              </span>
              <h4 className="text-sm font-bold text-white">{attacker.surge.name}</h4>
            </div>
          </div>
          <button onClick={onBack} className="text-xs text-slate-400 hover:text-white flex items-center space-x-1">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Change Action</span>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-tactical-900 border border-purple-500/30 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-purple-300">Trigger: {attacker.surge.trigger}</span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-tactical-950 text-amber-400 border border-tactical-800">
              Cost: {attacker.surge.cost}
            </span>
          </div>
          <p className="text-slate-200 leading-relaxed">{attacker.surge.effect}</p>
        </div>

        {content}

        <div className="flex justify-end pt-2">
          <button
            disabled={!canAfford}
            onClick={() => {
              const { payload, summarySuffix } = buildPayload();
              onResolveNonAttack(
                `Triggered Surge: ${attacker.surge?.name}${summarySuffix}`,
                costsGas ? 1 : 0,
                payload
              );
            }}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 disabled:opacity-40 text-tactical-950 font-black text-xs shadow-md"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {costsGas && !canAfford
                ? 'Insufficient Vespene Gas (Need 1)'
                : hitSquads.length > 0 && surgeProfile.persistentEffect
                ? `Apply Damage (${hitSquads.length} Squad${hitSquads.length > 1 ? 's' : ''}) & Track ${surgeProfile.persistentEffect.name}`
                : hitSquads.length > 0
                ? `Apply Damage to ${hitSquads.length} Squad${hitSquads.length > 1 ? 's' : ''} & Continue`
                : surgeProfile.persistentEffect
                ? `Place ${surgeProfile.persistentEffect.name} Token & Continue`
                : costsGas
                ? 'Spend 1 Gas & Resolve Surge'
                : 'Resolve Surge & Continue'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // 3. TACTICAL ABILITY / CARD WALKTHROUGH
  // ==========================================
  if (actionType === 'ability') {
    const activeAbility = attacker.abilities[selectedAbilityIdx] || attacker.abilities[0];
    const abilityProfile = activeAbility
      ? getAbilityResolutionProfile(activeAbility.name, activeAbility.description, attacker)
      : null;
    const validation =
      activeAbility && abilityProfile
        ? renderAbilityValidationPanel(activeAbility.name, abilityProfile, 'emerald')
        : null;

    return (
      <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/15 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
          <div className="flex items-center space-x-2.5">
            <Zap className="h-5 w-5 text-emerald-400" />
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-emerald-400">
                Resolving Action {stepNumber} — Unit Ability or Tactical Card
              </span>
              <h4 className="text-sm font-bold text-white">{attacker.name} Abilities</h4>
            </div>
          </div>
          <button onClick={onBack} className="text-xs text-slate-400 hover:text-white flex items-center space-x-1">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Change Action</span>
          </button>
        </div>

        {/* Select which ability to resolve */}
        <div className="space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            Select the ability you are activating:
          </span>
          {attacker.abilities.map((ab, idx) => {
            const isChosen = idx === selectedAbilityIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSelectedAbilityIdx(idx);
                  setAoeModelsHit({});
                  setAoeDamageOverride({});
                }}
                className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                  isChosen
                    ? 'bg-emerald-950/40 border-emerald-400 ring-1 ring-emerald-400/50'
                    : 'bg-tactical-900 border-tactical-800 hover:border-emerald-500/40'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-emerald-300">
                  <span>{ab.name}</span>
                  <span className="text-[10px] font-mono text-slate-400">[{ab.timing}]</span>
                </div>
                <p className="text-slate-300 mt-0.5">{ab.description}</p>
              </button>
            );
          })}
        </div>

        {validation?.content}

        <p className="text-xs text-slate-300">
          You can also reveal your <strong>Private Tactical Cards</strong> below and spend Vespene Gas ({availableGas} available) to play a card now.
        </p>

        <div className="flex justify-end pt-2">
          <button
            onClick={() => {
              if (validation && activeAbility) {
                const { payload, summarySuffix } = validation.buildPayload();
                onResolveNonAttack(
                  `Used ${activeAbility.name}${summarySuffix}`,
                  0,
                  payload
                );
              } else {
                onResolveNonAttack(`Used Tactical Ability / Card`);
              }
            }}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-tactical-950 font-black text-xs shadow-md"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {validation && validation.hitSquads.length > 0 && abilityProfile?.persistentEffect
                ? `Apply Damage (${validation.hitSquads.length} Squad${validation.hitSquads.length > 1 ? 's' : ''}) & Track ${abilityProfile.persistentEffect.name}`
                : validation && validation.hitSquads.length > 0
                ? `Apply Damage to ${validation.hitSquads.length} Squad${validation.hitSquads.length > 1 ? 's' : ''} & Continue`
                : abilityProfile?.persistentEffect
                ? `Place ${abilityProfile.persistentEffect.name} Token & Continue`
                : 'Ability Resolved — Continue'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // 4. ATTACK ACTION — 3-POOL STARCRAFT: TMG DICE WALKTHROUGH
  // ==========================================
  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-950/15 p-4 sm:p-5 space-y-5">
      <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
        <div className="flex items-center space-x-2.5">
          <Swords className="h-5 w-5 text-amber-400" />
          <div>
            <span className="text-[10px] font-mono font-bold uppercase text-amber-400">
              Resolving Action {stepNumber} — Step-by-Step Attack Guide
            </span>
            <h4 className="text-sm font-bold text-white">
              {attacker.name} Attacks (Range {attacker.range}&quot; • {attacker.damage} Damage per Hit)
            </h4>
          </div>
        </div>
        <button onClick={onBack} className="text-xs text-slate-400 hover:text-white flex items-center space-x-1">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Change Action</span>
        </button>
      </div>

      {/* STEP 1: CHOOSE TARGET */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-2">
          Step 1: Choose Target Squad (must be within {attacker.range}&quot; &amp; Line of Sight)
        </label>
        {survivingTargets.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No surviving enemy squads remaining!</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {survivingTargets.map((t) => {
              const isSelected = t.id === selectedTarget?.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTargetId(t.id);
                    setLastAttackRolls(null);
                    setLastArmorRolls(null);
                  }}
                  className={`p-3 rounded-xl border text-left text-xs transition-all ${
                    isSelected
                      ? 'border-amber-400 bg-amber-950/30 ring-1 ring-amber-400'
                      : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>{t.name}</span>
                    <span className="font-mono text-[11px] text-amber-300">
                      {t.modelCount}/{t.initialModelCount} Models
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    Active Model: {t.currentShieldsOnActiveModel ? `${t.currentShieldsOnActiveModel} Shields + ` : ''}
                    {t.currentHealthOnActiveModel}/{t.healthPerModel} HP • Supply: {t.currentSupply}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {t.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`text-[9px] px-1.5 py-0.2 rounded font-semibold border ${
                          STARCRAFT_COMBAT_TAGS[tag]?.color || 'bg-tactical-800 text-slate-300'
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedTarget && damagePreview && (
        <>
          {/* STEP 2: ATTACK POOL (HIT ROLL) */}
          <div className="p-4 rounded-xl bg-tactical-900 border border-amber-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono font-bold uppercase text-amber-400 block">
                  Step 2: {activePlayerName} — Roll {attackProfile.totalAttackDice} D6 Dice (Attack Pool)
                </span>
                <p className="text-xs text-slate-200 mt-0.5">
                  Roll <strong className="text-white font-mono">{attackProfile.totalAttackDice} D6 dice</strong>{' '}
                  {diceMode === 'physical' ? 'on the table' : '(or click Roll below)'}. Count how many dice roll{' '}
                  <strong className="text-amber-300 font-mono">{attackProfile.hitTarget}+</strong> (natural 6 always hits, 1 always misses):
                </p>
              </div>
              {diceMode === 'digital' && (
                <button
                  type="button"
                  onClick={handleRollAttackDice}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/40 shrink-0"
                >
                  <Dices className="h-4 w-4" />
                  <span>Roll {attackProfile.totalAttackDice}D6</span>
                </button>
              )}
            </div>

            {lastAttackRolls && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                <span className="text-slate-400 text-[11px]">Rolled:</span>
                {lastAttackRolls.map((r, i) => {
                  const isHit = r >= attackProfile.hitTarget && r !== 1;
                  return (
                    <span
                      key={i}
                      className={`h-6 w-6 rounded flex items-center justify-center font-bold border ${
                        isHit
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50'
                          : 'bg-tactical-950 text-slate-500 border-tactical-800'
                      }`}
                    >
                      {r}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Fast 1-Tap Count Pills for Hits Rolled */}
            <div className="space-y-2 pt-2 border-t border-tactical-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  How many dice rolled {attackProfile.hitTarget}+ (Hits)?
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {Array.from({ length: Math.min(attackProfile.totalAttackDice + 1, 11) }, (_, n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setHitsRolled(n)}
                      className={`h-9 w-9 sm:h-8 sm:w-8 rounded-lg font-mono text-xs font-bold border transition-all ${
                        hitsRolled === n
                          ? 'bg-amber-500 text-tactical-950 border-amber-400 shadow-sm'
                          : 'bg-tactical-950 text-slate-300 border-tactical-800 hover:border-amber-500/50'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  {attackProfile.totalAttackDice >= 11 && (
                    <button
                      type="button"
                      onClick={() => setHitsRolled((h) => h + 1)}
                      className="h-8 px-2 rounded-lg font-mono text-xs font-bold bg-tactical-800 text-amber-300 border border-tactical-700"
                    >
                      +
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Surge / Crit Bypass */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                <span className={detectedSurgeMatch ? 'text-purple-300 font-semibold' : 'text-slate-400'}>
                  {detectedSurgeMatch
                    ? `Surge triggered vs [${detectedSurgeMatch}]! Roll 1 D3 — how many hits skip Armour?`
                    : 'Surge / Crit Hits (if weapon skips Armour):'}
                </span>
                <div className="flex items-center space-x-1">
                  {[0, 1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={n > hitsRolled}
                      onClick={() => setSurgeBypassHits(n)}
                      className={`h-7 w-7 rounded-lg font-mono text-xs font-bold border transition-all disabled:opacity-30 ${
                        effectiveSurgeHits === n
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
          </div>

          {/* STEP 3: ARMOUR POOL (DEFENDER'S BLOCK ROLL) */}
          <div className="p-4 rounded-xl bg-tactical-900 border border-cyan-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono font-bold uppercase text-cyan-400 block">
                  Step 3: {opponentPlayerName} — Roll {armourPoolDice} D6 Dice (Armour Save)
                </span>
                <p className="text-xs text-slate-200 mt-0.5">
                  {armourPoolDice === 0 ? (
                    <span>No hits in the Armour Pool to block.</span>
                  ) : (
                    <>
                      Roll <strong className="text-white font-mono">{armourPoolDice} D6 dice</strong>{' '}
                      {diceMode === 'physical' ? 'on the table' : ''}. Every die that rolls{' '}
                      <strong className="text-cyan-300 font-mono">{armorTarget}+</strong> <strong>BLOCKS (saves)</strong> a hit. Any die below{' '}
                      <strong className="text-rose-300 font-mono">{armorTarget}</strong> fails to save and deals damage!
                    </>
                  )}
                </p>
              </div>
              {diceMode === 'digital' && armourPoolDice > 0 && (
                <button
                  type="button"
                  onClick={handleRollArmorDice}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold border border-cyan-500/40 shrink-0"
                >
                  <Shield className="h-4 w-4" />
                  <span>Roll {armourPoolDice}D6 Armour</span>
                </button>
              )}
            </div>

            {lastArmorRolls && lastArmorRolls.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                <span className="text-slate-400 text-[11px]">Armour Rolled:</span>
                {lastArmorRolls.map((r, i) => {
                  const isBlock = r >= armorTarget && r !== 1;
                  return (
                    <span
                      key={i}
                      className={`h-6 w-6 rounded flex items-center justify-center font-bold border ${
                        isBlock
                          ? 'bg-cyan-950 text-cyan-300 border-cyan-500/50'
                          : 'bg-rose-950 text-rose-300 border-rose-500/50'
                      }`}
                    >
                      {r}
                    </span>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-tactical-800">
              {armourPoolDice > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    How many dice rolled {armorTarget}+ (Saved / Blocked)?
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {Array.from({ length: Math.min(armourPoolDice + 1, 11) }, (_, n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setArmorBlocks(n)}
                        className={`h-9 w-9 sm:h-8 sm:w-8 rounded-lg font-mono text-xs font-bold border transition-all ${
                          effectiveArmorBlocks === n
                            ? 'bg-cyan-500 text-tactical-950 border-cyan-400 shadow-sm'
                            : 'bg-tactical-950 text-slate-300 border-tactical-800 hover:border-cyan-500/50'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 text-[11px] pt-1">
                <label className="flex items-center space-x-1.5 cursor-pointer text-cyan-300">
                  <input
                    type="checkbox"
                    checked={defenderInCover}
                    onChange={(e) => setDefenderInCover(e.target.checked)}
                    className="rounded border-tactical-700 bg-tactical-950"
                  />
                  <span>Target in Cover (Armour {Math.max(2, getArmorTarget(selectedTarget, true))}+)</span>
                </label>

                <label className="flex items-center space-x-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={attackingUphill}
                    onChange={(e) => setAttackingUphill(e.target.checked)}
                    className="rounded border-tactical-700 bg-tactical-950"
                  />
                  <span>Attacking Uphill (-1 Dmg/hit)</span>
                </label>
              </div>
            </div>
          </div>

          {/* STEP 4: DAMAGE POOL & EXACT DEDUCTION INSTRUCTION */}
          <div className="p-4 rounded-xl bg-rose-950/25 border border-rose-500/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-rose-300">
                Step 4: Damage Pool — Exact Models &amp; HP to Deduct
              </span>
              <span className="font-mono text-sm font-black text-rose-400">
                {hitsGettingThrough} Hit(s) Got Through × {damagePerHit} Dmg = {totalDamage} Total Damage
              </span>
            </div>

            <div className="text-xs text-slate-200 space-y-1">
              {totalDamage === 0 ? (
                <p className="text-slate-300 italic">
                  All hits missed or were blocked by {selectedTarget.name}&apos;s armor! 0 HP deducted.
                </p>
              ) : damagePreview.isDestroyed ? (
                <p className="font-bold text-rose-300 text-sm">
                  SQUAD ELIMINATED! Remove all {selectedTarget.modelCount} remaining model(s) of {selectedTarget.name} from the table! (Supply drops {selectedTarget.currentSupply} → 0)
                </p>
              ) : (
                <>
                  {damagePreview.modelsLost > 0 ? (
                    <p className="font-bold text-rose-300 text-sm">
                      Remove {damagePreview.modelsLost} model(s) of {selectedTarget.name} from the table!
                    </p>
                  ) : (
                    <p className="font-semibold text-amber-200">
                      No full model destroyed yet — deduct {totalDamage} damage from the active model.
                    </p>
                  )}
                  <p className="text-[11px] text-slate-300 font-mono">
                    Remaining on Active Model:{' '}
                    {damagePreview.unit.currentShieldsOnActiveModel !== undefined && (
                      <span className="text-cyan-300">
                        {damagePreview.unit.currentShieldsOnActiveModel} Shields,{' '}
                      </span>
                    )}
                    <span className="text-white font-bold">
                      {damagePreview.unit.currentHealthOnActiveModel}/{selectedTarget.healthPerModel} HP
                    </span>{' '}
                    • Models Left: <strong>{damagePreview.unit.modelCount}/{selectedTarget.initialModelCount}</strong> • Supply:{' '}
                    <strong className={damagePreview.unit.currentSupply < selectedTarget.currentSupply ? 'text-amber-400' : 'text-cyan-400'}>
                      {selectedTarget.currentSupply} → {damagePreview.unit.currentSupply}
                    </strong>
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Confirm & Apply Damage */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-amber-500/20">
            <button
              type="button"
              onClick={() =>
                onResolveAttack(
                  selectedTarget,
                  totalDamage,
                  totalDamage === 0
                    ? `Attacked ${selectedTarget.name} (0 damage — missed or blocked)`
                    : `Attacked ${selectedTarget.name}: ${hitsGettingThrough} hit(s) got through for ${totalDamage} dmg (${damagePreview.modelsLost} model(s) removed)`
                )
              }
              className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-tactical-950 font-black text-xs shadow-lg shadow-amber-500/20"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {totalDamage === 0
                  ? 'Confirm 0 Damage & Continue'
                  : `Apply ${totalDamage} Damage to ${selectedTarget.name} & Continue`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
