import { NextResponse } from 'next/server';
import {
  getAuthEnv,
  getCookieFromRequest,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/cfAuth';
import { MatchRoom, PlayerIndex } from '@/lib/types';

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
    if (userId && !row.p2_user_id && row.p1_user_id && row.p1_user_id !== userId) {
      return { mySeat: 'spectator', isTwoDevicePvp: false };
    }
    return { mySeat: 'single_device', isTwoDevicePvp: false };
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
      canJoinSeat2: Boolean(
        session && row.p1_user_id && !row.p2_user_id && row.p1_user_id !== session.sub
      ),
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

    const existing = await env.DB.prepare('SELECT * FROM match_rooms WHERE room_code = ? LIMIT 1')
      .bind(roomCode)
      .first<MatchRoomDbRow>();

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
            id: `log_join_${Date.now()}`,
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
        isTwoDevicePvp: true,
      });
    }

    // Create or initialize room (Seat 1)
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
      p1Name: room.p1Name === 'Player 1' ? session.username : room.p1Name,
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
    const editScope = (body.editScope as 'manual' | 'combat' | 'action_approval' | 'self_concede') || 'manual';

    if (!incomingRoom) {
      return NextResponse.json({ error: 'Match room payload required.' }, { status: 400 });
    }

    const existing = await env.DB.prepare('SELECT * FROM match_rooms WHERE room_code = ? LIMIT 1')
      .bind(roomCode)
      .first<MatchRoomDbRow>();

    const now = new Date().toISOString();

    // If room doesn't exist in D1 yet, initialize it for Seat 1
    if (!existing) {
      const created: MatchRoom = {
        ...incomingRoom,
        roomCode,
        p1UserId: session.sub,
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

    if (mySeat === 'spectator') {
      return NextResponse.json(
        { error: 'Spectators cannot modify an active match. Claim Seat 2 to play.' },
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

    // =========================================================================
    // ANTI-CHEAT ENFORCEMENT FOR 2-DEVICE PvP MATCHES
    // =========================================================================
    if (isTwoDevicePvp && (mySeat === 1 || mySeat === 2)) {
      const seatNum: PlayerIndex = mySeat;

      // 1. Protect opponent's private resources, tactical hand, and manual unit edits
      if (prevRoom.starcraftState && sanitizedRoom.starcraftState) {
        if (seatNum === 1) {
          // Seat 1 cannot modify Seat 2's private minerals, vespene, or hand
          sanitizedRoom.starcraftState.p2Minerals = prevRoom.starcraftState.p2Minerals;
          sanitizedRoom.starcraftState.p2Vespene = prevRoom.starcraftState.p2Vespene;
          sanitizedRoom.starcraftState.p2Hand = prevRoom.starcraftState.p2Hand;

          // Outside of combat resolution, Seat 1 cannot directly alter Seat 2's unit model counts / HP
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
          // Seat 2 cannot modify Seat 1's private minerals, vespene, or hand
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

      // 2. Dual-Player Confirmation for Ending / Cancelling a Live PvP Match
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
        // Clear pendingAction once approved by the opponent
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

    return NextResponse.json({
      ok: true,
      room: sanitizedRoom,
      version: nextVersion,
      mySeat,
      isTwoDevicePvp,
    });
  } catch (err) {
    console.error('[api/matches PUT]', err);
    return NextResponse.json({ error: 'Failed to sync match state.' }, { status: 500 });
  }
}
