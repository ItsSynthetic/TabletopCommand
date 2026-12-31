// Tabletop Command - Warhammer 40,000 (10th/11th Edition) Rules Engine

import {
  W40kGameState,
  W40kUnit,
  PlayerIndex,
  W40kSecondaryMission,
  W40kMapConfig,
} from './types';
import { SAMPLE_W40K_SECONDARIES } from './constants';

export function createInitialW40kState(
  p1Units: W40kUnit[] = [],
  p2Units: W40kUnit[] = [],
  pointsCap: number = 2000,
  setupCompleted: boolean = false,
  mapConfig?: W40kMapConfig
): W40kGameState {
  return {
    phase: 'command',
    activePlayer: 1,
    attackerPlayer: 1,
    fightStep: 'fights_first',
    pointsCap,
    maxRounds: mapConfig?.maxRounds || 5,
    mapConfig: mapConfig || {
      gameSize: pointsCap <= 500 ? 'combat_patrol' : pointsCap <= 1000 ? 'incursion' : pointsCap <= 2000 ? 'strike_force' : 'onslaught',
      pointsCap,
      maxRounds: 5,
      boardSize: pointsCap <= 500 ? '44" × 30"' : '44" × 60"',
      deploymentMap: 'Crucible of Battle',
      primaryMission: 'Take and Hold (5 VP per objective controlled in Command Phase, max 15/round)',
      missionRule: 'Chilling Rain (Standard matched play — no extra mission twist)',
      terrainPreset: 'Chapter Approved / WTC Balanced Ruins',
    },
    p1Cp: 1, // Round 1 Turn 1 Command Phase +1 CP already granted to both players
    p2Cp: 1,
    p1Units: p1Units.map((u) => ({ ...u })),
    p2Units: p2Units.map((u) => ({ ...u })),
    p1PrimaryVp: 0,
    p2PrimaryVp: 0,
    p1SecondaryVp: 0,
    p2SecondaryVp: 0,
    p1PaintBonus: true,
    p2PaintBonus: true,
    p1Secondaries: [
      { ...SAMPLE_W40K_SECONDARIES[0] },
      { ...SAMPLE_W40K_SECONDARIES[1] },
    ],
    p2Secondaries: [
      { ...SAMPLE_W40K_SECONDARIES[2] },
      { ...SAMPLE_W40K_SECONDARIES[3] },
    ],
    p1SecondaryDeck: SAMPLE_W40K_SECONDARIES.slice(2).map((s) => ({ ...s })),
    p2SecondaryDeck: SAMPLE_W40K_SECONDARIES.slice(4).map((s) => ({ ...s })),
    activeEffects: [],
    battleRound: 1,
    turnCompletedInRound: 0,
    setupCompleted,
    matchCompleted: false,
    roundScoreProposal: null,
  };
}

export function getW40kTotalVp(state: W40kGameState, player: PlayerIndex): number {
  const primary = Math.min(50, player === 1 ? state.p1PrimaryVp : state.p2PrimaryVp);
  const secondary = Math.min(40, player === 1 ? state.p1SecondaryVp : state.p2SecondaryVp);
  const paint = (player === 1 ? state.p1PaintBonus : state.p2PaintBonus) ? 10 : 0;
  return primary + secondary + paint;
}

export function isW40kUnitBelowHalfStrength(unit: W40kUnit): boolean {
  if (unit.modelCount <= 0) return false;
  if (unit.initialModelCount === 1) {
    return unit.currentWoundsOnActiveModel < unit.woundsPerModel / 2;
  }
  return unit.modelCount < unit.initialModelCount / 2;
}

export function getW40kUnitEffectiveOc(unit: W40kUnit): number {
  if (unit.modelCount <= 0 || unit.isBattleShocked) return 0;
  return (unit.oc ?? 1) * unit.modelCount;
}

export function calculateW40kWoundTarget(strength: number, toughness: number): number {
  if (strength >= toughness * 2) return 2;
  if (strength > toughness) return 3;
  if (strength === toughness) return 4;
  if (strength * 2 <= toughness) return 6;
  return 5;
}

