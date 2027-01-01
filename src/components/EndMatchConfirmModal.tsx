'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Trophy,
  Trash2,
  RotateCcw,
  X,
  CheckCircle2,
  Flag,
  ShieldAlert,
} from 'lucide-react';

import { GameSystem } from '@/lib/types';

export type EndMatchActionType =
  | 'finish_current_vp'
  | 'concede_p1_wins'
  | 'concede_p2_wins'
  | 'restart_setup'
  | 'cancel_abandon';

interface EndMatchConfirmModalProps {
  roomCode: string;
  gameSystem?: GameSystem;
  roundNumber: number;
  maxRounds: number;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  p1Vp: number;
  p2Vp: number;
  isPreGameSetup?: boolean;
  onConfirmAction: (action: EndMatchActionType) => void;
  onClose: () => void;
}

export function EndMatchConfirmModal({
  roomCode,
  gameSystem = 'starcraft_tmg',
  roundNumber,
  maxRounds,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  p1Vp,
  p2Vp,
  isPreGameSetup = false,
  onConfirmAction,
  onClose,
}: EndMatchConfirmModalProps) {
  // 2-Step Double-Check State: null = Step 1 (Choose action), non-null = Step 2 (Mandatory Double-Check)
  const [pendingConfirmation, setPendingConfirmation] = useState<EndMatchActionType | null>(null);
  const is40k = gameSystem === 'w40k_11e';
  const isNecro = gameSystem === 'necromunda';

  const actionMeta: Record<
    EndMatchActionType,
    { title: string; subtitle: string; warning: string; tone: 'emerald' | 'amber' | 'rose' }
  > = {
    finish_current_vp: {
      title: `End & Score Match Now (${p1Name} ${p1Vp} VP vs ${p2Name} ${p2Vp} VP)`,
      subtitle: isNecro
        ? 'Finalize the Underhive skirmish at current Scenario VP and open the Post-Battle Casualty & Lasting Injury Ledger.'
        : is40k
          ? 'Finalize match at current Victory Points (Primary + Secondary + Battle-Ready Paint) and open the Battle Report Card.'
          : 'Finalize match at current Victory Points and calculate Match Points (MP) & Tournament Points (TP).',
      warning: `This will conclude Round ${roundNumber} of ${maxRounds} immediately and lock in the final score (${p1Vp} VP to ${p2Vp} VP).`,
      tone: 'emerald',
    },
    concede_p1_wins: {
      title: `${p2Name} Concedes — Award Victory to ${p1Name}`,
      subtitle: isNecro
        ? `${p2Name} (${p2Faction}) flees the turf — ${p1Name} (${p1Faction}) wins the Underhive skirmish.`
        : is40k
          ? `${p1Name} (${p1Faction}) wins by concession and locks the Battle Report.`
          : `${p1Name} (${p1Faction}) wins by concession (+15 VP / 3-0 Match Points).`,
      warning: `Double-check: Are you sure ${p2Name} is conceding the battle to ${p1Name}?`,
      tone: 'amber',
    },
    concede_p2_wins: {
      title: `${p1Name} Concedes — Award Victory to ${p2Name}`,
      subtitle: isNecro
        ? `${p1Name} (${p1Faction}) flees the turf — ${p2Name} (${p2Faction}) wins the Underhive skirmish.`
        : is40k
          ? `${p2Name} (${p2Faction}) wins by concession and locks the Battle Report.`
          : `${p2Name} (${p2Faction}) wins by concession (+15 VP / 3-0 Match Points).`,
      warning: `Double-check: Are you sure ${p1Name} is conceding the battle to ${p2Name}?`,
      tone: 'amber',
    },
    restart_setup: {
      title: 'Restart Pre-Game Setup Wizard',
      subtitle: isNecro
        ? 'Keep this Room Code, but return to Step 1 to re-select Underhive Sector, Credits Cap, Scenario, or Gangs.'
        : is40k
          ? 'Keep this Room Code, but return to Step 1 to re-select Deployment, Battle Size, or Armies.'
          : 'Keep this Room Code, but return to Step 1 to re-select Map, Mineral Cap, or Armies.',
      warning: 'Double-check: Current round progress and casualties in this room will be reset back to Pre-Game Setup.',
      tone: 'amber',
    },
    cancel_abandon: {
      title: 'Cancel & Scrap Match Completely',
      subtitle: 'Discard this match, remove it from Active Games, and return to the Command Hub.',
      warning: `Double-check: This will permanently scrap Room ${roomCode} without recording a result and return you to the Command Hub.`,
      tone: 'rose',
    },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03070b]/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg sc-console-active rounded-md border-2 border-amber-500/60 p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#183446] pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="h-9 w-9 rounded-sm bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400 block">
                {pendingConfirmation ? 'STEP 2 OF 2: DOUBLE-CHECK CONFIRMATION' : `MATCH CONTROL // ROOM ${roomCode}`}
              </span>
              <h3 className="text-base sm:text-lg font-black text-white">
                {pendingConfirmation ? 'Confirm Your Selection' : 'End, Concede, or Cancel Match'}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-slate-400 hover:text-white border border-[#1d3d52]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* STEP 1: SELECT WHICH END / CANCEL OPTION */}
        {!pendingConfirmation ? (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-300 leading-relaxed">
              Select how you would like to end or reset this game. You will be asked to <strong>double-check</strong> on the next screen so nothing is lost by accident.
            </p>

            {!isPreGameSetup && (
              <>
                <button
                  type="button"
                  onClick={() => setPendingConfirmation('finish_current_vp')}
                  className="w-full p-3.5 rounded-sm bg-[#071a16] hover:bg-[#0b2922] border border-emerald-500/40 text-left transition-all flex items-start space-x-3"
                >
                  <Trophy className="h-5 w-5 text-[#38f288] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-mono text-xs font-black text-[#38f288] uppercase block">
                      1. Score &amp; Conclude Match at Current VP
                    </span>
                    <span className="text-xs text-slate-300 block mt-0.5">
                      Finalize game now ({p1Name}: {p1Vp} VP vs {p2Name}: {p2Vp} VP) and view final Victory &amp; Match Points.
                    </span>
                  </div>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingConfirmation('concede_p1_wins')}
                    className="p-3 rounded-sm bg-[#0b1824] hover:bg-[#122638] border border-cyan-500/40 text-left transition-all"
                  >
                    <div className="flex items-center space-x-1.5 text-cyan-300 font-mono text-xs font-bold">
                      <Flag className="h-3.5 w-3.5" />
                      <span>{p2Name} Concedes</span>
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Award 3-0 MP win to {p1Name}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPendingConfirmation('concede_p2_wins')}
                    className="p-3 rounded-sm bg-[#0b1824] hover:bg-[#122638] border border-purple-500/40 text-left transition-all"
                  >
                    <div className="flex items-center space-x-1.5 text-purple-300 font-mono text-xs font-bold">
                      <Flag className="h-3.5 w-3.5" />
                      <span>{p1Name} Concedes</span>
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Award 3-0 MP win to {p2Name}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPendingConfirmation('restart_setup')}
                  className="w-full p-3 rounded-sm bg-[#0b1824] hover:bg-[#122638] border border-amber-500/30 text-left transition-all flex items-start space-x-3"
                >
                  <RotateCcw className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-mono text-xs font-bold text-amber-300 uppercase block">
                      Restart Pre-Game Setup Wizard
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5">
                      Re-configure map, mineral cap, or armies from Step 1.
                    </span>
                  </div>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setPendingConfirmation('cancel_abandon')}
              className="w-full p-3.5 rounded-sm bg-[#240e13] hover:bg-[#36141b] border border-rose-500/50 text-left transition-all flex items-start space-x-3"
            >
              <Trash2 className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-mono text-xs font-black text-rose-300 uppercase block">
                  Cancel &amp; Scrap Match (Exit to Command Hub)
                </span>
                <span className="text-xs text-rose-200/80 block mt-0.5">
                  Abandon this game completely, clear it from Active Games, and return to the main menu.
                </span>
              </div>
            </button>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-slate-300 text-xs font-mono font-bold border border-[#1d3d52]"
              >
                Resume Playing
              </button>
            </div>
          </div>
        ) : (
          /* STEP 2: MANDATORY DOUBLE-CHECK SCREEN */
          <div className="space-y-4">
            <div className="p-4 rounded-sm bg-amber-950/35 border-2 border-amber-500/60 space-y-2">
              <div className="flex items-center space-x-2 text-amber-300 font-mono text-xs font-black uppercase">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                <span>Double-Check Before Confirming</span>
              </div>
              <h4 className="text-sm font-bold text-white">
                {actionMeta[pendingConfirmation].title}
              </h4>
              <p className="text-xs text-amber-100 leading-relaxed">
                {actionMeta[pendingConfirmation].warning}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirmation(null)}
                className="px-4 py-2.5 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-slate-200 text-xs font-mono font-bold border border-[#1d3d52]"
              >
                ← No, Go Back
              </button>

              <button
                type="button"
                onClick={() => onConfirmAction(pendingConfirmation)}
                className={`flex items-center space-x-2 px-5 py-2.5 rounded-sm font-mono font-black text-xs uppercase shadow-lg ${
                  actionMeta[pendingConfirmation].tone === 'rose'
                    ? 'bg-rose-500 hover:bg-rose-400 text-[#050a0e]'
                    : actionMeta[pendingConfirmation].tone === 'emerald'
                    ? 'bg-[#38f288] hover:bg-emerald-300 text-[#050a0e]'
                    : 'bg-amber-400 hover:bg-amber-300 text-[#050a0e]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Yes, Confirm &amp; Execute</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
