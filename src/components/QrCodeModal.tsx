'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Copy, Check, QrCode, Smartphone, Share2 } from 'lucide-react';

interface QrCodeModalProps {
  roomCode: string;
  gameSystem: string;
  onClose: () => void;
}

export function QrCodeModal({ roomCode, gameSystem, onClose }: QrCodeModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const currentUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/match/${roomCode}`
    : `https://tabletopcommand.app/match/${roomCode}`;

  useEffect(() => {
    QRCode.toDataURL(
      currentUrl,
      {
        width: 280,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#f8fafc',
        },
      },
      (err, url) => {
        if (!err && url) {
          setQrDataUrl(url);
        }
      }
    );
  }, [currentUrl]);

  const handleCopy = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tactical-950/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-sm rounded-2xl border border-tactical-700 bg-tactical-900 p-6 shadow-2xl text-center">
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-tactical-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex justify-center mb-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
            <Smartphone className="h-6 w-6" />
          </div>
        </div>

        <h3 className="text-base font-bold text-white">Join Match Session</h3>
        <p className="text-xs text-slate-400 mt-1 mb-4">
          Scan with your phone or tablet camera to sync instantly without logging in.
        </p>

        {/* QR Code Canvas / Image */}
        <div className="mx-auto flex h-64 w-64 items-center justify-center rounded-xl bg-white p-3 shadow-inner">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt={`QR Code for Room ${roomCode}`} className="h-full w-full object-contain" />
          ) : (
            <div className="flex items-center space-x-2 text-xs text-slate-500 font-mono">
              <QrCode className="h-6 w-6 animate-pulse" />
              <span>Generating Code...</span>
            </div>
          )}
        </div>

        {/* Room Code Badge */}
        <div className="mt-4 p-3 rounded-xl bg-tactical-950 border border-tactical-800">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Tactical Room Code</div>
          <div className="font-mono text-2xl font-black tracking-widest text-amber-400 mt-0.5">
            {roomCode}
          </div>
        </div>

        {/* Copy Link Button */}
        <div className="mt-3 flex space-x-2">
          <button
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center space-x-2 rounded-xl bg-tactical-800 hover:bg-tactical-700 py-2.5 text-xs font-semibold text-slate-200 border border-tactical-700 transition-all"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-400">Copied to Clipboard!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-400" />
                <span>Copy Direct Link</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