export function calculateW40kEffectiveSave(
  saveStr: string,
  invulnStr: string | undefined,
  ap: number,
  hasCover: boolean,
  ignoresCover: boolean = false
): { target: number | null; usedInvuln: boolean; coverApplied: boolean } {
  const baseSave = parseInt((saveStr || '7').replace('+', ''), 10) || 7;
  const invuln = invulnStr ? parseInt(invulnStr.replace('+', ''), 10) : null;
  const absAp = Math.abs(ap || 0);

  // Official rule: Benefit of Cover improves save by 1, but CANNOT improve a 3+ or better save against AP 0
  const coverCanApply = hasCover && !ignoresCover && !(absAp === 0 && baseSave <= 3);
  const modifiedArmour = baseSave + absAp - (coverCanApply ? 1 : 0);

  if (invuln && invuln < modifiedArmour) {
    return { target: invuln <= 6 ? invuln : null, usedInvuln: true, coverApplied: false };
  }

  return {
    target: modifiedArmour <= 6 ? Math.max(2, modifiedArmour) : null,
    usedInvuln: false,
    coverApplied: coverCanApply,
  };
}

export function advanceW40kPhase(state: W40kGameState): {
  newState: W40kGameState;
  logMessage: string;
  roundChanged: boolean;
  matchCompleted: boolean;
} {
  const next: W40kGameState = {
    ...state,
    p1Units: state.p1Units.map((u) => ({ ...u })),
    p2Units: state.p2Units.map((u) => ({ ...u })),
    activeEffects: [...(state.activeEffects || [])].filter((e) => e.expiresAt !== 'end_of_phase'),
  };
  let logMessage = '';
  let roundChanged = false;
  let matchCompleted = false;

  const currentPhase = next.phase;
  const activePlayer = next.activePlayer;
  const maxR = next.maxRounds || next.mapConfig?.maxRounds || 5;

  switch (currentPhase) {
    case 'command':
      next.phase = 'movement';
      (activePlayer === 1 ? next.p1Units : next.p2Units).forEach((u) => {
        u.hasActedInPhase = false;
      });
      logMessage = `Player ${activePlayer} entered Movement Phase. Move, Advance, Fall Back, or deploy Reserves (Round 2+).`;
      break;

    case 'movement':
      next.phase = 'shooting';
      (activePlayer === 1 ? next.p1Units : next.p2Units).forEach((u) => {
        u.hasActedInPhase = false;
      });
      logMessage = `Player ${activePlayer} entered Shooting Phase. Units that Advanced may only shoot [ASSAULT] weapons.`;
      break;

    case 'shooting':
      next.phase = 'charge';
      (activePlayer === 1 ? next.p1Units : next.p2Units).forEach((u) => {
        u.hasActedInPhase = false;
      });
      logMessage = `Player ${activePlayer} entered Charge Phase. Declare charges within 12" and roll 2D6.`;
      break;

    case 'charge':
      next.phase = 'fight';
      next.fightStep = 'fights_first';
      next.p1Units.forEach((u) => (u.hasActedInPhase = false));
      next.p2Units.forEach((u) => (u.hasActedInPhase = false));
      logMessage = `Player ${activePlayer} entered Fight Phase — Step 1: Fights First (non-active player picks first!).`;
      break;

    case 'fight': {
      if (next.fightStep === 'fights_first') {
        next.fightStep = 'remaining_combats';
        const defender = activePlayer === 1 ? 2 : 1;
        logMessage = `Fight Phase Step 2: Remaining Combats — Player ${defender} (non-active player) picks first!`;
        return { newState: next, logMessage, roundChanged, matchCompleted };
      }

      // End of Player Turn: reset turn-scoped unit flags & end_of_turn effects
      const finishedUnits = activePlayer === 1 ? next.p1Units : next.p2Units;
      finishedUnits.forEach((u) => {
        u.hasCharged = false;
        u.hasActedInPhase = false;
        u.advancedThisTurn = false;
        u.fellBackThisTurn = false;
        u.remainedStationary = true;
      });
      next.activeEffects = (next.activeEffects || []).filter((e) => e.expiresAt !== 'end_of_turn');

      if (next.turnCompletedInRound === 0) {
        // Switch to 2nd player's turn in the same Battle Round
        next.turnCompletedInRound = 1;
        const nextPlayer: PlayerIndex = activePlayer === 1 ? 2 : 1;
        next.activePlayer = nextPlayer;
        next.phase = 'command';
        next.fightStep = 'fights_first';

        // Official 10th/11th Ed rule: BOTH players gain +1 CP at the start of EVERY Command Phase
        next.p1Cp += 1;
        next.p2Cp += 1;

        // Clear Battle-shock on the newly active player's units BEFORE they take new Command Phase tests
        (nextPlayer === 1 ? next.p1Units : next.p2Units).forEach((u) => {
          u.isBattleShocked = false;
        });

        logMessage = `Turn complete. Player ${nextPlayer} begins Command Phase (both players gain +1 CP). Test Battle-shock for Below Half-strength units.`;
      } else {
        // Both players finished their turn in this Battle Round
        next.activeEffects = (next.activeEffects || []).filter((e) => e.expiresAt !== 'end_of_round');

        if (next.battleRound >= maxR) {
          matchCompleted = true;
          next.matchCompleted = true;
          logMessage = `Battle Round ${maxR} complete! Match finished — final VP tally locked.`;
        } else {
          next.turnCompletedInRound = 0;
          const firstPlayer = next.attackerPlayer || 1;
          next.activePlayer = firstPlayer;
          next.phase = 'command';
          next.fightStep = 'fights_first';
          next.battleRound += 1;
          roundChanged = true;

          // Both players gain +1 CP at the start of the new Battle Round's Command Phase
          next.p1Cp += 1;
          next.p2Cp += 1;

          (firstPlayer === 1 ? next.p1Units : next.p2Units).forEach((u) => {
            u.isBattleShocked = false;
          });

          logMessage = `Battle Round ${next.battleRound} started! Player ${firstPlayer} begins Command Phase (both players gain +1 CP).`;
        }
      }
      break;
    }
  }

  return { newState: next, logMessage, roundChanged, matchCompleted };
}

