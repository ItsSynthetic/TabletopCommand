'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  UserAccount,
  MatchRoom,
  SavedArmy,
  AuthProvider,
  StarCraftFaction,
  VisualMode,
} from '@/lib/types';
import { getVisualMode, setVisualMode, VISUAL_MODE_CHANGED_EVENT } from '@/lib/gameSystems';
import {
  FACTION_PORTRAITS,
  DEFAULT_PREFERRED_PORTRAITS,
  getUserAvatar,
} from '@/lib/portraits';
import {
  getCurrentUser,
  signInOrRegisterUser,
  updateCurrentUser,
  signOutUser,
  getSavedMatches,
  getSavedArmies,
} from '@/lib/storage';
import { isDemoPrivilegeEscalationAllowed } from '@/lib/supabase';
import {
  User,
  MapPin,
  Crown,
  Check,
  Lock,
  Sparkles,
  LogOut,
  ShieldCheck,
  Layers,
  Clock,
  ArrowRight,
  Trophy,
} from 'lucide-react';

const PRESET_LOCATIONS = [
  'Melbourne, Victoria',
  'Sydney, NSW',
  'Brisbane, QLD',
  'Perth, WA',
  'Adelaide, SA',
  'Auckland, NZ',
  'London, UK',
  'Austin, TX',
];

