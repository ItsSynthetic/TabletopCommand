// Tabletop Command - StarCraft: TMG AoE, Chain, Template & Multi-Turn Effect Rules Registry
// Provides beginner-friendly tabletop instructions, hit-validation math, and board-token tracking.

import { BoardEffectKind, CombatTag, StarCraftUnit } from './types';

export interface AbilityResolutionProfile {
  /** Whether this ability hits enemy squads/models and needs an interactive hit-validation step */
  needsTargetValidation: boolean;
  /** Whether multiple enemy squads can be caught in the template / AoE / line / chain */
  isMultiSquadAoE: boolean;
  /** Whether damage scales per model touched in the template vs flat per squad */
  damageMode: 'per_model' | 'per_squad' | 'strip_shields' | 'none';
  /** Base damage per model (or per squad if damageMode === 'per_squad') */
  baseDamage: number;
  /** Optional bonus damage against a specific Combat Tag (e.g. +2 vs Light) */
  bonusVsTag?: { tag: CombatTag; bonusDamage: number };
  /** Short description of the physical template / measurement */
  templateDesc: string;
  /** Step-by-step plain-English instructions for new tabletop players */
  tabletopSteps: string[];
  /** Does this leave a persistent token or multi-turn effect on the battlefield? */
  persistentEffect?: {
    name: string;
    kind: BoardEffectKind;
    durationRounds: number; // 1 = until End of Round, 2+ = multi-round, -1 = Permanent until destroyed
    durationLabel: string;
    tabletopRule: string;
    triggerDamage?: number;
    bonusVsTag?: { tag: CombatTag; bonusDamage: number };
  };
}

/**
 * Inspects a StarCraft: TMG Surge or Unit Ability name + description and returns
 * a structured, beginner-friendly resolution profile.
 */
