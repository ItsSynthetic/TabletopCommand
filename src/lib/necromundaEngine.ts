// Tabletop Command - Authentic Necromunda (Underhive / Core Rulebook) Rules Engine
// Implements: Priority -> Alternating & Group Activations (2 Actions) -> End Phase (Bottle, Recovery, Rally)
// Plus authentic Pinning, Flesh Wounds (-1 T; T=0 -> OOA), Ammo Checks & Injury Dice!

import {
  NecromundaFighter,
  NecromundaGameState,
  NecromundaMapConfig,
  NecromundaTacticsCard,
  PlayerIndex,
} from './types';

export type NecromundaInjuryOutcome = 'flesh_wound' | 'serious_injury' | 'out_of_action';

export const DEFAULT_NECROMUNDA_MAP: NecromundaMapConfig = {
  environment: 'zone_mortalis',
  creditsCap: 1000,
  maxRounds: 6,
  boardSize: '36" × 36" (9 Zone Mortalis Tiles)',
  scenario: 'Stand-Off',
  lighting: 'Standard',
};

export const SAMPLE_NECROMUNDA_TACTICS: NecromundaTacticsCard[] = [
  {
    id: 'nt_click',
    title: 'Click!',
    timing: 'When an enemy fighter activates or shoots',
    effect: 'Choose one enemy weapon that does not have the Plentiful trait — it immediately runs Out of Ammo.',
    isPlayed: false,
  },
  {
    id: 'nt_group',
    title: 'Group Tactics',
    timing: 'Start of Action Phase',
    effect: 'Choose one fighter without Group Activation; they may activate up to 2 friendly fighters within 4" alongside them this round.',
    isPlayed: false,
  },
  {
    id: 'nt_lucky',
    title: 'Lucky Find',
    timing: 'Start of any fighter activation',
    effect: 'One Out of Ammo weapon carried by a friendly fighter is immediately reloaded without spending an action or rolling an Ammo check.',
    isPlayed: false,
  },
  {
    id: 'nt_charge',
    title: 'Thundering Charge',
    timing: 'When declaring a Charge (Double)',
    effect: 'Add +3" to the Charge distance (instead of D3") and gain +1 Strength on melee attacks during this activation.',
    isPlayed: false,
  },
  {
    id: 'nt_nerves',
    title: 'Steel Nerves',
    timing: 'Start of End Phase',
    effect: 'Your gang automatically passes its Bottle Test this round without rolling.',
    isPlayed: false,
  },
  {
    id: 'nt_frag',
    title: 'Frag Trap',
    timing: 'When an enemy moves within 2" of a terrain feature or doorway',
    effect: 'Resolve a S3, AP 0, D1 Blast (3") attack centered on that fighter (causes automatic Pinning on a hit).',
    isPlayed: false,
  },
  {
    id: 'nt_crossfire',
    title: 'Crossfire',
    timing: 'During Shooting action',
    effect: 'If another friendly fighter already hit this target earlier in the round, add +1 to Hit and +1 to Wound.',
    isPlayed: false,
  },
  {
    id: 'nt_adrenaline',
    title: 'Adrenaline Surge',
    timing: 'Start of a fighter activation',
    effect: 'This fighter may perform 1 extra Simple or Basic Action during this activation (3 Actions total).',
    isPlayed: false,
  },
];

export function cloneNecromundaFighters(fighters: NecromundaFighter[]): NecromundaFighter[] {
  return fighters.map((f) => ({
    ...f,
    skills: [...(f.skills || [])],
    wargear: [...(f.wargear || [])],
    weapons: (f.weapons || []).map((w) => ({
      ...w,
      traits: [...(w.traits || [])],
    })),
  }));
}

