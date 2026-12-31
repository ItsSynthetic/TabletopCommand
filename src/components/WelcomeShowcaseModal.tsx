'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/storage';
import {
  X,
  PlayCircle,
  UserPlus,
  CheckCircle2,
  Flame,
  Shield,
  Trophy,
  Sparkles,
  ArrowRight,
  Layers,
} from 'lucide-react';

const WELCOME_SEEN_KEY = 'tabletop_welcome_seen_v1';

interface WelcomeShowcaseModalProps {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}

export function WelcomeShowcaseModal({ forceOpen = false, onCloseForce }: WelcomeShowcaseModalProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      return;
    }
    try {
      const user = getCurrentUser();
      const seen = localStorage.getItem(WELCOME_SEEN_KEY);
      if (!user && !seen) {
        setOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [forceOpen]);

  const handleClose = () => {
    try {
      localStorage.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    setOpen(false);
    if (onCloseForce) onCloseForce();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Tabletop Command"
    >
      <div className="relative w-full max-w-4xl rounded-md bg-[#161b22] border border-[#d99b26]/60 shadow-2xl overflow-hidden my-auto">
        {/* Top Brass Accent Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />

        {/* Close Button */}
        <button
          onClick={handleClose}
          aria-label="Close welcome splash"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-sm bg-[#202730] hover:bg-[#2c3643] text-slate-400 hover:text-white border border-[#323d4b] transition-colors z-10"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Hero Header */}
        <div className="px-5 pt-6 pb-5 sm:px-8 sm:pt-7 sm:pb-6 bg-gradient-to-b from-[#1d242d] to-[#161b22] border-b border-[#28313d]">
          <div className="flex items-center space-x-3 mb-3">
            <img
              src="/logo.svg"
              alt="Tabletop Command"
              className="h-9 w-9 rounded-sm border border-[#d99b26]/50 bg-[#101418] p-1"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-black uppercase tracking-widest text-white">
                Tabletop Command
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-[#d99b26] font-mono text-[10px] font-black uppercase text-[#101418]">
                OPEN BETA
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-[#d99b26]/20 border border-[#d99b26]/50 font-mono text-[10px] font-bold uppercase text-[#d99b26]">
                StarCraft: TMG &amp; Warhammer 40k
              </span>
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight max-w-2xl">
            Run Faster, Cleaner Tabletop Games —{' '}
            <span className="text-[#d99b26]">From First Roll to Final Trophy.</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
            Built for phones and tablets right beside the battlemat. Guided turn-by-turn combat, validated army lists, live AoE &amp; status trackers, and regional Swiss tournaments — all in one place.
          </p>
        </div>

        {/* 3 Live-Style Feature Preview Cards */}
        <div className="px-5 py-5 sm:px-8 sm:py-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Guided Action Resolver */}
          <div className="rounded-md bg-[#11151b] border border-[#2b3440] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#d99b26]">
                  01 · Guided Play
                </span>
                <span className="px-1.5 py-0.5 rounded-sm bg-emerald-950/70 border border-emerald-600/40 font-mono text-[9px] font-bold uppercase text-emerald-300">
                  New-Player Ready
                </span>
              </div>
              <h3 className="text-sm font-black text-white">Turn-by-Turn Action Resolver</h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Auto-calculates AoE tokens, Surge spending, Shield Recharge, and Rapid Regen without flipping through rulebooks.
              </p>
            </div>

            {/* Mini Interactive-Look Preview */}
            <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-1.5 font-mono text-[10px]">
              <div className="flex items-center justify-between text-amber-300 font-bold">
                <span className="flex items-center space-x-1">
                  <Flame className="h-3 w-3 text-orange-400" />
                  <span>Flame Wall (AoE 3&quot;)</span>
                </span>
                <span className="text-emerald-400">+2 vs [Light]</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Active Hazard Token</span>
                <span className="px-1.5 py-0.5 rounded-sm bg-orange-950/70 border border-orange-500/40 text-orange-300">
                  Expires End of Rd
                </span>
              </div>
              <div className="flex items-center justify-between text-sky-300 pt-1 border-t border-[#26303c]">
                <span className="flex items-center space-x-1">
                  <Shield className="h-3 w-3" />
                  <span>Protoss Shield Recharge</span>
                </span>
                <span>+1 Auto</span>
              </div>
            </div>
          </div>

          {/* Card 2: Army Builder & Portraits */}
          <div className="rounded-md bg-[#11151b] border border-[#2b3440] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-400">
                  02 · Army Forge
                </span>
                <Layers className="h-3.5 w-3.5 text-sky-400" />
              </div>
              <h3 className="text-sm font-black text-white">Strict Army Builder &amp; Portraits</h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Enforces mineral caps, single-faction rules, and Unique Hero limits — with custom faction portraits for every commander.
              </p>
            </div>

            {/* Mini Army Preview */}
            <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold text-white">Raynor&apos;s Raiders</span>
                <span className="text-emerald-400 font-bold">300 / 300 Min</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#0f1318] overflow-hidden">
                <div className="h-full w-full bg-gradient-to-r from-[#d99b26] to-emerald-400" />
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <div className="flex -space-x-2">
                  <img
                    src="/portraits/terran.jpg"
                    alt="Terran"
                    className="h-7 w-7 rounded-full object-cover border-2 border-[#181e26]"
                  />
                  <img
                    src="/portraits/zerg.jpg"
                    alt="Zerg"
                    className="h-7 w-7 rounded-full object-cover border-2 border-[#181e26]"
                  />
                  <img
                    src="/portraits/protoss.jpg"
                    alt="Protoss"
                    className="h-7 w-7 rounded-full object-cover border-2 border-[#181e26]"
                  />
                </div>
                <span className="font-mono text-[9px] uppercase text-emerald-300 flex items-center space-x-1">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Legal List</span>
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Tournaments, Club Elo & Quick Log */}
          <div className="rounded-md bg-[#11151b] border border-[#2b3440] p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  03 · Competitive
                </span>
                <Trophy className="h-3.5 w-3.5 text-[#d99b26]" />
              </div>
              <h3 className="text-sm font-black text-white">Tournaments, Clubs &amp; Elo</h3>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Join local Swiss tournaments, log 30-second casual games, climb your club Elo leaderboard, and share battle reports.
              </p>
            </div>

            {/* Mini Standings Preview */}
            <div className="rounded-sm bg-[#181e26] border border-[#2f3a47] p-2.5 space-y-1.5 font-mono text-[10px]">
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-[#d99b26] font-bold">#1 Cmdr. Raynor</span>
                <span className="text-emerald-400">3-0 · 1642 Elo</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>#2 Swarm_Kerrigan</span>
                <span className="text-slate-400">2-1 · 1588 Elo</span>
              </div>
              <div className="flex items-center justify-between text-slate-400 pt-1 border-t border-[#26303c]">
                <span>Melbourne Open Cup</span>
                <span className="text-sky-300">Swiss Rd 3</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Value Strip & CTAs */}
        <div className="px-5 py-4 sm:px-8 sm:py-5 bg-[#11151b] border-t border-[#28313d] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] text-slate-300">
            <span className="flex items-center space-x-1">
              <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
              <span>Free Forever Core Play</span>
            </span>
            <span className="flex items-center space-x-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>1-Click Google Sign-In</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 w-full sm:w-auto">
            <Link
              href="/auth"
              onClick={handleClose}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider border-b-2 border-[#9e6f14]"
            >
              <UserPlus className="h-4 w-4" />
              <span>Create Free Account</span>
            </Link>

            <Link
              href="/match/ZERG-89"
              onClick={handleClose}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 px-4 py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-100 border border-[#3a4654] font-mono font-bold text-xs uppercase"
            >
              <PlayCircle className="h-4 w-4 text-[#d99b26]" />
              <span>Try Demo</span>
            </Link>

            <button
              onClick={handleClose}
              className="px-3 py-2.5 rounded-sm text-xs font-mono text-slate-400 hover:text-white flex items-center space-x-1"
            >
              <span>Enter Site</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
