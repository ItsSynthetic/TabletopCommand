'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GameSystem, MatchRoom, MatchPhoto } from '@/lib/types';
import { generateRandomRoomCode, saveMatch, getSavedClubs, saveClubs, getCurrentUser, isProUser, getSiteSettings } from '@/lib/storage';
import { calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import { getAllW40kFactions } from '@/lib/w40kCatalog';
import { createInitialW40kState } from '@/lib/w40kEngine';
import { createInitialStarCraftState } from '@/lib/starcraftEngine';
import { ENABLE_W40K_MODE } from '@/lib/constants';
import { SectionDisabledNotice } from '@/components/SectionDisabledNotice';
import { FileText, CheckCircle2, Shield, Radio, ArrowRight, Camera, Trash2, Crown, Lock } from 'lucide-react';

export default function QuickLogPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [gameSystem, setGameSystem] = useState<GameSystem>('starcraft_tmg');
  const [p1Name, setP1Name] = useState(() => getCurrentUser()?.displayName || 'Commander');
  const [p2Name, setP2Name] = useState('Opponent Player');
  const [p1Faction, setP1Faction] = useState('Terran');
  const [p2Faction, setP2Faction] = useState('Zerg');
  const [p1Vp, setP1Vp] = useState<number>(12);
  const [p2Vp, setP2Vp] = useState<number>(9);
  const [selectedClubId, setSelectedClubId] = useState<string>('club_iron_citadel');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoCaption, setPhotoCaption] = useState('Final board state for tournament log');
  const [submitted, setSubmitted] = useState(false);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1000;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = generateRandomRoomCode(gameSystem);

    const winnerIndex = p1Vp > p2Vp ? 1 : p2Vp > p1Vp ? 2 : 0;

    const attachedPhotos: MatchPhoto[] = photoDataUrl
      ? [
          {
            id: `photo_${Date.now()}`,
            dataUrl: photoDataUrl,
            caption: photoCaption.trim() || 'Final tabletop state',
            round: 5,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            uploadedBy: p1Name,
          },
        ]
      : [];

    const split40kVp = (total: number) => {
      const clamped = Math.max(0, Math.min(100, total));
      const paint = clamped >= 10 && clamped > 90;
      const gameplay = paint ? clamped - 10 : clamped;
      const primary = Math.min(50, gameplay);
      const secondary = Math.min(40, Math.max(0, gameplay - primary));
      return { primary, secondary, paint };
    };

    const p1Split = split40kVp(p1Vp);
    const p2Split = split40kVp(p2Vp);
    const scMp = calculateStarCraftMatchPoints(p1Vp, p2Vp);

    const completedMatch: MatchRoom = {
      id: `quick_${Date.now()}`,
      roomCode: code,
      gameSystem,
      status: 'completed',
      depthModeP1: 'quick_log',
      depthModeP2: 'quick_log',
      p1Name,
      p2Name,
      p1Faction,
      p2Faction,
      elapsedSeconds: 0,
      timerRunning: false,
      p1TimerSeconds: 0,
      p2TimerSeconds: 0,
      timerActive: false,
      currentTurnTimerActivePlayer: 1,
      roundNumber: 5,
      maxRounds: 5,
      w40kState:
        gameSystem === 'w40k_11e'
          ? {
              ...createInitialW40kState([], [], 2000, true),
              battleRound: 5,
              p1PrimaryVp: p1Split.primary,
              p1SecondaryVp: p1Split.secondary,
              p1PaintBonus: p1Split.paint,
              p2PrimaryVp: p2Split.primary,
              p2SecondaryVp: p2Split.secondary,
              p2PaintBonus: p2Split.paint,
              matchCompleted: true,
            }
          : undefined,
      starcraftState:
        gameSystem === 'starcraft_tmg'
          ? {
              ...createInitialStarCraftState([], [], 1000, true),
              activeRound: 5,
              p1Vp,
              p2Vp,
              p1MatchPoints: scMp.p1Mp,
              p2MatchPoints: scMp.p2Mp,
              matchCompleted: true,
            }
          : undefined,
      verified: true,
      winnerPlayerIndex: winnerIndex,
      photos: attachedPhotos,
      logs: [
        {
          id: `log_init_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          round: 5,
          player: 1,
          title: 'Quick Match Logged',
          description: `Result: ${p1Name} (${p1Vp} VP) vs ${p2Name} (${p2Vp} VP).${
            attachedPhotos.length > 0 ? ' Board verification photo attached.' : ''
          }`,
          category: 'score',
        },
      ],
      sharedRefereeChat: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    saveMatch(completedMatch);

    // Update club member stats if applicable
    const clubs = getSavedClubs();
    const targetClub = clubs.find((c) => c.id === selectedClubId);
    if (targetClub) {
      targetClub.matchHistoryCount += 1;
      saveClubs(clubs);
    }

    setSubmitted(true);
    setTimeout(() => {
      router.push(`/match/${code}`);
    }, 1200);
  };

  if (!getSiteSettings().enableQuickLog) {
    return <SectionDisabledNotice sectionName="Quick Log" />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="tabletop-card-active rounded-md p-6 sm:p-8">
        <div className="flex items-center space-x-3 mb-6 pb-4 border-b border-tactical-800">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">Quick Log Match (30-Second Entry)</h1>
            <p className="text-xs text-slate-400">
              Record completed tabletop match results directly into history and club rankings.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* System Selection (40k hidden during SC:TMG Beta) */}
          {ENABLE_W40K_MODE && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              Game System
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setGameSystem('w40k_11e');
                  if (['Terran', 'Zerg', 'Protoss'].includes(p1Faction)) setP1Faction('Adeptus Astartes');
                  if (['Terran', 'Zerg', 'Protoss'].includes(p2Faction)) setP2Faction('Necrons');
                  if (p1Vp <= 20 && p2Vp <= 20) {
                    setP1Vp(78);
                    setP2Vp(64);
                  }
                }}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  gameSystem === 'w40k_11e'
                    ? 'border-amber-500 bg-amber-950/20 text-white'
                    : 'border-tactical-800 bg-tactical-900 text-slate-400'
                }`}
              >
                <div className="flex items-center space-x-2 font-bold text-xs">
                  <Shield className="h-4 w-4 text-amber-400" />
                  <span>Warhammer 40,000 (11th Ed)</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGameSystem('starcraft_tmg');
                  if (!['Terran', 'Zerg', 'Protoss'].includes(p1Faction)) setP1Faction('Terran');
                  if (!['Terran', 'Zerg', 'Protoss'].includes(p2Faction)) setP2Faction('Zerg');
                  if (p1Vp > 30 || p2Vp > 30) {
                    setP1Vp(12);
                    setP2Vp(9);
                  }
                }}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  gameSystem === 'starcraft_tmg'
                    ? 'border-cyan-500 bg-cyan-950/20 text-white'
                    : 'border-tactical-800 bg-tactical-900 text-slate-400'
                }`}
              >
                <div className="flex items-center space-x-2 font-bold text-xs">
                  <Radio className="h-4 w-4 text-cyan-400" />
                  <span>StarCraft: TMG</span>
                </div>
              </button>
            </div>
          </div>
          )}

          {/* Dynamic Faction Suggestions (includes custom WH40k faction packs) */}
          <datalist id="quicklog-factions">
            {gameSystem === 'w40k_11e'
              ? getAllW40kFactions().map((f) => <option key={f.id} value={f.name} />)
              : ['Terran', 'Zerg', 'Protoss'].map((f) => <option key={f} value={f} />)}
          </datalist>

          {/* Combatants and Factions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl border border-tactical-800 bg-tactical-900 space-y-3">
              <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Player 1</h3>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Player Name</label>
                <input
                  type="text"
                  required
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Faction / Army</label>
                <input
                  type="text"
                  list="quicklog-factions"
                  required
                  value={p1Faction}
                  onChange={(e) => setP1Faction(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Final Victory Points (VP)</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  required
                  value={p1Vp}
                  onChange={(e) => setP1Vp(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-base font-mono font-bold text-amber-400 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-tactical-800 bg-tactical-900 space-y-3">
              <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Player 2</h3>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Opponent Name</label>
                <input
                  type="text"
                  required
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Opponent Faction</label>
                <input
                  type="text"
                  list="quicklog-factions"
                  required
                  value={p2Faction}
                  onChange={(e) => setP2Faction(e.target.value)}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Final Victory Points (VP)</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  required
                  value={p2Vp}
                  onChange={(e) => setP2Vp(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-2 text-base font-mono font-bold text-cyan-400 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live StarCraft: TMG Match Points / Tournament Points Verification */}
          {gameSystem === 'starcraft_tmg' && (() => {
            const mp = calculateStarCraftMatchPoints(p1Vp, p2Vp);
            return (
              <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase text-cyan-400 block">
                    Official StarCraft: TMG Differential Scoring
                  </span>
                  <span className="text-slate-300">
                    VP Diff: <strong>{Math.abs(p1Vp - p2Vp)}</strong> (0–3 diff = 2–1 MP, 4+ diff = 3–0 MP, Draw = 1–1 MP)
                  </span>
                </div>
                <div className="font-mono font-black text-sm text-white">
                  {p1Name}: <span className="text-cyan-300">{mp.p1Mp} MP</span> ({mp.p1Tp} TP) — {p2Name}:{' '}
                  <span className="text-purple-300">{mp.p2Mp} MP</span> ({mp.p2Tp} TP)
                </div>
              </div>
            );
          })()}

          {/* Club Submission Option */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Submit to Club Leaderboard (Optional)
            </label>
            <select
              value={selectedClubId}
              onChange={(e) => setSelectedClubId(e.target.value)}
              className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3 py-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="club_iron_citadel">Iron Citadel Wargaming Society</option>
              <option value="none">Casual Game (No Club Submission)</option>
            </select>
          </div>

          {/* Optional Tabletop Verification Photo (Command Pro Feature) */}
          <div className="p-4 rounded-sm border border-[#2b3440] bg-[#181d23] space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center space-x-2 text-xs font-bold text-slate-200">
                <Camera className="h-4 w-4 text-[#d99b26]" />
                <span>Attach Tabletop Photo (Command Pro)</span>
              </label>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(null)}
                  className="text-xs text-rose-400 hover:text-rose-300 flex items-center space-x-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            {!isProUser() ? (
              <div className="p-3 rounded-sm bg-[#1b1812] border border-[#d99b26]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 flex items-center space-x-2">
                  <Lock className="h-3.5 w-3.5 text-[#d99b26] shrink-0" />
                  <span>Board photo snapshots for match &amp; tournament logs require <strong>Command Pro</strong>.</span>
                </span>
                <Link
                  href="/auth"
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-[11px] font-black uppercase"
                >
                  <Crown className="h-3 w-3" />
                  <span>Upgrade</span>
                </Link>
              </div>
            ) : (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />

                {!photoDataUrl ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 rounded-sm border border-dashed border-[#3a4654] bg-[#101418] hover:bg-[#1a2128] text-xs font-mono font-bold text-[#6ec2e6] flex items-center justify-center space-x-2 transition-colors"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Take / Upload Final Board Snapshot</span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Final tabletop preview"
                      className="w-full max-h-56 object-cover rounded-sm border border-[#2b3440]"
                    />
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Photo caption (e.g., Round 5 final objective positions)"
                      className="w-full rounded-sm border border-[#2b3440] bg-[#101418] px-3 py-2 text-xs text-white focus:border-[#d99b26] focus:outline-none"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Submit */}
          <div className="pt-3">
            <button
              type="submit"
              disabled={submitted}
              className="w-full flex items-center justify-center space-x-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 py-3.5 text-xs font-bold text-tactical-950 shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50"
            >
              {submitted ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Match Logged & Verified!</span>
                </>
              ) : (
                <>
                  <span>LOG COMPLETED MATCH</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