export function createInitialNecromundaState(
  p1Fighters: NecromundaFighter[] = [],
  p2Fighters: NecromundaFighter[] = [],
  creditsCap: number = 1000,
  setupCompleted: boolean = false
): NecromundaGameState {
  const c1 = cloneNecromundaFighters(p1Fighters);
  const c2 = cloneNecromundaFighters(p2Fighters);

  return {
    phase: 'priority',
    round: 1,
    maxRounds: 6,
    priorityPlayer: 1,
    activePlayer: 1,
    creditsCap,
    mapConfig: {
      ...DEFAULT_NECROMUNDA_MAP,
      creditsCap,
    },
    setupCompleted,
    matchCompleted: false,
    p1GangName: c1[0]?.gang || 'House Escher',
    p2GangName: c2[0]?.gang || 'House Goliath',
    p1Fighters: c1,
    p2Fighters: c2,
    p1StartingCrew: Math.max(1, c1.length),
    p2StartingCrew: Math.max(1, c2.length),
    p1Bottled: false,
    p2Bottled: false,
    p1Vp: 0,
    p2Vp: 0,
    p1Tactics: SAMPLE_NECROMUNDA_TACTICS.slice(0, 2).map((t) => ({ ...t })),
    p2Tactics: SAMPLE_NECROMUNDA_TACTICS.slice(2, 4).map((t) => ({ ...t })),
    activeFighterId: null,
    groupActivationsLeft: 0,
    lastActionLog: 'Skirmish initialized in the Underhive. Roll off for Priority to start Round 1.',
  };
}

/**
 * Effective Toughness = Base Toughness minus Flesh Wounds.
 * Authentic Necromunda rule: if Toughness is reduced to 0, fighter immediately goes Out of Action!
 */
export function getEffectiveToughness(fighter: NecromundaFighter): number {
  return Math.max(0, fighter.toughness - (fighter.fleshWounds || 0));
}

/**
 * Authentic Necromunda Strength vs Effective Toughness Wound Roll Table
 */
export function calculateNecromundaWoundTarget(strength: number, effectiveToughness: number): number {
  if (effectiveToughness <= 0) return 2;
  if (strength >= effectiveToughness * 2) return 2;
  if (strength > effectiveToughness) return 3;
  if (strength === effectiveToughness) return 4;
  if (strength * 2 <= effectiveToughness) return 6;
  return 5;
}

/**
 * Calculate modified Armour Save after AP.
 * Returns null if target has no armour or AP negates it completely (> 6+).
 */
export function calculateNecromundaEffectiveSave(
  armourSave: string,
  ap: number
): number | null {
  const base = parseInt(armourSave, 10);
  if (isNaN(base) || base > 6) return null;
  const modified = base - ap; // ap is 0 or negative (e.g. -1 => base + 1)
  if (modified > 6) return null;
  return Math.max(2, modified);
}

/**
 * Authentic Necromunda Injury Die (D6 faces):
 * 1-2: Flesh Wound (-1 Toughness; T=0 -> Out of Action)
 * 3-5: Serious Injury (Prone & Seriously Injured)
 * 6:   Out of Action (Removed from battlefield)
 */
export function rollNecromundaInjuryDie(): { dieFace: number; outcome: NecromundaInjuryOutcome } {
  const dieFace = Math.floor(Math.random() * 6) + 1;
  if (dieFace <= 2) return { dieFace, outcome: 'flesh_wound' };
  if (dieFace <= 5) return { dieFace, outcome: 'serious_injury' };
  return { dieFace, outcome: 'out_of_action' };
}

/**
 * Apply a single Injury Die outcome to a fighter.
 */
export function applyNecromundaInjury(
  fighter: NecromundaFighter,
  outcome: NecromundaInjuryOutcome
): NecromundaFighter {
  const next = { ...fighter };

  if (outcome === 'out_of_action') {
    next.status = 'out_of_action';
    next.currentWounds = 0;
    next.isReady = false;
    next.isEngaged = false;
    return next;
  }

  if (outcome === 'serious_injury') {
    next.status = 'seriously_injured';
    next.currentWounds = 0;
    next.isEngaged = false;
    return next;
  }

  // Flesh Wound: -1 Toughness permanently; if T drops to 0 -> Out of Action!
  next.fleshWounds = (next.fleshWounds || 0) + 1;
  if (getEffectiveToughness(next) <= 0) {
    next.status = 'out_of_action';
    next.currentWounds = 0;
    next.isReady = false;
    next.isEngaged = false;
  } else if (next.currentWounds <= 0) {
    next.currentWounds = 1; // Remains on 1W unless Serious Injury / OOA
  }
  return next;
}

/**
 * Apply unsaved Damage + automatic Ranged Pinning to a fighter.
 * Returns updated fighter and number of Injury Dice that must be rolled (if wounds dropped to 0).
 */
