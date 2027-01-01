'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Tournament, GameSystem, UserAccount, SavedArmy } from '@/lib/types';
import { ENABLE_W40K_MODE } from '@/lib/constants';
import {
  getSavedTournaments,
  saveTournaments,
  getCurrentUser,
  signInOrRegisterUser,
  updateCurrentUser,
  getSavedArmies,
  getSiteSettings,
} from '@/lib/storage';
import { SectionDisabledNotice } from '@/components/SectionDisabledNotice';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import { isDemoPrivilegeEscalationAllowed } from '@/lib/supabase';
import { generateSwissPairings } from '@/lib/swissEngine';
import { GAME_CHANGED_EVENT, getActiveGameSystem } from '@/lib/gameSystems';
import {
  Trophy,
  Plus,
  MapPin,
  ArrowRight,
  Lock,
  CheckCircle2,
  Calendar,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';

export default function TournamentsPage() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);
  const [locationFilter, setLocationFilter] = useState<'near_me' | 'all'>('all');

  // Create Tournament Modal (TO Approved Only)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [gameSystem, setGameSystem] = useState<GameSystem>('starcraft_tmg');
  const [pointsCap, setPointsCap] = useState<number>(1000);
  const [roundsCount, setRoundsCount] = useState<number>(3);
  const [eventLocation, setEventLocation] = useState('Melbourne, Victoria');
  const [eventVenue, setEventVenue] = useState('');
  const [eventDate, setEventDate] = useState('Dec 20, 2026');

  // Organizer Access Application Modal
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [appClubName, setAppClubName] = useState('');
  const [appLocation, setAppLocation] = useState('Melbourne, Victoria');
  const [appExpectedPlayers, setAppExpectedPlayers] = useState(16);
  const [appReason, setAppReason] = useState('');

  // Quick Registration Modal
  const [registeringTourney, setRegisteringTourney] = useState<Tournament | null>(null);
  const [selectedArmyId, setSelectedArmyId] = useState('');

  useEffect(() => {
    const sync = () => {
      const u = getCurrentUser();
      const settings = getSiteSettings();
      const sys = getActiveGameSystem(settings);
      setUser(u);
      setGameSystem(sys);
      setPointsCap(sys === 'w40k_11e' ? 2000 : 1000);
      if (u?.location) {
        setEventLocation(u.location);
        setAppLocation(u.location);
      }
      setTournaments(getSavedTournaments());
      setSavedArmies(getSavedArmies(undefined, u?.id));
    };
    sync();
    window.addEventListener(GAME_CHANGED_EVENT, sync);
    return () => window.removeEventListener(GAME_CHANGED_EVENT, sync);
  }, []);

  const userLocation = user?.location || 'Melbourne, Victoria';
  const userCityToken = userLocation.split(',')[0].trim().toLowerCase();

  const visibleTournaments = ENABLE_W40K_MODE
    ? tournaments
    : tournaments.filter((t) => t.gameSystem === 'starcraft_tmg');

  const localTournaments = visibleTournaments.filter((t) =>
    (t.location || 'Melbourne, Victoria').toLowerCase().includes(userCityToken)
  );
  const otherRegionTournaments = visibleTournaments.filter(
    (t) => !(t.location || 'Melbourne, Victoria').toLowerCase().includes(userCityToken)
  );

  const organizerStatus = user?.organizerStatus || 'none';

  if (!getSiteSettings().enableTournaments) {
    return <SectionDisabledNotice sectionName="Tournaments" />;
  }

  const handleSubmitTOApplication = (e: React.FormEvent) => {
    e.preventDefault();
    let activeUser = getCurrentUser();
    if (!activeUser) {
      activeUser = signInOrRegisterUser(
        'organizer',
        'Tournament Organizer',
        undefined,
        'direct',
        appLocation
      );
    }
    const updated = updateCurrentUser({
      organizerStatus: 'pending',
      organizerApplication: {
        clubName: appClubName.trim(),
        location: appLocation.trim(),
        expectedPlayers: appExpectedPlayers,
        reason: appReason.trim(),
        appliedAt: new Date().toISOString(),
      },
    });
    if (updated) setUser(updated);
    setShowApplyModal(false);
  };

  const handleApproveTODemo = () => {
    const updated = updateCurrentUser({ organizerStatus: 'approved' });
    if (updated) setUser(updated);
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newTourney: Tournament = {
      id: `tourney_${Date.now()}`,
      name: name.trim(),
      gameSystem,
      pointsCap,
      roundsCount,
      currentRound: 1,
      status: 'registration',
      organizerName: user?.displayName || 'Tournament Organizer',
      location: eventLocation.trim() || userLocation,
      region: eventLocation.split(',')[1]?.trim() || eventLocation,
      venue: eventVenue.trim() || 'Local Gaming Hall',
      date: eventDate.trim() || 'Upcoming',
      createdAt: new Date().toISOString(),
      participants: [
        {
          id: `p_1_${Date.now()}`,
          name: user?.username || user?.displayName || 'Player 1',
          realName: user?.realName,
          faction:
            gameSystem === 'necromunda'
              ? 'House Escher'
              : gameSystem === 'w40k_11e'
                ? 'Adeptus Astartes'
                : 'Terran',
          rosterSummary: `Submitted Roster (${pointsCap} ${
            gameSystem === 'necromunda' ? 'Cr' : gameSystem === 'w40k_11e' ? 'pts' : 'M'
          })`,
          rosterPointsOrMinerals: pointsCap,
          rosterLocked: true,
          wins: 0,
          losses: 0,
          draws: 0,
          totalVp: 0,
          matchPoints: 0,
          tournamentPoints: 0,
          opponentsWinRate: 0.5,
          isDropped: false,
        },
      ],
      pairings: [],
    };

    newTourney.pairings = generateSwissPairings(1, newTourney.participants, []);

    const updated = [newTourney, ...tournaments];
    setTournaments(updated);
    saveTournaments(updated);
    setShowCreateModal(false);
    setName('');
  };

  const handleConfirmRegistration = (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeringTourney) return;
    const army = savedArmies.find((a) => a.id === selectedArmyId);
    const updatedList = tournaments.map((t) => {
      if (t.id !== registeringTourney.id) return t;
      const alreadyIn = t.participants.some((p) => p.name === (user?.displayName || 'Commander'));
      if (alreadyIn) return t;
      return {
        ...t,
        participants: [
          ...t.participants,
          {
            id: `reg_${Date.now()}`,
            name: user?.username || user?.displayName || 'Commander',
            realName: user?.realName,
            faction:
              army?.faction ||
              (t.gameSystem === 'necromunda'
                ? 'House Escher'
                : t.gameSystem === 'starcraft_tmg'
                  ? 'Terran'
                  : 'Adeptus Astartes'),
            rosterSummary: army ? `${army.name} (${army.cap})` : 'Registered List',
            rosterPointsOrMinerals: army?.cap || t.pointsCap,
            rosterLocked: true,
            wins: 0,
            losses: 0,
            draws: 0,
            totalVp: 0,
            matchPoints: 0,
            tournamentPoints: 0,
            opponentsWinRate: 0.5,
            isDropped: false,
          },
        ],
      };
    });
    setTournaments(updatedList);
    saveTournaments(updatedList);
    setRegisteringTourney(null);
    setSelectedArmyId('');
  };

  const renderTournamentCard = (t: Tournament, isLocal: boolean) => {
    const is40k = t.gameSystem === 'w40k_11e';
    const isNecro = t.gameSystem === 'necromunda';
    return (
      <div
        key={t.id}
        className={`p-5 rounded-md transition-all flex flex-col justify-between ${
          isLocal ? 'sc-console-active' : 'sc-console'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center space-x-2">
              <span
                className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-sm border ${
                  isNecro
                    ? 'border-orange-500/40 bg-orange-950/40 text-orange-300'
                    : is40k
                      ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                      : 'border-cyan-500/40 bg-cyan-950/40 text-cyan-300'
                }`}
              >
                {isNecro ? 'Necromunda' : is40k ? 'Warhammer 40k' : 'StarCraft: TMG'}
              </span>
              {isLocal && (
                <span className="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded-sm bg-emerald-950 text-[#38f288] border border-emerald-500/40">
                  NEAR YOU
                </span>
              )}
            </div>

            <span className="text-[11px] font-mono text-amber-300 uppercase font-bold">
              {t.status.replace('_', ' ')}
            </span>
          </div>

          <h3 className="text-base font-bold text-white">{t.name}</h3>
          <div className="mt-1.5 space-y-0.5 text-xs text-slate-400">
            <div className="flex items-center space-x-1.5 text-cyan-300 font-medium">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>
                {t.location || 'Melbourne, Victoria'}
                {t.venue ? ` — ${t.venue}` : ''}
              </span>
            </div>
            {t.date && (
              <div className="flex items-center space-x-1.5 text-slate-400">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t.date} • Organizer: {t.organizerName}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 p-2.5 mt-4 rounded-sm bg-[#050a0e] border border-[#183446] text-center mb-4">
            <div>
              <span className="text-[10px] font-mono text-slate-500 uppercase block">Rounds</span>
              <span className="text-xs font-mono font-bold text-white">
                {t.currentRound}/{t.roundsCount}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-mono text-slate-500 uppercase block">Cap</span>
              <span className="text-xs font-mono font-bold text-amber-400">
                {t.pointsCap} {isNecro ? 'Cr' : is40k ? 'pts' : 'M'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-mono text-slate-500 uppercase block">Players</span>
              <span className="text-xs font-mono font-bold text-cyan-400">{t.participants.length}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#183446]">
          <button
            onClick={() => setRegisteringTourney(t)}
            className="flex items-center space-x-1 px-3 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] text-xs font-mono font-black uppercase"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Register</span>
          </button>

          <Link
            href={`/tournaments/${t.id}`}
            className="flex-1 flex items-center justify-center space-x-1.5 py-2 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-slate-200 text-xs font-mono font-bold border border-[#1d3d52]"
          >
            <span>Pairings</span>
            <ArrowRight className="h-3.5 w-3.5 text-cyan-400" />
          </Link>

          <Link
            href={`/tournaments/${t.id}?tab=wall`}
            className="px-3 py-2 rounded-sm bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 text-xs font-mono font-bold border border-amber-500/40"
          >
            Event Wall
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Cinematic Tournaments Banner */}
      <PageHeroBanner
        scene="hero"
        eyebrow={`Regional Tournaments & Swiss Engine · ${userLocation}`}
        title="Tournaments & Live Walls"
        description="Auto-provisioned round tables, live standings, and regional events targeted to your home area plus interstate opens."
        actions={
          <>
            {organizerStatus === 'approved' ? (
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center space-x-2 px-5 py-2.5 rounded-md bg-gradient-to-r from-[#d99b26] to-[#ebb74d] hover:brightness-110 text-[#110c07] font-mono font-black text-xs uppercase tracking-wider shadow-lg"
              >
                <Plus className="h-4 w-4" />
                <span>Create Tournament</span>
              </button>
            ) : organizerStatus === 'pending' ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-2 rounded-md bg-black/60 text-amber-300 border border-amber-500/40 font-mono text-xs font-bold backdrop-blur-md">
                  TO Access: Pending Review
                </span>
                {isDemoPrivilegeEscalationAllowed && (
                  <button
                    onClick={handleApproveTODemo}
                    className="px-3.5 py-2 rounded-md bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono font-black text-xs uppercase"
                  >
                    Demo: Approve TO Now
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={() => setShowApplyModal(true)}
                className="flex items-center space-x-2 px-4 py-2.5 rounded-md bg-black/60 hover:bg-black/80 text-amber-300 border border-amber-500/50 font-mono font-bold text-xs uppercase backdrop-blur-md"
              >
                <Lock className="h-4 w-4" />
                <span>Apply for TO Access (Free)</span>
              </button>
            )}
          </>
        }
      />

      {/* Filter Toggle */}
      <div className="flex items-center justify-between">
        <div className="flex space-x-2">
          <button
            onClick={() => setLocationFilter('all')}
            className={`px-3.5 py-1.5 rounded-sm font-mono text-xs font-bold uppercase border ${
              locationFilter === 'all'
                ? 'bg-cyan-500 text-[#050a0e] border-cyan-400'
                : 'bg-[#0b1824] text-slate-400 border-[#183446]'
            }`}
          >
            All Regions ({tournaments.length})
          </button>
          <button
            onClick={() => setLocationFilter('near_me')}
            className={`px-3.5 py-1.5 rounded-sm font-mono text-xs font-bold uppercase border flex items-center space-x-1.5 ${
              locationFilter === 'near_me'
                ? 'bg-[#38f288] text-[#050a0e] border-emerald-400'
                : 'bg-[#0b1824] text-slate-300 border-[#183446]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Near {userLocation} ({localTournaments.length})</span>
          </button>
        </div>
      </div>

      {/* Section 1: Local Tournaments Near User */}
      <div className="space-y-3">
        <h2 className="text-xs font-mono font-black uppercase tracking-widest text-[#38f288] flex items-center space-x-2">
          <MapPin className="h-4 w-4" />
          <span>Targeted Events Near {userLocation}</span>
        </h2>
        {localTournaments.length === 0 ? (
          <div className="sc-console rounded-md p-6 text-xs text-slate-400 italic">
            No tournaments scheduled in {userLocation} yet. Apply for Tournament Organizer access to host one!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {localTournaments.map((t) => renderTournamentCard(t, true))}
          </div>
        )}
      </div>

      {/* Section 2: Other Regions / Interstate */}
      {locationFilter === 'all' && otherRegionTournaments.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-xs font-mono font-black uppercase tracking-widest text-slate-400">
            Other Regions &amp; Interstate Events (Open to Register)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {otherRegionTournaments.map((t) => renderTournamentCard(t, false))}
          </div>
        </div>
      )}

      {/* APPLY FOR TOURNAMENT ORGANIZER ACCESS MODAL */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03070b]/90 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg sc-console-active rounded-md p-6 shadow-2xl space-y-4">
            <button onClick={() => setShowApplyModal(false)} className="absolute right-4 top-4 text-slate-400 hover:text-white">
              <X className="h-5 w-5" />
            </button>
            <div className="flex items-center space-x-2 text-amber-300 font-mono text-xs font-black uppercase">
              <ShieldCheck className="h-5 w-5" />
              <span>Tournament Organizer (TO) Access Application</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              The Tournament Creation &amp; Swiss Management Editor is <strong>free</strong>, but requires approval so we can verify club organizers and regional venues.
            </p>
            <form onSubmit={handleSubmitTOApplication} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Club / Store / Organizer Name *</label>
                <input
                  type="text"
                  required
                  value={appClubName}
                  onChange={(e) => setAppClubName(e.target.value)}
                  placeholder="e.g. Melbourne StarCraft Tabletop League"
                  className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">City / Region *</label>
                  <input
                    type="text"
                    required
                    value={appLocation}
                    onChange={(e) => setAppLocation(e.target.value)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Expected Players</label>
                  <input
                    type="number"
                    value={appExpectedPlayers}
                    onChange={(e) => setAppExpectedPlayers(parseInt(e.target.value, 10) || 16)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Event Plans / Notes *</label>
                <textarea
                  required
                  rows={3}
                  value={appReason}
                  onChange={(e) => setAppReason(e.target.value)}
                  placeholder="Tell us about the events or leagues you plan to run..."
                  className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] p-2.5 text-xs text-white"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-[#183446]">
                <button type="button" onClick={() => setShowApplyModal(false)} className="px-4 py-2 text-xs text-slate-400">
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#050a0e] font-mono font-black text-xs uppercase"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE TOURNAMENT MODAL (Approved Organizers) */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03070b]/90 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg sc-console-active rounded-md p-6 shadow-2xl space-y-4">
            <button onClick={() => setShowCreateModal(false)} className="absolute right-4 top-4 text-slate-400 hover:text-white">
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-base font-mono font-black uppercase text-white">Create Regional Swiss Tournament</h3>
            <form onSubmit={handleCreateTournament} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Event Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Melbourne Winter Open 2026"
                  className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Game System</label>
                  <select
                    value={gameSystem}
                    onChange={(e) => setGameSystem(e.target.value as GameSystem)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  >
                    <option value="starcraft_tmg">StarCraft: TMG</option>
                    {ENABLE_W40K_MODE && <option value="w40k_11e">Warhammer 40k (11th Ed)</option>}
                    <option value="necromunda">Necromunda (Underhive)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    {gameSystem === 'necromunda'
                      ? 'Credits Cap (Cr)'
                      : gameSystem === 'w40k_11e'
                        ? 'Points Cap'
                        : 'Mineral Cap'}
                  </label>
                  <input
                    type="number"
                    value={pointsCap}
                    onChange={(e) => setPointsCap(parseInt(e.target.value, 10) || 1000)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">City / Region *</label>
                  <input
                    type="text"
                    required
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    placeholder="Melbourne, Victoria"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Date</label>
                  <input
                    type="text"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder="Dec 20, 2026"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Venue</label>
                  <input
                    type="text"
                    value={eventVenue}
                    onChange={(e) => setEventVenue(e.target.value)}
                    placeholder="e.g. Good Games Melbourne"
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Rounds</label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={roundsCount}
                    onChange={(e) => setRoundsCount(parseInt(e.target.value, 10) || 3)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-[#183446]">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs text-slate-400">
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-[#050a0e] font-mono font-black text-xs uppercase"
                >
                  Publish Tournament
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REGISTER FOR TOURNAMENT MODAL (With Saved Army Picker) */}
      {registeringTourney && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03070b]/90 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md sc-console-active rounded-md p-6 shadow-2xl space-y-4">
            <button onClick={() => setRegisteringTourney(null)} className="absolute right-4 top-4 text-slate-400 hover:text-white">
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-base font-mono font-black uppercase text-white">
              Register: {registeringTourney.name}
            </h3>
            <p className="text-xs text-slate-400">
              {registeringTourney.location} • Cap: {registeringTourney.pointsCap}{' '}
              {registeringTourney.gameSystem === 'necromunda'
                ? 'Credits'
                : registeringTourney.gameSystem === 'starcraft_tmg'
                  ? 'Minerals'
                  : 'pts'}
            </p>
            <form onSubmit={handleConfirmRegistration} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Select Saved Army Roster</label>
                <select
                  value={selectedArmyId}
                  onChange={(e) => setSelectedArmyId(e.target.value)}
                  className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                >
                  <option value="">Submit roster later / Default</option>
                  {savedArmies
                    .filter((a) => a.gameSystem === registeringTourney.gameSystem)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.faction} — {a.cap})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-[#183446]">
                <button type="button" onClick={() => setRegisteringTourney(null)} className="px-4 py-2 text-xs text-slate-400">
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-1.5 px-5 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono font-black text-xs uppercase"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Confirm Registration</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
