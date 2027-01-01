import { NextResponse } from 'next/server';
import {
  CfUserRecord,
  getAuthEnv,
  getCookieFromRequest,
  isOwnerAdminEmail,
  randomHex,
  SESSION_COOKIE_NAME,
  SessionPayload,
  verifySessionToken,
} from '@/lib/cfAuth';
import { Club, MatchRoom, PlayerIndex, Tournament } from '@/lib/types';
import { calculateOWP, calculateStarCraftMatchPoints } from '@/lib/swissEngine';
import { getW40kTotalVp } from '@/lib/w40kEngine';

export const dynamic = 'force-dynamic';

interface MatchRoomDbRow {
  room_code: string;
  p1_user_id: string | null;
  p2_user_id: string | null;
  p1_username: string | null;
  p2_username: string | null;
  version: number;
  data_json: string;
  updated_at: string;
}

async function checkIsTournamentAdmin(
  env: Awaited<ReturnType<typeof getAuthEnv>>,
  session: SessionPayload | null
): Promise<boolean> {
  if (!session) return false;
  if (isOwnerAdminEmail(session.email) || session.role === 'admin' || session.isTo) {
    return true;
  }
  if (env.DB) {
    const dbUser = await env.DB.prepare('SELECT email, role, is_to FROM users WHERE id = ? LIMIT 1')
      .bind(session.sub)
      .first<Pick<CfUserRecord, 'email' | 'role' | 'is_to'>>();
    if (dbUser) {
      return (
        isOwnerAdminEmail(dbUser.email) || dbUser.role === 'admin' || Boolean(dbUser.is_to)
      );
    }
  }
  return false;
}

function resolveSeat(
  row: MatchRoomDbRow,
  userId: string | null
): { mySeat: 1 | 2 | 'spectator' | 'single_device'; isTwoDevicePvp: boolean } {
  const isTwoDevicePvp = Boolean(
    row.p1_user_id && row.p2_user_id && row.p1_user_id !== row.p2_user_id
  );
  if (!isTwoDevicePvp) {
    if (userId && row.p1_user_id === userId) {
      return { mySeat: 'single_device', isTwoDevicePvp: false };
    }
    if (userId && row.p2_user_id === userId) {
      return { mySeat: 2, isTwoDevicePvp: false };
    }
    if (userId && (row.p1_user_id || row.p2_user_id)) {
      return { mySeat: 'spectator', isTwoDevicePvp: false };
    }
    // Unclaimed tournament room
    return { mySeat: 'spectator', isTwoDevicePvp: false };
  }

  if (userId && row.p1_user_id === userId) return { mySeat: 1, isTwoDevicePvp: true };
  if (userId && row.p2_user_id === userId) return { mySeat: 2, isTwoDevicePvp: true };
  return { mySeat: 'spectator', isTwoDevicePvp: true };
}

function unitsChanged(a: unknown[] | undefined, b: unknown[] | undefined): boolean {
  return JSON.stringify(a || []) !== JSON.stringify(b || []);
}

