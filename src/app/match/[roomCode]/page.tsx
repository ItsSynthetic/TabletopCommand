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
  RefereeChatMessage,
} from '@/lib/types';
import { getMatchByRoomCode, saveMatch, setActiveMatchRoomCode, deleteMatch } from '@/lib/storage';
import { subscribeToMatchRoom } from '@/lib/supabase';
import { calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import { W40kGuidedMode } from '@/components/w40k/W40kGuidedMode';
import { W40kScorekeeperMode } from '@/components/w40k/W40kScorekeeperMode';
import { W40kRosterBuilder } from '@/components/w40k/W40kRosterBuilder';
import { StarCraftGuidedMode } from '@/components/starcraft/StarCraftGuidedMode';
import { StarCraftScorekeeperMode } from '@/components/starcraft/StarCraftScorekeeperMode';
import { StarCraftRosterBuilder } from '@/components/starcraft/StarCraftRosterBuilder';
import { GameTimer } from '@/components/GameTimer';
import { RefereeWidget } from '@/components/referee/RefereeWidget';
import { QrCodeModal } from '@/components/QrCodeModal';
import { BattleSplashModal } from '@/components/BattleSplashModal';
import { MatchPhotoModal } from '@/components/MatchPhotoModal';
import { EndMatchConfirmModal, EndMatchActionType } from '@/components/EndMatchConfirmModal';
import {
  Shield,
  Radio,
  QrCode,
  Sparkles,
  ListOrdered,
  Layers,
  Camera,
  Swords,
  PauseCircle,
  XOctagon,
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
  const [showRefereeDrawer, setShowRefereeDrawer] = useState(false);
  const [showRosterBuilder, setShowRosterBuilder] = useState(false);
  const [selectedUnitForContext, setSelectedUnitForContext] = useState<string>('');

  // Load match from local-first storage and register as active game
  useEffect(() => {
    if (!roomCode) return;
    const loaded = getMatchByRoomCode(roomCode);
    if (loaded) {
      setMatch(loaded);
      setCurrentDepthMode(loaded.depthModeP1 || 'guided');
      document.documentElement.dataset.gameTheme =
        loaded.gameSystem === 'starcraft_tmg' ? 'starcraft' : 'w40k';
      if (loaded.status === 'in_progress') {
        setActiveMatchRoomCode(loaded.roomCode);
      }
    }
  }, [roomCode]);

  // Subscribe to Realtime multi-device sync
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

  // Update State helper
  const handleUpdateMatchState = (updated: MatchRoom, logMsg?: string) => {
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
  };

  // 40k State Update
  const handleUpdateW40kState = (newState: W40kGameState, logEntry?: string) => {
    const updated: MatchRoom = {
      ...match,
      roundNumber: newState.battleRound,
      w40kState: newState,
    };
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

  // Handle double-checked End / Concede / Restart / Cancel match actions
  const handleConfirmEndMatchAction = (action: EndMatchActionType) => {
    setShowEndMatchModal(false);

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
      handleUpdateStarCraftState(
        sc,
        action === 'concede_p1_wins'
          ? `${match.p2Name} conceded. ${match.p1Name} wins!`
          : action === 'concede_p2_wins'
          ? `${match.p1Name} conceded. ${match.p2Name} wins!`
          : `Match concluded early (${match.p1Name} ${sc.p1Vp} VP vs ${match.p2Name} ${sc.p2Vp} VP).`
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

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8 space-y-4">
      {/* Tabletop Control Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tactical-800 bg-tactical-950 p-3 sm:p-4 shadow-xl">
        <div className="flex items-center space-x-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl p-0.5 border ${
              is40k
                ? 'border-amber-500/40 bg-amber-950/20 text-amber-400'
                : 'border-cyan-500/40 bg-cyan-950/20 text-cyan-400'
            }`}
          >
            {is40k ? <Shield className="h-5 w-5" /> : <Radio className="h-5 w-5" />}
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-black tracking-widest text-amber-400">
                {match.roomCode}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-xs font-semibold text-slate-200">
                {is40k ? 'Warhammer 40,000 (11th Ed)' : 'StarCraft: TMG'}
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
          {match.status !== 'completed' && !match.starcraftState?.matchCompleted && (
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
          {is40k ? (
            <W40kRosterBuilder
              currentUnits={activeViewer === 1 ? match.w40kState?.p1Units || [] : match.w40kState?.p2Units || []}
              onSaveRoster={(newUnits, armyName, factionName) => {
                const next = { ...match };
                if (next.w40kState) {
                  if (activeViewer === 1) {
                    next.w40kState.p1Units = newUnits;
                    next.p1Faction = factionName;
                  } else {
                    next.w40kState.p2Units = newUnits;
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
              />
            )
          )}

          {!is40k && match.starcraftState && (
            currentDepthMode === 'guided' ? (
              <StarCraftGuidedMode
                state={match.starcraftState}
                p1Name={match.p1Name}
                p2Name={match.p2Name}
                p1Faction={match.p1Faction}
                p2Faction={match.p2Faction}
                activeViewerPlayer={activeViewer}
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
              phaseOrStep={is40k ? `${match.w40kState?.phase} Phase` : 'Alternating Activation'}
              selectedUnitName={selectedUnitForContext}
              chatHistory={match.sharedRefereeChat}
              onAddChatMessage={handleAddRefereeChat}
            />
          </div>
        )}
      </div>

      {/* Match Log Feed */}
      <div className="rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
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
            !is40k && match.starcraftState
              ? `${match.starcraftState.p1Units.length} Squads • ${match.starcraftState.p1Units.reduce((s, u) => s + u.mineralCost, 0)} M`
              : `${match.w40kState?.p1Units.length || 0} Units`
          }
          p2ArmySummary={
            !is40k && match.starcraftState
              ? `${match.starcraftState.p2Units.length} Squads • ${match.starcraftState.p2Units.reduce((s, u) => s + u.mineralCost, 0)} M`
              : `${match.w40kState?.p2Units.length || 0} Units`
          }
          firstPlayerName={
            !is40k && match.starcraftState
              ? match.starcraftState.firstPlayerToken === 1
                ? match.p1Name
                : match.p2Name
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
          roundNumber={match.roundNumber}
          maxRounds={match.maxRounds}
          p1Name={match.p1Name}
          p2Name={match.p2Name}
          p1Faction={match.p1Faction}
          p2Faction={match.p2Faction}
          p1Vp={match.starcraftState?.p1Vp ?? 0}
          p2Vp={match.starcraftState?.p2Vp ?? 0}
          isPreGameSetup={!is40k && !match.starcraftState?.setupCompleted}
          onConfirmAction={handleConfirmEndMatchAction}
          onClose={() => setShowEndMatchModal(false)}
        />
      )}
    </div>
  );
}
