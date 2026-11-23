// Tabletop Command - StarCraft Tabletop Miniatures Game (TMG) Rules Engine

import { StarCraftGameState, StarCraftUnit, StarCraftFaction, TacticalCard, ObjectiveMarker, PlayerIndex } from './types';
import { SAMPLE_STARCRAFT_TACTICAL_CARDS } from './constants';

export interface ArmyValidationResult {
  valid: boolean;
  errors: string[];
  totalMinerals: number;
  totalSupply: number;
}

/**
 * Strict StarCraft: TMG Army Composition Rules Validator.
 * Enforces: at least 1 squad, Mineral Cap limit, single faction, and max 1 copy of each Unique (Hero).
 */
export function validateStarCraftArmy(
  units: StarCraftUnit[],
  faction: StarCraftFaction,
  mineralCap: number
): ArmyValidationResult {
  const errors: string[] = [];
  const totalMinerals = units.reduce((acc, u) => acc + u.mineralCost, 0);
  const totalSupply = units.reduce((acc, u) => acc + u.supplyCost, 0);

  if (units.length === 0) {
    errors.push('Army must include at least 1 squad before deploying.');
  }
  if (totalMinerals > mineralCap) {
    errors.push(
      `Army exceeds the ${mineralCap} Mineral cap by ${totalMinerals - mineralCap} M (${totalMinerals}/${mineralCap} M). Remove units or upgrades.`
    );
  }

  const wrongFaction = units.filter((u) => u.faction !== faction);
  if (wrongFaction.length > 0) {
    errors.push(
      `Mixed-faction units are illegal in StarCraft: TMG (${wrongFaction.map((u) => u.name).join(', ')} do not belong to ${faction}).`
    );
  }

  // Unique Hero enforcement (max 1 of each named Hero per army)
  const heroCounts = new Map<string, number>();
  for (const u of units) {
    if (u.name.toLowerCase().includes('(hero)')) {
      heroCounts.set(u.name, (heroCounts.get(u.name) || 0) + 1);
    }
  }
  for (const [heroName, count] of Array.from(heroCounts.entries())) {
    if (count > 1) {
      errors.push(`Unique Hero limit violated: You may only field 1x ${heroName} per army.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    totalMinerals,
    totalSupply,
  };
}

export const DEFAULT_OBJECTIVES: ObjectiveMarker[] = [
  { id: 'obj_1', name: 'Alpha Mineral Field', label: 'Minerals Alpha', x: 25, y: 35, controlledBy: 0, p1SupplyWithin3: 0, p2SupplyWithin3: 0, vpValue: 3 },
  { id: 'obj_2', name: 'Bravo Mineral Field', label: 'Minerals Bravo', x: 75, y: 65, controlledBy: 0, p1SupplyWithin3: 0, p2SupplyWithin3: 0, vpValue: 3 },
  { id: 'obj_3', name: 'Xel\'Naga Watchtower', label: 'Central Watchtower', x: 50, y: 50, controlledBy: 0, p1SupplyWithin3: 0, p2SupplyWithin3: 0, vpValue: 4 },
  { id: 'obj_4', name: 'Vespene Geyser Node', label: 'Geyser Sub-station', x: 80, y: 25, controlledBy: 0, p1SupplyWithin3: 0, p2SupplyWithin3: 0, vpValue: 3 },
];

export function createInitialStarCraftState(
  p1Units: StarCraftUnit[] = [],
  p2Units: StarCraftUnit[] = [],
  mineralCap: number = 1000,
  setupCompleted: boolean = false
): StarCraftGameState {
  return {
    activeRound: 1,
    mineralCap,
    p1Minerals: mineralCap,
    p2Minerals: mineralCap,
    p1Vespene: 3, // Initial tactical gas pool
    p2Vespene: 3,
    p1Units: p1Units.map((u) => ({ ...u })),
    p2Units: p2Units.map((u) => ({ ...u })),
    firstPlayerToken: 1,
    activeActivationPlayer: 1,
    passedPlayers: [],
    p1Hand: [SAMPLE_STARCRAFT_TACTICAL_CARDS[0], SAMPLE_STARCRAFT_TACTICAL_CARDS[1], SAMPLE_STARCRAFT_TACTICAL_CARDS[2]],
    p2Hand: [SAMPLE_STARCRAFT_TACTICAL_CARDS[3], SAMPLE_STARCRAFT_TACTICAL_CARDS[4], SAMPLE_STARCRAFT_TACTICAL_CARDS[5]],
    playedCardsLog: [],
    objectives: DEFAULT_OBJECTIVES.map((o) => ({ ...o })),
    p1Vp: 0,
    p2Vp: 0,
    p1MatchPoints: 0,
    p2MatchPoints: 0,
    setupCompleted,
    currentGuidedStep: setupCompleted ? 'select_unit' : 'army_setup',
    actionsTakenCount: 0,
    activeBoardEffects: [],
  };
}

// Recalculate dynamic supply for a unit based on remaining models
export function calculateDynamicUnitSupply(unit: StarCraftUnit): number {
  if (unit.modelCount <= 0) return 0;
  if (unit.modelCount < Math.ceil(unit.initialModelCount / 2)) {
    return Math.max(1, Math.ceil(unit.supplyCost / 2));
  }
  return unit.supplyCost;
}

// Calculate active board supply for a player
export function calculateTotalActiveSupply(units: StarCraftUnit[]): number {
  return units.reduce((acc, u) => acc + calculateDynamicUnitSupply(u), 0);
}

// Apply damage and recalculate dynamic supply
export function applyDamageToStarCraftUnit(
  unit: StarCraftUnit,
  damage: number
): { unit: StarCraftUnit; modelsLost: number; isDestroyed: boolean } {
  const updated = { ...unit };
  let rem = damage;
  let modelsLost = 0;

  // Absorb shields first if unit possesses shields (e.g. Protoss)
  if (updated.currentShieldsOnActiveModel && updated.currentShieldsOnActiveModel > 0) {
    if (updated.currentShieldsOnActiveModel >= rem) {
      updated.currentShieldsOnActiveModel -= rem;
      rem = 0;
    } else {
      rem -= updated.currentShieldsOnActiveModel;
      updated.currentShieldsOnActiveModel = 0;
    }
  }

  while (rem > 0 && updated.modelCount > 0) {
    if (updated.currentHealthOnActiveModel <= rem) {
      rem -= updated.currentHealthOnActiveModel;
      updated.modelCount -= 1;
      modelsLost += 1;
      updated.currentHealthOnActiveModel = updated.healthPerModel;
      if (updated.shieldsPerModel) {
        updated.currentShieldsOnActiveModel = updated.shieldsPerModel;
      }
    } else {
      updated.currentHealthOnActiveModel -= rem;
      rem = 0;
    }
  }

  const isDestroyed = updated.modelCount <= 0;
  if (isDestroyed) {
    updated.modelCount = 0;
    updated.currentSupply = 0;
  } else {
    updated.currentSupply = calculateDynamicUnitSupply(updated);
  }

  return { unit: updated, modelsLost, isDestroyed };
}

// Heal HP (or restore a model if at 0 models or full HP on active model)
export function healStarCraftUnit(
  unit: StarCraftUnit,
  healAmount: number = 1
): StarCraftUnit {
  const updated = { ...unit };
  if (updated.modelCount <= 0) {
    updated.modelCount = 1;
    updated.currentHealthOnActiveModel = Math.min(updated.healthPerModel, healAmount);
  } else if (updated.currentHealthOnActiveModel < updated.healthPerModel) {
    updated.currentHealthOnActiveModel = Math.min(
      updated.healthPerModel,
      updated.currentHealthOnActiveModel + healAmount
    );
  } else if (
    updated.shieldsPerModel &&
    (updated.currentShieldsOnActiveModel ?? 0) < updated.shieldsPerModel
  ) {
    updated.currentShieldsOnActiveModel = Math.min(
      updated.shieldsPerModel,
      (updated.currentShieldsOnActiveModel ?? 0) + healAmount
    );
  }
  updated.currentSupply = calculateDynamicUnitSupply(updated);
  return updated;
}

// Restore 1 full model (up to initialModelCount)
export function restoreStarCraftModel(unit: StarCraftUnit): StarCraftUnit {
  const updated = { ...unit };
  if (updated.modelCount < updated.initialModelCount) {
    updated.modelCount += 1;
    if (updated.modelCount === 1) {
      updated.currentHealthOnActiveModel = updated.healthPerModel;
      if (updated.shieldsPerModel) {
        updated.currentShieldsOnActiveModel = updated.shieldsPerModel;
      }
    }
  }
  updated.currentSupply = calculateDynamicUnitSupply(updated);
  return updated;
}

// Activate a unit in alternating activations (with strict rules validation)
export function activateStarCraftUnit(
  state: StarCraftGameState,
  unitId: string,
  player: PlayerIndex
): { newState: StarCraftGameState; message: string } {
  if (state.matchCompleted) {
    return { newState: state, message: 'Match is already completed.' };
  }
  if (state.passedPlayers.includes(player)) {
    return { newState: state, message: `Player ${player} has already passed this round.` };
  }

  const next = {
    ...state,
    p1Units: state.p1Units.map((u) => ({ ...u })),
    p2Units: state.p2Units.map((u) => ({ ...u })),
  };
  const units = player === 1 ? next.p1Units : next.p2Units;
  const unit = units.find((u) => u.id === unitId);

  if (!unit) {
    return { newState: state, message: 'Unit not found.' };
  }
  if (unit.modelCount <= 0) {
    return { newState: state, message: `${unit.name} is destroyed and cannot activate.` };
  }
  if (unit.isActivatedThisRound) {
    return { newState: state, message: `${unit.name} has already activated this round.` };
  }

  unit.isActivatedThisRound = true;
  next.surgeUsedThisActivation = false;

  // Determine next active player
  const opponent: PlayerIndex = player === 1 ? 2 : 1;
  const opponentPassed = next.passedPlayers.includes(opponent);

  let nextPlayer = opponent;
  if (opponentPassed) {
    // If opponent has passed, current player continues activating unless also passed
    nextPlayer = player;
  }

  next.activeActivationPlayer = nextPlayer;

  return {
    newState: next,
    message: `${unit.name} activated by Player ${player}. Next turn to Player ${nextPlayer}.`,
  };
}

// Strategic Passing
export function declareStrategicPass(
  state: StarCraftGameState,
  player: PlayerIndex
): { newState: StarCraftGameState; roundEnded: boolean; message: string } {
  const next = { ...state };
  if (!next.passedPlayers.includes(player)) {
    next.passedPlayers.push(player);
  }

  // First player to pass gets the First Player Token for next round
  if (next.passedPlayers.length === 1) {
    next.firstPlayerToken = player;
  }

  // Check if both players have passed -> round ends
  if (next.passedPlayers.length >= 2) {
    // Trigger Round End / Harvest Phase
    return resolveStarCraftRoundEnd(next);
  }

  const opponent: PlayerIndex = player === 1 ? 2 : 1;
  next.activeActivationPlayer = opponent;

  return {
    newState: next,
    roundEnded: false,
    message: `Player ${player} declared a Strategic Pass. First Player Token for next round awarded to Player ${next.firstPlayerToken}.`,
  };
}

// End of Round & Harvest Step
export function resolveStarCraftRoundEnd(
  state: StarCraftGameState
): { newState: StarCraftGameState; roundEnded: boolean; message: string } {
  const next = { ...state };

  // 1. Calculate Objectives Control & Score VP
  let roundP1Vp = 0;
  let roundP2Vp = 0;

  next.objectives = next.objectives.map((obj) => {
    let controller: 0 | 1 | 2 = 0;
    if (obj.p1SupplyWithin3 > obj.p2SupplyWithin3) {
      controller = 1;
      roundP1Vp += obj.vpValue;
    } else if (obj.p2SupplyWithin3 > obj.p1SupplyWithin3) {
      controller = 2;
      roundP2Vp += obj.vpValue;
    }
    return { ...obj, controlledBy: controller };
  });

  next.p1Vp += roundP1Vp;
  next.p2Vp += roundP2Vp;

  // 2. Harvest Gas (+1 per controlled objective + 1 base)
  const p1ControlledCount = next.objectives.filter((o) => o.controlledBy === 1).length;
  const p2ControlledCount = next.objectives.filter((o) => o.controlledBy === 2).length;
  next.p1Vespene += 1 + p1ControlledCount;
  next.p2Vespene += 1 + p2ControlledCount;

  // 3. Reset activations & apply Start-of-Round Passives (Protoss Shield Recharge + Zerg Rapid Regen)
  let shieldsRecharged = 0;
  let hpRegenerated = 0;
  const refreshUnitForNextRound = (u: StarCraftUnit): StarCraftUnit => {
    const copy = { ...u, isActivatedThisRound: false };
    if (copy.modelCount > 0) {
      // Protoss Plasma Shields recharge +1 at start of round
      if (
        copy.shieldsPerModel &&
        copy.currentShieldsOnActiveModel !== undefined &&
        copy.currentShieldsOnActiveModel < copy.shieldsPerModel
      ) {
        copy.currentShieldsOnActiveModel = Math.min(
          copy.shieldsPerModel,
          copy.currentShieldsOnActiveModel + 1
        );
        shieldsRecharged += 1;
      }
      // Zerg Rapid Regeneration regains +1 Health at start of round
      const hasRegen = copy.abilities.some((a) =>
        a.name.toLowerCase().includes('regeneration')
      );
      if (hasRegen && copy.currentHealthOnActiveModel < copy.healthPerModel) {
        copy.currentHealthOnActiveModel = Math.min(
          copy.healthPerModel,
          copy.currentHealthOnActiveModel + 1
        );
        hpRegenerated += 1;
      }
    }
    return copy;
  };

  next.p1Units = next.p1Units.map(refreshUnitForNextRound);
  next.p2Units = next.p2Units.map(refreshUnitForNextRound);
  next.passedPlayers = [];
  next.surgeUsedThisActivation = false;

  const passiveNotes: string[] = [];
  if (shieldsRecharged > 0) passiveNotes.push(`Recharged +1 Plasma Shield on ${shieldsRecharged} squad(s)`);
  if (hpRegenerated > 0) passiveNotes.push(`Regenerated +1 HP on ${hpRegenerated} Zerg squad(s)`);
  const passiveSummary = passiveNotes.length > 0 ? ` (${passiveNotes.join('; ')}).` : '';

  // 3b. Tick down & expire persistent board tokens / multi-turn effects
  const expiredNames: string[] = [];
  if (next.activeBoardEffects && next.activeBoardEffects.length > 0) {
    next.activeBoardEffects = next.activeBoardEffects
      .map((eff) => {
        if (eff.durationRounds === -1) return eff; // Permanent until destroyed
        const remaining = eff.roundsRemaining - 1;
        if (remaining <= 0) {
          expiredNames.push(`${eff.name} (${eff.sourceUnitName})`);
          return null;
        }
        return { ...eff, roundsRemaining: remaining };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);
  }
  const expiredNotice =
    expiredNames.length > 0
      ? ` Remove expired tokens from table: ${expiredNames.join(', ')}.`
      : '';

  // 4. Update Match Points (StarCraft VP differential rule)
  // Differentials: 0-3 VP diff = 2-1 MP; 4+ VP diff = 3-0 MP
  const vpDiff = Math.abs(next.p1Vp - next.p2Vp);
  if (next.p1Vp > next.p2Vp) {
    next.p1MatchPoints = vpDiff >= 4 ? 3 : 2;
    next.p2MatchPoints = vpDiff >= 4 ? 0 : 1;
  } else if (next.p2Vp > next.p1Vp) {
    next.p2MatchPoints = vpDiff >= 4 ? 3 : 2;
    next.p1MatchPoints = vpDiff >= 4 ? 0 : 1;
  } else {
    next.p1MatchPoints = 1;
    next.p2MatchPoints = 1;
  }

  // 5. Check if final round completed
  const maxRounds = next.mapConfig?.maxRounds || next.maxRounds || 5;
  if (next.activeRound >= maxRounds) {
    next.matchCompleted = true;
    const msg = `Final Round ${next.activeRound} complete! Objectives scored: P1 +${roundP1Vp} VP, P2 +${roundP2Vp} VP. Match Finished!`;
    return { newState: next, roundEnded: true, message: msg };
  }

  // 6. Advance to next round
  next.activeRound += 1;
  next.activeActivationPlayer = next.firstPlayerToken;

  const msg = `Round ${next.activeRound - 1} ended. Objectives scored: P1 +${roundP1Vp} VP, P2 +${roundP2Vp} VP. Round ${next.activeRound} begins with Player ${next.firstPlayerToken}!${passiveSummary}${expiredNotice}`;
  return { newState: next, roundEnded: true, message: msg };
}

// Play Tactical Card (Vespene deduction & reveal)
export function playTacticalCard(
  state: StarCraftGameState,
  cardId: string,
  player: PlayerIndex
): { newState: StarCraftGameState; success: boolean; message: string } {
  const next = { ...state };
  const hand = player === 1 ? next.p1Hand : next.p2Hand;
  const cardIndex = hand.findIndex((c) => c.id === cardId);

  if (cardIndex === -1) {
    return { newState: state, success: false, message: 'Card not in hand.' };
  }

  const card = hand[cardIndex];
  const gasAvailable = player === 1 ? next.p1Vespene : next.p2Vespene;

  if (gasAvailable < card.vespeneCost) {
    return {
      newState: state,
      success: false,
      message: `Insufficient Vespene Gas. Required: ${card.vespeneCost}, Available: ${gasAvailable}.`,
    };
  }

  // Deduct gas
  if (player === 1) next.p1Vespene -= card.vespeneCost;
  else next.p2Vespene -= card.vespeneCost;

  // Reveal & move to played log
  const playedCard: TacticalCard = { ...card, isRevealed: true };
  hand.splice(cardIndex, 1);
  next.playedCardsLog.push({ card: playedCard, player, round: next.activeRound });

  return {
    newState: next,
    success: true,
    message: `Player ${player} played ${card.name} (${card.vespeneCost} Vespene Gas).`,
  };
}
