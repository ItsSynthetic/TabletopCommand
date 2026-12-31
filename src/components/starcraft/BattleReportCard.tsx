'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { StarCraftGameState } from '@/lib/types';
import { calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import { calculateTotalActiveSupply } from '@/lib/starcraftEngine';
import { Trophy, Copy, CheckCircle2, Share2, Shield, Swords } from 'lucide-react';

interface BattleReportCardProps {
  state: StarCraftGameState;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  onReopen?: () => void;
}

function getFactionPortrait(faction: string): string {
  const f = (faction || '').toLowerCase();
  if (f.includes('zerg')) return '/portraits/zerg.jpg';
  if (f.includes('protoss')) return '/portraits/protoss.jpg';
  return '/portraits/terran.jpg';
}

export function BattleReportCard({
  state,
  p1Name,
  p2Name,
  p1Faction,
  p2Faction,
  onReopen,
}: BattleReportCardProps) {
  const [copied, setCopied] = useState(false);

  const mp = calculateStarCraftMatchPoints(state.p1Vp, state.p2Vp);
  const p1SurvivingSupply = calculateTotalActiveSupply(state.p1Units);
  const p2SurvivingSupply = calculateTotalActiveSupply(state.p2Units);
  const p1AliveSquads = state.p1Units.filter((u) => u.modelCount > 0);
  const p2AliveSquads = state.p2Units.filter((u) => u.modelCount > 0);
  const mapName = state.mapConfig?.mapName || 'Lost Temple';

  const winnerIndex = state.p1Vp > state.p2Vp ? 1 : state.p2Vp > state.p1Vp ? 2 : 0;
  const winnerText =
    winnerIndex === 1
      ? `${p1Name} (${p1Faction}) Wins!`
      : winnerIndex === 2
      ? `${p2Name} (${p2Faction}) Wins!`
      : 'Match Ended in a Draw!';

  const shareText = [
    `🏆 StarCraft: TMG Battle Report — Tabletop Command`,
    `📍 Map: ${mapName} (${state.mineralCap}M · Round ${state.activeRound})`,
    `⚔️ ${winnerText}`,
    `• ${p1Name} (${p1Faction}): ${state.p1Vp} VP | ${mp.p1Mp} MP | ${mp.p1Tp} TP | ${p1AliveSquads.length}/${state.p1Units.length} squads left (${p1SurvivingSupply} Supply)`,
    `• ${p2Name} (${p2Faction}): ${state.p2Vp} VP | ${mp.p2Mp} MP | ${mp.p2Tp} TP | ${p2AliveSquads.length}/${state.p2Units.length} squads left (${p2SurvivingSupply} Supply)`,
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

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `StarCraft: TMG Battle Report — ${winnerText}`,
          text: shareText,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <div className="tabletop-card-active rounded-md overflow-hidden shadow-2xl">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

      <div className="p-6 sm:p-8 space-y-6 text-center">
        {/* Trophy Header */}
        <div className="space-y-2">
          <div className="flex justify-center">
            <div className="h-14 w-14 rounded-sm bg-[#202730] border border-[#d99b26]/60 flex items-center justify-center text-[#d99b26]">
              <Trophy className="h-7 w-7" />
            </div>
          </div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#d99b26] block">
            Official Battle Report · {mapName} · {state.mineralCap}M · Round {state.activeRound}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-white">{winnerText}</h2>
          <p className="text-xs text-slate-400">
            Final scores, Match Points, and Club/Tournament standings have been saved to Cloudflare.
          </p>
        </div>

        {/* Commander Score Cards with Portraits */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
          {/* Player 1 */}
          <div
            className={`p-4 rounded-md border space-y-3 ${
              winnerIndex === 1
                ? 'bg-[#17212b] border-[#d99b26] ring-1 ring-[#d99b26]/40'
                : 'bg-[#12171e] border-[#2b3440]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center space-x-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getFactionPortrait(p1Faction)}
                  alt={p1Faction}
                  className="h-11 w-11 rounded-sm object-cover border border-cyan-500/50 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-black text-sm text-white truncate">{p1Name}</span>
                    {winnerIndex === 1 && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase">
                        Winner
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-cyan-400">{p1Faction}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-3xl font-black text-cyan-300 leading-none">
                  {state.p1Vp}
                </div>
                <span className="font-mono text-[10px] uppercase text-slate-400">VP</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#242d38] text-center font-mono text-[11px]">
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">MP</span>
                <strong className="text-white">{mp.p1Mp}</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">TP</span>
                <strong className="text-white">{mp.p1Tp}</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Supply Left</span>
                <strong className="text-emerald-400">{p1SurvivingSupply}</strong>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span className="flex items-center space-x-1">
                <Shield className="h-3 w-3 text-cyan-400" />
                <span>Surviving Squads:</span>
              </span>
              <strong className="text-slate-200 font-mono">
                {p1AliveSquads.length} / {state.p1Units.length}
              </strong>
            </div>
          </div>

          {/* Player 2 */}
          <div
            className={`p-4 rounded-md border space-y-3 ${
              winnerIndex === 2
                ? 'bg-[#1f172b] border-[#d99b26] ring-1 ring-[#d99b26]/40'
                : 'bg-[#12171e] border-[#2b3440]'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center space-x-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getFactionPortrait(p2Faction)}
                  alt={p2Faction}
                  className="h-11 w-11 rounded-sm object-cover border border-purple-500/50 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-black text-sm text-white truncate">{p2Name}</span>
                    {winnerIndex === 2 && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase">
                        Winner
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-purple-400">{p2Faction}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-3xl font-black text-purple-300 leading-none">
                  {state.p2Vp}
                </div>
                <span className="font-mono text-[10px] uppercase text-slate-400">VP</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#242d38] text-center font-mono text-[11px]">
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">MP</span>
                <strong className="text-white">{mp.p2Mp}</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">TP</span>
                <strong className="text-white">{mp.p2Tp}</strong>
              </div>
              <div className="bg-[#0e1318] rounded-sm py-1.5">
                <span className="text-slate-400 block text-[9px]">Supply Left</span>
                <strong className="text-emerald-400">{p2SurvivingSupply}</strong>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span className="flex items-center space-x-1">
                <Swords className="h-3 w-3 text-purple-400" />
                <span>Surviving Squads:</span>
              </span>
              <strong className="text-slate-200 font-mono">
                {p2AliveSquads.length} / {state.p2Units.length}
              </strong>
            </div>
          </div>
        </div>

        {/* Share & Navigation Buttons */}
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
            onClick={handleNativeShare}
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
