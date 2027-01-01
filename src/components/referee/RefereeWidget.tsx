'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Send,
  BookOpen,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  Lightbulb,
  Crown,
  Lock,
} from 'lucide-react';
import { GameSystem, RefereeChatMessage } from '@/lib/types';
import { getStoredByokKey, isProUser, getCurrentUser, signInOrRegisterUser, updateCurrentUser } from '@/lib/storage';
import { getSupabase } from '@/lib/supabase';

interface RefereeWidgetProps {
  gameSystem: GameSystem;
  round: number;
  activePlayerName: string;
  phaseOrStep: string;
  selectedUnitName?: string;
  targetUnitName?: string;
  chatHistory: RefereeChatMessage[];
  onAddChatMessage: (msg: RefereeChatMessage) => void;
}

export function RefereeWidget({
  gameSystem,
  round,
  activePlayerName,
  phaseOrStep,
  selectedUnitName,
  targetUnitName,
  chatHistory,
  onAddChatMessage,
}: RefereeWidgetProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasProAccess, setHasProAccess] = useState(false);

  useEffect(() => {
    setHasProAccess(isProUser());
  }, []);

  const handleActivateProDemo = () => {
    let u = getCurrentUser();
    if (!u) {
      u = signInOrRegisterUser('commander', 'Commander', undefined, 'direct', 'Melbourne, Victoria');
    }
    updateCurrentUser({ tier: 'pro' });
    setHasProAccess(true);
  };

  if (!hasProAccess) {
    return (
      <div className="flex flex-col justify-between h-full sc-console rounded-md p-5 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-[#183446] pb-3">
            <div className="flex items-center space-x-2">
              <Lock className="h-5 w-5 text-amber-400" />
              <div>
                <h3 className="text-sm font-mono font-black uppercase text-white">
                  AI Rules Referee
                </h3>
                <span className="text-[10px] font-mono text-amber-400 uppercase font-bold">
                  Command Pro Tier Required
                </span>
              </div>
            </div>
            <Crown className="h-5 w-5 text-amber-400" />
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Your <strong>Free Account</strong> includes unlimited games, Guided &amp; Scorekeeper modes, saved armies, photo snapshots, and static rulebook browsing.
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            Upgrade to <strong>Command Pro</strong> to ask live natural-language rules questions powered by <strong>Gemini 2.5 Flash</strong> with exact rulebook page citations.
          </p>
        </div>

        <div className="space-y-2 pt-2 border-t border-[#183446]">
          <button
            onClick={handleActivateProDemo}
            className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#050a0e] font-mono font-black text-xs uppercase"
          >
            <Crown className="h-4 w-4" />
            <span>Unlock Command Pro (Demo)</span>
          </button>
          <Link
            href="/auth"
            className="block w-full text-center py-2 rounded-sm bg-[#0c1b26] hover:bg-[#132939] text-cyan-300 text-xs font-mono border border-[#1d3d52]"
          >
            View Plans &amp; Account Settings →
          </Link>
        </div>
      </div>
    );
  }

  const quickQuestionsW40k = [
    'Can my unit shoot after Advancing this turn?',
    'What happens if I roll a 1 on a [HAZARDOUS] test?',
    'How is the Fights First step resolved between charging units?',
    'Does this ruin block line of sight completely?',
  ];

  const quickQuestionsSC = [
    'Does elevation level 2 give line of sight over low hills?',
    'Can I play a Reaction Tactical Card after having Passed?',
    'How is dynamic supply calculated when a squad loses models?',
    'Do Massive units gain bonus supply for objective control?',
  ];

  const quickQuestionsNecro = [
    'Can a Pinned fighter Stand Up and Shoot in the same activation?',
    'How does a Bottle Test work in the End Phase?',
    'What happens when Flesh Wounds reduce Toughness to 0?',
    'How does Group Activation work for Leaders and Champions?',
  ];

  const quickQuestions =
    gameSystem === 'necromunda'
      ? quickQuestionsNecro
      : gameSystem === 'w40k_11e'
        ? quickQuestionsW40k
        : quickQuestionsSC;

  const handleAsk = async (queryText: string) => {
    if (!queryText.trim() || loading) return;
    setLoading(true);
    setError(null);

    const userMsg: RefereeChatMessage = {
      id: `chat_${Date.now()}`,
      sender: 'player1',
      senderName: activePlayerName || 'Player',
      message: queryText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    onAddChatMessage(userMsg);
    setQuestion('');

    try {
      const byokKey = getStoredByokKey();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-user-tier': 'pro',
        ...(byokKey ? { 'x-gemini-api-key': byokKey } : {}),
      };
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.auth.getSession();
        if (data.session?.access_token) {
          headers['Authorization'] = `Bearer ${data.session.access_token}`;
        }
      }
      const res = await fetch('/api/referee', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          gameSystem,
          question: queryText,
          byokApiKey: byokKey,
          activeContext: {
            round,
            activePlayerName,
            phaseOrStep,
            selectedUnitName,
            targetUnitName,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Referee request failed.');
      }

      const ruling = data.refereeResponse;
      const refMsg: RefereeChatMessage = {
        id: `chat_ref_${Date.now()}`,
        sender: 'referee',
        senderName: 'Gemini Rules Referee',
        message: ruling.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citation: ruling.citation,
        tacticalAdvice: ruling.tacticalAdvice,
      };
      onAddChatMessage(refMsg);
    } catch (err: any) {
      console.error('Referee error:', err);
      setError(err.message || 'Failed to reach rules referee.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-tactical-800">
        <div className="flex items-center space-x-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-cyan-500 p-0.5">
            <div className="flex h-full w-full items-center justify-center rounded-[9px] bg-tactical-950">
              <Sparkles className="h-4 w-4 text-amber-400" />
            </div>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center space-x-1.5">
              <span>Grounded Rules Referee</span>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded border border-amber-500/30">
                Gemini 2.5 Flash
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">Context: R{round} • {phaseOrStep}</p>
          </div>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="py-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center space-x-1">
          <HelpCircle className="h-3 w-3 text-cyan-400" />
          <span>Quick Contextual Questions</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {quickQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleAsk(q)}
              disabled={loading}
              className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-tactical-900 hover:bg-tactical-800 text-slate-300 hover:text-white border border-tactical-800 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Shared Chat Feed */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 min-h-[220px] max-h-[380px] my-2">
        {chatHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 text-slate-500">
            <BookOpen className="h-8 w-8 text-slate-600 mb-2" />
            <p className="text-xs font-medium">No rules questions asked yet.</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Ask about weapon tags, terrain line-of-sight, or phase sequencing.
            </p>
          </div>
        ) : (
          chatHistory.map((item) => {
            const isReferee = item.sender === 'referee';
            return (
              <div
                key={item.id}
                className={`p-3 rounded-xl border text-xs leading-relaxed ${
                  isReferee
                    ? 'border-amber-500/40 bg-amber-950/20 text-slate-200'
                    : 'border-tactical-800 bg-tactical-900 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between font-semibold mb-1">
                  <span className={isReferee ? 'text-amber-400 flex items-center space-x-1' : 'text-slate-400'}>
                    {isReferee && <Sparkles className="h-3.5 w-3.5 inline mr-1" />}
                    <span>{item.senderName}</span>
                  </span>
                  <span className="text-[10px] text-slate-500">{item.timestamp}</span>
                </div>

                <p className="text-slate-200 whitespace-pre-line">{item.message}</p>

                {/* Grounded Rulebook Citation */}
                {item.citation && (
                  <div className="mt-2.5 rounded-lg border border-cyan-500/30 bg-cyan-950/30 p-2 text-[11px] text-cyan-200">
                    <div className="flex items-center space-x-1 font-bold text-cyan-300">
                      <BookOpen className="h-3 w-3" />
                      <span>
                        {item.citation.sourceDocument} — {item.citation.sectionTitle}
                        {item.citation.pageNumber ? ` (p. ${item.citation.pageNumber})` : ''}
                      </span>
                    </div>
                    {item.citation.exactSnippet && (
                      <p className="mt-1 italic text-slate-300 pl-2 border-l border-cyan-500/40">
                        &quot;{item.citation.exactSnippet}&quot;
                      </p>
                    )}
                  </div>
                )}

                {/* Tactical Tip */}
                {item.tacticalAdvice && (
                  <div className="mt-2 flex items-start space-x-1.5 text-[11px] text-amber-300">
                    <Lightbulb className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{item.tacticalAdvice}</span>
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-950/20 text-xs text-amber-300 flex items-center space-x-2">
            <RefreshCw className="h-4 w-4 animate-spin text-amber-400" />
            <span>Consulting rulebooks...</span>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-xl border border-rose-500/30 bg-rose-950/20 text-xs text-rose-300 flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(question);
        }}
        className="mt-2 flex items-center space-x-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={`Ask rule question (e.g. "Can I shoot after falling back?")...`}
          className="flex-1 rounded-xl border border-tactical-700 bg-tactical-900 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
        />
        <button
          type="submit"
          disabled={!question.trim() || loading}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-tactical-950 shadow-md shadow-amber-500/20 transition-all shrink-0"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
