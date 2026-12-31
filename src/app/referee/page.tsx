'use client';

import React, { useState, useEffect } from 'react';
import { RulebookManager } from '@/components/referee/RulebookManager';
import { RefereeWidget } from '@/components/referee/RefereeWidget';
import { GameSystemSwitcher } from '@/components/GameSystemSwitcher';
import { GameSystem, RefereeChatMessage } from '@/lib/types';
import { getSiteSettings } from '@/lib/storage';
import {
  GAME_CHANGED_EVENT,
  getActiveGameSystem,
  getGameSystemDef,
} from '@/lib/gameSystems';
import { SectionDisabledNotice } from '@/components/SectionDisabledNotice';
import { BookOpen } from 'lucide-react';

export default function RefereePage() {
  const [activeSystem, setActiveSystem] = useState<GameSystem>('starcraft_tmg');
  const [chatHistory, setChatHistory] = useState<RefereeChatMessage[]>([]);

  useEffect(() => {
    const sync = () => {
      setActiveSystem(getActiveGameSystem(getSiteSettings()));
    };
    sync();
    window.addEventListener(GAME_CHANGED_EVENT, sync);
    window.addEventListener('tabletop-settings-changed', sync);
    return () => {
      window.removeEventListener(GAME_CHANGED_EVENT, sync);
      window.removeEventListener('tabletop-settings-changed', sync);
    };
  }, []);

  if (!getSiteSettings().enableRules) {
    return <SectionDisabledNotice sectionName="Rules" />;
  }

  const activeDef = getGameSystemDef(activeSystem);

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
              <span>Official Rules Reference · {activeDef.name}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              Rules &amp; Referee
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Search {activeDef.name} Core Rules and Mission guides, or ask the Command Pro Rules Referee for instant in-match rulings with citations.
            </p>
          </div>

          {/* Synced System Switcher */}
          <GameSystemSwitcher
            variant="banner"
            value={activeSystem}
            onChange={(sys) => setActiveSystem(sys)}
          />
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
