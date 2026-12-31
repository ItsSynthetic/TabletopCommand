'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  StarCraftGameState,
  StarCraftUnit,
  PlayerIndex,
  TacticalCard,
  ObjectiveMarker,
  GuidedWorkflowStep,
  ActiveBoardEffect,
} from '@/lib/types';
import { STARCRAFT_COMBAT_TAGS } from '@/lib/constants';
import {
  activateStarCraftUnit,
  declareStrategicPass,
  resolveStarCraftRoundEnd,
  applyDamageToStarCraftUnit,
  healStarCraftUnit,
  restoreStarCraftModel,
  playTacticalCard,
  calculateTotalActiveSupply,
} from '@/lib/starcraftEngine';
import { calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import { StarCraftPreGameSetup } from './StarCraftPreGameSetup';
import { BattleReportCard } from './BattleReportCard';
import {
  StarCraftActionResolver,
  PendingActionType,
  AbilityResolutionPayload,
} from './StarCraftActionResolver';
import {
  Radio,
  Flame,
  Zap,
  Target,
  Shield,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Flag,
  CheckCircle2,
  Info,
  RotateCcw,
  Undo2,
  Swords,
  Footprints,
  Trophy,
  Clock,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

interface StarCraftGuidedModeProps {
  state: StarCraftGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  isHostDevice?: boolean;
  activeViewerPlayer?: PlayerIndex;
  lockedSeat?: PlayerIndex | null;
  onOpenMapGuide?: () => void;
  onUpdateState: (newState: StarCraftGameState, logMessage?: string) => void;
  onRequestEndMatch?: () => void;
  onSelectUnitForContext?: (unitName: string) => void;
}

export function StarCraftGuidedMode({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  isHostDevice = true,
  activeViewerPlayer = 1,
  lockedSeat = null,
  onOpenMapGuide,
  onUpdateState,
  onRequestEndMatch,
  onSelectUnitForContext,
}: StarCraftGuidedModeProps) {
  const [bonusP1Vp, setBonusP1Vp] = useState(0);
  const [bonusP2Vp, setBonusP2Vp] = useState(0);
  const [seatLockNotice, setSeatLockNotice] = useState<string | null>(null);
  // If setup is not completed, display the Pre-Game Setup Wizard first!
  if (!state.setupCompleted) {
    return (
      <StarCraftPreGameSetup
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onCompleteSetup={(updatedState, p1Roster, p2Roster, newP1Faction, newP2Faction, firstPlayer) => {
          onUpdateState(
            updatedState,
            `Pre-game setup completed! ${p1Name} (${newP1Faction}) vs ${p2Name} (${newP2Faction}). Priority won by Player ${firstPlayer}.`
          );
        }}
      />
    );
  }

  // If match is completed, show the Shareable Post-Game Battle Report Card!
  if (state.matchCompleted) {
    return (
      <BattleReportCard
        state={state}
        p1Name={p1Name}
        p2Name={p2Name}
        p1Faction={p1Faction}
        p2Faction={p2Faction}
        onReopen={
          !lockedSeat
            ? () => onUpdateState({ ...state, matchCompleted: false }, 'Reopened match.')
            : undefined
        }
      />
    );
  }

  // Active step in guided loop: 'select_unit' | 'action_1' | 'action_2' | 'casualty_resolution' | 'pass_or_continue' | 'round_scoring'
  const currentStep = state.currentGuidedStep || 'select_unit';
  const activePlayer = state.activeActivationPlayer;
  const activePlayerName = activePlayer === 1 ? p1Name : p2Name;
  const opponentPlayer: PlayerIndex = activePlayer === 1 ? 2 : 1;
  const opponentPlayerName = activePlayer === 1 ? p2Name : p1Name;

  const activeUnits = activePlayer === 1 ? state.p1Units : state.p2Units;
  const opponentUnits = activePlayer === 1 ? state.p2Units : state.p1Units;

  // Selected unit currently activating
  const selectedUnit = activeUnits.find((u) => u.id === state.activeUnitId);

  const [showPrivateCards, setShowPrivateCards] = useState(false);
  const [declaredAction1, setDeclaredAction1] = useState<string>('');
  const [declaredAction2, setDeclaredAction2] = useState<string>('');
  const [pendingAction, setPendingAction] = useState<PendingActionType | null>(null);
  const [triggeringEffectId, setTriggeringEffectId] = useState<string | null>(null);
  const [cardErrorNotice, setCardErrorNotice] = useState<string>('');
  const [undoStack, setUndoStack] = useState<StarCraftGameState[]>([]);
  const [lastSyncNotice, setLastSyncNotice] = useState<{
    autoApplied: string;
    onBoard?: string;
  } | null>(null);

  const p1TotalSupply = calculateTotalActiveSupply(state.p1Units);
  const p2TotalSupply = calculateTotalActiveSupply(state.p2Units);

  // Immutable state commit with Undo history & Tabletop Sync Notice
  const commitState = (
    next: StarCraftGameState,
    logMsg?: string,
    autoApplied?: string,
    onBoard?: string
  ) => {
    const snapshot: StarCraftGameState = JSON.parse(JSON.stringify(state));
    setUndoStack((prev) => [snapshot, ...prev].slice(0, 25));
    if (autoApplied) {
      setLastSyncNotice({ autoApplied, onBoard });
    }
    onUpdateState(next, logMsg);
  };

  // 1-Click Undo Last Action
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [previousState, ...rest] = undoStack;
    setUndoStack(rest);
    setPendingAction(null);
    setLastSyncNotice({
      autoApplied: 'Reverted last action in the app.',
      onBoard: 'Restore any physical models or tokens on the table if needed.',
    });
    onUpdateState(previousState, 'Undid last action.');
  };

  // Cancel squad selection if clicked by mistake before Action 1
  const handleCancelUnitSelection = () => {
    setPendingAction(null);
    const next: StarCraftGameState = {
      ...state,
      activeUnitId: undefined,
      currentGuidedStep: 'select_unit',
      actionsTakenCount: 0,
    };
    commitState(next, 'Cancelled squad selection.');
  };

  // Check if all units have been activated
  const allActiveUnitsDone = activeUnits.every((u) => u.isActivatedThisRound || u.modelCount <= 0);
  const allOpponentUnitsDone = opponentUnits.every((u) => u.isActivatedThisRound || u.modelCount <= 0);
  const roundReadyToScore = (allActiveUnitsDone && allOpponentUnitsDone) || state.passedPlayers.length >= 2;

  // STEP 1: Select Squad to Activate
  const handleSelectSquad = (unit: StarCraftUnit) => {
    setPendingAction(null);
    const next: StarCraftGameState = {
      ...state,
      activeUnitId: unit.id,
      currentGuidedStep: 'action_1',
      actionsTakenCount: 0,
    };
    commitState(
      next,
      `${activePlayerName} selected ${unit.name} to activate.`,
      `Selected ${unit.name} for activation.`,
      `Locate ${unit.name} on the table and prepare Action 1.`
    );
  };

  // Resolve an Attack action (applies exact calculated damage to target squad & advances step)
  const handleResolveAttackAction = (
    targetUnit: StarCraftUnit | null,
    totalDamage: number,
    summary: string,
    stepNumber: 1 | 2
  ) => {
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
    };

    let boardInstruction = 'No miniatures need to be removed (0 damage).';
    let autoSummary = `${selectedUnit?.name} attacked (0 damage).`;

    if (targetUnit && totalDamage > 0) {
      const targetList = opponentPlayer === 1 ? next.p1Units : next.p2Units;
      const idx = targetList.findIndex((u) => u.id === targetUnit.id);
      if (idx !== -1) {
        const res = applyDamageToStarCraftUnit(targetList[idx], totalDamage);
        targetList[idx] = res.unit;
        autoSummary = `Deducted ${totalDamage} dmg from ${targetUnit.name} (${res.unit.modelCount}/${targetUnit.initialModelCount} models left, Supply ${res.unit.currentSupply}).`;
        boardInstruction = res.isDestroyed
          ? `REMOVE ALL remaining ${targetUnit.modelCount} model(s) of ${targetUnit.name} from the tabletop!`
          : res.modelsLost > 0
          ? `REMOVE ${res.modelsLost} model(s) of ${targetUnit.name} from the tabletop.`
          : `Keep all models on table — ${targetUnit.name} now has ${res.unit.currentHealthOnActiveModel}/${targetUnit.healthPerModel} HP on active model.`;
      }
    }

    setPendingAction(null);
    if (stepNumber === 1) {
      setDeclaredAction1(summary);
      next.currentGuidedStep = 'action_2';
      next.actionsTakenCount = 1;
      commitState(next, `${selectedUnit?.name} Action 1: ${summary}`, autoSummary, boardInstruction);
    } else {
      setDeclaredAction2(summary);
      next.currentGuidedStep = 'casualty_resolution';
      next.actionsTakenCount = 2;
      commitState(next, `${selectedUnit?.name} Action 2: ${summary}`, autoSummary, boardInstruction);
    }
  };

  // Resolve a Move / Surge / Ability action (including AoE hit damage & persistent board tokens!)
  const handleResolveNonAttackAction = (
    summary: string,
    stepNumber: 1 | 2,
    gasSpent: number = 0,
    payload?: AbilityResolutionPayload
  ) => {
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
      activeBoardEffects: [...(state.activeBoardEffects || [])],
    };

    if (gasSpent > 0) {
      if (activePlayer === 1) next.p1Vespene = Math.max(0, next.p1Vespene - gasSpent);
      else next.p2Vespene = Math.max(0, next.p2Vespene - gasSpent);
    }

    if (summary.startsWith('Triggered Surge:')) {
      next.surgeUsedThisActivation = true;
    }

    const autoNotes: string[] = [];
    const boardNotes: string[] = [];

    if (gasSpent > 0) {
      autoNotes.push(`Deducted ${gasSpent} Vespene Gas`);
    }

    // Apply validated AoE / template / direct ability damage to hit opponent squads
    if (payload?.damageHits && payload.damageHits.length > 0) {
      const targetList = opponentPlayer === 1 ? next.p1Units : next.p2Units;
      for (const hit of payload.damageHits) {
        const idx = targetList.findIndex((u) => u.id === hit.unitId);
        if (idx === -1) continue;
        if (hit.stripShields) {
          targetList[idx] = { ...targetList[idx], currentShieldsOnActiveModel: 0 };
          autoNotes.push(`Stripped all Shields from ${hit.unitName}`);
        } else if (hit.damage > 0) {
          const res = applyDamageToStarCraftUnit(targetList[idx], hit.damage);
          targetList[idx] = res.unit;
          autoNotes.push(
            `Applied ${hit.damage} dmg to ${hit.unitName} (${res.unit.modelCount}/${res.unit.initialModelCount} models left)`
          );
          if (res.isDestroyed) {
            boardNotes.push(`REMOVE ALL remaining models of ${hit.unitName} from the table!`);
          } else if (res.modelsLost > 0) {
            boardNotes.push(`REMOVE ${res.modelsLost} model(s) of ${hit.unitName} from the table.`);
          }
        }
      }
    }

    // Track any persistent / multi-turn board token or hazard
    if (payload?.newBoardEffect) {
      const newEffect: ActiveBoardEffect = {
        ...payload.newBoardEffect,
        id: `eff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ownerPlayer: activePlayer,
        placedOnRound: state.activeRound,
      };
      next.activeBoardEffects!.push(newEffect);
      autoNotes.push(`Tracking "${newEffect.name}" token on board`);
      boardNotes.push(
        `Place the ${newEffect.name} token on the tabletop (${
          newEffect.durationRounds === -1
            ? 'stays until destroyed'
            : `leave on table for ${newEffect.durationRounds} round(s)`
        }).`
      );
    }

    const autoSummary =
      autoNotes.length > 0 ? autoNotes.join(' • ') + '.' : `Logged "${summary}".`;
    const boardNote =
      boardNotes.length > 0
        ? boardNotes.join(' ')
        : `Ensure ${selectedUnit?.name}'s movement/ability is reflected on the tabletop.`;

    setPendingAction(null);
    if (stepNumber === 1) {
      setDeclaredAction1(summary);
      next.currentGuidedStep = 'action_2';
      next.actionsTakenCount = 1;
      commitState(next, `${selectedUnit?.name} Action 1: ${summary}`, autoSummary, boardNote);
    } else {
      setDeclaredAction2(summary);
      next.currentGuidedStep = 'casualty_resolution';
      next.actionsTakenCount = 2;
      commitState(next, `${selectedUnit?.name} Action 2: ${summary}`, autoSummary, boardNote);
    }
  };

  // Trigger damage from an active persistent hazard token (e.g. enemy walks into Flame Wall / Psionic Storm / Plague)
  const handleTriggerBoardEffectDamage = (
    effect: ActiveBoardEffect,
    targetUnit: StarCraftUnit,
    isP1Target: boolean
  ) => {
    const base = effect.triggerDamage || 2;
    const bonus =
      effect.bonusVsTag && targetUnit.tags.includes(effect.bonusVsTag.tag)
        ? effect.bonusVsTag.bonusDamage
        : 0;
    const totalDmg = base + bonus;

    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
    };
    const list = isP1Target ? next.p1Units : next.p2Units;
    const idx = list.findIndex((u) => u.id === targetUnit.id);
    if (idx === -1) return;

    const res = applyDamageToStarCraftUnit(list[idx], totalDmg);
    list[idx] = res.unit;
    setTriggeringEffectId(null);

    const boardNote = res.isDestroyed
      ? `REMOVE ALL remaining models of ${targetUnit.name} from the table!`
      : res.modelsLost > 0
      ? `REMOVE ${res.modelsLost} model(s) of ${targetUnit.name} from the table.`
      : `${targetUnit.name} drops to ${res.unit.currentHealthOnActiveModel}/${targetUnit.healthPerModel} HP on active model.`;

    commitState(
      next,
      `${effect.name} hazard triggered on ${targetUnit.name} for ${totalDmg} damage${
        bonus > 0 ? ` (+${bonus} vs [${effect.bonusVsTag!.tag}])` : ''
      }.`,
      `Applied ${totalDmg} ${effect.name} hazard damage to ${targetUnit.name}.`,
      boardNote
    );
  };

  // Manually remove a board token (e.g. Force Field shattered by Corrosive Bile or Creep Tumor destroyed)
  const handleRemoveBoardEffect = (effect: ActiveBoardEffect) => {
    const next: StarCraftGameState = {
      ...state,
      activeBoardEffects: (state.activeBoardEffects || []).filter((e) => e.id !== effect.id),
    };
    setTriggeringEffectId(null);
    commitState(
      next,
      `Removed board token: ${effect.name} (${effect.sourceUnitName}).`,
      `Cleared "${effect.name}" from Active Board Effects.`,
      `Remove the ${effect.name} token from the tabletop.`
    );
  };

  // STEP 2 & 3: Direct skip/end action
  const handleDeclareAction = (actionName: string, stepNumber: 1 | 2) => {
    setPendingAction(null);
    const next: StarCraftGameState = { ...state };
    if (stepNumber === 1) {
      setDeclaredAction1(actionName);
      next.currentGuidedStep = 'action_2';
      next.actionsTakenCount = 1;
      commitState(next, `${selectedUnit?.name} performed Action 1: ${actionName}`);
    } else {
      setDeclaredAction2(actionName);
      next.currentGuidedStep = 'casualty_resolution';
      next.actionsTakenCount = 2;
      commitState(next, `${selectedUnit?.name} performed Action 2: ${actionName}`);
    }
  };

  // Anti-cheat guard helper for 2-device PvP mode
  const canManuallyEditUnit = (isP1Unit: boolean): boolean => {
    if (!lockedSeat) return true;
    const isOwnUnit = (lockedSeat === 1 && isP1Unit) || (lockedSeat === 2 && !isP1Unit);
    if (!isOwnUnit) {
      setSeatLockNotice(
        `Anti-cheat lock: Only ${isP1Unit ? p1Name : p2Name} can manually edit their own model counts and HP.`
      );
      setTimeout(() => setSeatLockNotice(null), 4000);
      return false;
    }
    return true;
  };

  // STEP 4: Resolve Extra Casualties, Heal HP, or Restore Models
  const handleDamageUnit = (unit: StarCraftUnit, isP1Unit: boolean, damage: number) => {
    if (!canManuallyEditUnit(isP1Unit)) return;
    const { unit: updatedUnit, modelsLost, isDestroyed } = applyDamageToStarCraftUnit(unit, damage);
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
    };
    const list = isP1Unit ? next.p1Units : next.p2Units;
    const idx = list.findIndex((u) => u.id === unit.id);
    if (idx !== -1) {
      list[idx] = updatedUnit;
      let log = `${unit.name} suffered ${damage} damage. Surviving Supply: ${updatedUnit.currentSupply}.`;
      if (modelsLost > 0) log += ` Lost ${modelsLost} model(s).`;
      if (isDestroyed) log += ` Unit eliminated!`;
      commitState(
        next,
        log,
        `Deducted ${damage} dmg from ${unit.name} (Supply now ${updatedUnit.currentSupply}).`,
        isDestroyed
          ? `Remove all remaining models of ${unit.name} from the table.`
          : modelsLost > 0
          ? `Remove ${modelsLost} model(s) of ${unit.name} from the table.`
          : `Mark ${updatedUnit.currentHealthOnActiveModel}/${unit.healthPerModel} HP remaining on ${unit.name}.`
      );
    }
  };

  const handleHealUnit = (unit: StarCraftUnit, isP1Unit: boolean) => {
    if (!canManuallyEditUnit(isP1Unit)) return;
    const updatedUnit = healStarCraftUnit(unit, 1);
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
    };
    const list = isP1Unit ? next.p1Units : next.p2Units;
    const idx = list.findIndex((u) => u.id === unit.id);
    if (idx !== -1) {
      list[idx] = updatedUnit;
      commitState(
        next,
        `Restored +1 HP/Shield on ${unit.name}.`,
        `Restored +1 HP/Shield on ${unit.name} (${updatedUnit.modelCount} models, Supply ${updatedUnit.currentSupply}).`
      );
    }
  };

  const handleRestoreModel = (unit: StarCraftUnit, isP1Unit: boolean) => {
    if (!canManuallyEditUnit(isP1Unit)) return;
    const updatedUnit = restoreStarCraftModel(unit);
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
    };
    const list = isP1Unit ? next.p1Units : next.p2Units;
    const idx = list.findIndex((u) => u.id === unit.id);
    if (idx !== -1) {
      list[idx] = updatedUnit;
      commitState(
        next,
        `Restored +1 model to ${unit.name}.`,
        `Restored +1 model to ${unit.name} (${updatedUnit.modelCount}/${unit.initialModelCount} models, Supply ${updatedUnit.currentSupply}).`,
        `Place 1 ${unit.name} miniature back on the table if it was removed by mistake.`
      );
    }
  };

  // Complete unit activation and advance to Pass or Next Player
  const handleFinishActivation = () => {
    if (!selectedUnit) return;
    const next: StarCraftGameState = {
      ...state,
      p1Units: state.p1Units.map((u) => ({ ...u })),
      p2Units: state.p2Units.map((u) => ({ ...u })),
    };
    const units = activePlayer === 1 ? next.p1Units : next.p2Units;
    const u = units.find((x) => x.id === selectedUnit.id);
    if (u) u.isActivatedThisRound = true;

    next.activeUnitId = undefined;
    next.actionsTakenCount = 0;
    setDeclaredAction1('');
    setDeclaredAction2('');

    const nextAllP1Done = next.p1Units.every((x) => x.isActivatedThisRound || x.modelCount <= 0);
    const nextAllP2Done = next.p2Units.every((x) => x.isActivatedThisRound || x.modelCount <= 0);

    if ((nextAllP1Done && nextAllP2Done) || next.passedPlayers.length >= 2) {
      next.currentGuidedStep = 'round_scoring';
    } else {
      next.currentGuidedStep = 'pass_or_continue';
    }

    commitState(
      next,
      `${selectedUnit.name}'s activation completed.`,
      `Marked ${selectedUnit.name} as Activated for Round ${state.activeRound}.`,
      `Place an Activated token next to ${selectedUnit.name} on the table.`
    );
  };

  // Pass Turn to Opponent
  const handleContinueToOpponent = () => {
    const next = { ...state };
    const opponentHasPassed = next.passedPlayers.includes(opponentPlayer);

    if (opponentHasPassed) {
      next.activeActivationPlayer = activePlayer;
    } else {
      next.activeActivationPlayer = opponentPlayer;
    }

    next.currentGuidedStep = 'select_unit';
    const nextName = next.activeActivationPlayer === 1 ? p1Name : p2Name;
    commitState(
      next,
      `Turn handed over to ${nextName}.`,
      `Switched active turn to ${nextName}.`
    );
  };

  // Declare Strategic Pass
  const handleDeclarePass = () => {
    const res = declareStrategicPass(state, activePlayer);
    if (res.roundEnded) {
      commitState(
        res.newState,
        res.message,
        `Both players passed — scored objectives & harvested Vespene Gas automatically!`,
        `Ready all unit activation tokens for Round ${res.newState.activeRound}.`
      );
    } else {
      const next = { ...res.newState, currentGuidedStep: 'select_unit' as GuidedWorkflowStep };
      commitState(
        next,
        res.message,
        `${activePlayerName} passed. First Player Token assigned to ${next.firstPlayerToken === 1 ? p1Name : p2Name}.`,
        `Hand the physical First Player Token to ${next.firstPlayerToken === 1 ? p1Name : p2Name}.`
      );
    }
  };

  // Resolve Round End Scoring (includes optional Mission/Secondary Bonus VPs, Dual-Confirm in 2-Device PvP & explicit Victory Conditions)
  const handleScoreRound = (approvedBonusP1?: number, approvedBonusP2?: number) => {
    const effectiveBonusP1 = approvedBonusP1 !== undefined ? approvedBonusP1 : bonusP1Vp;
    const effectiveBonusP2 = approvedBonusP2 !== undefined ? approvedBonusP2 : bonusP2Vp;

    // In 2-Device PvP mode, require opponent confirmation before locking round VPs
    if (lockedSeat) {
      const existingProposal = state.roundScoreProposal;
      const opponentAlreadyProposed =
        existingProposal &&
        existingProposal.round === state.activeRound &&
        existingProposal.proposedBy !== lockedSeat;

      if (!opponentAlreadyProposed) {
        const pendingP1ObjVp = state.objectives
          .filter((o) => o.controlledBy === 1)
          .reduce((s, o) => s + o.vpValue, 0);
        const pendingP2ObjVp = state.objectives
          .filter((o) => o.controlledBy === 2)
          .reduce((s, o) => s + o.vpValue, 0);
        const proposerName = lockedSeat === 1 ? p1Name : p2Name;

        commitState(
          {
            ...state,
            roundScoreProposal: {
              round: state.activeRound,
              proposedBy: lockedSeat,
              proposedByName: proposerName,
              p1VpDelta: pendingP1ObjVp + effectiveBonusP1,
              p2VpDelta: pendingP2ObjVp + effectiveBonusP2,
              bonusP1Vp: effectiveBonusP1,
              bonusP2Vp: effectiveBonusP2,
            },
          },
          `${proposerName} proposed Round ${state.activeRound} VPs (${p1Name} +${pendingP1ObjVp + effectiveBonusP1}, ${p2Name} +${pendingP2ObjVp + effectiveBonusP2}). Waiting for opponent to agree.`,
          `Round ${state.activeRound} VP proposal sent to opponent.`,
          `Waiting for opponent to click Agree & Lock Round VPs.`
        );
        return;
      }
    }

    const res = resolveStarCraftRoundEnd(state);
    const p1AliveModels = res.newState.p1Units.reduce((s, u) => s + u.modelCount, 0);
    const p2AliveModels = res.newState.p2Units.reduce((s, u) => s + u.modelCount, 0);
    const maxR = state.mapConfig?.maxRounds || state.maxRounds || 5;
    const reachedFinalRound = state.activeRound >= maxR;
    const isWipeout = p1AliveModels === 0 || p2AliveModels === 0;
    const shouldEndMatch = res.newState.matchCompleted || reachedFinalRound || isWipeout;

    const finalP1Vp = res.newState.p1Vp + effectiveBonusP1;
    const finalP2Vp = res.newState.p2Vp + effectiveBonusP2;
    const mp = calculateStarCraftMatchPoints(finalP1Vp, finalP2Vp);

    const next: StarCraftGameState = {
      ...res.newState,
      p1Vp: finalP1Vp,
      p2Vp: finalP2Vp,
      p1MatchPoints: mp.p1Mp,
      p2MatchPoints: mp.p2Mp,
      matchCompleted: shouldEndMatch,
      roundScoreProposal: null,
      currentGuidedStep: 'select_unit' as GuidedWorkflowStep,
      activeUnitId: undefined,
      actionsTakenCount: 0,
    };

    const bonusNote =
      effectiveBonusP1 > 0 || effectiveBonusP2 > 0
        ? ` (Includes Mission Bonus VP: ${p1Name} +${effectiveBonusP1}, ${p2Name} +${effectiveBonusP2})`
        : '';

    setBonusP1Vp(0);
    setBonusP2Vp(0);

    commitState(
      next,
      `${res.message}${bonusNote}`,
      shouldEndMatch
        ? isWipeout
          ? `Battlefield Wipeout! Match concluded with final score ${p1Name} ${finalP1Vp} VP vs ${p2Name} ${finalP2Vp} VP.`
          : `Final Round ${state.activeRound} scored! Match complete (${p1Name} ${finalP1Vp} VP vs ${p2Name} ${finalP2Vp} VP).`
        : `${res.message}${bonusNote}`,
      shouldEndMatch
        ? 'Match complete! Final Victory Points and Tournament Match Points locked.'
        : `Clear all Activated tokens on the table and start Round ${next.activeRound}.`
    );
  };

  // Reset / Re-run Army Setup (uses 2-step End/Cancel Modal if provided)
  const handleResetToSetup = () => {
    if (onRequestEndMatch) {
      onRequestEndMatch();
      return;
    }
    const next = {
      ...state,
      setupCompleted: false,
    };
    onUpdateState(next, 'Reset match to Pre-Game Setup.');
  };

  // Modify Objective Presence (3" Radius) — strictly clamped to player's living board Supply (+2 per Massive unit)
  const handleModifyObjectiveSupply = (objId: string, player: PlayerIndex, delta: number) => {
    const p1MassiveBonus = state.p1Units.filter((u) => u.modelCount > 0 && u.tags.includes('Massive')).length * 2;
    const p2MassiveBonus = state.p2Units.filter((u) => u.modelCount > 0 && u.tags.includes('Massive')).length * 2;
    const maxP1Supply = p1TotalSupply + p1MassiveBonus;
    const maxP2Supply = p2TotalSupply + p2MassiveBonus;

    const next = { ...state };
    next.objectives = next.objectives.map((obj) => {
      if (obj.id === objId) {
        const p1Val =
          player === 1
            ? Math.min(maxP1Supply, Math.max(0, obj.p1SupplyWithin3 + delta))
            : obj.p1SupplyWithin3;
        const p2Val =
          player === 2
            ? Math.min(maxP2Supply, Math.max(0, obj.p2SupplyWithin3 + delta))
            : obj.p2SupplyWithin3;

        let controller: 0 | 1 | 2 = 0;
        if (p1Val > p2Val) controller = 1;
        else if (p2Val > p1Val) controller = 2;

        return {
          ...obj,
          p1SupplyWithin3: p1Val,
          p2SupplyWithin3: p2Val,
          controlledBy: controller,
        };
      }
      return obj;
    });
    onUpdateState(next);
  };

  // Play Tactical Card (Undo-able & inline notice instead of raw alert)
  const handlePlayCard = (cardId: string, player: PlayerIndex) => {
    setCardErrorNotice('');
    const res = playTacticalCard(state, cardId, player);
    if (res.success) {
      commitState(
        res.newState,
        res.message,
        res.message,
        `Reveal the played Tactical Card on the table and apply its effect.`
      );
    } else {
      setCardErrorNotice(res.message);
      setTimeout(() => setCardErrorNotice(''), 3500);
    }
  };

  const p1SurvivingUnits = state.p1Units.filter((u) => u.modelCount > 0).length;
  const p2SurvivingUnits = state.p2Units.filter((u) => u.modelCount > 0).length;
  const opponentReadyUnits = opponentUnits.filter(
    (u) => u.modelCount > 0 && !u.isActivatedThisRound
  ).length;
  const activeReadyUnits = activeUnits.filter(
    (u) => u.modelCount > 0 && !u.isActivatedThisRound
  ).length;

  const viewerHand = activeViewerPlayer === 1 ? state.p1Hand : state.p2Hand;
  const viewerGas = activeViewerPlayer === 1 ? state.p1Vespene : state.p2Vespene;

  return (
    <div className="space-y-4">
      {seatLockNotice && (
        <div className="p-3 rounded-sm bg-amber-950/60 border border-amber-500/50 text-xs text-amber-200 font-mono flex items-center space-x-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{seatLockNotice}</span>
        </div>
      )}
      {/* Top Command Console Header: Round & Priority Status */}
      <div className="sc-console rounded-md p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#183446]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-black uppercase tracking-widest text-[#38f288]">
                [KOPRULU HUD] ROUND {state.activeRound} / {state.mapConfig?.maxRounds || state.maxRounds || 5}
              </span>
              {state.mapConfig && (
                <>
                  <span className="text-slate-600">|</span>
                  <span className="text-[11px] font-mono text-cyan-300 uppercase">
                    {state.mapConfig.mapName} • {state.mineralCap}M
                  </span>
                </>
              )}
              <span className="text-slate-600">|</span>
              <span className="text-[11px] font-mono text-amber-300 uppercase">
                1st Player: {state.firstPlayerToken === 1 ? p1Name : p2Name}
              </span>
            </div>
            <h2 className="text-xl font-black text-white mt-1 flex flex-wrap items-center gap-2 tracking-tight">
              <span>ACTIVE TURN: {activePlayerName.toUpperCase()}</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-[#0e2a38] text-cyan-300 border border-cyan-500/40 uppercase">
                Alternating Activations
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 1-Click Undo Last Action */}
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#0f2230] hover:bg-[#163447] disabled:opacity-35 disabled:cursor-not-allowed text-amber-300 text-xs font-mono font-bold border border-amber-500/40 transition-colors"
              title="Undo the last action or accidental click"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>UNDO{undoStack.length > 0 ? ` (${undoStack.length})` : ''}</span>
            </button>

            <button
              onClick={handleResetToSetup}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#0c1b26] hover:bg-[#132939] text-slate-300 hover:text-white text-xs font-mono border border-[#1d3d52] transition-colors"
              title="Redefine armies, map, and setup"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>SETUP</span>
            </button>

            {roundReadyToScore ? (
              <button
                onClick={() => handleScoreRound()}
                className="flex items-center space-x-1.5 px-4 py-1.5 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] text-xs font-mono font-black uppercase tracking-wider shadow-md"
              >
                <span>
                  {state.activeRound >= (state.mapConfig?.maxRounds || state.maxRounds || 5)
                    ? 'SCORE FINAL & FINISH'
                    : 'SCORE ROUND & HARVEST'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={handleDeclarePass}
                className="flex items-center space-x-1.5 rounded-sm bg-[#1a180d] hover:bg-[#292412] text-amber-300 border border-amber-500/50 px-3 py-1.5 text-xs font-mono font-bold uppercase transition-all"
                title="Claim First Player Token for next round"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>PASS</span>
              </button>
            )}

            <button
              onClick={() => {
                if (onRequestEndMatch) {
                  onRequestEndMatch();
                } else {
                  commitState({ ...state, matchCompleted: true }, 'Match ended and finalized.');
                }
              }}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#240e13] hover:bg-[#36141b] text-rose-300 text-xs font-mono font-bold uppercase border border-rose-500/40 transition-colors"
              title="End, concede, restart setup, or cancel match"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>END / CANCEL</span>
            </button>
          </div>
        </div>

        {/* Dynamic Board Control Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
          <div className={`p-3 rounded-2xl border ${activePlayer === 1 ? 'border-cyan-500/50 bg-cyan-950/20' : 'border-tactical-800 bg-tactical-900'}`}>
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-white">{p1Name} ({p1Faction})</span>
                <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5 font-mono">
                  <span>Supply: <strong className="text-cyan-400 font-bold">{p1TotalSupply}</strong></span>
                  <span>•</span>
                  <span>Gas: <strong className="text-emerald-400 font-bold">{state.p1Vespene}</strong></span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-base font-mono font-bold text-cyan-400">{state.p1Vp} VP</span>
                <span className="text-[10px] text-slate-400 block font-mono">{state.p1MatchPoints} MP</span>
              </div>
            </div>
          </div>

          <div className={`p-3 rounded-2xl border ${activePlayer === 2 ? 'border-purple-500/50 bg-purple-950/20' : 'border-tactical-800 bg-tactical-900'}`}>
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-white">{p2Name} ({p2Faction})</span>
                <div className="flex items-center space-x-2 text-[11px] text-slate-400 mt-0.5 font-mono">
                  <span>Supply: <strong className="text-purple-400 font-bold">{p2TotalSupply}</strong></span>
                  <span>•</span>
                  <span>Gas: <strong className="text-emerald-400 font-bold">{state.p2Vespene}</strong></span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-base font-mono font-bold text-purple-400">{state.p2Vp} VP</span>
                <span className="text-[10px] text-slate-400 block font-mono">{state.p2MatchPoints} MP</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* LAST ACTION / TABLETOP SYNC STATUS STRIP                 */}
      {/* Clearly distinguishes App Auto-Updates vs Physical Board */}
      {/* ======================================================== */}
      {lastSyncNotice && (
        <div className="sc-console rounded-md px-4 py-3 border-l-4 border-l-[#38f288] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-black uppercase px-1.5 py-0.5 rounded-sm bg-emerald-950 text-[#38f288] border border-emerald-500/40">
                AUTO-APPLIED IN APP
              </span>
              <span className="text-slate-200 font-medium">{lastSyncNotice.autoApplied}</span>
            </div>
            {lastSyncNotice.onBoard && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] font-black uppercase px-1.5 py-0.5 rounded-sm bg-amber-950 text-amber-300 border border-amber-500/40">
                  DO ON TABLE
                </span>
                <span className="text-amber-200 font-semibold">{lastSyncNotice.onBoard}</span>
              </div>
            )}
          </div>
          {undoStack.length > 0 && (
            <button
              onClick={handleUndo}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#1a180d] hover:bg-[#292412] text-amber-300 text-[11px] font-mono font-bold border border-amber-500/40 shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>UNDO</span>
            </button>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* ACTIVE BOARD TOKENS, HAZARDS & MULTI-TURN EFFECTS        */}
      {/* Tracks Flame Walls, Psionic Storms, Force Fields, etc.   */}
      {/* ======================================================== */}
      {state.activeBoardEffects && state.activeBoardEffects.length > 0 && (
        <div className="sc-console rounded-md p-4 border-l-4 border-l-amber-400 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Flame className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-mono font-black uppercase tracking-wider text-amber-300">
                Active Board Tokens &amp; Multi-Turn Effects ({state.activeBoardEffects.length})
              </span>
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              Timed effects automatically tick down &amp; clear at End of Round
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {state.activeBoardEffects.map((eff) => {
              const ownerLabel = eff.ownerPlayer === 1 ? p1Name : p2Name;
              const isTriggerOpen = triggeringEffectId === eff.id;
              const allSurvivingSquads: Array<{ unit: StarCraftUnit; isP1: boolean; owner: string }> = [
                ...state.p1Units
                  .filter((u) => u.modelCount > 0)
                  .map((u) => ({ unit: u, isP1: true, owner: p1Name })),
                ...state.p2Units
                  .filter((u) => u.modelCount > 0)
                  .map((u) => ({ unit: u, isP1: false, owner: p2Name })),
              ];

              return (
                <div
                  key={eff.id}
                  className="p-3 rounded-sm bg-[#07131c] border border-amber-500/30 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-black text-amber-300 uppercase">
                          {eff.name}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm bg-tactical-950 text-cyan-300 border border-cyan-500/30">
                          {ownerLabel} • {eff.sourceUnitName}
                        </span>
                      </div>
                      {eff.targetUnitName && (
                        <span className="text-[11px] text-rose-300 font-semibold block mt-0.5">
                          Affected Squad: {eff.targetUnitName}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <span className="inline-flex items-center space-x-1 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-sm bg-amber-950/70 text-amber-200 border border-amber-500/40">
                        <Clock className="h-3 w-3" />
                        <span>
                          {eff.durationRounds === -1
                            ? 'Permanent'
                            : eff.roundsRemaining <= 1
                            ? `Expires End of R${state.activeRound}`
                            : `${eff.roundsRemaining} Rounds Left`}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveBoardEffect(eff)}
                        className="p-1 rounded-sm bg-tactical-900 hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-tactical-800"
                        title="Remove token from board"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-300 leading-snug">{eff.tabletopRule}</p>

                  {eff.triggerDamage && eff.triggerDamage > 0 && (
                    <div className="pt-1">
                      {!isTriggerOpen ? (
                        <button
                          type="button"
                          onClick={() => setTriggeringEffectId(eff.id)}
                          className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-rose-950/60 hover:bg-rose-900/60 text-rose-200 border border-rose-500/40 text-[11px] font-mono font-bold"
                        >
                          <AlertTriangle className="h-3 w-3 text-amber-400" />
                          <span>Unit Entered / Triggered {eff.name}? Apply Damage</span>
                        </button>
                      ) : (
                        <div className="p-2.5 rounded-sm bg-tactical-950 border border-rose-500/40 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono font-bold uppercase text-rose-300">
                              Tap squad that entered / took {eff.name} damage:
                            </span>
                            <button
                              type="button"
                              onClick={() => setTriggeringEffectId(null)}
                              className="text-[10px] text-slate-400 hover:text-white underline"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {allSurvivingSquads.map(({ unit, isP1, owner }) => {
                              const bonus =
                                eff.bonusVsTag && unit.tags.includes(eff.bonusVsTag.tag)
                                  ? eff.bonusVsTag.bonusDamage
                                  : 0;
                              const dmg = (eff.triggerDamage || 2) + bonus;
                              return (
                                <button
                                  key={unit.id}
                                  type="button"
                                  onClick={() => handleTriggerBoardEffectDamage(eff, unit, isP1)}
                                  className="px-2 py-1 rounded-sm bg-tactical-900 hover:bg-rose-950 text-[11px] text-white border border-tactical-700 hover:border-rose-400 font-medium"
                                >
                                  {unit.name} ({owner}) — <strong className="text-rose-300">-{dmg} Dmg</strong>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* BATTLEFIELD WIPEOUT (TABLING) AUTO-DETECTION BANNER      */}
      {/* ======================================================== */}
      {(p1SurvivingUnits === 0 || p2SurvivingUnits === 0) &&
        (state.p1Units.length > 0 || state.p2Units.length > 0) && (
          <div className="sc-console rounded-md p-4 border-2 border-[#38f288] bg-emerald-950/35 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="font-mono text-[10px] font-black uppercase tracking-widest text-[#38f288] block">
                BATTLEFIELD WIPEOUT (ARMY TABLED)
              </span>
              <h3 className="text-sm sm:text-base font-black text-white">
                {p1SurvivingUnits === 0
                  ? `All of ${p1Name}'s squads have been eliminated! ${p2Name} controls the battlefield!`
                  : `All of ${p2Name}'s squads have been eliminated! ${p1Name} controls the battlefield!`}
              </h3>
              <p className="text-xs text-slate-300">
                In StarCraft: TMG, once one army has 0 surviving models on the table, you may immediately score final objectives and conclude the match (or tap Undo if the last casualty was a mistake).
              </p>
            </div>
            <div className="flex items-center space-x-2">
              {undoStack.length > 0 && (
                <button
                  onClick={handleUndo}
                  className="px-3 py-2 rounded-sm bg-[#1a180d] hover:bg-[#292412] text-amber-300 text-xs font-mono font-bold border border-amber-500/40"
                >
                  Undo
                </button>
              )}
              <button
                onClick={() => {
                  const res = resolveStarCraftRoundEnd(state);
                  commitState(
                    { ...res.newState, matchCompleted: true },
                    'Army tabled! Final objectives scored and match concluded.'
                  );
                }}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono text-xs font-black uppercase shadow-lg"
              >
                <Trophy className="h-4 w-4" />
                <span>Score Final Objectives &amp; Finish Match</span>
              </button>
            </div>
          </div>
        )}

      {/* ======================================================== */}
      {/* STEP-BY-STEP GUIDED INSTRUCTION CARD                    */}
      {/* ======================================================== */}
      {(() => {
        const isWaitingForOpponentTurn = Boolean(
          lockedSeat && currentStep !== 'round_scoring' && state.activeActivationPlayer !== lockedSeat
        );
        return (
          <>
            {isWaitingForOpponentTurn && (
              <div className="tabletop-card-active rounded-md p-4 border-l-4 border-l-sky-400 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-400 animate-pulse shrink-0" />
                  <div>
                    <span className="font-mono text-[10px] font-black uppercase tracking-widest text-sky-300 block">
                      2-DEVICE TURN LOCK · WATCHING LIVE
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-white">
                      {activePlayerName}&apos;s Activation — controls unlock automatically when turn passes to you.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-sm bg-[#101418] border border-[#2b3440] font-mono text-[10px] text-slate-300 uppercase">
                  Seat {lockedSeat} Standby
                </span>
              </div>
            )}
          </>
        );
      })()}

      <div
        className={`sc-console-active rounded-md p-5 space-y-4 ${
          lockedSeat && currentStep !== 'round_scoring' && state.activeActivationPlayer !== lockedSeat
            ? 'opacity-65 pointer-events-none select-none'
            : ''
        }`}
      >
        {/* Visual 4-Step Activation Progress Stepper + Quick 1-Tap Undo */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#183446]">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 flex-1">
          {[
            { id: 'select_unit', num: 1, label: 'Select Squad' },
            { id: 'action_1', num: 2, label: 'Action 1' },
            { id: 'action_2', num: 3, label: 'Action 2' },
            { id: 'casualty_resolution', num: 4, label: 'Verify & Finish' },
          ].map((s) => {
            const stepOrder = ['select_unit', 'action_1', 'action_2', 'casualty_resolution', 'pass_or_continue', 'round_scoring'];
            const currentIdx = stepOrder.indexOf(currentStep);
            const targetIdx = stepOrder.indexOf(s.id);
            const isActive = currentStep === s.id;
            const isDone = currentIdx > targetIdx;
            return (
              <div
                key={s.id}
                className={`px-2.5 py-1.5 rounded-sm font-mono text-[10px] font-bold uppercase flex items-center justify-between border ${
                  isActive
                    ? 'bg-cyan-500 text-[#050a0e] border-cyan-300 shadow-sm'
                    : isDone
                    ? 'bg-[#09221d] text-[#38f288] border-emerald-500/40'
                    : 'bg-[#07131c] text-slate-500 border-[#142838]'
                }`}
              >
                <span>
                  {s.num}. {s.label}
                </span>
                {isDone && <CheckCircle2 className="h-3 w-3 shrink-0" />}
              </div>
            );
          })}
          </div>
          {undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              title="Undo the last action (great for accidental mobile taps)"
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#1a180d] hover:bg-[#292412] text-amber-300 border border-amber-500/40 font-mono text-[10px] font-bold uppercase shrink-0"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span>Undo ({undoStack.length})</span>
            </button>
          )}
        </div>
        {/* STEP A: SELECT READY SQUAD */}
        {currentStep === 'select_unit' && (
          <div className="space-y-4">
            <div className="flex items-start space-x-3">
              <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0 mt-0.5">
                <Radio className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400">
                  Step 1 of 4: Activate a Squad
                </span>
                <h3 className="text-base font-bold text-white">
                  {activePlayerName}, select an unactivated squad
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  In StarCraft: TMG, you activate <strong>one squad at a time</strong>.
                  Each squad can perform up to <strong>2 actions</strong> (Move, Attack, Surge, or Tactical Ability).
                  Tap any ready squad below to begin its turn on the table!
                </p>
              </div>
            </div>

            {/* List of Ready Squads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {activeUnits
                .filter((u) => u.modelCount > 0)
                .map((unit) => {
                  const isReady = !unit.isActivatedThisRound;
                  return (
                    <button
                      key={unit.id}
                      disabled={!isReady}
                      onClick={() => handleSelectSquad(unit)}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        isReady
                          ? 'border-tactical-700 bg-tactical-900 hover:border-cyan-400 hover:bg-tactical-850 cursor-pointer shadow-md'
                          : 'border-tactical-900 bg-tactical-950/40 opacity-40 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-white">{unit.name}</span>
                        <span className="font-mono text-xs font-bold text-cyan-400">
                          {unit.mineralCost} M
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                        <span>Speed: {unit.speed}&quot; • Range: {unit.range}&quot; • Dmg: {unit.damage}</span>
                        <span className="text-slate-300">Supply: {unit.currentSupply}</span>
                      </div>
                      {unit.upgrades && unit.upgrades.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {unit.upgrades.map((upg, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/70 text-cyan-300 border border-cyan-800/70 font-semibold"
                            >
                              +{upg.name}
                            </span>
                          ))}
                        </div>
                      )}
                      {isReady ? (
                        <div className="mt-2 flex items-center space-x-1 text-[10px] text-emerald-400 font-bold uppercase">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Ready to Activate — Tap to Select</span>
                        </div>
                      ) : (
                        <div className="mt-2 text-[10px] text-slate-500 italic">
                          Already activated this round
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>

            {/* Zero-dead-end helper if all active player's units have already activated */}
            {allActiveUnitsDone && (
              <div className="mt-3 p-4 rounded-2xl bg-amber-950/20 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-amber-200 font-medium">
                  All of {activePlayerName}&apos;s squads have acted this round!
                </span>
                {roundReadyToScore ? (
                  <button
                    onClick={() => handleScoreRound()}
                    className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-tactical-950 font-black text-xs"
                  >
                    <span>
                      {state.activeRound >= (state.mapConfig?.maxRounds || state.maxRounds || 5)
                        ? 'Score Final Round & Finish'
                        : 'Score Round & Harvest Gas'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={handleContinueToOpponent}
                    className="flex items-center space-x-2 px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-tactical-950 font-black text-xs"
                  >
                    <span>Pass Turn to {opponentPlayerName}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP B: ACTION 1 */}
        {currentStep === 'action_1' && selectedUnit && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start space-x-3">
                <div className="h-9 w-9 rounded-sm bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                  <Footprints className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">
                    Step 2 of 4: Declare Action 1 for {selectedUnit.name}
                  </span>
                  <h3 className="text-base font-bold text-white">
                    Choose your first action on the battlefield
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Select an action below and the app will walk you through every step—including range, dice rolls, and exact HP/models to deduct.
                  </p>
                </div>
              </div>
              {!pendingAction && (
                <button
                  onClick={handleCancelUnitSelection}
                  className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#0c1b26] hover:bg-[#132939] text-slate-300 hover:text-white text-xs font-mono border border-[#1d3d52]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Pick Different Squad</span>
                </button>
              )}
            </div>

            {pendingAction ? (
              <StarCraftActionResolver
                actionType={pendingAction}
                stepNumber={1}
                attacker={selectedUnit}
                activePlayerName={activePlayerName}
                opponentPlayerName={opponentPlayerName}
                opponentUnits={opponentUnits}
                availableGas={activePlayer === 1 ? state.p1Vespene : state.p2Vespene}
                diceMode={state.mapConfig?.diceMode || 'physical'}
                onResolveAttack={(target, dmg, summary) =>
                  handleResolveAttackAction(target, dmg, summary, 1)
                }
                onResolveNonAttack={(summary, gas, payload) =>
                  handleResolveNonAttackAction(summary, 1, gas, payload)
                }
                onBack={() => setPendingAction(null)}
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                <button
                  onClick={() => setPendingAction('move')}
                  className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-cyan-400 transition-all"
                >
                  <Footprints className="h-4 w-4 text-cyan-400 mb-1" />
                  <span className="font-bold text-xs text-white block">Action: Move</span>
                  <span className="text-[10px] text-slate-400 font-mono">Up to {selectedUnit.speed}&quot;</span>
                </button>

                <button
                  onClick={() => setPendingAction('attack')}
                  className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-amber-400 transition-all"
                >
                  <Swords className="h-4 w-4 text-amber-400 mb-1" />
                  <span className="font-bold text-xs text-white block">Action: Attack</span>
                  <span className="text-[10px] text-slate-400 font-mono">Range {selectedUnit.range}&quot; • Dmg {selectedUnit.damage}</span>
                </button>

                {selectedUnit.surge && (
                  <button
                    onClick={() => setPendingAction('surge')}
                    className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-purple-400 transition-all"
                  >
                    <Flame className="h-4 w-4 text-purple-400 mb-1" />
                    <span className="font-bold text-xs text-white block">Surge Ability</span>
                    <span className="text-[10px] text-slate-400 line-clamp-1">{selectedUnit.surge.name}</span>
                  </button>
                )}

                <button
                  onClick={() => setPendingAction('ability')}
                  className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-emerald-400 transition-all"
                >
                  <Zap className="h-4 w-4 text-emerald-400 mb-1" />
                  <span className="font-bold text-xs text-white block">Tactical Ability</span>
                  <span className="text-[10px] text-slate-400 font-mono">Unit Ability / Gas Card</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP C: ACTION 2 */}
        {currentStep === 'action_2' && selectedUnit && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start space-x-3">
                <div className="h-9 w-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0 mt-0.5">
                  <Swords className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400">
                    Step 3 of 4: Declare Action 2 for {selectedUnit.name}
                  </span>
                  <h3 className="text-base font-bold text-white">
                    Action 1 ({declaredAction1}) completed!
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Choose your squad&apos;s second action below (or finish early to complete this squad&apos;s activation).
                  </p>
                </div>
              </div>

              {!pendingAction && undoStack.length > 0 && (
                <button
                  onClick={handleUndo}
                  className="flex items-center space-x-1 px-2.5 py-1.5 rounded-sm bg-[#0c1b26] hover:bg-[#132939] text-amber-300 hover:text-white text-xs font-mono border border-amber-500/40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Re-do Action 1</span>
                </button>
              )}
            </div>

            {pendingAction ? (
              <StarCraftActionResolver
                actionType={pendingAction}
                stepNumber={2}
                attacker={selectedUnit}
                activePlayerName={activePlayerName}
                opponentPlayerName={opponentPlayerName}
                opponentUnits={opponentUnits}
                availableGas={activePlayer === 1 ? state.p1Vespene : state.p2Vespene}
                diceMode={state.mapConfig?.diceMode || 'physical'}
                onResolveAttack={(target, dmg, summary) =>
                  handleResolveAttackAction(target, dmg, summary, 2)
                }
                onResolveNonAttack={(summary, gas, payload) =>
                  handleResolveNonAttackAction(summary, 2, gas, payload)
                }
                onBack={() => setPendingAction(null)}
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                <button
                  onClick={() => setPendingAction('move')}
                  className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-cyan-400 transition-all"
                >
                  <Footprints className="h-4 w-4 text-cyan-400 mb-1" />
                  <span className="font-bold text-xs text-white block">Action 2: Move</span>
                  <span className="text-[10px] text-slate-400 font-mono">Up to {selectedUnit.speed}&quot;</span>
                </button>

                <button
                  onClick={() => setPendingAction('attack')}
                  className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-amber-400 transition-all"
                >
                  <Swords className="h-4 w-4 text-amber-400 mb-1" />
                  <span className="font-bold text-xs text-white block">Action 2: Attack</span>
                  <span className="text-[10px] text-slate-400 font-mono">Range {selectedUnit.range}&quot; • Dmg {selectedUnit.damage}</span>
                </button>

                {selectedUnit.surge && (
                  <button
                    disabled={Boolean(state.surgeUsedThisActivation)}
                    onClick={() => setPendingAction('surge')}
                    className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 disabled:opacity-40 disabled:cursor-not-allowed border border-tactical-700 text-left hover:border-purple-400 transition-all"
                    title={
                      state.surgeUsedThisActivation
                        ? 'Rule: Each squad may only trigger 1 Surge per activation.'
                        : undefined
                    }
                  >
                    <Flame className="h-4 w-4 text-purple-400 mb-1" />
                    <span className="font-bold text-xs text-white block">
                      {state.surgeUsedThisActivation ? 'Surge Already Used' : 'Action 2: Surge'}
                    </span>
                    <span className="text-[10px] text-slate-400 line-clamp-1">
                      {state.surgeUsedThisActivation ? 'Max 1 Surge per activation' : selectedUnit.surge.name}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => handleDeclareAction('End Actions Early', 2)}
                  className="p-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-700 text-left hover:border-slate-500 transition-all"
                >
                  <CheckCircle2 className="h-4 w-4 text-slate-400 mb-1" />
                  <span className="font-bold text-xs text-white block">Done with Actions</span>
                  <span className="text-[10px] text-slate-400">Review & End Turn</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP D: CASUALTY REVIEW & DYNAMIC SUPPLY CHECK */}
        {currentStep === 'casualty_resolution' && (
          <div className="space-y-4">
            <div className="flex items-start space-x-3">
              <div className="h-9 w-9 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0 mt-0.5">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-400">
                  Step 4 of 4: Tabletop Sync &amp; Dynamic Supply Check
                </span>
                <h3 className="text-base font-bold text-white">
                  Verify Physical Models &amp; Supply for {opponentPlayerName}&apos;s Squads
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Any damage from your <strong>Attack actions</strong> has <strong>already been deducted</strong> automatically.
                  Use this quick checkpoint to verify that removed miniatures on your table match the app—and apply any <em>extra</em> damage (from Splash, Flame Walls, Tactical Cards, or Surge abilities) if needed.
                </p>
              </div>
            </div>

            {/* Recap of Actions Taken This Activation */}
            <div className="p-3 rounded-xl bg-tactical-900 border border-tactical-800 text-xs space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase text-cyan-400 block">
                Actions Resolved This Turn ({selectedUnit?.name})
              </span>
              <div className="text-slate-200">
                <strong>Action 1:</strong> {declaredAction1 || 'Completed'}
              </div>
              <div className="text-slate-200">
                <strong>Action 2:</strong> {declaredAction2 || 'Completed'}
              </div>
            </div>

            {/* Clear Dynamic Supply Explainer */}
            <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/30 text-xs text-slate-200 space-y-1.5">
              <div className="font-bold text-cyan-300 flex items-center space-x-1.5">
                <Info className="h-4 w-4 text-cyan-400 shrink-0" />
                <span>What is Dynamic Supply &amp; Why Does It Matter?</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-300 leading-relaxed">
                <li>
                  <strong>Capturing Objectives:</strong> At the end of each round, whichever player has more total <strong>Active Supply</strong> within <strong>3&quot;</strong> of an Objective Marker controls it and scores Victory Points + Vespene Gas.
                </li>
                <li>
                  <strong>Casualties Reduce Supply:</strong> While a squad has <strong>50% or more</strong> of its starting models alive, it provides <strong>Full Supply</strong>. Once it drops <strong>below 50% models</strong>, its Supply is automatically <strong>cut in half</strong> (rounded up). At 0 models, Supply is 0.
                </li>
              </ul>
            </div>

            {/* Opponent Squad Status & Optional Extra Damage Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {opponentUnits.map((unit) => {
                const isDestroyed = unit.modelCount <= 0;
                const isHalfStrength = !isDestroyed && unit.modelCount < Math.ceil(unit.initialModelCount / 2);
                return (
                  <div
                    key={unit.id}
                    className={`p-3.5 rounded-2xl border text-xs flex flex-col justify-between ${
                      isDestroyed
                        ? 'bg-tactical-950/50 border-rose-900/40 opacity-60'
                        : isHalfStrength
                        ? 'bg-amber-950/15 border-amber-500/40'
                        : 'bg-tactical-900 border-tactical-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-bold text-white block">{unit.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {unit.modelCount}/{unit.initialModelCount} Models on Table •{' '}
                            {unit.currentShieldsOnActiveModel ? `${unit.currentShieldsOnActiveModel} Shields, ` : ''}
                            {unit.currentHealthOnActiveModel}/{unit.healthPerModel} HP
                          </span>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <span className="font-bold text-cyan-400 text-xs block">
                            Supply: {unit.currentSupply}/{unit.supplyCost}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              isDestroyed
                                ? 'bg-rose-950 text-rose-300'
                                : isHalfStrength
                                ? 'bg-amber-950 text-amber-300'
                                : 'bg-emerald-950 text-emerald-300'
                            }`}
                          >
                            {isDestroyed ? 'Eliminated (0)' : isHalfStrength ? 'Half Supply (<50%)' : 'Full Supply'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#183446]">
                      <span className="text-[10px] font-mono uppercase text-slate-400">
                        {isDestroyed ? 'Restore Mistake:' : 'Adjust / Fix:'}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!isDestroyed && (
                          <>
                            <button
                              onClick={() => handleDamageUnit(unit, opponentPlayer === 1, 1)}
                              className="px-2 py-1 rounded-sm bg-[#162735] hover:bg-[#1e3547] text-slate-200 text-xs font-mono border border-[#244359]"
                              title="Deduct 1 HP"
                            >
                              -1 HP
                            </button>
                            <button
                              onClick={() => handleDamageUnit(unit, opponentPlayer === 1, unit.healthPerModel)}
                              className="px-2 py-1 rounded-sm bg-[#2b1218] hover:bg-[#3f1821] text-rose-300 text-xs font-mono border border-rose-500/40"
                              title="Remove 1 full model"
                            >
                              -1 Model
                            </button>
                          </>
                        )}
                        {(!isDestroyed &&
                          (unit.currentHealthOnActiveModel < unit.healthPerModel ||
                            (unit.shieldsPerModel !== undefined &&
                              (unit.currentShieldsOnActiveModel ?? 0) < unit.shieldsPerModel))) && (
                          <button
                            onClick={() => handleHealUnit(unit, opponentPlayer === 1)}
                            className="px-2 py-1 rounded-sm bg-[#0d281f] hover:bg-[#133d2e] text-[#38f288] text-xs font-mono border border-emerald-500/40"
                            title="Restore +1 HP or Shield"
                          >
                            +1 HP
                          </button>
                        )}
                        {unit.modelCount < unit.initialModelCount && (
                          <button
                            onClick={() => handleRestoreModel(unit, opponentPlayer === 1)}
                            className="px-2 py-1 rounded-sm bg-[#0d281f] hover:bg-[#133d2e] text-[#38f288] text-xs font-mono border border-emerald-500/40"
                            title="Restore 1 removed model"
                          >
                            +1 Model
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#183446]">
              <button
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-sm bg-[#1a180d] hover:bg-[#292412] disabled:opacity-35 text-amber-300 font-mono font-bold text-xs border border-amber-500/40"
              >
                <Undo2 className="h-4 w-4" />
                <span>UNDO / BACK TO ACTION 2</span>
              </button>

              <button
                onClick={handleFinishActivation}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-sm bg-cyan-400 hover:bg-cyan-300 text-[#050a0e] font-mono font-black text-xs uppercase tracking-wider shadow-md"
              >
                <span>MODELS &amp; SUPPLY VERIFIED — FINISH TURN</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP E: PASS OR CONTINUE TO NEXT PLAYER */}
        {currentStep === 'pass_or_continue' && (
          <div className="space-y-4 text-center py-3">
            <div className="max-w-lg mx-auto space-y-2">
              <h3 className="text-lg font-bold text-white">Squad Activation Complete!</h3>
              {opponentReadyUnits === 0 && activeReadyUnits > 0 ? (
                <div className="p-3 rounded-sm bg-cyan-950/35 border border-cyan-500/40 text-xs text-cyan-200 leading-relaxed">
                  <strong>Helpful Note:</strong> {opponentPlayerName} has <strong>0 ready squads remaining</strong> this round, while you still have <strong>{activeReadyUnits} ready squad(s)</strong>. You can keep activating your next squad right away, or declare a Strategic Pass!
                </div>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">
                  In StarCraft: TMG alternating activations, you now hand the turn to <strong>{opponentPlayerName}</strong> so they can activate one of their ready squads ({opponentReadyUnits} ready).
                  Or, if you wish to claim the <strong>First Player Token</strong> for next round, you can declare a Strategic Pass!
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {opponentReadyUnits === 0 && activeReadyUnits > 0 ? (
                <button
                  onClick={() => {
                    const next = { ...state, currentGuidedStep: 'select_unit' as GuidedWorkflowStep };
                    commitState(next, `${activePlayerName} continues activating remaining ready squads.`);
                  }}
                  className="flex items-center space-x-2 px-6 py-3 rounded-sm bg-cyan-400 hover:bg-cyan-300 text-[#050a0e] font-mono font-black text-xs uppercase shadow-lg"
                >
                  <span>Keep Activating My Next Squad ({activeReadyUnits} Ready)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={handleContinueToOpponent}
                  className="flex items-center space-x-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-cyan-400 hover:from-cyan-400 hover:to-cyan-300 text-tactical-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all"
                >
                  <span>Continue to {opponentPlayerName}&apos;s Turn</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              <button
                onClick={handleDeclarePass}
                className="flex items-center space-x-2 px-5 py-3 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-amber-400 border border-amber-500/30 font-bold text-xs transition-all"
              >
                <Flag className="h-4 w-4" />
                <span>Declare Strategic Pass (Claim Priority Next Round)</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP F: ROUND SCORING & HARVEST */}
        {currentStep === 'round_scoring' && (() => {
          const pendingP1ObjVp = state.objectives
            .filter((o) => o.controlledBy === 1)
            .reduce((s, o) => s + o.vpValue, 0);
          const pendingP2ObjVp = state.objectives
            .filter((o) => o.controlledBy === 2)
            .reduce((s, o) => s + o.vpValue, 0);
          const pendingP1Vp = pendingP1ObjVp + bonusP1Vp;
          const pendingP2Vp = pendingP2ObjVp + bonusP2Vp;
          const pendingP1Gas = 1 + state.objectives.filter((o) => o.controlledBy === 1).length;
          const pendingP2Gas = 1 + state.objectives.filter((o) => o.controlledBy === 2).length;
          const maxR = state.mapConfig?.maxRounds || state.maxRounds || 5;
          const isFinalRound = state.activeRound >= maxR;
          const p1SurvivingModels = state.p1Units.reduce((s, u) => s + u.modelCount, 0);
          const p2SurvivingModels = state.p2Units.reduce((s, u) => s + u.modelCount, 0);
          const isWipeout = p1SurvivingModels === 0 || p2SurvivingModels === 0;
          const willEndMatch = isFinalRound || isWipeout;

          return (
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="h-9 w-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400">
                    Round {state.activeRound} of {maxR} Complete · Guided VP Scoring &amp; Harvest
                  </span>
                  <h3 className="text-base font-bold text-white">
                    Calculate &amp; Apply Victory Points (VPs)
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Follow the 3 quick steps below to score this round. VPs and Vespene Gas are added automatically when you click Confirm.
                  </p>
                </div>
              </div>

              {/* Guided How-To Help Box */}
              <div className="p-3.5 rounded-sm bg-[#11151b] border border-[#2f3a47] space-y-2 text-xs text-slate-300">
                <div className="flex items-center space-x-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#d99b26]">
                  <Info className="h-3.5 w-3.5" />
                  <span>How End-of-Round VP Scoring Works</span>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-300 leading-relaxed">
                  <li>
                    <strong className="text-white">Measure 3&quot; around each Objective:</strong> Check which surviving models are within 3 inches of each Objective Marker on the table.
                  </li>
                  <li>
                    <strong className="text-white">Enter total Supply using - / + below:</strong> Add up the Supply value of friendly units within 3&quot;. Whoever has <strong>strictly more Supply</strong> controls that objective and scores its VP (+1 Gas). Exact ties are <strong>Contested (0 VP)</strong>.
                  </li>
                  <li>
                    <strong className="text-white">Add Mission Bonus VPs (if any):</strong> If your Mission Card awards bonus VP (e.g. Slay Hero or Enemy Territory), tap <strong>+1 Bonus VP</strong> below before confirming.
                  </li>
                </ol>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {state.objectives.map((obj) => (
                  <div
                    key={obj.id}
                    className={`p-3.5 rounded-sm border text-xs space-y-2.5 ${
                      obj.controlledBy === 1
                        ? 'border-cyan-500/50 bg-cyan-950/20'
                        : obj.controlledBy === 2
                        ? 'border-purple-500/50 bg-purple-950/20'
                        : 'border-[#183446] bg-[#07131c]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-white block">{obj.name}</span>
                        <span className="text-[10px] font-mono text-amber-400">
                          +{obj.vpValue} VP / +1 Vespene Gas
                        </span>
                      </div>
                      <span
                        className={`font-bold font-mono text-[11px] px-2 py-0.5 rounded-sm border ${
                          obj.controlledBy === 1
                            ? 'bg-cyan-950 text-cyan-300 border-cyan-500/50'
                            : obj.controlledBy === 2
                            ? 'bg-purple-950 text-purple-300 border-purple-500/50'
                            : 'bg-tactical-900 text-amber-300 border-tactical-700'
                        }`}
                      >
                        {obj.controlledBy === 1
                          ? `${p1Name} Controls`
                          : obj.controlledBy === 2
                          ? `${p2Name} Controls`
                          : 'Contested (0 VP)'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-sm bg-[#050a0e] border border-[#142838]">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10px] text-slate-300 font-medium">{p1Name.split(' ')[0]}:</span>
                        <button
                          type="button"
                          onClick={() => handleModifyObjectiveSupply(obj.id, 1, -1)}
                          className="h-7 w-7 rounded-sm bg-[#0d2230] hover:bg-[#16384f] text-slate-200 font-mono font-bold"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-mono font-black text-cyan-400">
                          {obj.p1SupplyWithin3}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleModifyObjectiveSupply(obj.id, 1, 1)}
                          className="h-7 w-7 rounded-sm bg-[#0d2230] hover:bg-[#16384f] text-slate-200 font-mono font-bold"
                        >
                          +
                        </button>
                      </div>

                      <span className="text-slate-600 font-mono font-bold text-[10px]">VS</span>

                      <div className="flex items-center space-x-1.5">
                        <button
                          type="button"
                          onClick={() => handleModifyObjectiveSupply(obj.id, 2, -1)}
                          className="h-7 w-7 rounded-sm bg-[#0d2230] hover:bg-[#16384f] text-slate-200 font-mono font-bold"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-mono font-black text-purple-400">
                          {obj.p2SupplyWithin3}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleModifyObjectiveSupply(obj.id, 2, 1)}
                          className="h-7 w-7 rounded-sm bg-[#0d2230] hover:bg-[#16384f] text-slate-200 font-mono font-bold"
                        >
                          +
                        </button>
                        <span className="text-[10px] text-slate-300 font-medium">{p2Name.split(' ')[0]}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Mission / Secondary Bonus VP Stepper */}
              <div className="p-3.5 rounded-sm bg-[#11151b] border border-[#2b3440] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#d99b26] block">
                    Optional · Mission / Secondary Bonus VP
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {state.mapConfig?.missionCard || 'Add bonus VP from Mission Card objectives if earned this round.'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-[11px] text-cyan-300">{p1Name.split(' ')[0]}:</span>
                    <button
                      type="button"
                      onClick={() => setBonusP1Vp((v) => Math.max(0, v - 1))}
                      className="h-7 w-7 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-white font-mono font-bold border border-[#323d4b]"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-mono font-black text-amber-300">
                      +{bonusP1Vp}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBonusP1Vp((v) => Math.min(10, v + 1))}
                      className="h-7 w-7 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-white font-mono font-bold border border-[#323d4b]"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-[11px] text-purple-300">{p2Name.split(' ')[0]}:</span>
                    <button
                      type="button"
                      onClick={() => setBonusP2Vp((v) => Math.max(0, v - 1))}
                      className="h-7 w-7 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-white font-mono font-bold border border-[#323d4b]"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-mono font-black text-amber-300">
                      +{bonusP2Vp}
                    </span>
                    <button
                      type="button"
                      onClick={() => setBonusP2Vp((v) => Math.min(10, v + 1))}
                      className="h-7 w-7 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-white font-mono font-bold border border-[#323d4b]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Harvest & Scoring Preview Box */}
              <div className="p-3.5 rounded-sm bg-emerald-950/30 border border-emerald-500/40 space-y-2 text-xs font-mono">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#38f288] font-bold uppercase">
                    Round {state.activeRound} Total VP &amp; Gas Preview:
                  </span>
                  <div className="flex flex-wrap items-center gap-4 text-white">
                    <span>
                      {p1Name}: <strong className="text-cyan-300">+{pendingP1Vp} VP</strong>{' '}
                      <span className="text-slate-400">({state.p1Vp} → {state.p1Vp + pendingP1Vp})</span> ·{' '}
                      <strong className="text-emerald-300">+{pendingP1Gas} Gas</strong>
                    </span>
                    <span>
                      {p2Name}: <strong className="text-purple-300">+{pendingP2Vp} VP</strong>{' '}
                      <span className="text-slate-400">({state.p2Vp} → {state.p2Vp + pendingP2Vp})</span> ·{' '}
                      <strong className="text-emerald-300">+{pendingP2Gas} Gas</strong>
                    </span>
                  </div>
                </div>

                {/* Victory Condition Status */}
                <div
                  className={`pt-2 border-t text-[11px] flex items-center space-x-2 ${
                    willEndMatch
                      ? 'border-amber-500/40 text-amber-300'
                      : 'border-emerald-500/20 text-slate-300'
                  }`}
                >
                  <Trophy className={`h-3.5 w-3.5 shrink-0 ${willEndMatch ? 'text-[#d99b26]' : 'text-emerald-400'}`} />
                  <span>
                    {isWipeout
                      ? 'Victory Condition Met (Battlefield Wipeout): Confirming this round will conclude the match and declare the Winner!'
                      : isFinalRound
                      ? `Final Round (${state.activeRound} of ${maxR}) Reached: Confirming will lock final VPs, calculate Match Points, and complete the match!`
                      : `Match End Condition: Game ends after Round ${maxR} (or immediately if one army is completely wiped out). Highest total VP wins.`}
                  </span>
                </div>
              </div>

              {/* 2-Device PvP Dual-Confirm Round VP Proposal Banner */}
              {lockedSeat &&
                state.roundScoreProposal &&
                state.roundScoreProposal.round === state.activeRound && (
                  <div className="p-4 rounded-sm bg-amber-950/40 border border-amber-500/50 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5 text-xs">
                      <span className="font-mono text-[10px] font-black uppercase tracking-widest text-amber-300 block">
                        DUAL-CONFIRM ROUND {state.activeRound} SCORE
                      </span>
                      <p className="text-white font-bold">
                        {state.roundScoreProposal.proposedByName} proposed: {p1Name} +
                        {state.roundScoreProposal.p1VpDelta} VP · {p2Name} +
                        {state.roundScoreProposal.p2VpDelta} VP
                      </p>
                      <p className="text-[11px] text-slate-300">
                        {state.roundScoreProposal.proposedBy === lockedSeat
                          ? 'Waiting for your opponent to approve on their device...'
                          : 'Review the Objective Supply counts above, then tap Agree & Lock Score or adjust.'}
                      </p>
                    </div>
                    {state.roundScoreProposal.proposedBy !== lockedSeat ? (
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleScoreRound(
                              state.roundScoreProposal?.bonusP1Vp ?? 0,
                              state.roundScoreProposal?.bonusP2Vp ?? 0
                            )
                          }
                          className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono text-xs font-black uppercase"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Agree &amp; Lock VPs</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            commitState(
                              { ...state, roundScoreProposal: null },
                              'Round VP proposal cleared for adjustment.'
                            )
                          }
                          className="px-3 py-2 rounded-sm bg-[#241216] hover:bg-[#361a20] text-rose-300 border border-rose-500/40 font-mono text-xs font-bold uppercase"
                        >
                          Adjust
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          commitState(
                            { ...state, roundScoreProposal: null },
                            'Cancelled Round VP proposal.'
                          )
                        }
                        className="px-3 py-1.5 rounded-sm bg-[#202730] text-slate-300 border border-[#3a4654] font-mono text-[11px] uppercase"
                      >
                        Edit Proposal
                      </button>
                    )}
                  </div>
                )}

              <div className="flex justify-end pt-3 border-t border-tactical-800">
                <button
                  onClick={() => handleScoreRound()}
                  className="flex items-center space-x-2 px-8 py-3 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono font-black text-xs uppercase tracking-wider shadow-lg transition-all"
                >
                  <span>
                    {lockedSeat
                      ? state.roundScoreProposal?.round === state.activeRound &&
                        state.roundScoreProposal.proposedBy !== lockedSeat
                        ? `Agree & Lock Round ${state.activeRound} VPs`
                        : `Propose Round ${state.activeRound} VPs for Opponent Approval`
                      : willEndMatch
                      ? `Lock Final Score & Conclude Match`
                      : `Confirm +Apply VPs & Start Round ${state.activeRound + 1}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ======================================================== */}
      {/* 3" OBJECTIVE MARKERS STATUS SCANNER                      */}
      {/* ======================================================== */}
      <div className="rounded-3xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-tactical-800 mb-3">
          <div className="flex items-center space-x-2">
            <Target className="h-4 w-4 text-emerald-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Objective Control Scanner (3&quot; Radius Rule)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">Sum of surviving Supply within 3 inches</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {state.objectives.map((obj) => (
            <div
              key={obj.id}
              className={`p-3 rounded-2xl border transition-all ${
                obj.controlledBy === 1
                  ? 'border-cyan-500/50 bg-cyan-950/20'
                  : obj.controlledBy === 2
                  ? 'border-purple-500/50 bg-purple-950/20'
                  : 'border-tactical-800 bg-tactical-900'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-xs text-white">{obj.name}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-tactical-950 text-amber-400 border border-tactical-800">
                  +{obj.vpValue} VP / +1 Gas
                </span>
              </div>

              <div className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-xl bg-tactical-950/70 border border-tactical-800">
                <div className="flex items-center space-x-1.5">
                  <span className="text-[10px] text-slate-400">{p1Name.split(' ')[0]}:</span>
                  <button
                    onClick={() => handleModifyObjectiveSupply(obj.id, 1, -1)}
                    className="h-7 w-7 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-200 font-mono text-xs font-bold"
                  >
                    -
                  </button>
                  <span className="w-5 text-center font-mono font-bold text-cyan-400">{obj.p1SupplyWithin3}</span>
                  <button
                    onClick={() => handleModifyObjectiveSupply(obj.id, 1, 1)}
                    className="h-7 w-7 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-200 font-mono text-xs font-bold"
                  >
                    +
                  </button>
                </div>

                <span className="text-slate-600 font-bold text-[10px]">VS</span>

                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={() => handleModifyObjectiveSupply(obj.id, 2, -1)}
                    className="h-7 w-7 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-200 font-mono text-xs font-bold"
                  >
                    -
                  </button>
                  <span className="w-5 text-center font-mono font-bold text-purple-400">{obj.p2SupplyWithin3}</span>
                  <button
                    onClick={() => handleModifyObjectiveSupply(obj.id, 2, 1)}
                    className="h-7 w-7 rounded bg-tactical-800 hover:bg-tactical-700 text-slate-200 font-mono text-xs font-bold"
                  >
                    +
                  </button>
                  <span className="text-[10px] text-slate-400">{p2Name.split(' ')[0]}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ======================================================== */}
      {/* PRIVATE TACTICAL CARDS HAND                              */}
      {/* ======================================================== */}
      <div className="rounded-3xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-tactical-800 mb-3">
          <div className="flex items-center space-x-2">
            <Zap className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Private Tactical Cards ({activeViewerPlayer === 1 ? p1Name : p2Name})
            </h3>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-[11px] text-emerald-400 font-mono font-bold">
              Available Gas: {viewerGas}
            </span>
            <button
              onClick={() => setShowPrivateCards(!showPrivateCards)}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-slate-300 text-xs border border-tactical-700"
            >
              {showPrivateCards ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showPrivateCards ? 'Hide Cards' : 'Reveal Hand'}</span>
            </button>
          </div>
        </div>

        {cardErrorNotice && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 font-semibold">
            {cardErrorNotice}
          </div>
        )}

        {showPrivateCards ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {viewerHand.map((card) => (
              <div
                key={card.id}
                className="p-3.5 rounded-2xl border border-tactical-800 bg-tactical-900 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-white">{card.name}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                      {card.vespeneCost} Gas
                    </span>
                  </div>
                  <span className="text-[10px] text-cyan-400 font-medium block mb-1">
                    [{card.timing}]
                  </span>
                  <p className="text-[11px] text-slate-300 leading-snug">{card.effect}</p>
                </div>

                <div className="mt-3 pt-2 border-t border-tactical-800">
                  <button
                    onClick={() => handlePlayCard(card.id, activeViewerPlayer)}
                    disabled={viewerGas < card.vespeneCost}
                    className="w-full py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-tactical-950 text-xs font-bold transition-all"
                  >
                    Play Card ({card.vespeneCost} Gas)
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center rounded-2xl bg-tactical-900/40 border border-tactical-800 text-slate-400 text-xs">
            <span className="font-medium text-slate-300">Cards concealed for opponent privacy. </span>
            <button
              onClick={() => setShowPrivateCards(true)}
              className="text-cyan-400 font-bold hover:underline ml-1"
            >
              Reveal Hand
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
