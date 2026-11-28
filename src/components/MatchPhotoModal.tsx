'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { MatchPhoto } from '@/lib/types';
import { isProUser, getCurrentUser, updateCurrentUser, signInOrRegisterUser } from '@/lib/storage';
import { isDemoPrivilegeEscalationAllowed } from '@/lib/supabase';
import { Camera, Upload, X, Trash2, PauseCircle, PlayCircle, Image as ImageIcon, Crown, Lock } from 'lucide-react';

interface MatchPhotoModalProps {
  roomCode: string;
  roundNumber: number;
  isPaused: boolean;
  photos: MatchPhoto[];
  onAddPhoto: (photo: MatchPhoto, pauseGame: boolean) => void;
  onDeletePhoto: (photoId: string) => void;
  onTogglePause: (paused: boolean) => void;
  onClose: () => void;
}

export function MatchPhotoModal({
  roomCode,
  roundNumber,
  isPaused,
  photos,
  onAddPhoto,
  onDeletePhoto,
  onTogglePause,
  onClose,
}: MatchPhotoModalProps) {
  const [caption, setCaption] = useState(`Board state — Round ${roundNumber}`);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [hasPro, setHasPro] = useState<boolean>(() => isProUser());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUnlockProDemo = () => {
    const existing = getCurrentUser();
    if (!existing) {
      signInOrRegisterUser('commander', 'Commander', undefined, 'direct', 'Melbourne, Victoria');
    }
    updateCurrentUser({ tier: 'pro' });
    setHasPro(true);
  };

  // Compress uploaded photo so it stores cleanly in localStorage
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        let width = img.width;
        let height = img.height;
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
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.72);
          setPreviewUrl(compressed);
        }
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSnapshot = (alsoPause: boolean) => {
    if (!previewUrl) return;
    const newPhoto: MatchPhoto = {
      id: `photo_${Date.now()}`,
      dataUrl: previewUrl,
      caption: caption.trim() || `Round ${roundNumber} Board Snapshot`,
      round: roundNumber,
      timestamp: new Date().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    onAddPhoto(newPhoto, alsoPause);
    setPreviewUrl('');
    setCaption(`Board state — Round ${roundNumber}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03070b]/90 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl sc-console-active rounded-md p-6 shadow-2xl space-y-5">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 rounded-sm text-slate-400 hover:bg-[#132939] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 border-b border-[#183446] pb-3">
          <div className="h-10 w-10 rounded-sm bg-[#0b2330] border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <Camera className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-mono font-black uppercase text-white">
              Pause Game &amp; Board Photo Snapshots
            </h3>
            <p className="text-xs text-slate-400">
              Capture the tabletop layout for Room {roomCode} so you can resume exact model positions later or attach to tournament logs.
            </p>
          </div>
        </div>

        {/* Pause / Resume Toggle Strip */}
        <div className="p-3.5 rounded-sm bg-[#0b1824] border border-[#183446] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <span className="font-mono font-bold uppercase block text-slate-300">
              Match Status:{' '}
              <span className={isPaused ? 'text-amber-400' : 'text-[#38f288]'}>
                {isPaused ? 'PAUSED (Timer Stopped)' : 'ACTIVE'}
              </span>
            </span>
            <span className="text-[11px] text-slate-400">
              Pausing stops the match timer and preserves all board photos for when you return.
            </span>
          </div>
          <button
            onClick={() => onTogglePause(!isPaused)}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-sm font-mono text-xs font-black uppercase ${
              isPaused
                ? 'bg-[#38f288] text-[#050a0e] hover:bg-emerald-300'
                : 'bg-amber-500 text-[#050a0e] hover:bg-amber-400'
            }`}
          >
            {isPaused ? (
              <>
                <PlayCircle className="h-4 w-4" />
                <span>Resume Match</span>
              </>
            ) : (
              <>
                <PauseCircle className="h-4 w-4" />
                <span>Pause Match</span>
              </>
            )}
          </button>
        </div>

        {/* Take / Upload Photo Form (Command Pro Feature) */}
        {!hasPro ? (
          <div className="p-4 rounded-sm bg-[#1b1812] border border-[#d99b26]/50 space-y-3">
            <div className="flex items-start space-x-3">
              <div className="h-9 w-9 rounded-sm bg-[#2b2214] border border-[#d99b26]/50 flex items-center justify-center text-[#d99b26] shrink-0">
                <Lock className="h-4 w-4" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-xs font-black uppercase text-[#f0be59]">
                    Command Pro Feature — Board Photo Snapshots
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Pausing and resuming your game is always free. Upgrade to <strong>Command Pro</strong> to take and attach tabletop photo snapshots for remembering model positions or verifying tournament games.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Link
                href="/auth"
                onClick={onClose}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Upgrade to Command Pro</span>
              </Link>
              {isDemoPrivilegeEscalationAllowed && (
                <button
                  type="button"
                  onClick={handleUnlockProDemo}
                  className="px-3 py-2 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 border border-[#3a4654] font-mono text-[11px] font-bold"
                >
                  Demo: Unlock Pro Now
                </button>
              )}
            </div>
          </div>
        ) : (
        <div className="space-y-3 p-4 rounded-sm bg-[#07111a] border border-[#183446]">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center space-x-2 px-4 py-2 rounded-sm bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-mono font-bold uppercase"
            >
              <Upload className="h-4 w-4" />
              <span>Take Photo / Upload Image</span>
            </button>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Photo note (e.g. End of Round 2, Siege Tank on ramp)"
              className="flex-1 min-w-[200px] rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {previewUrl && (
            <div className="space-y-3 pt-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Board snapshot preview"
                className="w-full max-h-56 object-cover rounded-sm border border-cyan-500/40"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveSnapshot(false)}
                  className="px-4 py-2 rounded-sm bg-cyan-500 hover:bg-cyan-400 text-[#050a0e] font-mono font-black text-xs uppercase"
                >
                  Save Photo to Match
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSnapshot(true)}
                  className="px-4 py-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#050a0e] font-mono font-black text-xs uppercase"
                >
                  Save Photo &amp; Pause Match
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Saved Board Photos Gallery */}
        <div className="space-y-2">
          <h4 className="text-xs font-mono font-bold uppercase text-slate-300 flex items-center space-x-1.5">
            <ImageIcon className="h-4 w-4 text-cyan-400" />
            <span>Saved Board Snapshots ({photos.length})</span>
          </h4>
          {photos.length === 0 ? (
            <p className="text-xs text-slate-500 italic py-4 text-center border border-dashed border-[#183446] rounded-sm">
              No tabletop photos saved yet. Snap a photo before packing up or to verify a tournament game!
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
              {photos.map((p) => (
                <div
                  key={p.id}
                  className="rounded-sm bg-[#0b1824] border border-[#183446] overflow-hidden flex flex-col"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.dataUrl}
                    alt={p.caption}
                    onClick={() => setLightboxUrl(p.dataUrl)}
                    className="h-32 w-full object-cover cursor-pointer hover:opacity-90 transition-opacity"
                  />
                  <div className="p-2.5 flex items-start justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-white block">{p.caption}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Round {p.round} • {p.timestamp}
                      </span>
                    </div>
                    <button
                      onClick={() => onDeletePhoto(p.id)}
                      className="p-1 text-slate-500 hover:text-rose-400"
                      title="Delete photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lightbox */}
        {lightboxUrl && (
          <div
            onClick={() => setLightboxUrl(null)}
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 cursor-pointer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightboxUrl} alt="Full board view" className="max-h-[90vh] max-w-[95vw] rounded-sm border border-cyan-500/40" />
          </div>
        )}
      </div>
    </div>
  );
}