export function applyNecromundaDamage(
  fighter: NecromundaFighter,
  unsavedDamage: number,
  isRangedHit: boolean
): { updated: NecromundaFighter; injuryDiceCount: number; pinnedNow: boolean } {
  const next = { ...fighter };
  let pinnedNow = false;

  // Authentic Necromunda Pinning rule: Standing fighters hit by a ranged attack are immediately Pinned!
  if (isRangedHit && next.status === 'standing') {
    next.status = 'pinned';
    pinnedNow = true;
  }

  if (unsavedDamage <= 0) {
    return { updated: next, injuryDiceCount: 0, pinnedNow };
  }

  if (next.currentWounds > unsavedDamage) {
    next.currentWounds -= unsavedDamage;
    return { updated: next, injuryDiceCount: 0, pinnedNow };
  }

  // Wounds drop to 0 -> Roll Injury Dice equal to remaining damage that brought W to 0 + excess!
  const injuryDiceCount = Math.max(1, unsavedDamage - next.currentWounds + 1);
  next.currentWounds = 0;
  return { updated: next, injuryDiceCount, pinnedNow };
}

/**
 * Authentic Necromunda End Phase Recovery Roll for Seriously Injured fighters.
 */
export function resolveRecoveryOutcome(
  fighter: NecromundaFighter,
  outcome: NecromundaInjuryOutcome
): NecromundaFighter {
  const next = { ...fighter };
  if (outcome === 'out_of_action') {
    next.status = 'out_of_action';
    next.isReady = false;
    return next;
  }
  // Both Flesh Wound and Serious Injury recovery add +1 Flesh Wound
  next.fleshWounds = (next.fleshWounds || 0) + 1;
  if (getEffectiveToughness(next) <= 0) {
    next.status = 'out_of_action';
    next.isReady = false;
    return next;
  }
  if (outcome === 'flesh_wound') {
    // Recovers from Serious Injury -> Prone & Pinned (1 Wound)
    next.status = 'pinned';
    next.currentWounds = 1;
  } else {
    // Remains Seriously Injured
    next.status = 'seriously_injured';
  }
  return next;
}

/**
 * Authentic Necromunda Bottle Test Calculation:
 * Count Seriously Injured + Out of Action fighters.
 * If >= 1, roll D6 + count. If result > Starting Crew Size, the gang Bottles Out!
 */
export function getNecromundaBottleThreshold(
  fighters: NecromundaFighter[],
  startingCrew: number
): {
  casualtiesCount: number;
  startingCrew: number;
  mustTest: boolean;
  maxSafeRoll: number;
  autoFail: boolean;
} {
  const crew = Math.max(1, startingCrew || fighters.length);
  const casualtiesCount = fighters.filter(
    (f) => f.status === 'seriously_injured' || f.status === 'out_of_action'
  ).length;
  const mustTest = casualtiesCount > 0;
  const maxSafeRoll = crew - casualtiesCount; // e.g., crew 7 - 3 casualties => pass on D6 <= 4
  return {
    casualtiesCount,
    startingCrew: crew,
    mustTest,
    maxSafeRoll,
    autoFail: mustTest && maxSafeRoll < 1,
  };
}

export function getNecromundaGangRating(fighters: NecromundaFighter[]): number {
  return fighters.reduce((sum, f) => sum + (f.credits || 0), 0);
}

export function getNecromundaActiveFightersCount(fighters: NecromundaFighter[]): number {
  return fighters.filter((f) => f.status !== 'out_of_action').length;
}

export function getNecromundaReadyCount(fighters: NecromundaFighter[]): number {
  return fighters.filter((f) => f.isReady && f.status !== 'out_of_action').length;
}

/**
 * Advance Necromunda 3-Phase Round Structure:
 * Priority -> Action (Readies all surviving fighters) -> End Phase -> Next Round Priority
 */
