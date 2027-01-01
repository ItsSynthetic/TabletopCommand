'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { getCurrentUser, getActiveMatch, getSiteSettings } from '@/lib/storage';
import { GAME_CHANGED_EVENT, getActiveGameSystem } from '@/lib/gameSystems';
import { GameSystem, MatchRoom, UserAccount } from '@/lib/types';
import {
  Scale,
  X,
  Send,
  Sparkles,
  BookOpen,
  AlertTriangle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';

interface RefereeAnswer {
  answer: string;
  ruling: 'ALLOWED' | 'PROHIBITED' | 'CONDITIONAL';
  citation?: {
    sourceDocument: string;
    sectionTitle: string;
    pageNumber?: number;
    exactSnippet?: string;
  };
  tacticalAdvice?: string;
}

interface QuotaInfo {
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
}

const SC_QUICK_PROMPTS = [
  'How does Flame Wall AoE hit [Light] units?',
  'When do Protoss Shields recharge?',
  'Can a unit spend more than 1 Surge per activation?',
  'How does Objective 3" Supply scoring work?',
];

const W40K_QUICK_PROMPTS = [
  'How does Overwatch work in the Movement phase?',
  'When does Battle-shock get tested?',
  'How does Benefit of Cover affect AP 0 attacks?',
];

const NECRO_QUICK_PROMPTS = [
  'How does Pinning & Standing Up work?',
  'How do Bottle Tests and Voluntary Bottling work?',
  'What happens when Flesh Wounds drop Toughness to 0?',
  'How does Group Activation work for Leaders?',
];

export function FloatingAiRulesWidget() {
  const pathname = usePathname();
  const [user, setUser] = useState<UserAccount | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchRoom | null>(null);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RefereeAnswer | null>(null);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [workspaceSystem, setWorkspaceSystem] = useState<GameSystem>('starcraft_tmg');
  const [manualSystem, setManualSystem] = useState<GameSystem | null>(null);

  const syncUserAndMatch = useCallback(() => {
    setUser(getCurrentUser());
    setActiveMatch(getActiveMatch());
    setWorkspaceSystem(getActiveGameSystem(getSiteSettings()));
  }, []);

  useEffect(() => {
    syncUserAndMatch();
    const onGameChanged = () => {
      setWorkspaceSystem(getActiveGameSystem(getSiteSettings()));
      setManualSystem(null);
    };
    window.addEventListener('tabletop-settings-changed', syncUserAndMatch);
    window.addEventListener(GAME_CHANGED_EVENT, onGameChanged);
    window.addEventListener('storage', syncUserAndMatch);
    return () => {
      window.removeEventListener('tabletop-settings-changed', syncUserAndMatch);
      window.removeEventListener(GAME_CHANGED_EVENT, onGameChanged);
      window.removeEventListener('storage', syncUserAndMatch);
    };
  }, [pathname, syncUserAndMatch]);

  const isProOrAdmin = Boolean(user && (user.tier === 'pro' || user.role === 'admin'));

  // Fetch live remaining quota when drawer opens
  useEffect(() => {
    if (!open || !isProOrAdmin) return;
    fetch('/api/referee', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.quota) setQuota(data.quota);
      })
      .catch(() => {});
  }, [open, isProOrAdmin]);

  // Hide on /auth login screen or for non-Pro users
  if (!isProOrAdmin || pathname?.startsWith('/auth')) {
    return null;
  }

  const gameSystem: GameSystem = manualSystem || activeMatch?.gameSystem || workspaceSystem;
  const gameLabel =
    gameSystem === 'necromunda'
      ? 'Necromunda (Underhive)'
      : gameSystem === 'w40k_11e'
        ? 'Warhammer 40k (11th)'
        : 'StarCraft: TMG';
  const quickPrompts =
    gameSystem === 'necromunda'
      ? NECRO_QUICK_PROMPTS
      : gameSystem === 'w40k_11e'
        ? W40K_QUICK_PROMPTS
        : SC_QUICK_PROMPTS;

  const handleAsk = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || loading) return;

    if (promptText) setQuestion(promptText);
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/referee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          gameSystem,
          question: q,
          activeContext: activeMatch
            ? {
                round: activeMatch.roundNumber,
                activePlayerName:
                  activeMatch.currentTurnTimerActivePlayer === 1
                    ? activeMatch.p1Name
                    : activeMatch.p2Name,
                phaseOrStep:
                  activeMatch.necromundaState?.phase ||
                  activeMatch.starcraftState?.currentGuidedStep ||
                  activeMatch.w40kState?.phase ||
                  'General Play',
              }
            : { round: 1, phaseOrStep: 'General Play' },
        }),
      });

      const data = await res.json();
      if (data.quota) setQuota(data.quota);

      if (!res.ok) {
        setError(data.error || 'Could not process rules question.');
        return;
      }

      if (data.refereeResponse) {
        setResult(data.refereeResponse);
      }
    } catch {
      setError('Unable to reach the AI Rules Referee right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Hovering Trigger Button (Bottom-Right) */}
      {!open && (
        <button
          type="button"
          onClick={() => {
            syncUserAndMatch();
            setOpen(true);
          }}
          title="Command Pro AI Rules Search"
          aria-label="Open Command Pro AI Rules Search"
          className="fixed bottom-5 right-5 z-40 group flex items-center space-x-2 rounded-full bg-[#161b22] hover:bg-[#1f2630] border-2 border-[#d99b26] px-4 py-3 text-white shadow-[0_8px_30px_rgba(0,0,0,0.65)] transition-all hover:scale-105 active:scale-95"
        >
          <div className="relative flex items-center justify-center">
            <Scale className="h-5 w-5 text-[#d99b26]" />
            <Sparkles className="h-2.5 w-2.5 text-amber-300 absolute -top-1 -right-1.5" />
          </div>
          <span className="font-mono text-xs font-black uppercase tracking-wider text-white hidden sm:inline">
            AI Rules
          </span>
          <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] font-mono text-[9px] font-black uppercase">
            PRO
          </span>
        </button>
      )}

      {/* Floating Rules Referee Panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Command Pro AI Rules Search"
          className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:w-[420px] max-h-[82vh] flex flex-col rounded-md bg-[#161b22] border border-[#d99b26]/70 shadow-2xl overflow-hidden"
        >
          {/* Top Brass Bar */}
          <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

          {/* Header */}
          <div className="px-4 py-3 bg-[#1d242d] border-b border-[#2b3440] flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center space-x-2">
                <Scale className="h-4 w-4 text-[#d99b26]" />
                <span className="font-mono text-xs font-black uppercase tracking-wider text-white">
                  AI Rules Referee
                </span>
                <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26]/20 border border-[#d99b26]/50 font-mono text-[9px] font-bold uppercase text-[#d99b26]">
                  PRO
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                {gameLabel}
                {activeMatch ? ` · Room ${activeMatch.roomCode} (Rd ${activeMatch.roundNumber})` : ''}
              </p>
            </div>

            <div className="flex items-center space-x-2">
              {quota && (
                <span
                  title="Fair-use rolling 24-hour AI search limit"
                  className="px-2 py-1 rounded-sm bg-[#11151b] border border-[#2b3440] font-mono text-[10px] text-slate-300"
                >
                  <span className={quota.remainingToday <= 5 ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold'}>
                    {quota.remainingToday}
                  </span>
                  /{quota.dailyLimit} left
                </span>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Rules Search"
                className="p-1.5 rounded-sm bg-[#202730] hover:bg-[#2c3643] text-slate-400 hover:text-white border border-[#323d4b]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
            {/* System Switcher Pill */}
            <div className="flex items-center justify-between gap-2 p-1 rounded-sm bg-[#11151b] border border-[#28313d]">
              <button
                type="button"
                onClick={() => {
                  setManualSystem('starcraft_tmg');
                  setResult(null);
                  setError(null);
                }}
                className={`flex-1 py-1 rounded-sm font-mono text-[10px] font-bold uppercase transition-colors ${
                  gameSystem === 'starcraft_tmg'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                StarCraft: TMG
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualSystem('w40k_11e');
                  setResult(null);
                  setError(null);
                }}
                className={`flex-1 py-1 rounded-sm font-mono text-[10px] font-bold uppercase transition-colors ${
                  gameSystem === 'w40k_11e'
                    ? 'bg-[#d99b26]/25 text-[#d99b26] border border-[#d99b26]/50'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                WH40k
              </button>
              <button
                type="button"
                onClick={() => {
                  setManualSystem('necromunda');
                  setResult(null);
                  setError(null);
                }}
                className={`flex-1 py-1 rounded-sm font-mono text-[10px] font-bold uppercase transition-colors ${
                  gameSystem === 'necromunda'
                    ? 'bg-orange-500/25 text-orange-300 border border-orange-500/50'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Necromunda
              </button>
            </div>

            {/* Scope Notice */}
            <div className="flex items-start space-x-2 p-2.5 rounded-sm bg-[#11151b] border border-[#28313d] text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Scoped strictly to <strong className="text-slate-200">{gameLabel}</strong> rules, units, abilities, and match adjudication.
              </span>
            </div>

            {/* Quick-Ask Chips */}
            {!result && !loading && (
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Quick Table Questions
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleAsk(p)}
                      className="text-left text-[11px] px-2.5 py-1.5 rounded-sm bg-[#1b222c] hover:bg-[#242d3a] border border-[#2e3a48] text-slate-200 transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div className="flex items-center justify-center space-x-2 py-8 text-xs font-mono text-[#d99b26]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Consulting {gameLabel} rulebook...</span>
              </div>
            )}

            {/* Error / Off-Topic Guardrail Alert */}
            {error && (
              <div className="p-3 rounded-sm bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-start space-x-2">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Ruling Result */}
            {result && (
              <div className="rounded-sm bg-[#11151b] border border-[#2f3a47] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Official Ruling
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-sm font-mono text-[10px] font-black uppercase border ${
                      result.ruling === 'ALLOWED'
                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-600/50'
                        : result.ruling === 'PROHIBITED'
                        ? 'bg-rose-950/70 text-rose-300 border-rose-600/50'
                        : 'bg-amber-950/70 text-amber-300 border-amber-600/50'
                    }`}
                  >
                    {result.ruling}
                  </span>
                </div>

                <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-line">
                  {result.answer}
                </p>

                {result.citation && (
                  <div className="p-2.5 rounded-sm bg-[#181e26] border border-[#2a3441] text-[11px] space-y-1">
                    <div className="flex items-center space-x-1.5 font-mono text-[10px] font-bold text-[#d99b26]">
                      <BookOpen className="h-3 w-3" />
                      <span>
                        {result.citation.sourceDocument} · {result.citation.sectionTitle}
                        {result.citation.pageNumber ? ` (p. ${result.citation.pageNumber})` : ''}
                      </span>
                    </div>
                    {result.citation.exactSnippet && (
                      <p className="text-slate-400 italic text-[10px] leading-snug">
                        &ldquo;{result.citation.exactSnippet}&rdquo;
                      </p>
                    )}
                  </div>
                )}

                {result.tacticalAdvice && (
                  <p className="text-[11px] text-sky-300/90 border-t border-[#222a34] pt-2">
                    <span className="font-mono font-bold uppercase text-[10px] text-sky-400 mr-1">
                      Note:
                    </span>
                    {result.tacticalAdvice}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="p-3 bg-[#11151b] border-t border-[#28313d] flex items-center space-x-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={400}
              placeholder={`Ask a ${gameLabel} rules question...`}
              className="flex-1 px-3 py-2 rounded-sm bg-[#181e26] border border-[#323d4b] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#d99b26]"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 3 || (quota !== null && quota.remainingToday <= 0)}
              className="p-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] disabled:opacity-40 transition-colors shrink-0"
              aria-label="Search rules"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
