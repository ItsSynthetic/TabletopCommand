// Tabletop Command - Swiss Pairing & Tournament Tiebreaker Engine

import { TournamentParticipant, TournamentPairing, GameSystem } from './types';

// Calculate Opponents' Win Rate (OWP)
export function calculateOWP(
  participant: TournamentParticipant,
  allParticipants: TournamentParticipant[],
  allPairings: TournamentPairing[]
): number {
  const opponentIds: string[] = [];
  allPairings.forEach((p) => {
    if (p.isBye) return;
    if (p.player1.id === participant.id && p.player2) {
      opponentIds.push(p.player2.id);
    } else if (p.player2 && p.player2.id === participant.id) {
      opponentIds.push(p.player1.id);
    }
  });

  if (opponentIds.length === 0) return 0.3333; // Default baseline

  let sumWinRates = 0;
  opponentIds.forEach((oppId) => {
    const opp = allParticipants.find((p) => p.id === oppId);
    if (opp) {
      const totalGames = opp.wins + opp.losses + opp.draws;
      const winRate = totalGames > 0 ? (opp.wins + 0.5 * opp.draws) / totalGames : 0.33;
      // Floor win rate at 0.33 to avoid heavily penalizing an opponent who had an anomalous rough run
      sumWinRates += Math.max(0.33, winRate);
    }
  });

  return parseFloat((sumWinRates / opponentIds.length).toFixed(4));
}

// Convert VP differential to StarCraft Match Points (MP) and Tournament Points (TP)
export function calculateStarCraftMatchPoints(
  p1Vp: number,
  p2Vp: number,
  isConcession: boolean = false,
  concedingPlayerIndex?: 1 | 2
): { p1Mp: number; p2Mp: number; p1Tp: number; p2Tp: number } {
  if (isConcession) {
    if (concedingPlayerIndex === 1) {
      return { p1Mp: 0, p2Mp: 3, p1Tp: 0, p2Tp: 3 };
    } else {
      return { p1Mp: 3, p2Mp: 0, p1Tp: 3, p2Tp: 0 };
    }
  }

  const diff = p1Vp - p2Vp;
  const absDiff = Math.abs(diff);

  if (absDiff === 0) {
    // Draw
    return { p1Mp: 1, p2Mp: 1, p1Tp: 1, p2Tp: 1 };
  } else if (diff > 0) {
    // P1 wins
    const mp = absDiff >= 4 ? 3 : 2;
    const oppMp = absDiff >= 4 ? 0 : 1;
    return { p1Mp: mp, p2Mp: oppMp, p1Tp: 3, p2Tp: 0 };
  } else {
    // P2 wins
    const mp = absDiff >= 4 ? 3 : 2;
    const oppMp = absDiff >= 4 ? 0 : 1;
    return { p1Mp: oppMp, p2Mp: mp, p1Tp: 0, p2Tp: 3 };
  }
}

// Generate Swiss Pairings for Round N
export function generateSwissPairings(
  roundNumber: number,
  participants: TournamentParticipant[],
  previousPairings: TournamentPairing[]
): TournamentPairing[] {
  // Filter active (non-dropped) participants
  const active = participants.filter((p) => !p.isDropped);

  // Sort by score descending (Wins/Points, then Total VP)
  const sorted = [...active].sort((a, b) => {
    const scoreA = a.wins * 3 + a.draws;
    const scoreB = b.wins * 3 + b.draws;
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (b.matchPoints !== a.matchPoints) return b.matchPoints - a.matchPoints;
    return b.totalVp - a.totalVp;
  });

  const pairings: TournamentPairing[] = [];
  const assigned = new Set<string>();
  let tableNumber = 1;

  // Check if odd number -> determine Bye candidate
  let byePlayer: TournamentParticipant | null = null;
  if (sorted.length % 2 !== 0) {
    // Find player from bottom of standings who has not had a bye
    for (let i = sorted.length - 1; i >= 0; i--) {
      const candidate = sorted[i];
      const hadBye = previousPairings.some(
        (p) => p.isBye && (p.player1.id === candidate.id || p.player2?.id === candidate.id)
      );
      if (!hadBye) {
        byePlayer = candidate;
        assigned.add(candidate.id);
        break;
      }
    }
  }

  // Helper to check if two players have already faced each other
  const havePlayed = (p1Id: string, p2Id: string) => {
    return previousPairings.some(
      (p) =>
        !p.isBye &&
        ((p.player1.id === p1Id && p.player2?.id === p2Id) ||
          (p.player1.id === p2Id && p.player2?.id === p1Id))
    );
  };

  // Pair remaining players
  for (let i = 0; i < sorted.length; i++) {
    const p1 = sorted[i];
    if (assigned.has(p1.id)) continue;

    // Find best opponent
    let pairedPlayer: TournamentParticipant | null = null;
    for (let j = i + 1; j < sorted.length; j++) {
      const candidate = sorted[j];
      if (assigned.has(candidate.id)) continue;

      if (!havePlayed(p1.id, candidate.id)) {
        pairedPlayer = candidate;
        break;
      }
    }

    // If all remaining candidates have played, pair with the closest available rank
    if (!pairedPlayer) {
      for (let j = i + 1; j < sorted.length; j++) {
        const candidate = sorted[j];
        if (!assigned.has(candidate.id)) {
          pairedPlayer = candidate;
          break;
        }
      }
    }

    if (pairedPlayer) {
      assigned.add(p1.id);
      assigned.add(pairedPlayer.id);
      pairings.push({
        id: `pair_${roundNumber}_${tableNumber}`,
        round: roundNumber,
        tableNumber: tableNumber++,
        player1: p1,
        player2: pairedPlayer,
        isBye: false,
        status: 'paired',
        matchRoomCode: `TBL-${roundNumber}${tableNumber < 10 ? '0' : ''}${tableNumber}`,
      });
    }
  }

  // Add Bye pairing if needed
  if (byePlayer) {
    pairings.push({
      id: `pair_${roundNumber}_bye`,
      round: roundNumber,
      tableNumber: tableNumber,
      player1: byePlayer,
      isBye: true,
      status: 'confirmed',
      winnerId: byePlayer.id,
      p1Vp: 60, // Standard 40k bye VP / SC average
    });
  }

  return pairings;
}

// Sort final leaderboard based on game system tiebreakers
export function sortTournamentStandings(
  participants: TournamentParticipant[],
  gameSystem: GameSystem
): TournamentParticipant[] {
  return [...participants].sort((a, b) => {
    if (gameSystem === 'w40k_11e' || gameSystem === 'necromunda') {
      // 1. Match Points (Wins = 3, Draw = 1, Loss = 0)
      const ptsA = a.wins * 3 + a.draws;
      const ptsB = b.wins * 3 + b.draws;
      if (ptsB !== ptsA) return ptsB - ptsA;

      // 2. Opponents' Win Rate (OWP)
      if (b.opponentsWinRate !== a.opponentsWinRate) {
        return b.opponentsWinRate - a.opponentsWinRate;
      }

      // 3. Total Victory Points (VP)
      return b.totalVp - a.totalVp;
    } else {
      // StarCraft: TMG
      // 1. Tournament Points (TP: 3 for win, 1 for draw, 0 for loss)
      if (b.tournamentPoints !== a.tournamentPoints) {
        return b.tournamentPoints - a.tournamentPoints;
      }

      // 2. Match Points (MP: VP differential tier)
      if (b.matchPoints !== a.matchPoints) {
        return b.matchPoints - a.matchPoints;
      }

      // 3. Total VP
      return b.totalVp - a.totalVp;
    }
  });
}