export function advanceNecromundaPhase(
  state: NecromundaGameState
): { nextState: NecromundaGameState; logMessage: string } {
  const next: NecromundaGameState = {
    ...state,
    p1Fighters: cloneNecromundaFighters(state.p1Fighters),
    p2Fighters: cloneNecromundaFighters(state.p2Fighters),
  };

  if (next.phase === 'priority') {
    next.phase = 'action';
    next.activePlayer = next.priorityPlayer;
    next.activeFighterId = null;
    next.groupActivationsLeft = 0;

    // Ready all surviving fighters (not Out of Action) with 2 Actions each
    const readyList = (list: NecromundaFighter[]) =>
      list.map((f) =>
        f.status === 'out_of_action'
          ? { ...f, isReady: false, actionsRemaining: 0 }
          : {
              ...f,
              isReady: true,
              actionsRemaining: f.status === 'seriously_injured' ? 1 : 2,
            }
      );

    next.p1Fighters = readyList(next.p1Fighters);
    next.p2Fighters = readyList(next.p2Fighters);

    const logMessage = `Round ${next.round} Action Phase started — Player ${next.priorityPlayer} has Priority and activates first!`;
    next.lastActionLog = logMessage;
    return { nextState: next, logMessage };
  }

  if (next.phase === 'action') {
    next.phase = 'end';
    next.activeFighterId = null;
    next.groupActivationsLeft = 0;
    const logMessage = `Round ${next.round} End Phase — Resolve Bottle Tests, Seriously Injured Recovery rolls, and Rally checks.`;
    next.lastActionLog = logMessage;
    return { nextState: next, logMessage };
  }

  // End Phase -> Next Round Priority (or complete game if maxRounds reached)
  if (next.round >= next.maxRounds) {
    next.matchCompleted = true;
    const logMessage = `Final Round ${next.round} concluded! Underhive skirmish complete (${next.p1Vp}–${next.p2Vp} VP).`;
    next.lastActionLog = logMessage;
    return { nextState: next, logMessage };
  }

  next.round += 1;
  next.phase = 'priority';
  next.activeFighterId = null;
  next.groupActivationsLeft = 0;
  const logMessage = `Round ${next.round} Priority Phase — Roll off D6 for Priority Marker (ties go to player without Priority last round).`;
  next.lastActionLog = logMessage;
  return { nextState: next, logMessage };
}

/**
 * Mark a fighter's activation complete and hand turn to opponent (unless Group Activation continues!)
 */
export function completeFighterActivation(
  state: NecromundaGameState,
  player: PlayerIndex,
  fighterId: string,
  continueGroupActivation: boolean = false
): { nextState: NecromundaGameState; logMessage: string } {
  const next: NecromundaGameState = {
    ...state,
    p1Fighters: cloneNecromundaFighters(state.p1Fighters),
    p2Fighters: cloneNecromundaFighters(state.p2Fighters),
  };

  const ownList = player === 1 ? next.p1Fighters : next.p2Fighters;
  const oppList = player === 1 ? next.p2Fighters : next.p1Fighters;
  const fighter = ownList.find((f) => f.id === fighterId);
  if (fighter) {
    fighter.isReady = false;
    fighter.actionsRemaining = 0;
  }

  next.activeFighterId = null;

  const ownReady = getNecromundaReadyCount(ownList);
  const oppReady = getNecromundaReadyCount(oppList);

  if (continueGroupActivation && (next.groupActivationsLeft || 0) > 0 && ownReady > 0) {
    next.groupActivationsLeft = Math.max(0, (next.groupActivationsLeft || 0) - 1);
    const msg = `${fighter?.name || 'Fighter'} finished! Group Activation: Player ${player} activates another nearby fighter (${next.groupActivationsLeft} remaining after next).`;
    next.lastActionLog = msg;
    return { nextState: next, logMessage: msg };
  }

  next.groupActivationsLeft = 0;
  const opponent: PlayerIndex = player === 1 ? 2 : 1;

  if (oppReady > 0) {
    next.activePlayer = opponent;
    const msg = `${fighter?.name || 'Fighter'} activated. Alternating Activation passes to Player ${opponent}.`;
    next.lastActionLog = msg;
    return { nextState: next, logMessage: msg };
  }

  if (ownReady > 0) {
    next.activePlayer = player;
    const msg = `${fighter?.name || 'Fighter'} activated. Opponent has no Ready fighters — Player ${player} continues activating.`;
    next.lastActionLog = msg;
    return { nextState: next, logMessage: msg };
  }

  const msg = `${fighter?.name || 'Fighter'} activated. All fighters have acted — ready to enter End Phase!`;
  next.lastActionLog = msg;
  return { nextState: next, logMessage: msg };
}
