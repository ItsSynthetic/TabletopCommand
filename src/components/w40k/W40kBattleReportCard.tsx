'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { W40kGameState } from '@/lib/types';
import { getW40kTotalVp } from '@/lib/w40kEngine';
import { Trophy, Copy, CheckCircle2, Share2, Shield, Swords } from 'lucide-react';

interface W40kBattleReportCardProps {
  state: W40kGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onReopen?: () => void;
}

export function W40kBattleReportCard({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onReopen,
}: W40kBattleReportCardProps) {
  const [copied, setCopied] = useState(false);

  const p1Total = getW40kTotalVp(state, 1);
  const p2Total = getW40kTotalVp(state, 2);
  const p1Alive = state.p1Units.filter((u) => u.modelCount > 0);
  const p2Alive = state.p2Units.filter((u) => u.modelCount > 0);
  const p1PtsLeft = p1Alive.reduce((s, u) => s + u.points, 0);
  const p2PtsLeft = p2Alive.reduce((s, u) => s + u.points, 0);
  const winnerIdx = p1Total > p2Total ? 1 : p2Total > p1Total ? 2 : 0;
  const winnerText =
    winnerIdx === 1
      ? `${p1Name} (${p1Faction}) Wins!`
      : winnerIdx === 2
      ? `${p2Name} (${p2Faction}) Wins!`
      : 'Match Ended in a Draw!';

  const deployment = state.mapConfig?.deploymentMap || 'Crucible of Battle';
  const cap = state.pointsCap || 2000;

  const shareText = [
    `🏆 Warhammer 40,000 Battle Report — Tabletop Command`,
    `📍 ${deployment} (${cap} pts · Round ${state.battleRound})`,
    `⚔️ ${winnerText}`,
    `• ${p1Name} (${p1Faction}): ${p1Total} VP (Primary ${state.p1PrimaryVp} / Secondary ${state.p1SecondaryVp} / Paint ${state.p1PaintBonus ? 10 : 0}) · ${p1Alive.length}/${state.p1Units.length} units left`,
    `• ${p2Name} (${p2Faction}): ${p2Total} VP (Primary ${state.p2PrimaryVp} / Secondary ${state.p2SecondaryVp} / Paint ${state.p2PaintBonus ? 10 : 0}) · ${p2Alive.length}/${state.p2Units.length} units left`,
    `Play & track your matches free: https://tabletop-command.glenn-jones.workers.dev`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `WH40k Battle Report — ${winnerText}`, text: shareText });
        return;
      } catch {
        // fallback
      }
    }
    handleCopy();
  };

  return (
    <div className="tabletop-card-active rounded-md overflow-hidden shadow-2xl">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

      <div className="p-6 sm:p-8 space-y-6 text-center">
        <div className="space-y-2">
          <div className="flex justify-center">
            <div className="h-14 w-14 rounded-sm bg-[#202730] border border-[#d99b26]/60 flex items-center justify-center text-[#d99b26]">
              <Trophy className="h-7 w-7" />
            </div>
          </div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#d99b26] block">
            Warhammer 40,000 Battle Report · {deployment} · {cap} pts
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-white">{winnerText}</h2>
          <p className="text-xs text-slate-400">
            Final VP breakdown (Primary max 50 · Secondary max 40 · Battle Ready 10) recorded.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
          {/* P1 */}
          <div
            className={`p-4 rounded-md border space-y-3 ${
              winnerIdx === 1
                ? 'bg-[#17212b] border-[#d99b26] ring-1 ring-[#d99b26]/40'
                : 'bg-[#12171e] border-[#2b3440]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="font-black text-sm text-white truncate">{p1Name}</span>
                  {winnerIdx === 1 && (
                    <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase">
                      Winner
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-amber-400">
                  {p1Faction}{state.p1Detachment ? ` · ${state.p1Detachment}` : ''}
                </span>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-3xl font-black text-[#d99b26] leading-none">
                  {p1Total}
                </div>
                <span className="font-mono text-[10px] uppercase text-slate-400">VP</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#242d38] text-center font-mono text-[11px]">
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Primary</span>
                <strong className="text-white">{state.p1PrimaryVp}/50</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Secondary</span>
                <strong className="text-white">{state.p1SecondaryVp}/40</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Paint</span>
                <strong className="text-emerald-400">{state.p1PaintBonus ? '+10' : '0'}</strong>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span className="flex items-center space-x-1">
                <Shield className="h-3 w-3 text-[#d99b26]" />
                <span>Surviving Units:</span>
              </span>
              <strong className="text-slate-200 font-mono">
                {p1Alive.length}/{state.p1Units.length} ({p1PtsLeft} pts)
              </strong>
            </div>
          </div>

          {/* P2 */}
          <div
            className={`p-4 rounded-md border space-y-3 ${
              winnerIdx === 2
                ? 'bg-[#17212b] border-[#d99b26] ring-1 ring-[#d99b26]/40'
                : 'bg-[#12171e] border-[#2b3440]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="font-black text-sm text-white truncate">{p2Name}</span>
                  {winnerIdx === 2 && (
                    <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase">
                      Winner
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-sky-400">
                  {p2Faction}{state.p2Detachment ? ` · ${state.p2Detachment}` : ''}
                </span>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-3xl font-black text-sky-300 leading-none">
                  {p2Total}
                </div>
                <span className="font-mono text-[10px] uppercase text-slate-400">VP</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#242d38] text-center font-mono text-[11px]">
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Primary</span>
                <strong className="text-white">{state.p2PrimaryVp}/50</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Secondary</span>
                <strong className="text-white">{state.p2SecondaryVp}/40</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Paint</span>
                <strong className="text-emerald-400">{state.p2PaintBonus ? '+10' : '0'}</strong>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span className="flex items-center space-x-1">
                <Swords className="h-3 w-3 text-sky-400" />
                <span>Surviving Units:</span>
              </span>
              <strong className="text-slate-200 font-mono">
                {p2Alive.length}/{state.p2Units.length} ({p2PtsLeft} pts)
              </strong>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-4 border-t border-[#28313d]">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-white border border-[#d99b26]/60 font-mono text-xs font-bold uppercase"
          >
            {copied ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Copied for Discord / WhatsApp!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#d99b26]" />
                <span>Copy Battle Report</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex items-center space-x-1.5 px-4 py-2.5 rounded-sm bg-[#161b22] hover:bg-[#202730] text-slate-200 border border-[#323d4b] font-mono text-xs font-bold uppercase"
          >
            <Share2 className="h-4 w-4 text-[#d99b26]" />
            <span>Share</span>
          </button>

          <Link
            href="/"
            className="px-6 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-[#9e6f14]"
          >
            Return to Command Hub
          </Link>

          {onReopen && (
            <button
              type="button"
              onClick={onReopen}
              className="px-4 py-2.5 rounded-sm bg-[#12171e] hover:bg-[#1c232d] text-slate-400 hover:text-white text-xs font-mono border border-[#2b3440]"
            >
              Reopen Match
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
