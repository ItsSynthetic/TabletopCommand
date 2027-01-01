'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Tournament, TournamentPairing, MatchRoom } from '@/lib/types';
import { getSavedTournaments, saveTournaments, getCurrentUser } from '@/lib/storage';
import { generateSwissPairings, calculateOWP } from '@/lib/swissEngine';
import { createInitialStarCraftState } from '@/lib/starcraftEngine';
import { createInitialW40kState } from '@/lib/w40kEngine';
import { createInitialNecromundaState } from '@/lib/necromundaEngine';
import { SAMPLE_W40K_ARMIES } from '@/lib/seedData';
import { SwissPairingsView } from '@/components/tournaments/SwissPairingsView';
import { StandingsTable } from '@/components/tournaments/StandingsTable';
import { LiveEventWall } from '@/components/tournaments/LiveEventWall';
import {
  Trophy,
  ArrowLeft,
  Tv,
  ListOrdered,
  Users,
  Play,
  RotateCcw,
  CheckCircle,
} from 'lucide-react';

export default function TournamentDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const tourneyId = (params?.id as string) || '';
  const initialTab = searchParams.get('tab') === 'wall' ? 'wall' : 'pairings';

  const [activeTab, setActiveTab] = useState<'pairings' | 'standings' | 'wall'>(initialTab);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [canViewRealNames, setCanViewRealNames] = useState(false);

  useEffect(() => {
    const list = getSavedTournaments();
    const found = list.find((t) => t.id === tourneyId);
    if (found) {
      setTournament(found);
    }
    const u = getCurrentUser();
    setCanViewRealNames(u?.role === 'admin' || u?.organizerStatus === 'approved');
  }, [tourneyId]);

  if (!tournament) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
        <h2 className="text-base font-bold text-white">Tournament Not Found</h2>
        <Link href="/tournaments" className="mt-2 text-xs text-amber-400 hover:underline">
          Return to Tournaments
        </Link>
      </div>
    );
  }

  // Update pairing score and participant standings
  const handleUpdatePairingScore = (
    pairingId: string,
    p1Vp: number,
    p2Vp: number,
    winnerId: string
  ) => {
    const next = { ...tournament };
    const pIdx = next.pairings.findIndex((p) => p.id === pairingId);
    if (pIdx === -1) return;

    const pairing = next.pairings[pIdx];
    pairing.p1Vp = p1Vp;
    pairing.p2Vp = p2Vp;
    pairing.winnerId = winnerId;
    pairing.status = 'confirmed';

    // Update participants' records
    const p1 = next.participants.find((p) => p.id === pairing.player1.id);
    const p2 = pairing.player2 ? next.participants.find((p) => p.id === pairing.player2?.id) : null;

    if (p1) {
      p1.totalVp += p1Vp;
      if (winnerId === p1.id) p1.wins += 1;
      else if (winnerId === '') p1.draws += 1;
      else p1.losses += 1;
    }

    if (p2) {
      p2.totalVp += p2Vp;
      if (winnerId === p2.id) p2.wins += 1;
      else if (winnerId === '') p2.draws += 1;
      else p2.losses += 1;
    }

    // Recalculate OWP for all participants
    next.participants.forEach((part) => {
      part.opponentsWinRate = calculateOWP(part, next.participants, next.pairings);
    });

    setTournament(next);

    // Save to local storage
    const all = getSavedTournaments().map((t) => (t.id === next.id ? next : t));
    saveTournaments(all);
  };

  // Helper: auto-create live D1 match rooms for every non-bye pairing in a round
  const provisionRoundRooms = async (
    targetTournament: Tournament,
    roundPairings: TournamentPairing[]
  ): Promise<TournamentPairing[]> => {
    const shortTag = targetTournament.id.replace(/[^A-Za-z0-9]/g, '').slice(-3).toUpperCase() || 'TRN';
    const updatedPairings: TournamentPairing[] = [];

    for (const p of roundPairings) {
      if (p.isBye || !p.player2) {
        updatedPairings.push(p);
        continue;
      }

      const code =
        p.matchRoomCode ||
        `${shortTag}-R${p.round}-T${String(p.tableNumber).padStart(2, '0')}`;

      const is40k = targetTournament.gameSystem === 'w40k_11e';
      const isNecro = targetTournament.gameSystem === 'necromunda';
      const now = new Date().toISOString();
      const newRoom: MatchRoom = {
        id: `match_${code}_${Date.now()}`,
        roomCode: code,
        gameSystem: targetTournament.gameSystem,
        status: 'in_progress',
        tournamentId: targetTournament.id,
        tournamentName: targetTournament.name,
        tournamentTableNumber: p.tableNumber,
        depthModeP1: 'guided',
        depthModeP2: 'guided',
        p1Name: p.player1.name,
        p2Name: p.player2.name,
        p1Faction: p.player1.faction,
        p2Faction: p.player2.faction,
        elapsedSeconds: 0,
        timerRunning: false,
        p1TimerSeconds: 3600,
        p2TimerSeconds: 3600,
        timerActive: false,
        currentTurnTimerActivePlayer: 1,
        roundNumber: 1,
        maxRounds: isNecro ? 6 : 5,
        w40kState: is40k
          ? createInitialW40kState([], [], targetTournament.pointsCap || 2000, false)
          : undefined,
        starcraftState: !is40k && !isNecro
          ? createInitialStarCraftState([], [], targetTournament.pointsCap || 1000, false)
          : undefined,
        necromundaState: isNecro
          ? createInitialNecromundaState([], [], targetTournament.pointsCap || 1000, false)
          : undefined,
        logs: [
          {
            id: `log_tr_${Date.now()}_${p.tableNumber}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            round: 1,
            player: 1,
            title: `Tournament Table ${p.tableNumber} Created`,
            description: `Auto-created for ${targetTournament.name} (Round ${p.round}): ${p.player1.name} vs ${p.player2.name}. Both players can claim Seat 1 and Seat 2.`,
            category: 'setup',
          },
        ],
        sharedRefereeChat: [],
        verified: false,
        createdAt: now,
        updatedAt: now,
      };

      fetch(`/api/matches/${encodeURIComponent(code)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'tournament_create', room: newRoom }),
      }).catch(() => {});

      updatedPairings.push({ ...p, matchRoomCode: code });
    }

    return updatedPairings;
  };

  // Generate Next Round Swiss Pairings & Auto-Create Live Match Rooms for each table
  const handleNextRound = async () => {
    if (tournament.currentRound >= tournament.roundsCount) {
      alert('Tournament has reached its final round!');
      return;
    }

    const nextRoundNumber = tournament.currentRound + 1;
    const rawPairings = generateSwissPairings(
      nextRoundNumber,
      tournament.participants,
      tournament.pairings
    );
    const provisionedPairings = await provisionRoundRooms(tournament, rawPairings);

    const next: Tournament = {
      ...tournament,
      currentRound: nextRoundNumber,
      pairings: [...tournament.pairings, ...provisionedPairings],
    };

    setTournament(next);
    const all = getSavedTournaments().map((t) => (t.id === next.id ? next : t));
    saveTournaments(all);
    setActiveTab('pairings');
  };

  const currentRoundPairings = tournament.pairings.filter(
    (p) => p.round === tournament.currentRound
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-tactical-800">
        <div className="flex items-center space-x-3">
          <Link
            href="/tournaments"
            className="p-2 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-slate-400 hover:text-white border border-tactical-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-black text-white">{tournament.name}</h1>
            <p className="text-xs text-slate-400">
              Round {tournament.currentRound} of {tournament.roundsCount} •{' '}
              {tournament.gameSystem === 'necromunda'
                ? 'Necromunda (Underhive)'
                : tournament.gameSystem === 'w40k_11e'
                  ? 'Warhammer 40k 11th'
                  : 'StarCraft: TMG'}
            </p>
          </div>
        </div>

        {/* Tab Controls & Next Round Button */}
        <div className="flex items-center space-x-2">
          <div className="flex rounded-xl bg-tactical-900 border border-tactical-800 p-0.5 text-xs">
            <button
              onClick={() => setActiveTab('pairings')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'pairings'
                  ? 'bg-amber-500 text-tactical-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Pairings
            </button>
            <button
              onClick={() => setActiveTab('standings')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'standings'
                  ? 'bg-amber-500 text-tactical-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Standings
            </button>
            <button
              onClick={() => setActiveTab('wall')}
              className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'wall'
                  ? 'bg-cyan-500 text-tactical-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              <span>Event Wall</span>
            </button>
          </div>

          <button
            onClick={handleNextRound}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-tactical-800 hover:bg-tactical-700 text-amber-300 text-xs font-bold border border-amber-500/30 shadow-sm"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Generate Round {tournament.currentRound + 1}</span>
          </button>
        </div>
      </div>

      {/* Tab Contents */}
      {activeTab === 'wall' ? (
        <LiveEventWall tournament={tournament} />
      ) : activeTab === 'pairings' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Round {tournament.currentRound} Matchups & Tables
            </h2>
            <span className="text-xs text-slate-400 font-mono">
              {currentRoundPairings.filter((p) => p.status === 'confirmed').length} / {currentRoundPairings.length} Matches Verified
            </span>
          </div>

          <SwissPairingsView
            pairings={currentRoundPairings}
            gameSystem={tournament.gameSystem}
            isTournamentAdmin={canViewRealNames}
            onUpdateScore={handleUpdatePairingScore}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            Tournament Standings & System Tiebreakers
          </h2>
          <StandingsTable
            participants={tournament.participants}
            gameSystem={tournament.gameSystem}
            canViewRealNames={canViewRealNames}
          />
        </div>
      )}
    </div>
  );
}