export function getAbilityResolutionProfile(
  name: string,
  description: string,
  unit?: StarCraftUnit
): AbilityResolutionProfile {
  const n = name.toLowerCase();
  const d = description.toLowerCase();
  const combined = `${n} ${d}`;

  // 1. FIREBAT — FLAME WALL (Surge)
  if (n.includes('flame wall')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_model',
      baseDamage: 2,
      bonusVsTag: { tag: 'Light', bonusDamage: 2 },
      templateDesc: '3" Flame Wall hazard token placed along the attack path',
      tabletopSteps: [
        'Place a Flame Wall token (3" strip/zone) on the tabletop along the Firebat’s attack line.',
        'Check which enemy models are currently touching or inside the Flame Wall token — count how many models per squad are caught and enter them below.',
        'Each model caught takes 2 damage (+2 bonus damage = 4 total if the squad is [Light]). Ignores Cover!',
        'Leave the Flame Wall token on the table until the End of this Round — any enemy model that moves into or ends its move inside it also suffers Flame Wall damage.',
      ],
      persistentEffect: {
        name: 'Flame Wall',
        kind: 'hazard',
        durationRounds: 1,
        durationLabel: 'Until End of Round (1 Round)',
        tabletopRule:
          'Hazard Zone: Any model that enters or ends its movement touching this 3" Flame Wall token suffers 2 damage (+2 vs [Light], ignores Cover). Remove token at End of Round.',
        triggerDamage: 2,
        bonusVsTag: { tag: 'Light', bonusDamage: 2 },
      },
    };
  }

  // 2. FIREBAT — PERDITION FLAMETHROWERS (Cone AoE)
  if (n.includes('perdition flamethrower') || combined.includes('cone attack')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_model',
      baseDamage: 2,
      bonusVsTag: { tag: 'Light', bonusDamage: 2 },
      templateDesc: '3" Flame Cone template from Firebat front arc (ignores Cover)',
      tabletopSteps: [
        'Place the 3" cone template extending from the Firebat’s base toward your target.',
        'Count every enemy model whose base is touched by the 3" cone template — even across multiple squads — and select them below.',
        'Ignores Cover! Each model caught takes 2 damage (+2 bonus vs [Light]).',
      ],
    };
  }

  // 3. HIGH TEMPLAR / TASSADAR — PSIONIC STORM
  if (n.includes('psionic storm')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_model',
      baseDamage: 1,
      bonusVsTag: { tag: 'Light', bonusDamage: 2 },
      templateDesc: '3" Psionic Storm zone marker within 7–8" (ignores Cover)',
      tabletopSteps: [
        'Place a 3" Psionic Storm marker anywhere within range (7" High Templar / 8" Tassadar).',
        'Count every enemy model inside the 3" storm circle (across all squads) and enter them below.',
        'Deals 3 mortal hits per model to [Light] squads and 1 mortal hit per model to [Armoured] squads (skips Armour & Cover!).',
        'Leave the Psionic Storm marker on the table until the End of this Round — any unit activating or moving through it suffers Storm damage.',
      ],
      persistentEffect: {
        name: 'Psionic Storm',
        kind: 'hazard',
        durationRounds: 1,
        durationLabel: 'Until End of Round (1 Round)',
        tabletopRule:
          'Psionic Hazard: Any model inside or moving through this 3" Storm zone suffers 1 mortal hit (+2 vs [Light] = 3 mortal hits). Remove marker at End of Round.',
        triggerDamage: 1,
        bonusVsTag: { tag: 'Light', bonusDamage: 2 },
      },
    };
  }

  // 4. SIEGE TANK — CRUCIO SHOCK CANNON / SIEGE MODE SPLASH
  if (n.includes('crucio') || (n.includes('siege') && combined.includes('splash'))) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_model',
      baseDamage: 2,
      bonusVsTag: { tag: 'Armoured', bonusDamage: 3 },
      templateDesc: '2" Splash Blast radius around target point (Range 14")',
      tabletopSteps: [
        'Measure a 2" blast radius around your primary target point (cannot move while in Siege Mode).',
        'Check ALL enemy squads with models within 2" of the impact point and enter how many models were caught in the splash.',
        'Deals 2 splash damage per model caught (+3 bonus damage vs [Armoured]).',
      ],
    };
  }

  // 5. REAVER — SCARAB BARRAGE / ZAGARA — BANELING BARRAGE
  if (n.includes('scarab barrage') || n.includes('baneling barrage')) {
    const isScarab = n.includes('scarab');
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_squad',
      baseDamage: isScarab ? 4 : 3,
      templateDesc: '2" Explosive Splash radius around impact point',
      tabletopSteps: [
        `Pick your target point within ${unit?.range || 6}" and measure a 2" splash radius around it.`,
        'Select every enemy squad with at least one model inside the 2" blast radius below.',
        `Each squad caught in the detonation takes ${isScarab ? '4' : '3'} splash damage (adjust per squad if models are partially sheltered).`,
      ],
    };
  }

  // 6. RAVAGER — CORROSIVE BILE
  if (n.includes('corrosive bile')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_squad',
      baseDamage: 4,
      templateDesc: '2" Mortar Blast within 8" (ignores Line of Sight & destroys Force Fields)',
      tabletopSteps: [
        'Place the 2" Corrosive Bile blast marker anywhere within 8" (ignores terrain & Line of Sight).',
        'If a Protoss Force Field token is touched, REMOVE that Force Field from the table immediately (and delete it from Active Board Effects).',
        'Select every enemy squad with models under the 2" blast marker below to apply 4 mortal damage.',
      ],
    };
  }

  // 7. DEFILER — PLAGUE / BILE LAUNCHER (Multi-Turn DoT!)
  if (n.includes('plague')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_squad',
      baseDamage: 2,
      templateDesc: '3" Plague Cloud marker within 7" (Damage Over Time)',
      tabletopSteps: [
        'Place a 3" Plague Cloud token within 7" of the Defiler.',
        'Select every enemy squad with models inside the 3" cloud below — each hit squad immediately suffers 2 Plague damage.',
        'Leave the Plague Cloud token on the table for 2 Rounds! Trigger it again at the start of the next round for any squad still inside or afflicted.',
      ],
      persistentEffect: {
        name: 'Plague Cloud',
        kind: 'hazard',
        durationRounds: 2,
        durationLabel: 'Lasts 2 Rounds (DoT)',
        tabletopRule:
          'Damage Over Time: Afflicted squads or models inside the 3" Plague Cloud take 2 damage per round. Use "Trigger Hazard" on the token tracker next round.',
        triggerDamage: 2,
      },
    };
  }

  // 8. DEFILER — DARK SWARM (Persistent Protection Cloud)
  if (n.includes('dark swarm')) {
    return {
      needsTargetValidation: false,
      isMultiSquadAoE: false,
      damageMode: 'none',
      baseDamage: 0,
      templateDesc: '3" Dark Swarm protective cloud token within 7"',
      tabletopSteps: [
        'Place a 3" Dark Swarm cloud token anywhere within 7" of the Defiler.',
        'Models inside the Dark Swarm CANNOT be hit by ranged attacks (only melee and splash/AoE abilities can hurt them).',
        'Leave the token on the board until the End of this Round — the app will track it and remind you when to remove it.',
      ],
      persistentEffect: {
        name: 'Dark Swarm',
        kind: 'zone',
        durationRounds: 1,
        durationLabel: 'Until End of Round (1 Round)',
        tabletopRule:
          'Protective Cloud (3"): Ranged attacks cannot hit models inside this cloud. Melee and AoE splash still work normally. Remove at End of Round.',
      },
    };
  }

  // 9. SENTRY — FORCE FIELD (Persistent Impassable Barrier)
  if (n.includes('force field')) {
    return {
      needsTargetValidation: false,
      isMultiSquadAoE: false,
      damageMode: 'none',
      baseDamage: 0,
      templateDesc: 'Impassable Force Field energy barrier token within 6"',
      tabletopSteps: [
        'Place a Force Field barrier token on the tabletop within 6" of the Sentry (great for blocking ramps or choke points).',
        'No ground model may move through the Force Field barrier.',
        'Remains on the table until the End of this Round (unless shattered early by Ravager Corrosive Bile).',
      ],
      persistentEffect: {
        name: 'Force Field',
        kind: 'barrier',
        durationRounds: 1,
        durationLabel: 'Until End of Round (1 Round)',
        tabletopRule:
          'Impassable Barrier: Ground models cannot move across this token. Shatters immediately if hit by Corrosive Bile. Remove at End of Round.',
      },
    };
  }

  // 10. ALARAK — DESTRUCTION WAVE (AoE Push + Damage)
  if (n.includes('destruction wave')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_squad',
      baseDamage: 2,
      templateDesc: '4" Psionic Push Wave around Alarak',
      tabletopSteps: [
        'Measure 4" out from Alarak in all directions (or forward arc).',
        'Physically push every enemy model within 4" directly away by 3" on the tabletop.',
        'Select every enemy squad caught in the wave below to apply 2 mortal damage to each squad.',
      ],
    };
  }

  // 11. ARTANIS — TWIN PSI-BLADES / LIGHTNING DASH & RAYNOR — PENETRATOR ROUND (Line AoE)
  if (n.includes('twin psi-blades') || n.includes('lightning dash') || n.includes('penetrator round')) {
    const isRaynor = n.includes('penetrator');
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_squad',
      baseDamage: isRaynor ? 4 : 3,
      templateDesc: isRaynor
        ? '8" Piercing Line shot (ignores Armor & Cover)'
        : '4" Lightning Dash charge path hitting all enemies along the line',
      tabletopSteps: [
        isRaynor
          ? 'Draw a straight line up to 8" from Jim Raynor — the round pierces straight through cover and armor.'
          : 'Move Artanis up to 4" in a straight line — every enemy squad touched along the dash path is struck.',
        'Select EVERY enemy squad intersected by the line below to apply damage automatically.',
      ],
    };
  }

  // 12. NOVA — EMP ROUND (Shield Strip)
  if (n.includes('emp round')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'strip_shields',
      baseDamage: 0,
      templateDesc: 'EMP Shockwave within 8" — strips all Plasma Shields',
      tabletopSteps: [
        'Select target enemy squad(s) within 8" of Nova.',
        'All remaining Plasma Shields on the selected squad(s) are immediately stripped to 0!',
      ],
    };
  }

  // 13. KERRIGAN — KINETIC BLAST / NOVA — SNIPE (Direct Mortal Damage)
  if (n.includes('kinetic blast') || n.includes('canister rifle') || n.includes('snipe')) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: false,
      damageMode: 'per_squad',
      baseDamage: 5,
      templateDesc: 'Direct 5 Mortal Damage (skips Armour)',
      tabletopSteps: [
        'Pick 1 enemy squad within range & Line of Sight.',
        'Select that squad below to immediately apply 5 mortal damage (no Armour Save roll).',
      ],
    };
  }

  // 14. QUEEN — SPAWN CREEP TUMOR (Permanent Board Zone)
  if (n.includes('creep tumor')) {
    return {
      needsTargetValidation: false,
      isMultiSquadAoE: false,
      damageMode: 'none',
      baseDamage: 0,
      templateDesc: 'Permanent Creep Tumor zone marker within 4"',
      tabletopSteps: [
        'Place a Creep Tumor marker on the tabletop within 4" of the Queen.',
        'Friendly Zerg units starting or moving on Creep gain +1" Movement.',
        'Stays on the board for the rest of the match unless destroyed by the opponent.',
      ],
      persistentEffect: {
        name: 'Creep Tumor',
        kind: 'zone',
        durationRounds: -1,
        durationLabel: 'Permanent (Until Destroyed)',
        tabletopRule:
          'Zerg Creep Zone: Friendly Zerg units within 4" of this tumor gain +1" Movement. Remains in play until destroyed.',
      },
    };
  }

  // 15. RAVEN — AUTO-TURRET (Multi-Turn Summon)
  if (n.includes('auto-turret')) {
    return {
      needsTargetValidation: false,
      isMultiSquadAoE: false,
      damageMode: 'none',
      baseDamage: 0,
      templateDesc: 'Automated Turret token deployed within 4"',
      tabletopSteps: [
        'Place an Auto-Turret token within 4" of the Raven.',
        'The turret stays active for 2 Rounds and fires 2 damage at enemies entering within 5".',
        'Use the "Trigger Hazard" button on the Active Board Effects tracker whenever an enemy moves into its fire arc.',
      ],
      persistentEffect: {
        name: 'Auto-Turret',
        kind: 'summon',
        durationRounds: 2,
        durationLabel: 'Lasts 2 Rounds',
        tabletopRule:
          'Automated Defense: Deals 2 damage to enemy squads moving within 5" of the turret token. Expires after 2 Rounds.',
        triggerDamage: 2,
      },
    };
  }

  // 16. STATUS DEBUFFS / STASIS (Void Prison, Optical Flare, Anti-Armor Missile)
  if (n.includes('void prison') || n.includes('optical flare') || n.includes('anti-armor missile')) {
    const label = n.includes('void prison')
      ? 'Void Prison (Stasis)'
      : n.includes('optical flare')
      ? 'Optical Flare (Blinded)'
      : 'Anti-Armor Missile (-1 Defense)';
    return {
      needsTargetValidation: false,
      isMultiSquadAoE: false,
      damageMode: 'none',
      baseDamage: 0,
      templateDesc: `1-Round status marker placed beside target enemy squad`,
      tabletopSteps: [
        `Place a ${label} reminder token next to the target enemy squad on the table.`,
        description,
        'The app will track this effect and automatically clear it at the End of the Round.',
      ],
      persistentEffect: {
        name: label,
        kind: 'buff_debuff',
        durationRounds: 1,
        durationLabel: 'Until End of Round (1 Round)',
        tabletopRule: description,
      },
    };
  }

  // 17. SMART FALLBACK FOR ANY OTHER AOE / SPLASH / CHAIN / TOKEN ABILITY
  const looksLikeAoE =
    combined.includes('splash') ||
    combined.includes('radius') ||
    combined.includes('chain') ||
    combined.includes('cone') ||
    combined.includes('blast') ||
    combined.includes('all enemy') ||
    combined.includes('all models');

  const looksLikeToken =
    combined.includes('token') ||
    combined.includes('zone') ||
    combined.includes('cloud') ||
    combined.includes('barrier') ||
    combined.includes('until end of round');

  if (looksLikeAoE) {
    return {
      needsTargetValidation: true,
      isMultiSquadAoE: true,
      damageMode: 'per_squad',
      baseDamage: 2,
      templateDesc: 'Area of Effect / Splash — verify all enemy squads caught in the zone',
      tabletopSteps: [
        description,
        'Check every enemy squad on the tabletop that has models inside the affected area and select them below to apply damage.',
      ],
      persistentEffect: looksLikeToken
        ? {
            name,
            kind: 'hazard',
            durationRounds: 1,
            durationLabel: 'Until End of Round (1 Round)',
            tabletopRule: description,
            triggerDamage: 2,
          }
        : undefined,
    };
  }

  // Default non-AoE utility / buff ability
  return {
    needsTargetValidation: false,
    isMultiSquadAoE: false,
    damageMode: 'none',
    baseDamage: 0,
    templateDesc: 'Unit Ability / Tactical Surge',
    tabletopSteps: [description],
    persistentEffect: looksLikeToken
      ? {
          name,
          kind: 'buff_debuff',
          durationRounds: 1,
          durationLabel: 'Until End of Round (1 Round)',
          tabletopRule: description,
        }
      : undefined,
  };
}
