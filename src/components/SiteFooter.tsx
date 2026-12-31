'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageSquarePlus, X, CheckCircle2, Send, Download } from 'lucide-react';
import { getCurrentUser } from '@/lib/storage';

export function SiteFooter() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<'bug' | 'rules' | 'feature' | 'other'>('bug');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch {
      // ignore
    }
    setInstallPrompt(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!getCurrentUser()) {
      setError('Please sign in first to submit beta feedback.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please enter at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          category,
          pagePath: pathname || '/',
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send feedback.');
        return;
      }
      setSent(true);
      setMessage('');
      setTimeout(() => {
        setSent(false);
        setOpen(false);
      }, 1800);
    } catch {
      setError('Network error while sending feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <footer className="relative z-10 border-t border-white/10 bg-black/55 backdrop-blur-md py-5 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-300">Tabletop Command</span>
            <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26] text-[#101418] text-[9px] font-black uppercase">
              BETA
            </span>
            <span>·</span>
            <span>SC:TMG &amp; Warhammer 40,000 Open Beta</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-bold transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setSent(false);
                setOpen(true);
              }}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-[#1a2028] hover:bg-[#232b36] border border-[#323d4b] text-[#d99b26] transition-colors"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>Beta Feedback / Report Bug</span>
            </button>
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Send Beta Feedback"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-md bg-[#161b22] border border-[#d99b26]/60 shadow-2xl overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-[#9e6f14] via-[#d99b26] to-[#9e6f14]" />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26]">
                    Beta Tester Inbox
                  </span>
                  <h3 className="text-base font-black text-white">Send Feedback or Report a Bug</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {sent ? (
                <div className="py-6 text-center space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto" />
                  <p className="text-sm font-bold text-white">Feedback Sent!</p>
                  <p className="text-xs text-slate-400">Thanks for helping test Tabletop Command.</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['bug', 'Bug Report'],
                        ['rules', 'Rules Correction'],
                        ['feature', 'Feature Idea'],
                        ['other', 'Other'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCategory(val)}
                        className={`px-3 py-1.5 rounded-sm font-mono text-xs font-bold border transition-colors ${
                          category === val
                            ? 'bg-[#d99b26]/20 border-[#d99b26] text-[#d99b26]'
                            : 'bg-[#101418] border-[#2b3440] text-slate-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                      Details (Page: {pathname || '/'})
                    </label>
                    <textarea
                      rows={4}
                      required
                      maxLength={1500}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="What happened, what unit/rule was involved, or what would make this smoother at the table?"
                      className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#323d4b] text-xs text-white focus:outline-none focus:border-[#d99b26]"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-sm px-3 py-2">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase tracking-wider disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{submitting ? 'Sending...' : 'Submit Feedback'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
