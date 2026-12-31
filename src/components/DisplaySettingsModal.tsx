'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  SlidersHorizontal,
  Sparkles,
  Minimize2,
  Key,
  CheckCircle2,
  ExternalLink,
  Check,
} from 'lucide-react';
import { getStoredByokKey, setStoredByokKey, getCurrentUser } from '@/lib/storage';
import { getVisualMode, setVisualMode } from '@/lib/gameSystems';
import { VisualMode } from '@/lib/types';

interface DisplaySettingsModalProps {
  onClose: () => void;
}

export function DisplaySettingsModal({ onClose }: DisplaySettingsModalProps) {
  const [visualMode, setLocalVisualMode] = useState<VisualMode>('immersive');
  const [keyInput, setKeyInput] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    setLocalVisualMode(getVisualMode());
    setKeyInput(getStoredByokKey());
    setIsSignedIn(Boolean(getCurrentUser()));
  }, []);

  const handleSelectVisualMode = (mode: VisualMode) => {
    setLocalVisualMode(mode);
    setVisualMode(mode, { syncCloud: true });
    setSavedNotice(
      mode === 'immersive'
        ? 'Immersive Cinematic Mode enabled.'
        : 'Simple Mode enabled (clean high-contrast, no artwork backdrops).'
    );
    setTimeout(() => setSavedNotice(null), 2800);
  };

  const handleSaveKey = () => {
    setStoredByokKey(keyInput);
    setSavedNotice('API key preference saved.');
    setTimeout(() => {
      setSavedNotice(null);
      onClose();
    }, 700);
  };

  const handleClearKey = () => {
    setStoredByokKey('');
    setKeyInput('');
    setSavedNotice('Cleared custom API key.');
    setTimeout(() => setSavedNotice(null), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Display & App Settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-xl rounded-lg border border-white/15 bg-[#0f131a]/95 backdrop-blur-xl shadow-2xl overflow-hidden my-auto">
        <div className="h-1 w-full bg-gradient-to-r from-transparent via-[#d99b26] to-transparent opacity-80" />

        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white/5 border border-white/15 text-[#d99b26]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-white tracking-tight">
                Display &amp; Companion Settings
              </h2>
              <p className="text-[11px] text-slate-400">
                Choose your visual presentation &amp; optional AI key preferences
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Visual Theme Mode Toggle: Immersive (Default) vs Simple Mode */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono font-bold uppercase tracking-widest text-[#d99b26]">
                Interface Visual Mode
              </label>
              <span className="text-[10px] font-mono text-slate-400">
                {isSignedIn ? 'Synced to your account' : 'Saved on this device'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Immersive Option */}
              <button
                type="button"
                onClick={() => handleSelectVisualMode('immersive')}
                className={`p-4 rounded-lg border text-left transition-all relative ${
                  visualMode === 'immersive'
                    ? 'border-[#d99b26] bg-[#d99b26]/10 ring-1 ring-[#d99b26]/40'
                    : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center space-x-1.5 text-sm font-bold text-white">
                    <Sparkles className="h-4 w-4 text-[#d99b26]" />
                    <span>Immersive</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#d99b26]/20 border border-[#d99b26]/40 font-mono text-[9px] font-bold uppercase text-[#f0be59]">
                    Default
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Full-bleed world artwork, atmospheric backdrops tailored to your game, smoked glass panels, and art-backed tiles.
                </p>
                {visualMode === 'immersive' && (
                  <div className="mt-2.5 inline-flex items-center space-x-1 text-[10px] font-mono font-bold text-emerald-400">
                    <Check className="h-3 w-3" />
                    <span>Active</span>
                  </div>
                )}
              </button>

              {/* Simple Mode Option */}
              <button
                type="button"
                onClick={() => handleSelectVisualMode('simple')}
                className={`p-4 rounded-lg border text-left transition-all relative ${
                  visualMode === 'simple'
                    ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/40'
                    : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center space-x-1.5 text-sm font-bold text-white">
                    <Minimize2 className="h-4 w-4 text-emerald-400" />
                    <span>Simple Mode</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[9px] font-bold uppercase text-slate-300">
                    Utility
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Strips world backdrops and glass blur for ultra-crisp flat contrast — great for bright tournament halls and saving battery.
                </p>
                {visualMode === 'simple' && (
                  <div className="mt-2.5 inline-flex items-center space-x-1 text-[10px] font-mono font-bold text-emerald-400">
                    <Check className="h-3 w-3" />
                    <span>Active</span>
                  </div>
                )}
              </button>
            </div>
          </div>

          {/* Optional BYOK Gemini API Key Section */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-widest text-slate-300">
                <Key className="h-3.5 w-3.5 text-[#d99b26]" />
                <span>Optional: Bring Your Own Gemini API Key</span>
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-[#d99b26] hover:underline flex items-center space-x-1"
              >
                <span>Get Key</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Stored strictly in your browser&apos;s <code className="text-sky-300">localStorage</code> for direct AI Rules Referee queries.
            </p>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIzaSy... (optional)"
              className="w-full rounded-md border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-[#d99b26] focus:outline-none font-mono"
            />
          </div>

          {savedNotice && (
            <div className="p-2.5 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-300 flex items-center space-x-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={handleClearKey}
              className="text-xs text-rose-400 hover:text-rose-300 hover:underline font-medium"
            >
              Clear API Key
            </button>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-semibold text-slate-300 hover:bg-white/10"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSaveKey}
                className="px-4 py-2 rounded-md bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] text-xs font-mono font-black uppercase tracking-wider"
              >
                Save &amp; Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
