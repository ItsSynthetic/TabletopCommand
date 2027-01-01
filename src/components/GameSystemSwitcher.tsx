'use client';

import React, { useState, useEffect, useRef } from 'react';
import { GameSystem } from '@/lib/types';
import {
  GAME_CHANGED_EVENT,
  getActiveGameSystem,
  getEnabledGameSystems,
  getGameSystemDef,
  setActiveGameSystem,
} from '@/lib/gameSystems';
import { getCurrentUser, getSiteSettings, DEFAULT_SITE_SETTINGS } from '@/lib/storage';
import {
  ChevronDown,
  Check,
  Radio,
  Shield,
  Flame,
  Search,
  Sparkles,
  Cloud,
} from 'lucide-react';

interface GameSystemSwitcherProps {
  /** 'banner' = compact pill in the top Navbar; 'panel' = wider selector inside forms/cards */
  variant?: 'banner' | 'panel';
  /** Optional controlled value (defaults to global active game workspace) */
  value?: GameSystem;
  /** Optional callback when user selects a system */
  onChange?: (system: GameSystem) => void;
}

export function GameSystemSwitcher({
  variant = 'banner',
  value,
  onChange,
}: GameSystemSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeSystem, setActiveSystem] = useState<GameSystem>(value || 'starcraft_tmg');
  const [enabledGames, setEnabledGames] = useState(() =>
    getEnabledGameSystems(DEFAULT_SITE_SETTINGS)
  );
  const [isSignedIn, setIsSignedIn] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const settings = getSiteSettings();
      const games = getEnabledGameSystems(settings);
      setEnabledGames(games);
      setActiveSystem(value || getActiveGameSystem(settings));
      setIsSignedIn(Boolean(getCurrentUser()));
    };
    sync();
    window.addEventListener(GAME_CHANGED_EVENT, sync);
    window.addEventListener('tabletop-settings-changed', sync);
    return () => {
      window.removeEventListener(GAME_CHANGED_EVENT, sync);
      window.removeEventListener('tabletop-settings-changed', sync);
    };
  }, [value]);

  useEffect(() => {
    if (value) setActiveSystem(value);
  }, [value]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentDef = getGameSystemDef(activeSystem);
  const isAmber = currentDef.accent === 'amber';
  const isOrange = currentDef.accent === 'orange';

  const handleSelect = (id: GameSystem) => {
    setActiveGameSystem(id, { syncCloud: true, markPicked: true });
    setActiveSystem(id);
    if (onChange) onChange(id);
    setOpen(false);
    setSearch('');
  };

  const filteredGames = enabledGames.filter((g) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.shortName.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q) ||
      g.tagline.toLowerCase().includes(q)
    );
  });

  const renderIcon = (id: GameSystem, className: string) =>
    id === 'necromunda' ? (
      <Flame className={className} />
    ) : id === 'w40k_11e' ? (
      <Shield className={className} />
    ) : (
      <Radio className={className} />
    );

  return (
    <div ref={containerRef} className="relative">
      {variant === 'banner' ? (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={open}
          title="Switch active tabletop game system"
          className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-sm border font-mono text-[11px] font-bold transition-all ${
            isOrange
              ? 'bg-[#2b170c] hover:bg-[#3a1f10] text-orange-300 border-orange-500/60'
              : isAmber
              ? 'bg-[#2a2117] hover:bg-[#36291b] text-[#f0be59] border-[#d99b26]/60'
              : 'bg-[#122533] hover:bg-[#193345] text-[#6ec2e6] border-cyan-500/50'
          }`}
        >
          {renderIcon(currentDef.id, 'h-3.5 w-3.5 shrink-0')}
          <span className="uppercase tracking-wide">{currentDef.shortName}</span>
          <ChevronDown
            className={`h-3 w-3 opacity-80 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-sm border text-left transition-all ${
            isOrange
              ? 'bg-[#22120a] hover:bg-[#2d180d] border-orange-500/60'
              : isAmber
              ? 'bg-[#1e1811] hover:bg-[#271f15] border-[#d99b26]/60'
              : 'bg-[#101e29] hover:bg-[#152836] border-cyan-500/50'
          }`}
        >
          <div className="flex items-center space-x-3 min-w-0">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-sm border shrink-0 ${
                isOrange
                  ? 'bg-[#2b170c] border-orange-500/50 text-orange-400'
                  : isAmber
                  ? 'bg-[#2a2117] border-[#d99b26]/50 text-[#d99b26]'
                  : 'bg-[#122533] border-cyan-500/40 text-cyan-400'
              }`}
            >
              {renderIcon(currentDef.id, 'h-4 w-4')}
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <span className="font-bold text-sm text-white truncate">{currentDef.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-sm font-mono text-[9px] font-black uppercase ${
                    isOrange
                      ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                      : isAmber
                      ? 'bg-[#d99b26]/20 text-[#f0be59] border border-[#d99b26]/40'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  }`}
                >
                  {currentDef.edition}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 truncate block">
                {currentDef.tagline}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-[#151b22] border border-[#323d4b] text-[11px] font-mono font-bold text-slate-200 shrink-0">
            <span>Switch</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </div>
        </button>
      )}

      {/* Scalable Multi-Game Dropdown Popover */}
      {open && (
        <div
          role="listbox"
          aria-label="Select Game System"
          className={`absolute z-50 mt-2 rounded-md border border-[#3a4654] bg-[#141920] shadow-2xl overflow-hidden ${
            variant === 'banner'
              ? 'left-0 w-[310px] sm:w-[360px]'
              : 'left-0 right-0 w-full'
          }`}
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-[#1a212b] border-b border-[#2b3440] flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-black uppercase tracking-widest text-[#d99b26]">
              Select Game System ({enabledGames.length})
            </span>
            <span className="inline-flex items-center space-x-1 font-mono text-[9px] text-slate-400">
              <Cloud className="h-3 w-3 text-emerald-400" />
              <span>{isSignedIn ? 'Synced to account' : 'Saved locally'}</span>
            </span>
          </div>

          {/* Search box appears automatically when scaling to 5+ games */}
          {enabledGames.length >= 5 && (
            <div className="p-2.5 border-b border-[#252e3a] bg-[#12161c]">
              <div className="relative">
                <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter game systems..."
                  autoFocus
                  className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#1a2028] border border-[#2f3a47] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#d99b26]"
                />
              </div>
            </div>
          )}

          {/* Game Options List */}
          <div className="p-2 space-y-1.5 max-h-[340px] overflow-y-auto">
            {filteredGames.map((game) => {
              const selected = game.id === activeSystem;
              const gameAmber = game.accent === 'amber';
              const gameOrange = game.accent === 'orange';
              return (
                <button
                  key={game.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelect(game.id)}
                  className={`w-full flex items-start justify-between gap-2.5 p-2.5 rounded-sm border text-left transition-all ${
                    selected
                      ? gameOrange
                        ? 'bg-[#2a160b] border-orange-500 ring-1 ring-orange-500/35'
                        : gameAmber
                        ? 'bg-[#261e14] border-[#d99b26] ring-1 ring-[#d99b26]/30'
                        : 'bg-[#102430] border-cyan-500 ring-1 ring-cyan-500/30'
                      : 'bg-[#191f27] border-[#28313d] hover:bg-[#202833] hover:border-[#3c4857]'
                  }`}
                >
                  <div className="flex items-start space-x-2.5 min-w-0">
                    <div
                      className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-sm border shrink-0 ${
                        gameOrange
                          ? 'bg-[#2b170c] border-orange-500/50 text-orange-400'
                          : gameAmber
                          ? 'bg-[#2a2117] border-[#d99b26]/50 text-[#d99b26]'
                          : 'bg-[#122533] border-cyan-500/40 text-cyan-400'
                      }`}
                    >
                      {renderIcon(game.id, 'h-4 w-4')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="text-xs font-bold text-white">{game.name}</span>
                        <span className="px-1.5 py-0.5 rounded-sm bg-[#101418] border border-[#2f3a47] font-mono text-[9px] font-bold uppercase text-slate-300">
                          {game.badgeText}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold block mt-0.5 ${
                          gameOrange
                            ? 'text-orange-300'
                            : gameAmber
                            ? 'text-[#f0be59]'
                            : 'text-cyan-300'
                        }`}
                      >
                        {game.edition}
                      </span>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                        {game.tagline}
                      </p>
                    </div>
                  </div>

                  {selected && (
                    <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 shrink-0">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Multi-Game Roadmap Footer */}
          <div className="px-3.5 py-2 bg-[#101418] border-t border-[#252e3a] flex items-center space-x-1.5 text-[10px] text-slate-400">
            <Sparkles className="h-3 w-3 text-[#d99b26] shrink-0" />
            <span>Built for multiple wargames — more game systems joining soon.</span>
          </div>
        </div>
      )}
    </div>
  );
}