export function applyDamageToW40kUnit(
  unit: W40kUnit,
  damagePoints: number
): { unit: W40kUnit; modelsLost: number; isDestroyed: boolean } {
  const updated = { ...unit };
  let remainingDamage = Math.max(0, damagePoints);
  let modelsLost = 0;

  while (remainingDamage > 0 && updated.modelCount > 0) {
    if (updated.currentWoundsOnActiveModel <= remainingDamage) {
      remainingDamage -= updated.currentWoundsOnActiveModel;
      updated.modelCount -= 1;
      modelsLost += 1;
      updated.currentWoundsOnActiveModel = updated.woundsPerModel;
    } else {
      updated.currentWoundsOnActiveModel -= remainingDamage;
      remainingDamage = 0;
    }
  }

  const isDestroyed = updated.modelCount <= 0;
  if (isDestroyed) {
    updated.modelCount = 0;
    updated.currentWoundsOnActiveModel = 0;
    updated.isBattleShocked = false;
  }

  return { unit: updated, modelsLost, isDestroyed };
}

export function healW40kUnit(unit: W40kUnit, woundsToHeal: number = 1): W40kUnit {
  if (unit.modelCount <= 0) return unit;
  return {
    ...unit,
    currentWoundsOnActiveModel: Math.min(
      unit.woundsPerModel,
      unit.currentWoundsOnActiveModel + woundsToHeal
    ),
  };
}

export function restoreW40kModel(unit: W40kUnit): W40kUnit {
  if (unit.modelCount >= unit.initialModelCount) return unit;
  const wasDestroyed = unit.modelCount === 0;
  return {
    ...unit,
    modelCount: unit.modelCount + 1,
    currentWoundsOnActiveModel: wasDestroyed ? unit.woundsPerModel : unit.currentWoundsOnActiveModel,
  };
}

export function resolveBattleShockTest(
  unit: W40kUnit,
  roll2D6: number,
  leadership?: number
): { unit: W40kUnit; passed: boolean; targetLd: number } {
  const targetLd = leadership ?? unit.leadership ?? 7;
  const updated = { ...unit };
  const passed = roll2D6 >= targetLd;
  updated.isBattleShocked = !passed;
  return { unit: updated, passed, targetLd };
}

export function scoreW40kSecondary(
  secondaries: W40kSecondaryMission[],
  secondaryId: string,
  vpToAdd: number
): { secondaries: W40kSecondaryMission[]; totalSecondaryVpAdded: number } {
  let added = 0;
  const updated = secondaries.map((s) => {
    if (s.id === secondaryId && !s.isDiscarded) {
      const nextVp = Math.max(0, Math.min(s.vpAvailable, s.currentVp + vpToAdd));
      added = nextVp - s.currentVp;
      return {
        ...s,
        currentVp: nextVp,
        isCompleted: nextVp >= s.vpAvailable,
      };
    }
    return s;
  });

  return {
    secondaries: updated,
    totalSecondaryVpAdded: added,
  };
}

export function discardW40kSecondaryForCp(
  secondaries: W40kSecondaryMission[],
  secondaryId: string,
  currentCp: number
): { secondaries: W40kSecondaryMission[]; newCp: number } {
  const updated = secondaries.map((s) =>
    s.id === secondaryId ? { ...s, isDiscarded: true } : s
  );
  return {
    secondaries: updated,
    newCp: currentCp + 1,
  };
}
