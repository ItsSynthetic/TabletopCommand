'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  MatchRoom,
  GameSystem,
  DepthMode,
  PlayerIndex,
  W40kGameState,
  StarCraftGameState,
  NecromundaGameState,
  RefereeChatMessage,
} from '@/lib/types';
import { getMatchByRoomCode, saveMatch, setActiveMatchRoomCode, deleteMatch } from '@/lib/storage';
import { subscribeToMatchRoom } from '@/lib/supabase';
import { calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import { getW40kTotalVp } from '@/lib/w40kEngine';
import { setActiveGameSystem } from '@/lib/gameSystems';
import { W40kGuidedMode } from '@/components/w40k/W40kGuidedMode';
import { W40kScorekeeperMode } from '@/components/w40k/W40kScorekeeperMode';
import { W40kRosterBuilder } from '@/components/w40k/W40kRosterBuilder';
import { W40kMapSetupModal } from '@/components/w40k/W40kMapSetupModal';
import { StarCraftGuidedMode } from '@/components/starcraft/StarCraftGuidedMode';
import { StarCraftScorekeeperMode } from '@/components/starcraft/StarCraftScorekeeperMode';
import { StarCraftRosterBuilder } from '@/components/starcraft/StarCraftRosterBuilder';
import { NecromundaGuidedMode } from '@/components/necromunda/NecromundaGuidedMode';
import { NecromundaScorekeeperMode } from '@/components/necromunda/NecromundaScorekeeperMode';
import { NecromundaRosterBuilder } from '@/components/necromunda/NecromundaRosterBuilder';
import { NecromundaMapSetupModal } from '@/components/necromunda/NecromundaMapSetupModal';
import { GameTimer } from '@/components/GameTimer';
import { RefereeWidget } from '@/components/referee/RefereeWidget';
import { QrCodeModal } from '@/components/QrCodeModal';
import { BattleSplashModal } from '@/components/BattleSplashModal';
import { MatchPhotoModal } from '@/components/MatchPhotoModal';
import { EndMatchConfirmModal, EndMatchActionType } from '@/components/EndMatchConfirmModal';
import { MapSetupModal } from '@/components/starcraft/MapSetupModal';
import {
  Shield,
  Radio,
  Flame,
  QrCode,
  Sparkles,
  ListOrdered,
  Layers,
  Camera,
  Swords,
  PauseCircle,
  XOctagon,
  Map as MapIcon,
  Users,
  Lock,
  CheckCircle2,
  Copy,
  AlertTriangle,
  Sun,
} from 'lucide-react';

export default function MatchRoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomCode = (params?.roomCode as string) || '';

  const [match, setMatch] = useState<MatchRoom | null>(null);
  const [activeViewer, setActiveViewer] = useState<PlayerIndex>(1);
  const [currentDepthMode, setCurrentDepthMode] = useState<DepthMode>('guided');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showSplashModal, setShowSplashModal] = useState(false);
  const [showEndMatchModal, setShowEndMatchModal] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [showRefereeDrawer, setShowRefereeDrawer] = useState(false);
  const [showRosterBuilder, setShowRosterBuilder] = useState(false);
  const [selectedUnitForContext, setSelectedUnitForContext] = useState<string>('');
  const [mySeat, setMySeat] = useState<1 | 2 | 'spectator' | 'single_device'>('single_device');
  const [isTwoDevicePvp, setIsTwoDevicePvp] = useState(false);
  const [isTournamentAdmin, setIsTournamentAdmin] = useState(false);
  const [canJoinSeat1, setCanJoinSeat1] = useState(false);
  const [canJoinSeat2, setCanJoinSeat2] = useState(false);
  const [canKickSeat1, setCanKickSeat1] = useState(false);
  const [canKickSeat2, setCanKickSeat2] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockSentinelRef = React.useRef<any>(null);
  const latestVersionRef = React.useRef<number>(0);

  // Screen Wake Lock: keeps phone/tablet screen awake at the game table
  const toggleWakeLock = async () => {
    if (wakeLockActive) {
      try {
        await wakeLockSentinelRef.current?.release();
      } catch {
        // ignore
      }
      wakeLockSentinelRef.current = null;
      setWakeLockActive(false);
      return;
    }
    try {
      const nav = navigator as any;
      if (!nav?.wakeLock?.request) {
        setSyncNotice('Screen Wake Lock is not supported by this browser.');
        setTimeout(() => setSyncNotice(null), 3500);
        return;
      }
      wakeLockSentinelRef.current = await nav.wakeLock.request('screen');
      setWakeLockActive(true);
      wakeLockSentinelRef.current.addEventListener?.('release', () => {
        setWakeLockActive(false);
      });
    } catch {
      setSyncNotice('Could not lock screen awake right now.');
      setTimeout(() => setSyncNotice(null), 3500);
    }
  };

  useEffect(() => {
    const onVisibility = async () => {
      if (document.visibilityState === 'visible' && wakeLockActive) {
        try {
          const nav = navigator as any;
          if (nav?.wakeLock?.request) {
            wakeLockSentinelRef.current = await nav.wakeLock.request('screen');
          }
        } catch {
          // ignore
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      wakeLockSentinelRef.current?.release?.().catch?.(() => {});
    };
  }, [wakeLockActive]);

  const applySyncMeta = (data: any) => {
    setMySeat(data.mySeat || 'single_device');
    setIsTwoDevicePvp(Boolean(data.isTwoDevicePvp));
    setIsTournamentAdmin(Boolean(data.isTournamentAdmin));
    setCanJoinSeat1(Boolean(data.canJoinSeat1));
    setCanJoinSeat2(Boolean(data.canJoinSeat2));
    setCanKickSeat1(Boolean(data.canKickSeat1));
    setCanKickSeat2(Boolean(data.canKickSeat2));
    if (data.isTwoDevicePvp && (data.mySeat === 1 || data.mySeat === 2)) {
      setActiveViewer(data.mySeat);
    }
  };

  const isPublicDemoRoom = [
    'ZERG-89',
    'DEMO-SC',
    'WAAAGH-42',
    'DEMO-40K',
    'HIVE-13',
    'DEMO-NECRO',
  ].includes(roomCode.toUpperCase());

  // Load match from Cloudflare D1 live room first, falling back to local-first storage
  useEffect(() => {
    if (!roomCode) return;
    let active = true;
    const loadedLocal = getMatchByRoomCode(roomCode);
    if (loadedLocal) {
      setMatch(loadedLocal);
      setCurrentDepthMode(loadedLocal.depthModeP1 || 'guided');
      document.documentElement.dataset.gameTheme =
        loadedLocal.gameSystem === 'necromunda'
          ? 'necromunda'
          : loadedLocal.gameSystem === 'starcraft_tmg'
            ? 'starcraft'
            : 'w40k';
      if (loadedLocal.status === 'in_progress') {
        setActiveMatchRoomCode(loadedLocal.roomCode);
      }
    }

    if (isPublicDemoRoom) return;

    fetch(`/api/matches/${encodeURIComponent(roomCode)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (!active || !data) return;
        if (data.found && data.room) {
          latestVersionRef.current = data.version || 1;
          setMatch(data.room);
          saveMatch(data.room);
          applySyncMeta(data);
        } else if (loadedLocal) {
          // Register local room on Cloudflare D1 so opponent can join via room code
          const createRes = await fetch(`/api/matches/${encodeURIComponent(roomCode)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ room: loadedLocal }),
          });
          if (createRes.ok) {
            const created = await createRes.json();
            if (active && created.room) {
              latestVersionRef.current = created.version || 1;
              setMatch(created.room);
              setMySeat(created.mySeat || 'single_device');
              setIsTwoDevicePvp(Boolean(created.isTwoDevicePvp));
            }
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [roomCode, isPublicDemoRoom]);

  // Poll Cloudflare D1 every 2.5s for live 2-device updates
  useEffect(() => {
    if (!roomCode || isPublicDemoRoom) return;
    const interval = setInterval(() => {
      fetch(`/api/matches/${encodeURIComponent(roomCode)}`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data?.found || !data.room) return;
          applySyncMeta(data);
          if ((data.version || 0) > latestVersionRef.current) {
            latestVersionRef.current = data.version;
            setMatch(data.room);
            saveMatch(data.room);
          }
        })
        .catch(() => {});
    }, 2500);

    return () => clearInterval(interval);
  }, [roomCode, isPublicDemoRoom]);

  // Ensure ambient world backdrop & theme match the room's game system
  useEffect(() => {
    if (!match?.gameSystem) return;
    setActiveGameSystem(match.gameSystem, { syncCloud: false, markPicked: false });
  }, [match?.gameSystem]);

  // Subscribe to legacy Realtime channel if configured
  useEffect(() => {
    if (!roomCode) return;
    const subscription = subscribeToMatchRoom(roomCode, (incomingPayload) => {
      if (incomingPayload && incomingPayload.updatedMatch) {
        setMatch(incomingPayload.updatedMatch);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [roomCode]);

  if (!match) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-6 text-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-500 border-t-transparent mb-4" />
        <h2 className="text-base font-bold text-white">Loading Tactical Session...</h2>
        <p className="text-xs text-slate-400 mt-1">Room Code: {roomCode}</p>
      </div>
    );
  }

  // Update State helper (pushes to Cloudflare D1 with server-side anti-cheat verification)
  const handleUpdateMatchState = (
    updated: MatchRoom,
    logMsg?: string,
    editScope: 'manual' | 'combat' | 'action_approval' | 'self_concede' = 'combat'
  ) => {
    let newLogs = [...updated.logs];
    if (logMsg) {
      newLogs.unshift({
        id: `log_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        round: updated.roundNumber,
        player: activeViewer,
        title: 'Action Logged',
        description: logMsg,
        category: 'phase',
      });
      updated.logs = newLogs;
    }
    setMatch(updated);
    saveMatch(updated);

    if (!isPublicDemoRoom && roomCode) {
      fetch(`/api/matches/${encodeURIComponent(roomCode)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ room: updated, editScope }),
      })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            if (data.antiCheatBlocked || data.requiresOpponentConfirm) {
              setSyncNotice(data.error);
              setTimeout(() => setSyncNotice(null), 5000);
            }
            // Re-fetch authoritative state from server on rejection
            const freshRes = await fetch(`/api/matches/${encodeURIComponent(roomCode)}`, {
              credentials: 'include',
            });
            if (freshRes.ok) {
              const fresh = await freshRes.json();
              if (fresh.found && fresh.room) {
                latestVersionRef.current = fresh.version || latestVersionRef.current;
                setMatch(fresh.room);
                saveMatch(fresh.room);
              }
            }
            return;
          }
          if (data.version) {
            latestVersionRef.current = data.version;
          }
          if (data.room) {
            setMatch(data.room);
            saveMatch(data.room);
          }
        })
        .catch(() => {});
    }
  };

  const handleJoinSeat = async (seat: 1 | 2) => {
    try {
      const res = await fetch(`/api/matches/${encodeURIComponent(roomCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: seat === 1 ? 'join_seat_1' : 'join_seat_2' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncNotice(data.error || `Could not join Seat ${seat}.`);
        setTimeout(() => setSyncNotice(null), 4000);
        return;
      }
      if (data.room) {
        latestVersionRef.current = data.version || latestVersionRef.current + 1;
        setMatch(data.room);
        saveMatch(data.room);
        setMySeat(seat);
        setActiveViewer(seat);
        setIsTwoDevicePvp(Boolean(data.isTwoDevicePvp));
        if (seat === 1) setCanJoinSeat1(false);
        if (seat === 2) setCanJoinSeat2(false);
        setSyncNotice(`Joined Seat ${seat}! Live sync is active.`);
        setTimeout(() => setSyncNotice(null), 4000);
      }
    } catch {
      setSyncNotice(`Network error while joining Seat ${seat}.`);
    }
  };

  const handleKickSeat = async (seat: 1 | 2) => {
    try {
      const res = await fetch(`/api/matches/${encodeURIComponent(roomCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: seat === 1 ? 'kick_seat_1' : 'kick_seat_2' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncNotice(data.error || `Could not remove Player ${seat}.`);
        setTimeout(() => setSyncNotice(null), 4000);
        return;
      }
      if (data.room) {
        latestVersionRef.current = data.version || latestVersionRef.current + 1;
        setMatch(data.room);
        saveMatch(data.room);
        setIsTwoDevicePvp(false);
        if (seat === 1) setCanKickSeat1(false);
        if (seat === 2) setCanKickSeat2(false);
        setSyncNotice(`Removed Player ${seat}. Seat ${seat} is now open for the right player to join.`);
        setTimeout(() => setSyncNotice(null), 4500);
      }
    } catch {
      setSyncNotice(`Network error while removing Player ${seat}.`);
    }
  };

  const handleCopyInviteLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // 40k State Update
  const handleUpdateW40kState = (
    newState: W40kGameState,
    logEntry?: string,
    newFactions?: { p1Faction?: string; p2Faction?: string }
  ) => {
    const justFinishedSetup = !match.w40kState?.setupCompleted && newState.setupCompleted;
    const isCompleted = Boolean(newState.matchCompleted);
    const p1Total = getW40kTotalVp(newState, 1);
    const p2Total = getW40kTotalVp(newState, 2);
    const winnerIndex: PlayerIndex | 0 | undefined = isCompleted
      ? p1Total > p2Total
        ? 1
        : p2Total > p1Total
        ? 2
        : 0
      : undefined;

    const updated: MatchRoom = {
      ...match,
      status: isCompleted ? 'completed' : 'in_progress',
      timerRunning: isCompleted ? false : match.timerRunning,
      winnerPlayerIndex: winnerIndex,
      roundNumber: newState.battleRound,
      maxRounds: newState.maxRounds || match.maxRounds || 5,
      w40kState: newState,
      p1Faction: newFactions?.p1Faction || newState.p1Units[0]?.faction || match.p1Faction,
      p2Faction: newFactions?.p2Faction || newState.p2Units[0]?.faction || match.p2Faction,
    };

    if (justFinishedSetup) {
      setShowSplashModal(true);
    }

    if (isCompleted) {
      setActiveMatchRoomCode(null);
    } else {
      setActiveMatchRoomCode(updated.roomCode);
    }

    handleUpdateMatchState(updated, logEntry);
  };

  // StarCraft State Update
  const handleUpdateStarCraftState = (newState: StarCraftGameState, logEntry?: string) => {
    const justFinishedSetup = !match.starcraftState?.setupCompleted && newState.setupCompleted;
    const isCompleted = Boolean(newState.matchCompleted);
    const winnerIndex: PlayerIndex | 0 | undefined = isCompleted
      ? newState.p1Vp > newState.p2Vp
        ? 1
        : newState.p2Vp > newState.p1Vp
        ? 2
        : 0
      : undefined;

    const updated: MatchRoom = {
      ...match,
      status: isCompleted ? 'completed' : 'in_progress',
      timerRunning: isCompleted ? false : match.timerRunning,
      winnerPlayerIndex: winnerIndex,
      roundNumber: newState.activeRound,
      maxRounds: newState.mapConfig?.maxRounds || newState.maxRounds || match.maxRounds,
      starcraftState: newState,
      p1Faction: newState.p1Units[0]?.faction || match.p1Faction,
      p2Faction: newState.p2Units[0]?.faction || match.p2Faction,
    };

    if (justFinishedSetup) {
      setShowSplashModal(true);
    }

    if (isCompleted) {
      setActiveMatchRoomCode(null);
    } else {
      setActiveMatchRoomCode(updated.roomCode);
    }

    handleUpdateMatchState(updated, logEntry);
  };

  // Necromunda State Update
  const handleUpdateNecromundaState = (
    newState: NecromundaGameState,
    logEntry?: string,
    newFactions?: { p1Faction?: string; p2Faction?: string }
  ) => {
    const justFinishedSetup = !match.necromundaState?.setupCompleted && newState.setupCompleted;
    const isCompleted = Boolean(newState.matchCompleted);
    const winnerIndex: PlayerIndex | 0 | undefined = isCompleted
      ? newState.p1Vp > newState.p2Vp
        ? 1
        : newState.p2Vp > newState.p1Vp
          ? 2
          : !newState.p1Bottled && newState.p2Bottled
            ? 1
            : !newState.p2Bottled && newState.p1Bottled
              ? 2
              : 0
      : undefined;

    const updated: MatchRoom = {
      ...match,
      status: isCompleted ? 'completed' : 'in_progress',
      timerRunning: isCompleted ? false : match.timerRunning,
      winnerPlayerIndex: winnerIndex,
      roundNumber: newState.round,
      maxRounds: newState.maxRounds || match.maxRounds || 6,
      necromundaState: newState,
      p1Faction: newFactions?.p1Faction || newState.p1GangName || match.p1Faction,
      p2Faction: newFactions?.p2Faction || newState.p2GangName || match.p2Faction,
    };

    if (justFinishedSetup) {
      setShowSplashModal(true);
    }

    if (isCompleted) {
      setActiveMatchRoomCode(null);
    } else {
      setActiveMatchRoomCode(updated.roomCode);
    }

    handleUpdateMatchState(updated, logEntry);
  };

  // Handle double-checked End / Concede / Restart / Cancel match actions
  const handleConfirmEndMatchAction = (action: EndMatchActionType) => {
    setShowEndMatchModal(false);

    // In 2-device PvP mode, ending/cancelling/restarting requires the opponent to confirm!
    // (Self-conceding is always allowed immediately by the conceding player.)
    const isSelfConcede =
      isTwoDevicePvp &&
      ((mySeat === 1 && action === 'concede_p2_wins') ||
        (mySeat === 2 && action === 'concede_p1_wins'));

    if (isTwoDevicePvp && (mySeat === 1 || mySeat === 2) && !isSelfConcede) {
      const requesterName = mySeat === 1 ? match.p1Name : match.p2Name;
      const pendingType =
        action === 'cancel_abandon'
          ? 'cancel_match'
          : action === 'restart_setup'
          ? 'restart_setup'
          : 'end_match';
      const currentP1Vp =
        match.gameSystem === 'necromunda' && match.necromundaState
          ? match.necromundaState.p1Vp
          : match.gameSystem === 'w40k_11e' && match.w40kState
            ? getW40kTotalVp(match.w40kState, 1)
            : match.starcraftState?.p1Vp ?? 0;
      const currentP2Vp =
        match.gameSystem === 'necromunda' && match.necromundaState
          ? match.necromundaState.p2Vp
          : match.gameSystem === 'w40k_11e' && match.w40kState
            ? getW40kTotalVp(match.w40kState, 2)
            : match.starcraftState?.p2Vp ?? 0;

      const summary =
        action === 'cancel_abandon'
          ? 'Cancel & scrap this match'
          : action === 'restart_setup'
          ? 'Restart Pre-Game Setup'
          : `Conclude match & lock final score (${currentP1Vp}–${currentP2Vp} VP)`;

      handleUpdateMatchState(
        {
          ...match,
          pendingAction: {
            id: `pa_${Date.now()}`,
            type: pendingType,
            requestedBy: mySeat,
            requestedByName: requesterName,
            summary,
            createdAt: new Date().toISOString(),
          },
        },
        `${requesterName} requested opponent confirmation to: ${summary}.`,
        'combat'
      );
      setSyncNotice('Request sent to opponent — match will end once they confirm.');
      setTimeout(() => setSyncNotice(null), 5000);
      return;
    }

    if (action === 'cancel_abandon') {
      deleteMatch(match.roomCode);
      setActiveMatchRoomCode(null);
      router.push('/');
      return;
    }

    if (match.starcraftState) {
      const sc = { ...match.starcraftState };
      if (action === 'restart_setup') {
        sc.setupCompleted = false;
        sc.matchCompleted = false;
        handleUpdateStarCraftState(sc, 'Pre-Game Setup restarted by players.');
        return;
      }
      if (action === 'concede_p1_wins') {
        sc.p1Vp = Math.max(sc.p1Vp, sc.p2Vp + 5, 15);
      } else if (action === 'concede_p2_wins') {
        sc.p2Vp = Math.max(sc.p2Vp, sc.p1Vp + 5, 15);
      }
      const mp = calculateStarCraftMatchPoints(sc.p1Vp, sc.p2Vp);
      sc.p1MatchPoints = mp.p1Mp;
      sc.p2MatchPoints = mp.p2Mp;
      sc.matchCompleted = true;

      const updated: MatchRoom = {
        ...match,
        status: 'completed',
        timerRunning: false,
        pendingAction: null,
        winnerPlayerIndex: sc.p1Vp > sc.p2Vp ? 1 : sc.p2Vp > sc.p1Vp ? 2 : 0,
        starcraftState: sc,
      };
      setActiveMatchRoomCode(null);
      handleUpdateMatchState(
        updated,
        isSelfConcede
          ? `${mySeat === 1 ? match.p1Name : match.p2Name} conceded the match.`
          : 'Match concluded and final score locked.',
        isSelfConcede ? 'self_concede' : 'action_approval'
      );
      return;
    }

    if (match.w40kState) {
      const w40k = { ...match.w40kState };
      if (action === 'restart_setup') {
        w40k.setupCompleted = false;
        w40k.matchCompleted = false;
        handleUpdateW40kState(w40k, 'Warhammer 40k Pre-Game Setup restarted by players.');
        return;
      }
      if (action === 'concede_p1_wins') {
        w40k.p1PrimaryVp = Math.max(w40k.p1PrimaryVp, 50);
        w40k.p1SecondaryVp = Math.max(w40k.p1SecondaryVp, w40k.p2SecondaryVp);
      } else if (action === 'concede_p2_wins') {
        w40k.p2PrimaryVp = Math.max(w40k.p2PrimaryVp, 50);
        w40k.p2SecondaryVp = Math.max(w40k.p2SecondaryVp, w40k.p1SecondaryVp);
      }
      w40k.matchCompleted = true;

      const p1Total = getW40kTotalVp(w40k, 1);
      const p2Total = getW40kTotalVp(w40k, 2);
      const winnerIdx: PlayerIndex | 0 =
        action === 'concede_p1_wins'
          ? 1
          : action === 'concede_p2_wins'
          ? 2
          : p1Total > p2Total
          ? 1
          : p2Total > p1Total
          ? 2
          : 0;

      const updated: MatchRoom = {
        ...match,
        status: 'completed',
        timerRunning: false,
        pendingAction: null,
        winnerPlayerIndex: winnerIdx,
        w40kState: w40k,
      };
      setActiveMatchRoomCode(null);
      handleUpdateMatchState(
        updated,
        isSelfConcede
          ? `${mySeat === 1 ? match.p1Name : match.p2Name} conceded the 40k match.`
          : `40k match concluded (${p1Total}–${p2Total} VP) and final score locked.`,
        isSelfConcede ? 'self_concede' : 'action_approval'
      );
      return;
    }

    if (match.necromundaState) {
      const necro = { ...match.necromundaState };
      if (action === 'restart_setup') {
        necro.setupCompleted = false;
        necro.matchCompleted = false;
        handleUpdateNecromundaState(necro, 'Necromunda Pre-Game Setup restarted by players.');
        return;
      }
      if (action === 'concede_p1_wins') {
        necro.p2Bottled = true;
        necro.p1Vp = Math.max(necro.p1Vp, necro.p2Vp + 2);
      } else if (action === 'concede_p2_wins') {
        necro.p1Bottled = true;
        necro.p2Vp = Math.max(necro.p2Vp, necro.p1Vp + 2);
      }
      necro.matchCompleted = true;

      const winnerIdx: PlayerIndex | 0 =
        action === 'concede_p1_wins'
          ? 1
          : action === 'concede_p2_wins'
            ? 2
            : necro.p1Vp > necro.p2Vp
              ? 1
              : necro.p2Vp > necro.p1Vp
                ? 2
                : 0;

      const updated: MatchRoom = {
        ...match,
        status: 'completed',
        timerRunning: false,
        pendingAction: null,
        winnerPlayerIndex: winnerIdx,
        necromundaState: necro,
      };
      setActiveMatchRoomCode(null);
      handleUpdateMatchState(
        updated,
        isSelfConcede
          ? `${mySeat === 1 ? match.p1Name : match.p2Name} bottled & fled the Underhive skirmish.`
          : `Necromunda skirmish concluded (${necro.p1Vp}–${necro.p2Vp} VP) and battle report locked.`,
        isSelfConcede ? 'self_concede' : 'action_approval'
      );
      return;
    }
  };

  const handleRespondPendingAction = (approve: boolean) => {
    const pending = match.pendingAction;
    if (!pending) return;

    if (!approve) {
      handleUpdateMatchState(
        { ...match, pendingAction: null },
        `${mySeat === 1 ? match.p1Name : match.p2Name} declined the request (${pending.summary}).`,
        'action_approval'
      );
      return;
    }

    if (pending.type === 'cancel_match') {
      handleUpdateMatchState(
        { ...match, status: 'abandoned', timerRunning: false, pendingAction: null },
        'Both players confirmed cancelling the match.',
        'action_approval'
      );
      setActiveMatchRoomCode(null);
      return;
    }

    if (pending.type === 'restart_setup' && match.starcraftState) {
      const sc = { ...match.starcraftState, setupCompleted: false, matchCompleted: false };
      handleUpdateMatchState(
        { ...match, pendingAction: null, starcraftState: sc },
        'Both players confirmed restarting Pre-Game Setup.',
        'action_approval'
      );
      return;
    }

    if (pending.type === 'restart_setup' && match.w40kState) {
      const w40k = { ...match.w40kState, setupCompleted: false, matchCompleted: false };
      handleUpdateMatchState(
        { ...match, pendingAction: null, w40kState: w40k },
        'Both players confirmed restarting 40k Pre-Game Setup.',
        'action_approval'
      );
      return;
    }

    if (pending.type === 'restart_setup' && match.necromundaState) {
      const necro = { ...match.necromundaState, setupCompleted: false, matchCompleted: false };
      handleUpdateMatchState(
        { ...match, pendingAction: null, necromundaState: necro },
        'Both players confirmed restarting Necromunda Pre-Game Setup.',
        'action_approval'
      );
      return;
    }

    if (match.starcraftState) {
      const sc = { ...match.starcraftState };
      const mp = calculateStarCraftMatchPoints(sc.p1Vp, sc.p2Vp);
      sc.p1MatchPoints = mp.p1Mp;
      sc.p2MatchPoints = mp.p2Mp;
      sc.matchCompleted = true;
      setActiveMatchRoomCode(null);
      handleUpdateMatchState(
        {
          ...match,
          status: 'completed',
          timerRunning: false,
          pendingAction: null,
          winnerPlayerIndex: sc.p1Vp > sc.p2Vp ? 1 : sc.p2Vp > sc.p1Vp ? 2 : 0,
          starcraftState: sc,
        },
        'Both players confirmed ending the match. Final score locked!',
        'action_approval'
      );
      return;
    }

    if (match.w40kState) {
      const w40k = { ...match.w40kState, matchCompleted: true };
      const p1Total = getW40kTotalVp(w40k, 1);
      const p2Total = getW40kTotalVp(w40k, 2);
      setActiveMatchRoomCode(null);
      handleUpdateMatchState(
        {
          ...match,
          status: 'completed',
          timerRunning: false,
          pendingAction: null,
          winnerPlayerIndex: p1Total > p2Total ? 1 : p2Total > p1Total ? 2 : 0,
          w40kState: w40k,
        },
        `Both players confirmed ending the 40k match (${p1Total}–${p2Total} VP). Final score locked!`,
        'action_approval'
      );
      return;
    }

    if (match.necromundaState) {
      const necro = { ...match.necromundaState, matchCompleted: true };
      setActiveMatchRoomCode(null);
      handleUpdateMatchState(
        {
          ...match,
          status: 'completed',
          timerRunning: false,
          pendingAction: null,
          winnerPlayerIndex: necro.p1Vp > necro.p2Vp ? 1 : necro.p2Vp > necro.p1Vp ? 2 : 0,
          necromundaState: necro,
        },
        `Both players confirmed ending the Necromunda skirmish (${necro.p1Vp}–${necro.p2Vp} VP). Final score locked!`,
        'action_approval'
      );
    }
  };

  // Add Referee message
  const handleAddRefereeChat = (msg: RefereeChatMessage) => {
    const updated: MatchRoom = {
      ...match,
      sharedRefereeChat: [...match.sharedRefereeChat, msg],
    };
    handleUpdateMatchState(updated);
  };

  const is40k = match.gameSystem === 'w40k_11e';
  const isNecro = match.gameSystem === 'necromunda';

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8 space-y-4">
      {/* Tabletop Control Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl cinematic-glass p-3.5 sm:p-4">
        <div className="flex items-center space-x-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl p-0.5 border ${
              isNecro
                ? 'border-orange-500/40 bg-orange-950/30 text-orange-400'
                : is40k
                  ? 'border-amber-500/40 bg-amber-950/20 text-amber-400'
                  : 'border-cyan-500/40 bg-cyan-950/20 text-cyan-400'
            }`}
          >
            {isNecro ? (
              <Flame className="h-5 w-5" />
            ) : is40k ? (
              <Shield className="h-5 w-5" />
            ) : (
              <Radio className="h-5 w-5" />
            )}
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-black tracking-widest text-amber-400">
                {match.roomCode}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-xs font-semibold text-slate-200">
                {isNecro
                  ? 'Necromunda (Underhive)'
                  : is40k
                    ? 'Warhammer 40,000 (11th Ed)'
                    : 'StarCraft: TMG'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {match.p1Name} ({match.p1Faction}) vs {match.p2Name} ({match.p2Faction})
            </p>
          </div>
        </div>

        {/* View Controls: Depth Mode & Pass-and-Play */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Depth Mode Selector */}
          <div className="flex items-center rounded-xl bg-tactical-900 border border-tactical-800 p-0.5 text-xs">
            <button
              onClick={() => setCurrentDepthMode('guided')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                currentDepthMode === 'guided'
                  ? 'bg-amber-500 text-tactical-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Guided
            </button>
            <button
              onClick={() => setCurrentDepthMode('scorekeeper')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                currentDepthMode === 'scorekeeper'
                  ? 'bg-amber-500 text-tactical-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Scorekeeper
            </button>
          </div>

          {/* Pass-and-Play Viewer Switcher */}
          <div className="flex items-center space-x-1 rounded-xl bg-tactical-900 border border-tactical-800 p-1 text-xs">
            <span className="text-[10px] text-slate-400 px-1 font-medium">Viewing:</span>
            <button
              onClick={() => setActiveViewer(1)}
              className={`px-2 py-0.5 rounded-lg font-bold text-xs ${
                activeViewer === 1
                  ? 'bg-tactical-800 text-amber-400 border border-amber-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              P1 ({match.p1Name.split(' ')[0]})
            </button>
            <button
              onClick={() => setActiveViewer(2)}
              className={`px-2 py-0.5 rounded-lg font-bold text-xs ${
                activeViewer === 2
                  ? 'bg-tactical-800 text-cyan-400 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              P2 ({match.p2Name.split(' ')[0]})
            </button>
          </div>

          {/* Pause & Board Photo Snapshots Button */}
          <button
            onClick={() => setShowPhotoModal(true)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-sm text-xs font-mono font-bold border transition-all ${
              match.isPaused
                ? 'bg-amber-500 text-[#050a0e] border-amber-400'
                : 'bg-[#0b1824] hover:bg-[#132939] text-cyan-300 border-[#1d3d52]'
            }`}
            title="Pause match & take/view board setup photos"
          >
            <Camera className="h-4 w-4" />
            <span className="hidden sm:inline">
              {match.isPaused ? 'Paused' : 'Pause / Photos'}
              {match.photos && match.photos.length > 0 ? ` (${match.photos.length})` : ''}
            </span>
          </button>

          {/* Tekken-Style VS Screen Button */}
          <button
            onClick={() => setShowSplashModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-amber-300 text-xs font-mono font-bold border border-amber-500/40"
            title="Show Matchup VS Splash Screen"
          >
            <Swords className="h-4 w-4" />
            <span className="hidden md:inline">VS Screen</span>
          </button>

          {/* Screen Wake Lock Toggle (Keep Phone Awake at the Table) */}
          <button
            onClick={toggleWakeLock}
            className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-sm text-xs font-mono font-bold border transition-colors ${
              wakeLockActive
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/60'
                : 'bg-[#161b22] hover:bg-[#202730] text-slate-300 border-[#323d4b]'
            }`}
            title="Prevent your phone or tablet screen from sleeping during the match"
          >
            <Sun className={`h-3.5 w-3.5 ${wakeLockActive ? 'text-emerald-400' : 'text-[#d99b26]'}`} />
            <span className="hidden lg:inline">{wakeLockActive ? 'Screen Awake' : 'Keep Awake'}</span>
          </button>

          {/* Map & Terrain Setup Guide Button (Both SC:TMG and Warhammer 40k) */}
          <button
            onClick={() => setShowMapModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#161b22] hover:bg-[#202730] text-[#d99b26] text-xs font-mono font-bold border border-[#d99b26]/50 transition-colors"
            title="Open Map & Terrain Setup Guide"
          >
            <MapIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Map Guide</span>
          </button>

          {/* QR Code Button */}
          <button
            onClick={() => setShowQrModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-slate-300 text-xs font-semibold border border-[#1d3d52] transition-all"
            title="Scan QR Code to join on phone/tablet"
          >
            <QrCode className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Sync</span>
          </button>

          {/* Rules Referee Drawer Toggle */}
          <button
            onClick={() => setShowRefereeDrawer(!showRefereeDrawer)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              showRefereeDrawer
                ? 'bg-amber-500 text-tactical-950 border-amber-400'
                : 'bg-tactical-900 text-amber-300 border-amber-500/30 hover:bg-tactical-800'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden sm:inline">Referee</span>
          </button>

          {/* Deploy / Edit Roster Button */}
          <button
            onClick={() => setShowRosterBuilder(!showRosterBuilder)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-tactical-900 hover:bg-tactical-800 text-slate-300 text-xs font-medium border border-tactical-700"
          >
            <Layers className="h-4 w-4" />
            <span className="hidden sm:inline">Rosters</span>
          </button>

          {/* End / Cancel Match Early Button (with 2-Step Double-Check Modal) */}
          {match.status !== 'completed' &&
            !match.starcraftState?.matchCompleted &&
            !match.w40kState?.matchCompleted &&
            !match.necromundaState?.matchCompleted && (
            <button
              onClick={() => setShowEndMatchModal(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#240e13] hover:bg-[#36141b] text-rose-300 text-xs font-mono font-bold border border-rose-500/40 transition-colors"
              title="End, concede, restart setup, or cancel match"
            >
              <XOctagon className="h-4 w-4" />
              <span>End / Cancel</span>
            </button>
          )}
        </div>
      </div>

      {/* Roster Builder Overlay (if toggled) */}
      {showRosterBuilder && (
        <div className="mb-4">
          {isNecro ? (
            <NecromundaRosterBuilder
              currentFighters={
                activeViewer === 1
                  ? match.necromundaState?.p1Fighters || []
                  : match.necromundaState?.p2Fighters || []
              }
              initialGang={activeViewer === 1 ? match.p1Faction : match.p2Faction}
              creditsCap={match.necromundaState?.creditsCap || 1000}
              onSaveRoster={(newFighters, gangName, houseName) => {
                const next = { ...match };
                if (next.necromundaState) {
                  next.necromundaState = { ...next.necromundaState };
                  if (activeViewer === 1) {
                    next.necromundaState.p1Fighters = newFighters;
                    next.necromundaState.p1GangName = houseName;
                    next.necromundaState.p1StartingCrew = Math.max(1, newFighters.length);
                    next.p1Faction = houseName;
                  } else {
                    next.necromundaState.p2Fighters = newFighters;
                    next.necromundaState.p2GangName = houseName;
                    next.necromundaState.p2StartingCrew = Math.max(1, newFighters.length);
                    next.p2Faction = houseName;
                  }
                }
                handleUpdateMatchState(next, `Player ${activeViewer} updated gang roster: ${gangName}`);
                setShowRosterBuilder(false);
              }}
              onCancel={() => setShowRosterBuilder(false)}
            />
          ) : is40k ? (
            <W40kRosterBuilder
              currentUnits={activeViewer === 1 ? match.w40kState?.p1Units || [] : match.w40kState?.p2Units || []}
              initialFaction={activeViewer === 1 ? match.p1Faction : match.p2Faction}
              initialDetachment={
                activeViewer === 1 ? match.w40kState?.p1Detachment : match.w40kState?.p2Detachment
              }
              pointsCap={match.w40kState?.pointsCap || 2000}
              onSaveRoster={(newUnits, armyName, factionName, detachment) => {
                const next = { ...match };
                if (next.w40kState) {
                  next.w40kState = { ...next.w40kState };
                  if (activeViewer === 1) {
                    next.w40kState.p1Units = newUnits;
                    next.w40kState.p1Detachment = detachment;
                    next.p1Faction = factionName;
                  } else {
                    next.w40kState.p2Units = newUnits;
                    next.w40kState.p2Detachment = detachment;
                    next.p2Faction = factionName;
                  }
                }
                handleUpdateMatchState(next, `Player ${activeViewer} updated roster: ${armyName}`);
                setShowRosterBuilder(false);
              }}
              onCancel={() => setShowRosterBuilder(false)}
            />
          ) : (
            <StarCraftRosterBuilder
              currentUnits={activeViewer === 1 ? match.starcraftState?.p1Units || [] : match.starcraftState?.p2Units || []}
              onSaveRoster={(newUnits, armyName, factionName) => {
                const next = { ...match };
                if (next.starcraftState) {
                  if (activeViewer === 1) {
                    next.starcraftState.p1Units = newUnits;
                    next.p1Faction = factionName;
                  } else {
                    next.starcraftState.p2Units = newUnits;
                    next.p2Faction = factionName;
                  }
                }
                handleUpdateMatchState(next, `Player ${activeViewer} updated roster: ${armyName}`);
                setShowRosterBuilder(false);
              }}
              onCancel={() => setShowRosterBuilder(false)}
            />
          )}
        </div>
      )}

      {/* Live 2-Device Table Lobby, Seat Controls & Tournament Admin Bar */}
      {!isPublicDemoRoom && (
        <div className="tabletop-card rounded-md p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center space-x-1.5 font-mono text-[11px] font-bold uppercase text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{isTwoDevicePvp ? '2-Device Live PvP' : 'Live Table Lobby'}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-300 bg-[#101418] px-2 py-0.5 rounded-sm border border-[#2b3440]">
                Code: <strong className="text-[#d99b26]">{match.roomCode}</strong>
              </span>
              {match.tournamentName && (
                <span className="px-2 py-0.5 rounded-sm bg-amber-950/60 border border-amber-500/40 font-mono text-[10px] font-bold text-amber-300 uppercase">
                  Tournament · {match.tournamentName}
                  {match.tournamentTableNumber ? ` · Table ${match.tournamentTableNumber}` : ''}
                </span>
              )}
              {isTournamentAdmin && (
                <span className="px-2 py-0.5 rounded-sm bg-emerald-950/60 border border-emerald-500/40 font-mono text-[10px] font-bold text-emerald-300 uppercase">
                  TO Admin Access
                </span>
              )}
              {isTwoDevicePvp && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-sm bg-[#1b222c] border border-[#d99b26]/40 font-mono text-[10px] text-[#d99b26]">
                  <Lock className="h-3 w-3" />
                  <span>
                    Anti-Cheat Active · Seat {mySeat === 1 || mySeat === 2 ? mySeat : 'Admin/Viewer'}
                  </span>
                </span>
              )}
            </div>

            <button
              onClick={handleCopyInviteLink}
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-[#1b222c] hover:bg-[#242d3a] border border-[#323d4b] font-mono text-[11px] text-slate-200"
            >
              <Copy className="h-3 w-3 text-[#d99b26]" />
              <span>{copiedLink ? 'Link Copied!' : 'Copy Invite Link'}</span>
            </button>
          </div>

          {/* Seat 1 & Seat 2 Roster + Host/Admin Remove Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-[#242c36]">
            {/* Seat 1 */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-sm bg-[#11151b] border border-[#2b3440]">
              <div className="min-w-0">
                <span className="font-mono text-[10px] uppercase text-cyan-400 block">
                  Seat 1 (Host)
                </span>
                <span className="font-bold text-white truncate block">{match.p1Name}</span>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                {canJoinSeat1 && (
                  <button
                    onClick={() => handleJoinSeat(1)}
                    className="px-2.5 py-1 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-[10px] font-black uppercase"
                  >
                    Claim Seat 1
                  </button>
                )}
                {canKickSeat1 && (
                  <button
                    onClick={() => handleKickSeat(1)}
                    title="Tournament Admin: Remove Player 1 from this table"
                    className="px-2 py-1 rounded-sm bg-[#241216] hover:bg-[#381920] text-rose-300 border border-rose-500/40 font-mono text-[10px] font-bold uppercase"
                  >
                    Remove P1
                  </button>
                )}
              </div>
            </div>

            {/* Seat 2 */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-sm bg-[#11151b] border border-[#2b3440]">
              <div className="min-w-0">
                <span className="font-mono text-[10px] uppercase text-purple-400 block">
                  Seat 2 (Opponent)
                </span>
                <span className="font-bold text-white truncate block">{match.p2Name}</span>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                {canJoinSeat2 && (
                  <button
                    onClick={() => handleJoinSeat(2)}
                    className="flex items-center space-x-1 px-2.5 py-1 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-[10px] font-black uppercase"
                  >
                    <Users className="h-3 w-3" />
                    <span>Claim Seat 2</span>
                  </button>
                )}
                {canKickSeat2 && (
                  <button
                    onClick={() => handleKickSeat(2)}
                    title="Remove Player 2 if someone joined with the wrong room code"
                    className="px-2 py-1 rounded-sm bg-[#241216] hover:bg-[#381920] text-rose-300 border border-rose-500/40 font-mono text-[10px] font-bold uppercase"
                  >
                    Remove P2
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sync / Anti-Cheat Notice */}
      {syncNotice && (
        <div className="p-3 rounded-sm bg-amber-950/50 border border-amber-500/50 text-xs text-amber-200 font-mono flex items-center space-x-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      )}

      {/* Dual-Player Confirmation Banner for Ending / Cancelling / Restarting Match */}
      {match.pendingAction && (
        <div className="tabletop-card-active rounded-md p-4 border-l-4 border-l-[#d99b26] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="font-mono text-[10px] font-black uppercase tracking-widest text-[#d99b26] block">
              DUAL-PLAYER CONFIRMATION REQUIRED
            </span>
            <p className="text-xs sm:text-sm font-bold text-white">
              {match.pendingAction.requestedByName} requested: {match.pendingAction.summary}
            </p>
            <p className="text-[11px] text-slate-400">
              {mySeat === match.pendingAction.requestedBy
                ? 'Waiting for your opponent to approve or decline on their device...'
                : 'Confirm below to execute this action, or decline to keep playing.'}
            </p>
          </div>

          {mySeat !== match.pendingAction.requestedBy && (mySeat === 1 || mySeat === 2) ? (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handleRespondPendingAction(true)}
                className="flex items-center space-x-1.5 px-4 py-2 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-[#050a0e] font-mono text-xs font-black uppercase"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Approve &amp; Confirm</span>
              </button>
              <button
                onClick={() => handleRespondPendingAction(false)}
                className="px-3.5 py-2 rounded-sm bg-[#241216] hover:bg-[#361a20] text-rose-300 border border-rose-500/40 font-mono text-xs font-bold uppercase"
              >
                Decline
              </button>
            </div>
          ) : (
            <button
              onClick={() => handleRespondPendingAction(false)}
              className="px-3 py-1.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-300 border border-[#3a4654] font-mono text-[11px] uppercase"
            >
              Cancel Request
            </button>
          )}
        </div>
      )}

      {/* Paused Match Banner with Photo Reference */}
      {match.isPaused && (
        <div className="sc-console rounded-md p-4 border-l-4 border-l-amber-400 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <PauseCircle className="h-6 w-6 text-amber-400 shrink-0" />
            <div>
              <span className="font-mono text-xs font-black uppercase text-amber-300 block">
                MATCH PAUSED — BOARD STATE SAVED
              </span>
              <span className="text-xs text-slate-300">
                Timer is stopped. Open your saved board photo snapshots to restore miniature positions before resuming.
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowPhotoModal(true)}
              className="px-3.5 py-2 rounded-sm bg-[#0b2330] hover:bg-[#12384b] text-cyan-300 border border-cyan-500/40 font-mono text-xs font-bold uppercase"
            >
              View Board Photos ({match.photos?.length || 0})
            </button>
            <button
              onClick={() =>
                handleUpdateMatchState(
                  { ...match, isPaused: false, timerRunning: true },
                  'Match resumed.'
                )
              }
              className="px-4 py-2 rounded-sm bg-[#38f288] hover:bg-emerald-300 text-[#050a0e] font-mono text-xs font-black uppercase"
            >
              Resume Game
            </button>
          </div>
        </div>
      )}

      {/* Persistent Match Game Timer */}
      <GameTimer
        elapsedSeconds={match.elapsedSeconds || 0}
        isRunning={match.timerRunning ?? true}
        onTimerUpdate={(newSec, running) => {
          const updated = {
            ...match,
            elapsedSeconds: newSec,
            timerRunning: running,
          };
          setMatch(updated);
          saveMatch(updated);
        }}
      />

      {/* Main Game Arena Grid */}
      <div className={`grid grid-cols-1 ${showRefereeDrawer ? 'lg:grid-cols-3' : ''} gap-4`}>
        {/* Core Game Adapter View (Guided or Scorekeeper) */}
        <div className={showRefereeDrawer ? 'lg:col-span-2' : ''}>
          {is40k && match.w40kState && (
            currentDepthMode === 'guided' ? (
              <W40kGuidedMode
                state={match.w40kState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                lockedSeat={isTwoDevicePvp && (mySeat === 1 || mySeat === 2) ? mySeat : null}
                onOpenMapGuide={() => setShowMapModal(true)}
                onRequestEndMatch={() => setShowEndMatchModal(true)}
                onUpdateState={handleUpdateW40kState}
                onSelectUnitForContext={(uName) => {
                  setSelectedUnitForContext(uName);
                  setShowRefereeDrawer(true);
                }}
              />
            ) : (
              <W40kScorekeeperMode
                state={match.w40kState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                onUpdateState={handleUpdateW40kState}
                onRequestEndMatch={() => setShowEndMatchModal(true)}
              />
            )
          )}

          {isNecro && match.necromundaState && (
            currentDepthMode === 'guided' ? (
              <NecromundaGuidedMode
                state={match.necromundaState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                lockedSeat={isTwoDevicePvp && (mySeat === 1 || mySeat === 2) ? mySeat : null}
                onOpenMapGuide={() => setShowMapModal(true)}
                onRequestEndMatch={() => setShowEndMatchModal(true)}
                onUpdateState={handleUpdateNecromundaState}
                onSelectUnitForContext={(uName) => {
                  setSelectedUnitForContext(uName);
                  setShowRefereeDrawer(true);
                }}
              />
            ) : (
              <NecromundaScorekeeperMode
                state={match.necromundaState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                lockedSeat={isTwoDevicePvp && (mySeat === 1 || mySeat === 2) ? mySeat : null}
                onUpdateState={handleUpdateNecromundaState}
                onRequestEndMatch={() => setShowEndMatchModal(true)}
              />
            )
          )}

          {!is40k && !isNecro && match.starcraftState && (
            currentDepthMode === 'guided' ? (
              <StarCraftGuidedMode
                state={match.starcraftState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                activeViewerPlayer={activeViewer}
                lockedSeat={isTwoDevicePvp && (mySeat === 1 || mySeat === 2) ? mySeat : null}
                onOpenMapGuide={() => setShowMapModal(true)}
                onUpdateState={handleUpdateStarCraftState}
                onRequestEndMatch={() => setShowEndMatchModal(true)}
                onSelectUnitForContext={(uName) => {
                  setSelectedUnitForContext(uName);
                  setShowRefereeDrawer(true);
                }}
              />
            ) : (
              <StarCraftScorekeeperMode
                state={match.starcraftState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                onUpdateState={handleUpdateStarCraftState}
                onRequestEndMatch={() => setShowEndMatchModal(true)}
              />
            )
          )}
        </div>

        {/* Grounded Referee Drawer */}
        {showRefereeDrawer && (
          <div className="lg:col-span-1">
            <RefereeWidget
              gameSystem={match.gameSystem}
              round={match.roundNumber}
              activePlayerName={activeViewer === 1 ? match.p1Name : match.p2Name}
              phaseOrStep={
                isNecro
                  ? `${match.necromundaState?.phase || 'action'} Phase (Underhive)`
                  : is40k
                    ? `${match.w40kState?.phase} Phase`
                    : 'Alternating Activation'
              }
              selectedUnitName={selectedUnitForContext}
              chatHistory={match.sharedRefereeChat}
              onAddChatMessage={handleAddRefereeChat}
            />
          </div>
        )}
      </div>

      {/* Match Log Feed */}
      <div className="rounded-xl cinematic-glass p-4">
        <div className="flex items-center justify-between pb-2 mb-3 border-b border-tactical-800 text-xs">
          <span className="font-bold uppercase tracking-wider text-slate-300 flex items-center space-x-1.5">
            <ListOrdered className="h-4 w-4 text-amber-400" />
            <span>Match Event Chronicle</span>
          </span>
          <span className="text-slate-500 text-[11px] font-mono">{match.logs.length} Actions</span>
        </div>

        <div className="max-h-40 overflow-y-auto space-y-2 pr-2">
          {match.logs.map((log) => (
            <div
              key={log.id}
              className="flex items-start justify-between text-xs p-2 rounded-xl bg-tactical-900 border border-tactical-800"
            >
              <div>
                <span className="font-bold text-white block">{log.title}</span>
                <span className="text-[11px] text-slate-400">{log.description}</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono shrink-0 ml-3">{log.timestamp}</span>
            </div>
          ))}
        </div>
      </div>

      {/* QR Code Modal for Multi-Device Drop-In Sync */}
      {showQrModal && (
        <QrCodeModal
          roomCode={match.roomCode}
          gameSystem={match.gameSystem}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {/* Pause & Board Photo Snapshots Modal */}
      {showPhotoModal && (
        <MatchPhotoModal
          roomCode={match.roomCode}
          roundNumber={match.roundNumber}
          isPaused={Boolean(match.isPaused)}
          photos={match.photos || []}
          onAddPhoto={(photo, alsoPause) => {
            const updated: MatchRoom = {
              ...match,
              photos: [photo, ...(match.photos || [])],
              isPaused: alsoPause ? true : match.isPaused,
              timerRunning: alsoPause ? false : match.timerRunning,
            };
            handleUpdateMatchState(
              updated,
              alsoPause
                ? `Paused match & saved board photo: ${photo.caption}`
                : `Saved board photo: ${photo.caption}`
            );
          }}
          onDeletePhoto={(photoId) => {
            const updated: MatchRoom = {
              ...match,
              photos: (match.photos || []).filter((p) => p.id !== photoId),
            };
            handleUpdateMatchState(updated, 'Deleted board snapshot photo.');
          }}
          onTogglePause={(paused) => {
            handleUpdateMatchState(
              { ...match, isPaused: paused, timerRunning: !paused },
              paused ? 'Match paused.' : 'Match resumed.'
            );
          }}
          onClose={() => setShowPhotoModal(false)}
        />
      )}

      {/* Tekken-Style Pre-Match "VS" Battle Splash Screen */}
      {showSplashModal && (
        <BattleSplashModal
          gameSystem={match.gameSystem}
          roomCode={match.roomCode}
          p1Name={match.p1Name}
          p2Name={match.p2Name}
          p1Faction={match.p1Faction}
          p2Faction={match.p2Faction}
          p1PortraitUrl={match.p1PortraitUrl}
          p2PortraitUrl={match.p2PortraitUrl}
          p1ArmySummary={
            isNecro && match.necromundaState
              ? `${match.necromundaState.p1Fighters.length} Fighters • ${match.necromundaState.p1Fighters.reduce((s, f) => s + f.credits, 0)} Cr`
              : !is40k && match.starcraftState
                ? `${match.starcraftState.p1Units.length} Squads • ${match.starcraftState.p1Units.reduce((s, u) => s + u.mineralCost, 0)} M`
                : `${match.w40kState?.p1Units.length || 0} Units • ${(match.w40kState?.p1Units || []).reduce((s, u) => s + u.points, 0)} pts`
          }
          p2ArmySummary={
            isNecro && match.necromundaState
              ? `${match.necromundaState.p2Fighters.length} Fighters • ${match.necromundaState.p2Fighters.reduce((s, f) => s + f.credits, 0)} Cr`
              : !is40k && match.starcraftState
                ? `${match.starcraftState.p2Units.length} Squads • ${match.starcraftState.p2Units.reduce((s, u) => s + u.mineralCost, 0)} M`
                : `${match.w40kState?.p2Units.length || 0} Units • ${(match.w40kState?.p2Units || []).reduce((s, u) => s + u.points, 0)} pts`
          }
          firstPlayerName={
            isNecro && match.necromundaState
              ? match.necromundaState.priorityPlayer === 2
                ? match.p2Name
                : match.p1Name
              : !is40k && match.starcraftState
                ? match.starcraftState.firstPlayerToken === 1
                  ? match.p1Name
                  : match.p2Name
                : match.w40kState?.attackerPlayer === 2
                  ? match.p2Name
                  : match.p1Name
          }
          mapConfig={match.starcraftState?.mapConfig}
          onStartBattle={(p1Img, p2Img) => {
            setShowSplashModal(false);
            handleUpdateMatchState({
              ...match,
              splashDismissed: true,
              p1PortraitUrl: p1Img,
              p2PortraitUrl: p2Img,
            });
          }}
        />
      )}
      {/* 2-Step Double-Checked End / Concede / Cancel Match Modal */}
      {showEndMatchModal && (
        <EndMatchConfirmModal
          roomCode={match.roomCode}
          gameSystem={match.gameSystem}
          roundNumber={match.roundNumber}
          maxRounds={match.maxRounds}
          p1Name={match.p1Name}
          p2Name={match.p2Name}
          p1Faction={match.p1Faction}
          p2Faction={match.p2Faction}
          p1Vp={
            isNecro && match.necromundaState
              ? match.necromundaState.p1Vp
              : is40k && match.w40kState
                ? getW40kTotalVp(match.w40kState, 1)
                : match.starcraftState?.p1Vp ?? 0
          }
          p2Vp={
            isNecro && match.necromundaState
              ? match.necromundaState.p2Vp
              : is40k && match.w40kState
                ? getW40kTotalVp(match.w40kState, 2)
                : match.starcraftState?.p2Vp ?? 0
          }
          isPreGameSetup={
            isNecro
              ? !match.necromundaState?.setupCompleted
              : is40k
                ? !match.w40kState?.setupCompleted
                : !match.starcraftState?.setupCompleted
          }
          onConfirmAction={handleConfirmEndMatchAction}
          onClose={() => setShowEndMatchModal(false)}
        />
      )}

      {/* Optional Map & Terrain Setup Guide Modal (SC:TMG, Warhammer 40k & Necromunda) */}
      {isNecro ? (
        <NecromundaMapSetupModal
          isOpen={showMapModal}
          onClose={() => setShowMapModal(false)}
          mapConfig={match.necromundaState?.mapConfig}
          p1Name={match.p1Name}
          p2Name={match.p2Name}
          p1Faction={match.p1Faction}
          p2Faction={match.p2Faction}
        />
      ) : is40k ? (
        <W40kMapSetupModal
          isOpen={showMapModal}
          onClose={() => setShowMapModal(false)}
          mapConfig={match.w40kState?.mapConfig}
          p1Name={match.p1Name}
          p2Name={match.p2Name}
          p1Faction={match.p1Faction}
          p2Faction={match.p2Faction}
        />
      ) : (
        <MapSetupModal
          isOpen={showMapModal}
          onClose={() => setShowMapModal(false)}
          mapConfig={match.starcraftState?.mapConfig}
          p1Name={match.p1Name}
          p2Name={match.p2Name}
          p1Faction={match.p1Faction}
          p2Faction={match.p2Faction}
        />
      )}
    </div>
  );
}