export async function GET(
  req: Request,
  context: { params: { roomCode: string } }
) {
  const env = await getAuthEnv();
  const roomCode = String(context.params.roomCode || '').trim().toUpperCase();
  if (!roomCode) {
    return NextResponse.json({ error: 'Room code required.' }, { status: 400 });
  }

  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!env.DB) {
    return NextResponse.json({ found: false, room: null });
  }

  try {
    const row = await env.DB.prepare('SELECT * FROM match_rooms WHERE room_code = ? LIMIT 1')
      .bind(roomCode)
      .first<MatchRoomDbRow>();

    if (!row) {
      return NextResponse.json({ found: false, room: null });
    }

    const room = JSON.parse(row.data_json) as MatchRoom;
    const { mySeat, isTwoDevicePvp } = resolveSeat(row, session?.sub || null);
    const isTournamentAdmin = await checkIsTournamentAdmin(env, session);

    return NextResponse.json({
      found: true,
      room: {
        ...room,
        p1UserId: row.p1_user_id || undefined,
        p2UserId: row.p2_user_id || undefined,
        syncVersion: row.version,
      },
      version: row.version,
      p1UserId: row.p1_user_id,
      p2UserId: row.p2_user_id,
      p1Username: row.p1_username,
      p2Username: row.p2_username,
      mySeat,
      isTwoDevicePvp,
      isTournamentAdmin,
      canJoinSeat1: Boolean(session && !row.p1_user_id && row.p2_user_id !== session.sub),
      canJoinSeat2: Boolean(session && !row.p2_user_id && row.p1_user_id !== session.sub),
      canKickSeat2: Boolean(
        session && row.p2_user_id && (row.p1_user_id === session.sub || isTournamentAdmin)
      ),
      canKickSeat1: Boolean(session && row.p1_user_id && isTournamentAdmin),
    });
  } catch (err) {
    console.error('[api/matches GET]', err);
    return NextResponse.json({ error: 'Failed to load match room.' }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: { roomCode: string } }
) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required for live match sync.' }, { status: 401 });
  }

  const roomCode = String(context.params.roomCode || '').trim().toUpperCase();
  if (!roomCode || !env.DB) {
    return NextResponse.json({ ok: false, error: 'Database unavailable.' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const now = new Date().toISOString();
    const isTournamentAdmin = await checkIsTournamentAdmin(env, session);

    const existing = await env.DB.prepare('SELECT * FROM match_rooms WHERE room_code = ? LIMIT 1')
      .bind(roomCode)
      .first<MatchRoomDbRow>();

    // Action: Tournament Admin pre-creates an open tournament room (both seats open for assigned players)
    if (body.action === 'tournament_create') {
      if (!isTournamentAdmin) {
        return NextResponse.json(
          { error: 'Only Tournament Admins or Site Admins can pre-create tournament rooms.' },
          { status: 403 }
        );
      }
      const room = body.room as MatchRoom | undefined;
      if (!room) {
        return NextResponse.json({ error: 'Match room payload required.' }, { status: 400 });
      }
      if (existing) {
        return NextResponse.json({ ok: true, room: JSON.parse(existing.data_json), version: existing.version });
      }
      const initialRoom: MatchRoom = {
        ...room,
        roomCode,
        syncVersion: 1,
        updatedAt: now,
      };
      await env.DB.prepare(
        'INSERT INTO match_rooms (room_code, p1_user_id, p2_user_id, p1_username, p2_username, version, data_json, created_at, updated_at) VALUES (?, NULL, NULL, NULL, NULL, 1, ?, ?, ?)'
      )
        .bind(roomCode, JSON.stringify(initialRoom), now, now)
        .run();
      return NextResponse.json({ ok: true, room: initialRoom, version: 1 });
    }

    // Action: Claim Seat 1 (for tournament rooms or after Seat 1 was cleared by a TO)
    if (body.action === 'join_seat_1') {
      if (!existing) {
        return NextResponse.json({ error: 'Match room not found.' }, { status: 404 });
      }
      if (existing.p2_user_id === session.sub) {
        return NextResponse.json({ error: 'You are already in Seat 2.' }, { status: 400 });
      }
      if (existing.p1_user_id && existing.p1_user_id !== session.sub) {
        return NextResponse.json({ error: 'Seat 1 is already claimed.' }, { status: 409 });
      }
      const prevRoom = JSON.parse(existing.data_json) as MatchRoom;
      const updatedRoom: MatchRoom = {
        ...prevRoom,
        p1UserId: session.sub,
        p1Name: session.username || prevRoom.p1Name,
        syncVersion: existing.version + 1,
        updatedAt: now,
        logs: [
          ...(prevRoom.logs || []),
          {
            id: `log_join1_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            round: prevRoom.roundNumber || 1,
            player: 1,
            title: 'Player 1 Joined Table',
            description: `@${session.username} claimed Seat 1.`,
            category: 'setup',
          },
        ],
      };
      await env.DB.prepare(
        'UPDATE match_rooms SET p1_user_id = ?, p1_username = ?, version = version + 1, data_json = ?, updated_at = ? WHERE room_code = ?'
      )
        .bind(session.sub, session.username, JSON.stringify(updatedRoom), now, roomCode)
        .run();
      return NextResponse.json({
        ok: true,
        room: updatedRoom,
        version: existing.version + 1,
        mySeat: existing.p2_user_id ? 1 : 'single_device',
        isTwoDevicePvp: Boolean(existing.p2_user_id),
      });
    }

    // Action: Join Seat 2 in an existing room
    if (body.action === 'join_seat_2') {
      if (!existing) {
        return NextResponse.json({ error: 'Match room not found.' }, { status: 404 });
      }
      if (existing.p1_user_id === session.sub) {
        return NextResponse.json({ error: 'You are already Player 1 in this match.' }, { status: 400 });
      }
      if (existing.p2_user_id && existing.p2_user_id !== session.sub) {
        return NextResponse.json({ error: 'Seat 2 is already claimed by another player.' }, { status: 409 });
      }

      const prevRoom = JSON.parse(existing.data_json) as MatchRoom;
      const updatedRoom: MatchRoom = {
        ...prevRoom,
        p1UserId: existing.p1_user_id || undefined,
        p2UserId: session.sub,
        p2Name: session.username || prevRoom.p2Name,
        syncVersion: existing.version + 1,
        updatedAt: now,
        logs: [
          ...(prevRoom.logs || []),
          {
            id: `log_join2_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            round: prevRoom.roundNumber || 1,
            player: 2,
            title: 'Player 2 Connected (Live PvP)',
            description: `@${session.username} joined Seat 2. Anti-cheat unit locks & dual-confirm match end are now active.`,
            category: 'setup',
          },
        ],
      };

      await env.DB.prepare(
        'UPDATE match_rooms SET p2_user_id = ?, p2_username = ?, version = version + 1, data_json = ?, updated_at = ? WHERE room_code = ?'
      )
        .bind(session.sub, session.username, JSON.stringify(updatedRoom), now, roomCode)
        .run();

      return NextResponse.json({
        ok: true,
        room: updatedRoom,
        version: existing.version + 1,
        mySeat: 2,
        isTwoDevicePvp: Boolean(existing.p1_user_id),
      });
    }

    // Action: Host (Seat 1) or Tournament Admin removes Player 2 (e.g. wrong room code)
    if (body.action === 'kick_seat_2') {
      if (!existing) {
        return NextResponse.json({ error: 'Match room not found.' }, { status: 404 });
      }
      const isHost = existing.p1_user_id === session.sub;
      if (!isHost && !isTournamentAdmin) {
        return NextResponse.json(
          { error: 'Only the table host or a Tournament Admin can remove Player 2.' },
          { status: 403 }
        );
      }

      const prevRoom = JSON.parse(existing.data_json) as MatchRoom;
      const removedName = existing.p2_username || prevRoom.p2Name || 'Player 2';
      const updatedRoom: MatchRoom = {
        ...prevRoom,
        p2UserId: undefined,
        p2Name: 'Waiting for Opponent...',
        pendingAction: null,
        syncVersion: existing.version + 1,
        updatedAt: now,
        logs: [
          ...(prevRoom.logs || []),
          {
            id: `log_kick2_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            round: prevRoom.roundNumber || 1,
            player: 1,
            title: 'Seat 2 Cleared',
            description: `${isHost ? 'Host' : 'Tournament Admin'} @${session.username} removed @${removedName} from Seat 2. Seat 2 is now open.`,
            category: 'setup',
          },
        ],
      };

      await env.DB.prepare(
        'UPDATE match_rooms SET p2_user_id = NULL, p2_username = NULL, version = version + 1, data_json = ?, updated_at = ? WHERE room_code = ?'
      )
        .bind(JSON.stringify(updatedRoom), now, roomCode)
        .run();

      return NextResponse.json({
        ok: true,
        room: updatedRoom,
        version: existing.version + 1,
        mySeat: isHost ? 'single_device' : 'spectator',
        isTwoDevicePvp: false,
      });
    }

    // Action: Tournament Admin removes Player 1
    if (body.action === 'kick_seat_1') {
      if (!existing) {
        return NextResponse.json({ error: 'Match room not found.' }, { status: 404 });
      }
      if (!isTournamentAdmin) {
        return NextResponse.json(
          { error: 'Only a Tournament Admin can remove Player 1.' },
          { status: 403 }
        );
      }
      const prevRoom = JSON.parse(existing.data_json) as MatchRoom;
      const removedName = existing.p1_username || prevRoom.p1Name || 'Player 1';
      const updatedRoom: MatchRoom = {
        ...prevRoom,
        p1UserId: undefined,
        p1Name: 'Waiting for Player 1...',
        pendingAction: null,
        syncVersion: existing.version + 1,
        updatedAt: now,
        logs: [
          ...(prevRoom.logs || []),
          {
            id: `log_kick1_${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            round: prevRoom.roundNumber || 1,
            player: 1,
            title: 'Seat 1 Cleared (Admin)',
            description: `Tournament Admin @${session.username} removed @${removedName} from Seat 1. Seat 1 is now open.`,
            category: 'setup',
          },
        ],
      };

      await env.DB.prepare(
        'UPDATE match_rooms SET p1_user_id = NULL, p1_username = NULL, version = version + 1, data_json = ?, updated_at = ? WHERE room_code = ?'
      )
        .bind(JSON.stringify(updatedRoom), now, roomCode)
        .run();

      return NextResponse.json({
        ok: true,
        room: updatedRoom,
        version: existing.version + 1,
        isTwoDevicePvp: false,
      });
    }

    // Default: Create or initialize room (Host takes Seat 1)
    const room = body.room as MatchRoom | undefined;
    if (!room) {
      return NextResponse.json({ error: 'Match payload required.' }, { status: 400 });
    }

    if (existing) {
      const existingRoom = JSON.parse(existing.data_json) as MatchRoom;
      const { mySeat, isTwoDevicePvp } = resolveSeat(existing, session.sub);
      return NextResponse.json({
        ok: true,
        room: existingRoom,
        version: existing.version,
        mySeat,
        isTwoDevicePvp,
      });
    }

    const initialRoom: MatchRoom = {
      ...room,
      roomCode,
      p1UserId: session.sub,
      p1Name: session.username || room.p1Name,
      syncVersion: 1,
      updatedAt: now,
    };

    await env.DB.prepare(
      'INSERT INTO match_rooms (room_code, p1_user_id, p1_username, version, data_json, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)'
    )
      .bind(roomCode, session.sub, session.username, JSON.stringify(initialRoom), now, now)
      .run();

    return NextResponse.json({
      ok: true,
      room: initialRoom,
      version: 1,
      mySeat: 'single_device',
      isTwoDevicePvp: false,
    });
  } catch (err) {
    console.error('[api/matches POST]', err);
    return NextResponse.json({ error: 'Failed to create or join match room.' }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  context: { params: { roomCode: string } }
) {
  const env = await getAuthEnv();
  const session = await verifySessionToken(getCookieFromRequest(req, SESSION_COOKIE_NAME), env);
  if (!session) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }

  const roomCode = String(context.params.roomCode || '').trim().toUpperCase();
  if (!roomCode || !env.DB) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const incomingRoom = body.room as MatchRoom | undefined;
    const editScope =
      (body.editScope as 'manual' | 'combat' | 'action_approval' | 'self_concede' | 'admin_override') ||
      'manual';

    if (!incomingRoom) {
      return NextResponse.json({ error: 'Match room payload required.' }, { status: 400 });
    }

    const existing = await env.DB.prepare('SELECT * FROM match_rooms WHERE room_code = ? LIMIT 1')
      .bind(roomCode)
      .first<MatchRoomDbRow>();

    const now = new Date().toISOString();
    const isTournamentAdmin = await checkIsTournamentAdmin(env, session);

    if (!existing) {
      const created: MatchRoom = {
        ...incomingRoom,
        roomCode,
        p1UserId: session.sub,
        p1Name: session.username || incomingRoom.p1Name,
        syncVersion: 1,
        updatedAt: now,
      };
      await env.DB.prepare(
        'INSERT INTO match_rooms (room_code, p1_user_id, p1_username, version, data_json, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)'
      )
        .bind(roomCode, session.sub, session.username, JSON.stringify(created), now, now)
        .run();
      return NextResponse.json({ ok: true, room: created, version: 1, isTwoDevicePvp: false });
    }

    const prevRoom = JSON.parse(existing.data_json) as MatchRoom;
    const { mySeat, isTwoDevicePvp } = resolveSeat(existing, session.sub);

    // Spectators cannot write unless they are a Tournament Admin administering the table
    if (mySeat === 'spectator' && !isTournamentAdmin) {
      return NextResponse.json(
        { error: 'Spectators cannot modify an active match. Claim an open seat to play.' },
        { status: 403 }
      );
    }

    const sanitizedRoom: MatchRoom = {
      ...incomingRoom,
      roomCode,
      p1UserId: existing.p1_user_id || undefined,
      p2UserId: existing.p2_user_id || undefined,
      updatedAt: now,
    };

    const bypassAsAdmin = isTournamentAdmin && editScope === 'admin_override';

    // =========================================================================
    // ANTI-CHEAT ENFORCEMENT FOR 2-DEVICE PvP MATCHES (Bypassed only by TO Admin)
    // =========================================================================
    if (isTwoDevicePvp && !bypassAsAdmin && (mySeat === 1 || mySeat === 2)) {
      const seatNum: PlayerIndex = mySeat;

      if (prevRoom.starcraftState && sanitizedRoom.starcraftState) {
        if (seatNum === 1) {
          sanitizedRoom.starcraftState.p2Minerals = prevRoom.starcraftState.p2Minerals;
          sanitizedRoom.starcraftState.p2Vespene = prevRoom.starcraftState.p2Vespene;
          sanitizedRoom.starcraftState.p2Hand = prevRoom.starcraftState.p2Hand;

          if (
            editScope === 'manual' &&
            unitsChanged(prevRoom.starcraftState.p2Units, sanitizedRoom.starcraftState.p2Units)
          ) {
            return NextResponse.json(
              {
                error:
                  'Anti-cheat lock: You cannot manually change your opponent’s unit model counts, HP, or shields.',
                antiCheatBlocked: true,
              },
              { status: 403 }
            );
          }
        } else {
          sanitizedRoom.starcraftState.p1Minerals = prevRoom.starcraftState.p1Minerals;
          sanitizedRoom.starcraftState.p1Vespene = prevRoom.starcraftState.p1Vespene;
          sanitizedRoom.starcraftState.p1Hand = prevRoom.starcraftState.p1Hand;

          if (
            editScope === 'manual' &&
            unitsChanged(prevRoom.starcraftState.p1Units, sanitizedRoom.starcraftState.p1Units)
          ) {
            return NextResponse.json(
              {
                error:
                  'Anti-cheat lock: You cannot manually change your opponent’s unit model counts, HP, or shields.',
                antiCheatBlocked: true,
              },
              { status: 403 }
            );
          }
        }
      }

      if (prevRoom.w40kState && sanitizedRoom.w40kState) {
        if (seatNum === 1) {
          sanitizedRoom.w40kState.p2Cp = prevRoom.w40kState.p2Cp;
          if (
            editScope === 'manual' &&
            unitsChanged(prevRoom.w40kState.p2Units, sanitizedRoom.w40kState.p2Units)
          ) {
            return NextResponse.json(
              {
                error:
                  'Anti-cheat lock: You cannot manually modify your opponent’s units or model counts.',
                antiCheatBlocked: true,
              },
              { status: 403 }
            );
          }
        } else {
          sanitizedRoom.w40kState.p1Cp = prevRoom.w40kState.p1Cp;
          if (
            editScope === 'manual' &&
            unitsChanged(prevRoom.w40kState.p1Units, sanitizedRoom.w40kState.p1Units)
          ) {
            return NextResponse.json(
              {
                error:
                  'Anti-cheat lock: You cannot manually modify your opponent’s units or model counts.',
                antiCheatBlocked: true,
              },
              { status: 403 }
            );
          }
        }
      }

      if (prevRoom.necromundaState && sanitizedRoom.necromundaState) {
        if (seatNum === 1) {
          sanitizedRoom.necromundaState.p2Tactics = prevRoom.necromundaState.p2Tactics;
          if (
            editScope === 'manual' &&
            unitsChanged(
              prevRoom.necromundaState.p2Fighters,
              sanitizedRoom.necromundaState.p2Fighters
            )
          ) {
            return NextResponse.json(
              {
                error:
                  'Anti-cheat lock: You cannot manually edit your opponent’s gang fighters or status.',
                antiCheatBlocked: true,
              },
              { status: 403 }
            );
          }
        } else {
          sanitizedRoom.necromundaState.p1Tactics = prevRoom.necromundaState.p1Tactics;
          if (
            editScope === 'manual' &&
            unitsChanged(
              prevRoom.necromundaState.p1Fighters,
              sanitizedRoom.necromundaState.p1Fighters
            )
          ) {
            return NextResponse.json(
              {
                error:
                  'Anti-cheat lock: You cannot manually edit your opponent’s gang fighters or status.',
                antiCheatBlocked: true,
              },
              { status: 403 }
            );
          }
        }
      }

      const tryingToEnd =
        prevRoom.status !== 'completed' &&
        (sanitizedRoom.status === 'completed' || sanitizedRoom.status === 'abandoned');

      if (tryingToEnd && editScope !== 'self_concede') {
        const opponentRequested =
          prevRoom.pendingAction &&
          prevRoom.pendingAction.requestedBy !== seatNum &&
          (prevRoom.pendingAction.type === 'end_match' ||
            prevRoom.pendingAction.type === 'cancel_match');

        if (!opponentRequested) {
          return NextResponse.json(
            {
              error:
                'Dual confirmation required: Your opponent must confirm before ending or cancelling a live 2-player match.',
              requiresOpponentConfirm: true,
            },
            { status: 409 }
          );
        }
        sanitizedRoom.pendingAction = null;
      }
    }

    const nextVersion = existing.version + 1;
    sanitizedRoom.syncVersion = nextVersion;

    await env.DB.prepare(
      'UPDATE match_rooms SET version = ?, data_json = ?, updated_at = ? WHERE room_code = ?'
    )
      .bind(nextVersion, JSON.stringify(sanitizedRoom), now, roomCode)
      .run();

    // =========================================================================
    // POST-MATCH AUTOMATION: History, Auto Tournament Standings & Club Elo
    // =========================================================================
    const justCompleted = prevRoom.status !== 'completed' && sanitizedRoom.status === 'completed';
    if (justCompleted) {
      const p1Vp =
        sanitizedRoom.gameSystem === 'necromunda' && sanitizedRoom.necromundaState
          ? sanitizedRoom.necromundaState.p1Vp
          : sanitizedRoom.gameSystem === 'w40k_11e' && sanitizedRoom.w40kState
            ? getW40kTotalVp(sanitizedRoom.w40kState, 1)
            : sanitizedRoom.starcraftState?.p1Vp ?? 0;
      const p2Vp =
        sanitizedRoom.gameSystem === 'necromunda' && sanitizedRoom.necromundaState
          ? sanitizedRoom.necromundaState.p2Vp
          : sanitizedRoom.gameSystem === 'w40k_11e' && sanitizedRoom.w40kState
            ? getW40kTotalVp(sanitizedRoom.w40kState, 2)
            : sanitizedRoom.starcraftState?.p2Vp ?? 0;

      // 1. Save match snapshot to both players' cloud Match History
      const participantUserIds = Array.from(
        new Set([existing.p1_user_id, existing.p2_user_id].filter(Boolean) as string[])
      );
      for (const uid of participantUserIds) {
        try {
          await env.DB.prepare(
            'INSERT INTO user_match_history (id, room_code, user_id, game_system, p1_name, p2_name, p1_faction, p2_faction, p1_vp, p2_vp, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, room_code) DO UPDATE SET p1_vp = excluded.p1_vp, p2_vp = excluded.p2_vp, status = excluded.status, data_json = excluded.data_json, updated_at = excluded.updated_at'
          )
            .bind(
              `hist_${randomHex(10)}`,
              roomCode,
              uid,
              sanitizedRoom.gameSystem || 'starcraft_tmg',
              sanitizedRoom.p1Name || 'Player 1',
              sanitizedRoom.p2Name || 'Player 2',
              sanitizedRoom.p1Faction || '',
              sanitizedRoom.p2Faction || '',
              p1Vp,
              p2Vp,
              'completed',
              JSON.stringify(sanitizedRoom),
              now
            )
            .run();
        } catch {
          // non-blocking
        }
      }

      // 2. Auto-submit verified Tournament Result into Swiss Pairings & Standings
      if (sanitizedRoom.tournamentId) {
        try {
          const tRow = await env.DB.prepare('SELECT data_json FROM tournaments WHERE id = ? LIMIT 1')
            .bind(sanitizedRoom.tournamentId)
            .first<{ data_json: string }>();
          if (tRow?.data_json) {
            const tournament = JSON.parse(tRow.data_json) as Tournament;
            const pairing = tournament.pairings.find(
              (p) => p.matchRoomCode?.toUpperCase() === roomCode && p.status !== 'confirmed'
            );
            if (pairing && pairing.player2) {
              const winnerId =
                p1Vp > p2Vp ? pairing.player1.id : p2Vp > p1Vp ? pairing.player2.id : '';
              pairing.p1Vp = p1Vp;
              pairing.p2Vp = p2Vp;
              pairing.winnerId = winnerId;
              pairing.status = 'confirmed';

              const part1 = tournament.participants.find((pt) => pt.id === pairing.player1.id);
              const part2 = tournament.participants.find((pt) => pt.id === pairing.player2?.id);
              const mp = calculateStarCraftMatchPoints(p1Vp, p2Vp);

              if (part1) {
                part1.totalVp += p1Vp;
                part1.matchPoints += mp.p1Mp;
                if (winnerId === part1.id) {
                  part1.wins += 1;
                  part1.tournamentPoints += 3;
                } else if (winnerId === '') {
                  part1.draws += 1;
                  part1.tournamentPoints += 1;
                } else {
                  part1.losses += 1;
                }
              }
              if (part2) {
                part2.totalVp += p2Vp;
                part2.matchPoints += mp.p2Mp;
                if (winnerId === part2.id) {
                  part2.wins += 1;
                  part2.tournamentPoints += 3;
                } else if (winnerId === '') {
                  part2.draws += 1;
                  part2.tournamentPoints += 1;
                } else {
                  part2.losses += 1;
                }
              }

              tournament.participants.forEach((pt) => {
                pt.opponentsWinRate = calculateOWP(pt, tournament.participants, tournament.pairings);
              });

              await env.DB.prepare(
                'UPDATE tournaments SET data_json = ?, updated_at = ? WHERE id = ?'
              )
                .bind(JSON.stringify(tournament), now, tournament.id)
                .run();
            }
          }
        } catch (err) {
          console.error('[auto-tournament-submit]', err);
        }
      }

      // 3. Auto-update shared Club Elo ratings when both players belong to a D1 club
      try {
        const clubRows = await env.DB.prepare('SELECT id, data_json FROM clubs LIMIT 50').all<{
          id: string;
          data_json: string;
        }>();
        const p1Lower = (sanitizedRoom.p1Name || '').trim().toLowerCase();
        const p2Lower = (sanitizedRoom.p2Name || '').trim().toLowerCase();
        for (const cr of clubRows.results || []) {
          const club = JSON.parse(cr.data_json) as Club;
          const m1 = club.members.find((m) => m.name.trim().toLowerCase() === p1Lower);
          const m2 = club.members.find((m) => m.name.trim().toLowerCase() === p2Lower);
          if (m1 && m2 && m1.id !== m2.id) {
            const is40k = sanitizedRoom.gameSystem === 'w40k_11e';
            const isNecro = sanitizedRoom.gameSystem === 'necromunda';
            const r1 = isNecro
              ? (m1.necromundaRating ?? 1500)
              : is40k
                ? m1.w40kRating
                : m1.starcraftRating;
            const r2 = isNecro
              ? (m2.necromundaRating ?? 1500)
              : is40k
                ? m2.w40kRating
                : m2.starcraftRating;
            const e1 = 1 / (1 + Math.pow(10, (r2 - r1) / 400));
            const s1 = p1Vp > p2Vp ? 1 : p2Vp > p1Vp ? 0 : 0.5;
            const delta = Math.round(24 * (s1 - e1));
            if (isNecro) {
              m1.necromundaRating = Math.max(800, r1 + delta);
              m2.necromundaRating = Math.max(800, r2 - delta);
              m1.necromundaStats = m1.necromundaStats || { played: 0, wins: 0, winRate: 0 };
              m2.necromundaStats = m2.necromundaStats || { played: 0, wins: 0, winRate: 0 };
              m1.necromundaStats.played += 1;
              m2.necromundaStats.played += 1;
              if (s1 === 1) m1.necromundaStats.wins += 1;
              if (s1 === 0) m2.necromundaStats.wins += 1;
              m1.necromundaStats.winRate = Math.round(
                (m1.necromundaStats.wins / m1.necromundaStats.played) * 100
              );
              m2.necromundaStats.winRate = Math.round(
                (m2.necromundaStats.wins / m2.necromundaStats.played) * 100
              );
            } else if (is40k) {
              m1.w40kRating = Math.max(800, r1 + delta);
              m2.w40kRating = Math.max(800, r2 - delta);
              m1.w40kStats.played += 1;
              m2.w40kStats.played += 1;
              if (s1 === 1) m1.w40kStats.wins += 1;
              if (s1 === 0) m2.w40kStats.wins += 1;
              m1.w40kStats.winRate = Math.round((m1.w40kStats.wins / m1.w40kStats.played) * 100);
              m2.w40kStats.winRate = Math.round((m2.w40kStats.wins / m2.w40kStats.played) * 100);
            } else {
              m1.starcraftRating = Math.max(800, r1 + delta);
              m2.starcraftRating = Math.max(800, r2 - delta);
              m1.starcraftStats.played += 1;
              m2.starcraftStats.played += 1;
              if (s1 === 1) m1.starcraftStats.wins += 1;
              if (s1 === 0) m2.starcraftStats.wins += 1;
              m1.starcraftStats.winRate = Math.round(
                (m1.starcraftStats.wins / m1.starcraftStats.played) * 100
              );
              m2.starcraftStats.winRate = Math.round(
                (m2.starcraftStats.wins / m2.starcraftStats.played) * 100
              );
            }
            club.matchHistoryCount = (club.matchHistoryCount || 0) + 1;
            await env.DB.prepare('UPDATE clubs SET data_json = ?, updated_at = ? WHERE id = ?')
              .bind(JSON.stringify(club), now, club.id)
              .run();
          }
        }
      } catch (err) {
        console.error('[auto-club-elo]', err);
      }
    }

    return NextResponse.json({
      ok: true,
      room: sanitizedRoom,
      version: nextVersion,
      mySeat,
      isTwoDevicePvp,
      isTournamentAdmin,
    });
  } catch (err) {
    console.error('[api/matches PUT]', err);
    return NextResponse.json({ error: 'Failed to sync match state.' }, { status: 500 });
  }
}
