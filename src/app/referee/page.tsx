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
import { PageHeroBanner } from '@/components/PageHeroBanner';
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
      {/* Cinematic Rules Banner */}
      <PageHeroBanner
        scene="table"
        gameOverride={activeSystem}
        eyebrow={`Official Rules Reference · ${activeDef.name}`}
        title="Rules & Referee"
        description={`Search ${activeDef.name} Core Rules and Mission guides, or ask the Command Pro Rules Referee for instant in-match rulings with citations.`}
        actions={
          <GameSystemSwitcher
            variant="banner"
            value={activeSystem}
            onChange={(sys) => setActiveSystem(sys)}
          />
        }
      />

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
