import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service | Tabletop Command',
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-6">
      <div className="tabletop-card-active rounded-md p-6 sm:p-8 space-y-5 text-sm text-slate-300 leading-relaxed">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26]">
            Tabletop Command · Legal
          </span>
          <h1 className="text-2xl font-black text-white mt-1">Terms of Service</h1>
          <p className="text-xs font-mono text-slate-400 mt-1">Last updated: November 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">1. Open Beta Service</h2>
          <p>
            Tabletop Command is provided as an active Open Beta tabletop companion for organizing matches, army lists, clubs, and tournaments. Features, scoring helpers, and data schemas may evolve during beta testing.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">2. Accounts &amp; Community Conduct</h2>
          <p>
            You are responsible for choosing a respectful public Username and maintaining the security of your account. Harassment, spam, impersonation, or abuse of the community board or tournament reporting tools may result in moderation or account suspension.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">3. Fair-Use AI Rules Referee</h2>
          <p>
            The Command Pro AI Rules Referee is strictly for tabletop wargaming rules and match adjudication. Automated scraping, prompt-injection attempts, or off-topic use is prohibited and subject to rate limits (currently 30 queries per rolling 24 hours). AI rulings are gameplay aids; in official events, the Tournament Organizer&apos;s ruling is final.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">4. Unofficial Companion Disclaimer</h2>
          <p>
            Tabletop Command is an independent tabletop gaming companion and is not affiliated with, endorsed by, or sponsored by Blizzard Entertainment, Archon Studio, or Games Workshop. All game names, factions, and trademarks belong to their respective owners.
          </p>
        </section>

        <div className="pt-3 border-t border-[#28313d] flex items-center justify-between">
          <Link href="/" className="font-mono text-xs text-[#d99b26] hover:underline">
            ← Back to Tabletop Command
          </Link>
          <Link href="/privacy" className="font-mono text-xs text-slate-400 hover:text-white">
            Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}
