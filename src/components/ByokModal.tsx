'use client';

import React, { useState, useEffect } from 'react';
import { X, Key, CheckCircle2, ShieldAlert, Sparkles, ExternalLink } from 'lucide-react';
import { getStoredByokKey, setStoredByokKey } from '@/lib/storage';

interface ByokModalProps {
  onClose: () => void;
}

export function ByokModal({ onClose }: ByokModalProps) {
  const [keyInput, setKeyInput] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setKeyInput(getStoredByokKey());
  }, []);

  const handleSave = () => {
    setStoredByokKey(keyInput);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 800);
  };

  const handleClear = () => {
    setStoredByokKey('');
    setKeyInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tactical-950/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-lg rounded-2xl border border-tactical-700 bg-tactical-900 p-6 shadow-2xl">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-tactical-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center space-x-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <Key className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Bring Your Own Key (BYOK)</h2>
            <p className="text-xs text-slate-400">Zero-cost, private AI Rules Referee with Gemini 2.5 Flash</p>
          </div>
        </div>

        {/* Informational Banner */}
        <div className="mb-4 rounded-xl border border-cyan-500/30 bg-cyan-950/30 p-3 text-xs text-cyan-300 space-y-1.5">
          <div className="flex items-center space-x-2 font-semibold">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <span>Direct Client-Side Privacy</span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            Your Gemini API Key is stored strictly in your browser&apos;s <code className="text-cyan-400">localStorage</code>.
            It is passed to the <code className="text-cyan-400">/api/referee</code> endpoint solely to authenticate your queries directly against Google AI.
          </p>
        </div>

        {/* Input Field */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Google Gemini API Key
          </label>
          <div className="relative">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Don&apos;t have a key? Free tier keys available at Google AI Studio.</span>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-400 hover:underline flex items-center space-x-1"
            >
              <span>Get Key</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-tactical-800">
          <button
            onClick={handleClear}
            className="text-xs text-rose-400 hover:text-rose-300 hover:underline font-medium"
          >
            Clear / Revert to Default
          </button>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-tactical-800"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-tactical-950 text-xs font-bold shadow-lg shadow-amber-500/20"
            >
              {savedSuccess ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Saved!</span>
                </>
              ) : (
                <span>Save Key</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
