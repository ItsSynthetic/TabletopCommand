'use client';

import React, { useState } from 'react';
import { RulebookManager } from '@/components/referee/RulebookManager';
import { RefereeWidget } from '@/components/referee/RefereeWidget';
import { GameSystem, RefereeChatMessage } from '@/lib/types';
import { ENABLE_W40K_MODE } from '@/lib/constants';
import { getSiteSettings } from '@/lib/storage';
import { SectionDisabledNotice } from '@/components/SectionDisabledNotice';
import { BookOpen, Sparkles, Shield, Radio } from 'lucide-react';

export default function RefereePage() {
  const [activeSystem, setActiveSystem] = useState<GameSystem>('starcraft_tmg');
  const [chatHistory, setChatHistory] = useState<RefereeChatMessage[]>([]);

  if (!getSiteSettings().enableRules) {
    return <SectionDisabledNotice sectionName="Rules" />;
  }

  const handleAddChat = (msg: RefereeChatMessage) => {
    setChatHistory((prev) => [...prev, msg]);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header Banner */}
      <div className="tabletop-card-active rounded-md p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center space-x-2 text-xs font-mono font-bold text-[#d99b26] uppercase tracking-widest mb-2">
              <BookOpen className="h-4 w-4" />
              <span>Official Rules Reference</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              Rules
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Search the StarCraft: TMG Core Rules and Mission guides, or ask the Command Pro Rules Referee for instant in-match rulings with citations.
            </p>
          </div>

          {/* System Indicator */}
          {ENABLE_W40K_MODE && (
          <div className="flex items-center space-x-1.5 p-1 rounded-2xl bg-tactical-900 border border-tactical-800">
            <button
              onClick={() => setActiveSystem('w40k_11e')}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeSystem === 'w40k_11e'
                  ? 'bg-amber-500 text-tactical-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span>Warhammer 40k 11th</span>
            </button>
            <button
              onClick={() => setActiveSystem('starcraft_tmg')}
              className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeSystem === 'starcraft_tmg'
                  ? 'bg-cyan-500 text-tactical-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="h-4 w-4" />
              <span>StarCraft: TMG</span>
            </button>
          </div>
          )}
        </div>
      </div>

      {/* Main Grid: Interactive Referee Chat & Rulebook Knowledge Base */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Referee Chat Widget */}
        <div className="lg:col-span-1 h-[650px]">
          <RefereeWidget
            gameSystem={activeSystem}
            round={1}
            activePlayerName="Player"
            phaseOrStep="General Rules Query"
            chatHistory={chatHistory}
            onAddChatMessage={handleAddChat}
          />
        </div>

        {/* Rulebook & Errata Manager */}
        <div className="lg:col-span-2">
          <RulebookManager />
        </div>
      </div>
    </div>
  );
}
