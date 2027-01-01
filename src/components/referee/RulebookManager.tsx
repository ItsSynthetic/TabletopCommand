'use client';

import React, { useState, useEffect } from 'react';
import { RuleChunk, GameSystem } from '@/lib/types';
import { RULE_CHUNKS } from '@/lib/ragData';
import { ENABLE_W40K_MODE } from '@/lib/constants';
import { getSiteSettings } from '@/lib/storage';
import { GAME_CHANGED_EVENT, getActiveGameSystem } from '@/lib/gameSystems';
import { BookOpen, Search, Plus, Upload, CheckCircle2, FileText } from 'lucide-react';

export function RulebookManager() {
  const [activeSystem, setActiveSystem] = useState<GameSystem>('starcraft_tmg');

  useEffect(() => {
    const sync = () => {
      setActiveSystem(getActiveGameSystem(getSiteSettings()));
    };
    sync();
    window.addEventListener(GAME_CHANGED_EVENT, sync);
    return () => window.removeEventListener(GAME_CHANGED_EVENT, sync);
  }, []);
  const [searchQuery, setSearchQuery] = useState('');
  const [chunks, setChunks] = useState<RuleChunk[]>(RULE_CHUNKS);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newSection, setNewSection] = useState('');
  const [newPage, setNewPage] = useState<number>(1);
  const [newContent, setNewContent] = useState('');

  const filteredChunks = chunks.filter((c) => {
    if (c.gameSystem !== activeSystem) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.sectionTitle.toLowerCase().includes(q) ||
      c.content.toLowerCase().includes(q) ||
      c.sourceDocument.toLowerCase().includes(q) ||
      c.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  const handleAddChunk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocTitle.trim() || !newContent.trim()) return;

    const newChunk: RuleChunk = {
      id: `custom_rule_${Date.now()}`,
      gameSystem: activeSystem,
      sourceDocument: newDocTitle,
      sectionTitle: newSection || 'General Rules',
      pageNumber: newPage || undefined,
      content: newContent,
      keywords: newSection.toLowerCase().split(/\s+/),
    };

    setChunks([newChunk, ...chunks]);
    setShowUploadModal(false);
    setNewDocTitle('');
    setNewSection('');
    setNewContent('');
  };

  return (
    <div className="space-y-4">
      {/* Search & System Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
        {/* System Switcher (40k hidden during SC:TMG Beta) */}
        {ENABLE_W40K_MODE && (
        <div className="flex space-x-1.5 p-1 rounded-sm bg-[#101418] border border-[#2b3440]">
          <button
            onClick={() => setActiveSystem('w40k_11e')}
            className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-all ${
              activeSystem === 'w40k_11e'
                ? 'bg-[#d99b26] text-[#101418]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Warhammer 40k (11th Ed)
          </button>
          <button
            onClick={() => setActiveSystem('starcraft_tmg')}
            className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-all ${
              activeSystem === 'starcraft_tmg'
                ? 'bg-[#3b9ec4] text-[#101418]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            StarCraft: TMG
          </button>
          <button
            onClick={() => setActiveSystem('necromunda')}
            className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-all ${
              activeSystem === 'necromunda'
                ? 'bg-orange-500 text-[#120b07]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Necromunda
          </button>
        </div>
        )}

        {/* Search Input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search rules, keywords, hazardous, line of sight..."
            className="w-full rounded-xl border border-tactical-700 bg-tactical-900 pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        {/* Add Rulebook Entry */}
        <button
          onClick={() => setShowUploadModal(true)}
          className="flex items-center space-x-1.5 px-3.5 py-2 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 text-xs font-semibold border border-[#3a4654] transition-all"
        >
          <Upload className="h-4 w-4 text-[#d99b26]" />
          <span>Add Rule Entry</span>
        </button>
      </div>

      {/* Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredChunks.map((chunk) => (
          <div
            key={chunk.id}
            className="p-4 rounded-2xl border border-tactical-800 bg-tactical-950 hover:border-tactical-700 transition-all shadow-lg flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                    {chunk.sourceDocument} {chunk.pageNumber ? `• Page ${chunk.pageNumber}` : ''}
                  </span>
                  <h3 className="text-sm font-bold text-white mt-0.5">{chunk.sectionTitle}</h3>
                </div>
                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded border ${
                    chunk.gameSystem === 'necromunda'
                      ? 'bg-orange-950 text-orange-300 border-orange-700'
                      : chunk.gameSystem === 'w40k_11e'
                        ? 'bg-amber-950 text-amber-300 border-amber-800'
                        : 'bg-cyan-950 text-cyan-300 border-cyan-800'
                  }`}
                >
                  {chunk.gameSystem === 'necromunda'
                    ? 'NECRO'
                    : chunk.gameSystem === 'w40k_11e'
                      ? '40k 11th'
                      : 'SC: TMG'}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line mt-2">
                {chunk.content}
              </p>
            </div>

            {/* Keywords */}
            <div className="mt-4 pt-3 border-t border-tactical-800/80 flex flex-wrap gap-1">
              {chunk.keywords.map((kw, idx) => (
                <span
                  key={idx}
                  className="text-[9px] px-1.5 py-0.5 rounded bg-tactical-900 text-slate-400 border border-tactical-800"
                >
                  #{kw}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Add Rule Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-tactical-950/80 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg rounded-md border border-[#3a4654] bg-[#181d23] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-1">Add Rulebook Entry</h3>
            <p className="text-xs text-slate-400 mb-4">
              Add custom tournament pack guidelines or faction FAQs for Gemini Referee to reference.
            </p>

            <form onSubmit={handleAddChunk} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Source Document Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pariah Nexus Tournament Companion v1.1"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Section Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ruin Windows & True Line of Sight"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Page Number (Optional)</label>
                  <input
                    type="number"
                    value={newPage}
                    onChange={(e) => setNewPage(parseInt(e.target.value, 10) || 1)}
                    className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Exact Rule Content</label>
                <textarea
                  required
                  rows={5}
                  placeholder="Enter the official rule text or FAQ answer..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 p-3 text-xs text-white focus:border-amber-500 focus:outline-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-tactical-800">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-tactical-950 text-xs font-bold"
                >
                  Index Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
