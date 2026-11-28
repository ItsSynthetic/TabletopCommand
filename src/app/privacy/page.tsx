import React from 'react';
import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy | Tabletop Command',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-6">
      <div className="tabletop-card-active rounded-md p-6 sm:p-8 space-y-5 text-sm text-slate-300 leading-relaxed">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d99b26]">
            Tabletop Command · Legal
          </span>
          <h1 className="text-2xl font-black text-white mt-1">Privacy Policy</h1>
          <p className="text-xs font-mono text-slate-400 mt-1">Last updated: November 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">1. Information We Collect</h2>
          <p>
            When you create a Tabletop Command account using Google Sign-In, Apple Sign-In, or Email &amp; Password, we collect your email address, your chosen public <strong>Commander Username</strong>, your optional city/region, and (if provided by Google/Apple or entered by you) your real name for tournament check-in.
          </p>
          <p>
            We also store the gameplay data you create inside the app, including saved army lists, match telemetry, tournament registrations, community posts, and beta feedback submissions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">2. Public Username vs. Private Real Name</h2>
          <p>
            Other players on Tabletop Command <strong>only</strong> see your chosen public Username across matches, clubs, leaderboards, community boards, and public tournament standings. Your real name and email address are kept private and are only visible to approved Tournament Organizers (TOs) when you register for a tournament, and to Site Administrators for account support.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">3. How We Store &amp; Protect Your Data</h2>
          <p>
            Account and gameplay records are stored securely in Cloudflare D1 and served over HTTPS via Cloudflare Workers. Authentication sessions use signed, <code>HttpOnly</code>, <code>Secure</code> cookies. Passwords for email accounts are salted and hashed with PBKDF2-SHA256. We never sell your personal data to third parties.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">4. AI Rules Referee Queries</h2>
          <p>
            When Command Pro members use the AI Rules Referee, your rules question and active match phase context are processed to generate a grounded rules ruling, and your daily search count is tracked to prevent automated abuse. Do not enter sensitive personal information into rules queries.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-white">5. Account Deletion &amp; Contact</h2>
          <p>
            You may request deletion of your account and associated data at any time by submitting a request through the in-app Beta Feedback form or emailing the site administrator at <span className="font-mono text-slate-200">glenn.jones@gmail.com</span>.
          </p>
        </section>

        <div className="pt-3 border-t border-[#28313d]">
          <Link href="/" className="font-mono text-xs text-[#d99b26] hover:underline">
            ← Back to Tabletop Command
          </Link>
        </div>
      </div>
    </div>
  );
}