export default function AuthAccountPage() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [location, setLocation] = useState('Melbourne, Victoria');
  const [customLocation, setCustomLocation] = useState('');
  const [history, setHistory] = useState<MatchRoom[]>([]);
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);
  const [notice, setNotice] = useState('');
  const [authLoading, setAuthLoading] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [visualMode, setVisualModeState] = useState<VisualMode>('immersive');
  const [oauthProviders, setOauthProviders] = useState<{
    google: boolean;
    apple: boolean;
    email: boolean;
  }>({ google: false, apple: false, email: true });

  const loadAccountData = (u: UserAccount | null) => {
    setUser(u);
    if (u) {
      setLocation(u.location || 'Melbourne, Victoria');
      setSavedArmies(getSavedArmies(undefined, u.id));
    }
    const allMatches = Object.values(getSavedMatches()).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    setHistory(allMatches);
  };

  const redirectAfterAuth = () => {
    if (typeof window === 'undefined') return;
    const savedNext = sessionStorage.getItem('tabletop_auth_next');
    if (savedNext && savedNext.startsWith('/') && !savedNext.startsWith('//')) {
      sessionStorage.removeItem('tabletop_auth_next');
      window.location.href = savedNext;
    }
  };

  useEffect(() => {
    loadAccountData(getCurrentUser());
    setVisualModeState(getVisualMode());
    const syncVisual = () => setVisualModeState(getVisualMode());
    window.addEventListener(VISUAL_MODE_CHANGED_EVENT, syncVisual);

    // Capture ?next= redirect target & surface any OAuth ?error= message
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get('next');
      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        sessionStorage.setItem('tabletop_auth_next', nextParam);
      }
      const resetParam = params.get('reset');
      if (resetParam && resetParam.length >= 16) {
        setResetToken(resetParam);
      }
      const errParam = params.get('error');
      if (errParam) {
        const errorMessages: Record<string, string> = {
          google_not_configured:
            'Google Sign-In is not yet configured on Cloudflare Workers. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET via wrangler secret put.',
          apple_not_configured:
            'Apple Sign-In is not yet configured on Cloudflare Workers. Add APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, and APPLE_PRIVATE_KEY via wrangler secret put.',
          google_cancelled: 'Google sign-in was cancelled.',
          apple_cancelled: 'Apple sign-in was cancelled.',
          invalid_state: 'Sign-in session expired. Please try again.',
          google_token_failed: 'Could not complete Google authentication. Please try again.',
          apple_token_failed: 'Could not complete Apple authentication. Please try again.',
          google_failed: 'Google sign-in encountered an error. Please try again.',
          apple_failed: 'Apple sign-in encountered an error. Please try again.',
        };
        setAuthError(errorMessages[errParam] || 'Sign-in could not be completed. Please try again.');
      }
    }

    // Hydrate Cloudflare Workers session cookie (Google / Apple / Email D1 Auth)
    fetch('/api/auth/session', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.providers) {
          setOauthProviders(data.providers);
        }
        if (data.authenticated && data.user) {
          const u = data.user;
          const provider: AuthProvider =
            u.provider === 'google' ? 'google' : u.provider === 'apple' ? 'apple' : 'direct';
          const synced = signInOrRegisterUser(
            u.username,
            u.username,
            u.email,
            provider,
            u.location || 'Melbourne, Victoria'
          );
          const withAccess =
            updateCurrentUser({
              username: u.username,
              displayName: u.username,
              realName: u.realName || undefined,
              usernameSet: u.usernameSet !== undefined ? Boolean(u.usernameSet) : true,
              role: u.role === 'admin' || u.role === 'moderator' ? u.role : 'member',
              tier: u.tier === 'pro' ? 'pro' : 'free',
              organizerStatus: u.isTo ? 'approved' : 'none',
            }) || synced;
          window.dispatchEvent(new Event('tabletop-settings-changed'));
          loadAccountData(withAccess);
          if (u.usernameSet !== false) {
            redirectAfterAuth();
          }
        }
      })
      .catch(() => {
        // Ignore network errors in offline preview
      });
    return () => window.removeEventListener(VISUAL_MODE_CHANGED_EVENT, syncVisual);
  }, []);

  const effectiveLocation = customLocation.trim() || location;

  const handleDirectAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const handle = username.trim() || email.split('@')[0] || 'commander';
    const display = displayName.trim() || handle;

    setAuthLoading('direct');
    try {
      const endpoint = mode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          password,
          username: handle,
          displayName: display,
          location: effectiveLocation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed. Please check your details.');
        return;
      }

      const u = data.user;
      const created = signInOrRegisterUser(
        u?.username || handle,
        u?.displayName || display,
        u?.email || email.trim(),
        'direct',
        u?.location || effectiveLocation
      );
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      loadAccountData(created);
      redirectAfterAuth();
    } catch {
      setAuthError('Could not reach the authentication server. Please try again.');
    } finally {
      setAuthLoading(null);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setNotice('');
    setAuthLoading('forgot');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not request password reset.');
        return;
      }
      setNotice(data.message || 'Password reset request received.');
      setShowForgotForm(false);
    } catch {
      setAuthError('Network error while requesting password reset.');
    } finally {
      setAuthLoading(null);
    }
  };

  const handleCompleteResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetToken) return;
    setAuthError(null);
    setNotice('');
    setAuthLoading('reset');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, newPassword: newResetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not reset password.');
        return;
      }
      setNotice(data.message || 'Password updated! Please sign in.');
      setResetToken(null);
      setNewResetPassword('');
      setMode('signin');
    } catch {
      setAuthError('Network error while resetting password.');
    } finally {
      setAuthLoading(null);
    }
  };

  const handleOAuthSignIn = async (provider: 'google' | 'apple') => {
    setAuthError(null);
    setAuthLoading(provider);
    const savedNext =
      typeof window !== 'undefined' ? sessionStorage.getItem('tabletop_auth_next') || '/auth' : '/auth';
    window.location.href = `/api/auth/${provider}?next=${encodeURIComponent(savedNext)}`;
  };

  const handleToggleTier = (tier: 'free' | 'pro') => {
    const updated = updateCurrentUser({ tier });
    if (updated) setUser(updated);
  };

  const handleSaveLocation = () => {
    const updated = updateCurrentUser({ location: effectiveLocation });
    if (updated) {
      setUser(updated);
      setCustomLocation('');
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // ignore network error on sign out
    }
    signOutUser();
    window.dispatchEvent(new Event('tabletop-settings-changed'));
    setUser(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="sc-console rounded-md p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-cyan-400">
            COMMANDER ACCOUNT &amp; SUBSCRIPTION TIER
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">
            {user ? `Welcome, ${user.displayName}` : 'Create Your Tabletop Command Account'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Keep your match history, save custom armies, target local tournaments by city, and manage your Free / Command Pro tier.
          </p>
        </div>

        {user && (
          <button
            onClick={handleSignOut}
            className="flex items-center space-x-2 px-4 py-2 rounded-sm bg-[#240e13] hover:bg-[#36141b] text-rose-300 border border-rose-500/40 text-xs font-mono font-bold uppercase"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        )}
      </div>

      {/* Main Content: Either Sign-Up Form OR Profile Dashboard */}
      {!user ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sign-Up / Sign-In Card (7 cols) */}
          <div className="lg:col-span-7 sc-console rounded-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#183446] pb-3">
              <div className="flex space-x-2">
                <button
                  onClick={() => setMode('signup')}
                  className={`px-3 py-1.5 rounded-sm font-mono text-xs font-bold uppercase ${
                    mode === 'signup'
                      ? 'bg-cyan-500 text-[#050a0e]'
                      : 'bg-[#0c1b26] text-slate-400 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
                <button
                  onClick={() => setMode('signin')}
                  className={`px-3 py-1.5 rounded-sm font-mono text-xs font-bold uppercase ${
                    mode === 'signin'
                      ? 'bg-cyan-500 text-[#050a0e]'
                      : 'bg-[#0c1b26] text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
              </div>
              <span className="text-[11px] font-mono text-slate-400">Free Forever Core Tier</span>
            </div>

            {/* Official Branded OAuth Buttons: Google (+ Apple when configured on Cloudflare) */}
            <div className="space-y-2.5">
              <div className={`grid grid-cols-1 ${oauthProviders.apple ? 'sm:grid-cols-2' : ''} gap-3`}>
                <button
                  type="button"
                  disabled={authLoading !== null}
                  onClick={() => handleOAuthSignIn('google')}
                  className="flex items-center justify-center space-x-3 h-11 px-4 rounded-md bg-white hover:bg-[#f8f9fa] active:bg-[#f1f3f4] text-[#3c4043] border border-[#dadce0] font-sans font-medium text-sm shadow-sm transition-all disabled:opacity-60"
                >
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>
                    {authLoading === 'google'
                      ? 'Redirecting to Google...'
                      : mode === 'signup'
                      ? 'Sign up with Google'
                      : 'Sign in with Google'}
                  </span>
                </button>

                {oauthProviders.apple && (
                  <button
                    type="button"
                    disabled={authLoading !== null}
                    onClick={() => handleOAuthSignIn('apple')}
                    className="flex items-center justify-center space-x-3 h-11 px-4 rounded-md bg-black hover:bg-[#1a1a1a] active:bg-[#262626] text-white border border-white/25 font-sans font-medium text-sm shadow-sm transition-all disabled:opacity-60"
                  >
                    <svg className="h-5 w-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                    </svg>
                    <span>
                      {authLoading === 'apple'
                        ? 'Redirecting to Apple...'
                        : mode === 'signup'
                        ? 'Sign up with Apple'
                        : 'Sign in with Apple'}
                    </span>
                  </button>
                )}
              </div>

              {authError && (
                <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-sm px-3 py-2">
                  {authError}
                </p>
              )}

              {notice && !user && (
                <p className="text-xs text-[#38f288] bg-emerald-950/40 border border-emerald-500/40 rounded-sm px-3 py-2">
                  {notice}
                </p>
              )}
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#183446]" />
              <span className="flex-shrink mx-3 text-[10px] font-mono uppercase text-slate-500">
                Or Direct Email Sign-Up
              </span>
              <div className="flex-grow border-t border-[#183446]" />
            </div>

            <form onSubmit={handleDirectAuth} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Commander Handle *
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. raynor_melb"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white font-mono focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Jim Raynor"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Location Selector for Regional Tournaments */}
              <div className="p-3.5 rounded-sm bg-[#0b1824] border border-[#1d3d52] space-y-2">
                <label className="block text-xs font-bold text-cyan-300 flex items-center space-x-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Your City / Region (for local tournament targeting)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  >
                    {PRESET_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="Or type custom city/state..."
                    className="rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-sm bg-cyan-400 hover:bg-cyan-300 text-[#050a0e] font-mono font-black text-xs uppercase tracking-wider shadow-md"
              >
                {mode === 'signup' ? 'Create Free Account' : 'Sign In'}
              </button>

              {mode === 'signin' && !resetToken && (
                <div className="text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotForm((v) => !v);
                      setForgotEmail(email);
                    }}
                    className="text-[11px] font-mono text-slate-400 hover:text-cyan-300 underline"
                  >
                    {showForgotForm ? 'Cancel Password Reset' : 'Forgot password?'}
                  </button>
                </div>
              )}
            </form>

            {/* Inline Forgot Password Form */}
            {showForgotForm && !resetToken && (
              <form
                onSubmit={handleForgotPassword}
                className="p-4 rounded-sm bg-[#0b1824] border border-[#1d3d52] space-y-2.5"
              >
                <span className="font-mono text-[10px] font-bold uppercase text-amber-300 block">
                  Reset Email Account Password
                </span>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Enter your account email..."
                    className="flex-1 rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={authLoading !== null}
                    className="px-4 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase disabled:opacity-60"
                  >
                    {authLoading === 'forgot' ? 'Sending...' : 'Request Reset'}
                  </button>
                </div>
              </form>
            )}

            {/* Complete Password Reset Form (?reset=token) */}
            {resetToken && (
              <form
                onSubmit={handleCompleteResetPassword}
                className="p-4 rounded-sm bg-[#161b22] border border-[#d99b26]/60 space-y-3"
              >
                <span className="font-mono text-[10px] font-bold uppercase text-[#d99b26] block">
                  Set Your New Password
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  placeholder="Enter new password (min 8 characters)..."
                  className="w-full rounded-sm border border-[#323d4b] bg-[#101418] px-3 py-2 text-xs text-white focus:border-[#d99b26] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={authLoading !== null}
                  className="w-full py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase disabled:opacity-60"
                >
                  {authLoading === 'reset' ? 'Updating Password...' : 'Save New Password'}
                </button>
              </form>
            )}
          </div>

          {/* Tier Comparison Card (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="sc-console rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-mono font-black uppercase text-white">Free Tier</h3>
                <span className="font-mono text-xs font-bold text-[#38f288]">\$0 / forever</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-[#38f288] shrink-0" />
                  <span>Create &amp; run unlimited SC:TMG and 40k matches</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-[#38f288] shrink-0" />
                  <span>Guided Mode, Scorekeeper, Pause &amp; Board Photos</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-[#38f288] shrink-0" />
                  <span>Save custom armies &amp; join local tournaments</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-[#38f288] shrink-0" />
                  <span>Community Message Board &amp; Rulebook Reference</span>
                </li>
                <li className="flex items-center space-x-2 text-slate-500">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>No Gemini AI LLM Rules Referee Q&amp;A</span>
                </li>
              </ul>
            </div>

            <div className="sc-console rounded-md p-5 border-amber-500/50 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-mono font-black uppercase text-amber-300 flex items-center space-x-1.5">
                  <Crown className="h-4 w-4 text-amber-400" />
                  <span>Command Pro</span>
                </h3>
                <span className="font-mono text-xs font-bold text-amber-300">\$7.99 / mo</span>
              </div>
              <ul className="space-y-2 text-xs text-slate-200">
                <li className="flex items-center space-x-2">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span><strong>AI Rules Referee</strong> with instant citations</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span><strong>Tabletop Photo Snapshots</strong> for pause/resume &amp; tournament logs</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>Context-aware in-match rulings broadcast to both devices</span>
                </li>
                <li className="flex items-center space-x-2">
                  <Check className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>Early access to upcoming Pro analytics &amp; Kill Team module</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        /* SIGNED-IN COMMANDER DASHBOARD */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Profile, Location & Subscription Tier Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div className="sc-console rounded-md p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#183446] pb-3">
                <div className="flex items-center space-x-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getUserAvatar(user)}
                    alt={user.displayName}
                    className="h-11 w-11 rounded-sm object-cover border-2 border-cyan-400 shrink-0"
                  />
                  <div>
                    <div className="font-bold text-sm text-white">{user.displayName}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      @{user.username} • via {user.authProvider}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-sm font-mono text-[10px] font-black uppercase border ${
                    user.tier === 'pro'
                      ? 'bg-amber-950/60 text-amber-300 border-amber-500/50'
                      : 'bg-[#0b2330] text-cyan-300 border-cyan-500/40'
                  }`}
                >
                  {user.tier === 'pro' ? 'COMMAND PRO' : 'FREE TIER'}
                </span>
              </div>

              {/* Location Update */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-300 flex items-center space-x-1.5">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Home Region: {user.location}</span>
                </label>
                <div className="flex space-x-2">
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="flex-1 rounded-sm border border-[#1d3d52] bg-[#050a0e] px-2.5 py-1.5 text-xs text-white"
                  >
                    {PRESET_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleSaveLocation}
                    className="px-3 py-1.5 rounded-sm bg-cyan-500 hover:bg-cyan-400 text-[#050a0e] font-mono font-bold text-xs"
                  >
                    Update
                  </button>
                </div>
              </div>

              {/* Visual Display Mode Preference (Immersive Default vs Simple Mode) */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase font-mono text-slate-300">
                    Display Mode
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Synced to account</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVisualModeState('immersive');
                      setVisualMode('immersive', { syncCloud: true });
                      setNotice('Switched to Immersive Cinematic Mode.');
                    }}
                    className={`py-2 px-3 rounded-md border text-xs font-mono font-bold transition-all ${
                      visualMode === 'immersive'
                        ? 'border-[#d99b26] bg-[#d99b26]/20 text-[#f0c05a]'
                        : 'border-white/10 bg-black/30 text-slate-400 hover:text-white'
                    }`}
                  >
                    Immersive (Default)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVisualModeState('simple');
                      setVisualMode('simple', { syncCloud: true });
                      setNotice('Switched to Simple High-Contrast Mode.');
                    }}
                    className={`py-2 px-3 rounded-md border text-xs font-mono font-bold transition-all ${
                      visualMode === 'simple'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-black/30 text-slate-400 hover:text-white'
                    }`}
                  >
                    Simple Mode
                  </button>
                </div>
              </div>

              {/* Tier Upgrade / Downgrade Switcher */}
              <div className="pt-3 border-t border-[#183446] space-y-2">
                <span className="text-xs font-bold uppercase font-mono text-slate-300 block">
                  Subscription Plan
                </span>
                {user.tier === 'free' ? (
                  <button
                    onClick={() => handleToggleTier('pro')}
                    className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#050a0e] font-mono font-black text-xs uppercase"
                  >
                    <Crown className="h-4 w-4" />
                    <span>Upgrade to Command Pro (Unlock AI Referee)</span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-sm bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200">
                      Command Pro active — Gemini 2.5 Flash AI Rules Referee is unlocked!
                    </div>
                    <button
                      onClick={() => handleToggleTier('free')}
                      className="text-xs text-slate-400 hover:text-white underline"
                    >
                      Switch back to Free Tier (to test AI gating)
                    </button>
                  </div>
                )}
              </div>

              {/* Tournament Organizer Status */}
              <div className="pt-3 border-t border-[#183446] flex items-center justify-between text-xs">
                <span className="text-slate-300 flex items-center space-x-1.5">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  <span>Tournament Organizer Access:</span>
                </span>
                <span className="font-mono font-bold uppercase text-cyan-300">
                  {user.organizerStatus}
                </span>
              </div>

              {/* Site & Community Role Selector (Local Preview Only; in Production roles are managed in Supabase) */}
              {isDemoPrivilegeEscalationAllowed && (
              <div className="pt-3 border-t border-[#2b3440] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-slate-300">
                    Site &amp; Community Role (Local Preview)
                  </span>
                  {(user.role || 'member') === 'admin' && (
                    <Link
                      href="/admin"
                      className="text-[11px] font-mono font-bold text-[#d99b26] hover:underline uppercase"
                    >
                      Open Admin Console →
                    </Link>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['member', 'moderator', 'admin'] as const).map((r) => {
                    const active = (user.role || 'member') === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          const updated = updateCurrentUser({ role: r });
                          if (updated) {
                            setUser(updated);
                            window.dispatchEvent(new Event('tabletop-settings-changed'));
                            setNotice(`Role switched to ${r.toUpperCase()}.`);
                            setTimeout(() => setNotice(''), 2500);
                          }
                        }}
                        className={`py-1.5 px-2 rounded-sm font-mono text-[10px] font-bold uppercase border transition-colors ${
                          active
                            ? 'bg-[#d99b26] text-[#101418] border-[#d99b26]'
                            : 'bg-[#14181e] text-slate-300 border-[#2b3440] hover:border-[#3a4654]'
                        }`}
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>
              </div>
              )}
            </div>

            {/* Preferred Faction VS Portraits (3 Per Race) & Leaderboard Avatar */}
            <div className="sc-console rounded-md p-5 space-y-4">
              <div className="border-b border-[#183446] pb-2">
                <h3 className="text-xs font-mono font-black uppercase text-white">
                  Faction VS Portraits &amp; Leaderboard Avatar
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Pick your preferred VS Splash portrait for each race (3 per race). Tap &quot;Set Avatar&quot; to use any portrait on Leaderboards.
                </p>
                {notice && (
                  <p className="text-[11px] font-mono font-bold text-[#38f288] mt-1">{notice}</p>
                )}
              </div>

              {(['Terran', 'Zerg', 'Protoss'] as StarCraftFaction[]).map((race) => {
                const prefs = user.preferredPortraits || DEFAULT_PREFERRED_PORTRAITS;
                const currentRaceUrl = prefs[race] || DEFAULT_PREFERRED_PORTRAITS[race];
                return (
                  <div key={race} className="space-y-1.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300 block">
                      {race} Preferred Portrait
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {FACTION_PORTRAITS[race].map((opt) => {
                        const isPreferred = currentRaceUrl === opt.imageUrl;
                        const isPrimaryAvatar = getUserAvatar(user) === opt.imageUrl;
                        return (
                          <div
                            key={opt.id}
                            className={`rounded-sm overflow-hidden border transition-all bg-[#07131c] ${
                              isPreferred ? 'border-[#38f288] ring-1 ring-[#38f288]/50' : 'border-[#183446]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const updated = updateCurrentUser({
                                  preferredPortraits: {
                                    ...DEFAULT_PREFERRED_PORTRAITS,
                                    ...(user.preferredPortraits || {}),
                                    [race]: opt.imageUrl,
                                  },
                                });
                                if (updated) {
                                  setUser(updated);
                                  setNotice(`${race} VS portrait set to ${opt.name}!`);
                                  setTimeout(() => setNotice(''), 2500);
                                }
                              }}
                              className="relative w-full aspect-square block overflow-hidden group"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={opt.imageUrl}
                                alt={opt.name}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                              />
                              {isPreferred && (
                                <span className="absolute top-1 right-1 px-1 py-0.5 rounded-sm bg-[#38f288] text-[#050a0e] text-[9px] font-mono font-black">
                                  VS
                                </span>
                              )}
                            </button>
                            <div className="p-1.5 space-y-1">
                              <span className="text-[10px] font-bold text-white block truncate">
                                {opt.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = updateCurrentUser({ avatarUrl: opt.imageUrl });
                                  if (updated) {
                                    setUser(updated);
                                    setNotice(`Leaderboard avatar updated to ${opt.name}!`);
                                    setTimeout(() => setNotice(''), 2500);
                                  }
                                }}
                                className={`w-full py-0.5 rounded-sm text-[9px] font-mono font-bold uppercase ${
                                  isPrimaryAvatar
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                    : 'bg-[#0b1824] hover:bg-[#132939] text-slate-400 hover:text-white'
                                }`}
                              >
                                {isPrimaryAvatar ? '★ Profile Avatar' : 'Set Avatar'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="p-2.5 rounded-sm bg-amber-950/20 border border-amber-500/30 text-[10px] text-amber-200 font-mono">
                Tournament Champion Portraits: Win official regional tournaments to unlock exclusive commander portraits (coming soon).
              </div>
            </div>
          </div>

          {/* Right: Saved Armies & Match History */}
          <div className="lg:col-span-7 space-y-5">
            <div className="sc-console rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#183446] pb-2">
                <h3 className="text-xs font-mono font-black uppercase text-white flex items-center space-x-2">
                  <Layers className="h-4 w-4 text-cyan-400" />
                  <span>My Saved Armies ({savedArmies.length})</span>
                </h3>
                <Link href="/armies" className="text-xs text-cyan-400 hover:underline font-mono">
                  Manage Armies →
                </Link>
              </div>
              {savedArmies.length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  No saved armies yet. Visit My Armies to build and save rosters for 1-click match starts!
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {savedArmies.slice(0, 4).map((a) => (
                    <div key={a.id} className="p-3 rounded-sm bg-[#0b1824] border border-[#183446] text-xs">
                      <div className="font-bold text-white">{a.name}</div>
                      <div className="text-[11px] font-mono text-cyan-300">
                        {a.faction} • {a.cap} {a.gameSystem === 'starcraft_tmg' ? 'M' : 'pts'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sc-console rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#183446] pb-2">
                <h3 className="text-xs font-mono font-black uppercase text-white flex items-center space-x-2">
                  <Clock className="h-4 w-4 text-amber-400" />
                  <span>Recent Match History ({history.length})</span>
                </h3>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {history.map((m) => (
                  <Link
                    key={m.roomCode}
                    href={`/match/${m.roomCode}`}
                    className="p-3 rounded-sm bg-[#0b1824] hover:bg-[#112435] border border-[#183446] flex items-center justify-between text-xs transition-colors"
                  >
                    <div>
                      <span className="font-mono font-bold text-amber-400 mr-2">{m.roomCode}</span>
                      <span className="font-semibold text-white">
                        {m.p1Name} ({m.p1Faction}) vs {m.p2Name} ({m.p2Faction})
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-0.5">
                        Round {m.roundNumber}/{m.maxRounds} • Status: {m.status}
                        {m.photos && m.photos.length > 0 ? ` • ${m.photos.length} Board Photo(s)` : ''}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-cyan-400 shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
