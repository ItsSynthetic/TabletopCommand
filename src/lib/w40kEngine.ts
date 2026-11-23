// Tabletop Command - Warhammer 40,000 (11th Edition) Rules Engine

import { W40kGameState, W40kPhase, W40kUnit, PlayerIndex, W40kSecondaryMission } from './types';
import { SAMPLE_W40K_SECONDARIES } from './constants';

export function createInitialW40kState(
  p1Units: W40kUnit[] = [],
  p2Units: W40kUnit[] = []
): W40kGameState {
  return {
    phase: 'command',
    activePlayer: 1,
    fightStep: 'fights_first',
    p1Cp: 1, // Start with 1 CP
    p2Cp: 1,
    p1Units: p1Units.map((u) => ({ ...u })),
    p2Units: p2Units.map((u) => ({ ...u })),
    p1PrimaryVp: 0,
    p2PrimaryVp: 0,
    p1SecondaryVp: 0,
    p2SecondaryVp: 0,
    p1PaintBonus: true,
    p2PaintBonus: true,
    p1Secondaries: [SAMPLE_W40K_SECONDARIES[0], SAMPLE_W40K_SECONDARIES[1]],
    p2Secondaries: [SAMPLE_W40K_SECONDARIES[2], SAMPLE_W40K_SECONDARIES[3]],
    p1SecondaryDeck: SAMPLE_W40K_SECONDARIES.slice(2),
    p2SecondaryDeck: SAMPLE_W40K_SECONDARIES.slice(4),
    battleRound: 1,
    turnCompletedInRound: 0,
  };
}

export function advanceW40kPhase(state: W40kGameState): {
  newState: W40kGameState;
  logMessage: string;
  roundChanged: boolean;
  matchCompleted: boolean;
} {
  const next = { ...state };
  let logMessage = '';
  let roundChanged = false;
  let matchCompleted = false;

  const currentPhase = next.phase;
  const activePlayer = next.activePlayer;

  // Phase transitions
  switch (currentPhase) {
    case 'command':
      next.phase = 'movement';
      logMessage = `Player ${activePlayer} entered Movement Phase. Check Reserves and Deep Strike options.`;
      break;

    case 'movement':
      next.phase = 'shooting';
      logMessage = `Player ${activePlayer} entered Shooting Phase. Declare ranged targets, Hazardous weapons, and [PSYCHIC] attacks.`;
      break;

    case 'shooting':
      next.phase = 'charge';
      logMessage = `Player ${activePlayer} entered Charge Phase. Roll 2D6 for eligible chargers. Successful chargers gain Fights First.`;
      break;

    case 'charge':
      next.phase = 'fight';
      next.fightStep = 'fights_first';
      logMessage = `Player ${activePlayer} entered Fight Phase (Step 1: Fights First units alternate).`;
      break;

    case 'fight':
      if (next.fightStep === 'fights_first') {
        next.fightStep = 'remaining_combats';
        const defender = activePlayer === 1 ? 2 : 1;
        logMessage = `Fight Phase transitioned to Step 2: Remaining Combats. Player ${defender} (Defender) selects first!`;
        return { newState: next, logMessage, roundChanged, matchCompleted };
      }

      // End of turn
      // Clear temporary phase states for the active player's units
      const activeUnits = activePlayer === 1 ? next.p1Units : next.p2Units;
      activeUnits.forEach((u) => {
        u.hasCharged = false;
        u.hasFightsFirst = false;
        u.hasActedInPhase = false;
        u.advancedThisTurn = false;
        u.fellBackThisTurn = false;
      });

      if (next.turnCompletedInRound === 0) {
        // Player 1 finished, now Player 2 takes their turn in this round
        next.turnCompletedInRound = 1;
        next.activePlayer = activePlayer === 1 ? 2 : 1;
        next.phase = 'command';
        // Auto-increment CP for both players at start of turn
        if (next.activePlayer === 2) next.p2Cp += 1;
        else next.p1Cp += 1;
        logMessage = `Turn completed. Player ${next.activePlayer} starts their turn with Command Phase (+1 CP).`;
      } else {
        // Both players have completed their turn in this round
        next.turnCompletedInRound = 0;
        next.activePlayer = 1;
        next.phase = 'command';
        next.p1Cp += 1; // Round 1-5 turn start CP

        if (next.battleRound >= 5) {
          matchCompleted = true;
          logMessage = `Battle Round 5 complete! Game ended. Final VP tally ready.`;
        } else {
          next.battleRound += 1;
          roundChanged = true;
          logMessage = `Battle Round ${next.battleRound} started! Player 1 begins Command Phase (+1 CP).`;
        }
      }
      break;
  }

  return { newState: next, logMessage, roundChanged, matchCompleted };
}

// Unit Damage / Casualty Application
export function applyDamageToW40kUnit(
  unit: W40kUnit,
  damagePoints: number
): { unit: W40kUnit; modelsLost: number; isDestroyed: boolean } {
  const updated = { ...unit };
  let remainingDamage = damagePoints;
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
  }

  // Check if Below Half-strength
  const isBelowHalf = updated.modelCount < Math.ceil(updated.initialModelCount / 2);
  if (isBelowHalf && !isDestroyed) {
    // Flag to prompt battle-shock in next command phase
  }

  return { unit: updated, modelsLost, isDestroyed };
}

// Resolve Battle-Shock Test (Roll 2D6 >= Leadership)
export function resolveBattleShockTest(
  unit: W40kUnit,
  roll2D6: number,
  leadership: number = 7
): { unit: W40kUnit; passed: boolean } {
  const updated = { ...unit };
  const passed = roll2D6 >= leadership;
  updated.isBattleShocked = !passed;
  return { unit: updated, passed };
}

// Score Secondary Mission
export function scoreW40kSecondary(
  secondaries: W40kSecondaryMission[],
  secondaryId: string,
  vpToAdd: number
): { secondaries: W40kSecondaryMission[]; totalSecondaryVpAdded: number } {
  const updated = secondaries.map((s) => {
    if (s.id === secondaryId && !s.isDiscarded) {
      const newVp = Math.min(s.vpAvailable, s.currentVp + vpToAdd);
      return {
        ...s,
        currentVp: newVp,
        isCompleted: newVp >= s.vpAvailable,
      };
    }
    return s;
  });

  return {
    secondaries: updated,
    totalSecondaryVpAdded: vpToAdd,
  };
}

// Discard Secondary for 1 CP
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
