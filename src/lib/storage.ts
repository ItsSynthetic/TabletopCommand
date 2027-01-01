// Tabletop Command - Local-First Storage & Offline State Manager

import {
  MatchRoom,
  Club,
  Tournament,
  UserAccount,
  SavedArmy,
  GameSystem,
  AuthProvider,
  ForumPost,
  ForumReply,
  SiteRole,
  SiteFeatureFlags,
} from './types';
import { SAMPLE_CLUBS, SAMPLE_TOURNAMENTS, SAMPLE_W40K_ARMIES, createDemoMatchRoom } from './seedData';
import { createInitialW40kState, getW40kTotalVp } from './w40kEngine';
import { createInitialStarCraftState } from './starcraftEngine';
import { createInitialNecromundaState } from './necromundaEngine';

const MATCHES_KEY = 'tabletop_command_matches';
const CLUBS_KEY = 'tabletop_command_clubs';
const TOURNAMENTS_KEY = 'tabletop_command_tournaments';
const BYOK_KEY = 'tabletop_command_byok_api_key';
const ACTIVE_MATCH_KEY = 'tabletop_command_active_match_code';
const USER_KEY = 'tabletop_command_current_user';
const USERS_DB_KEY = 'tabletop_command_users_db';
const SAVED_ARMIES_KEY = 'tabletop_command_saved_armies';
const FORUM_POSTS_KEY = 'tabletop_command_forum_posts';

// Check if window is available (SSR safety)
const isClient = typeof window !== 'undefined';

// BYOK (Bring Your Own Key) Helpers
export function getStoredByokKey(): string {
  if (!isClient) return '';
  return localStorage.getItem(BYOK_KEY) || '';
}

export function setStoredByokKey(apiKey: string): void {
  if (!isClient) return;
  if (apiKey.trim()) {
    localStorage.setItem(BYOK_KEY, apiKey.trim());
  } else {
    localStorage.removeItem(BYOK_KEY);
  }
}

// Matches Local-First Storage
export function getSavedMatches(): Record<string, MatchRoom> {
  if (!isClient) return {};
  try {
    const raw = localStorage.getItem(MATCHES_KEY);
    if (!raw) {
      // Seed initial demo rooms if empty
      const initial: Record<string, MatchRoom> = {
        'WAAAGH-42': createDemoMatchRoom('WAAAGH-42', 'w40k_11e'),
        'ZERG-89': createDemoMatchRoom('ZERG-89', 'starcraft_tmg'),
        'HIVE-13': createDemoMatchRoom('HIVE-13', 'necromunda'),
      };
      saveAllMatches(initial);
      return initial;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading saved matches from localStorage:', err);
    return {};
  }
}

export function saveAllMatches(matches: Record<string, MatchRoom>): void {
  if (!isClient) return;
  try {
    localStorage.setItem(MATCHES_KEY, JSON.stringify(matches));
  } catch (err) {
    console.error('Error saving matches to localStorage:', err);
  }
}

export function getMatchByRoomCode(roomCode: string): MatchRoom | null {
  const matches = getSavedMatches();
  const normalized = roomCode.toUpperCase().trim();
  if (matches[normalized]) {
    return matches[normalized];
  }
  // If demo code requested
  if (normalized === 'WAAAGH-42' || normalized === 'DEMO-40K') {
    const demo = createDemoMatchRoom('WAAAGH-42', 'w40k_11e');
    saveMatch(demo);
    return demo;
  }
  if (normalized === 'ZERG-89' || normalized === 'DEMO-SC') {
    const demo = createDemoMatchRoom('ZERG-89', 'starcraft_tmg');
    saveMatch(demo);
    return demo;
  }
  if (normalized === 'HIVE-13' || normalized === 'DEMO-NECRO') {
    const demo = createDemoMatchRoom('HIVE-13', 'necromunda');
    saveMatch(demo);
    return demo;
  }

  // Auto-initialize a fresh room if navigated directly to an unknown code
  const isSc = [
    'ZERG',
    'PROTOSS',
    'RAYNOR',
    'KERRIGAN',
    'KOPRULU',
    'CHAR',
    'AIUR',
    'SHAKURAS',
    'VALKYRIE',
    'SIEGE',
  ].some((p) => normalized.startsWith(p));
  const isNecro = [
    'HIVE',
    'SUMP',
    'ESCHER',
    'GOLIATH',
    'ORLOCK',
    'VANSAAR',
    'CAWDOR',
    'DELAQUE',
    'DOME',
    'SPIRES',
  ].some((p) => normalized.startsWith(p));
  const system: GameSystem = isNecro ? 'necromunda' : isSc ? 'starcraft_tmg' : 'w40k_11e';
  const freshRoom: MatchRoom = {
    id: `room_${normalized}_${Date.now()}`,
    roomCode: normalized,
    gameSystem: system,
    status: 'in_progress',
    depthModeP1: 'guided',
    depthModeP2: 'guided',
    p1Name: 'Player 1',
    p2Name: 'Player 2',
    p1Faction: isNecro ? 'House Escher' : isSc ? 'Protoss' : 'Adeptus Astartes',
    p2Faction: isNecro ? 'House Goliath' : isSc ? 'Zerg' : 'Necrons',
    elapsedSeconds: 0,
    timerRunning: true,
    p1TimerSeconds: 3600,
    p2TimerSeconds: 3600,
    currentTurnTimerActivePlayer: 1,
    roundNumber: 1,
    maxRounds: isNecro ? 6 : 5,
    w40kState: system === 'w40k_11e' ? createInitialW40kState([], [], 2000, false) : undefined,
    starcraftState: system === 'starcraft_tmg' ? createInitialStarCraftState([], [], 1000, false) : undefined,
    necromundaState: system === 'necromunda' ? createInitialNecromundaState([], [], 1000, false) : undefined,
    logs: [],
    sharedRefereeChat: [],
    verified: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  saveMatch(freshRoom);
  return freshRoom;
}

const reportedMatchTelemetry = new Set<string>();

export function saveMatch(match: MatchRoom): void {
  const matches = getSavedMatches();
  const updatedMatch: MatchRoom = {
    ...match,
    updatedAt: new Date().toISOString(),
  };
  matches[match.roomCode.toUpperCase().trim()] = updatedMatch;
  saveAllMatches(matches);

  if (isClient && match.roomCode) {
    const code = match.roomCode.toUpperCase().trim();
    const dedupeKey = `${code}:${match.status}:${match.depthModeP1}`;
    if (!reportedMatchTelemetry.has(dedupeKey)) {
      reportedMatchTelemetry.add(dedupeKey);
      fetch('/api/telemetry/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          roomCode: code,
          gameSystem: match.gameSystem,
          playMode: match.depthModeP1 || 'guided',
          status: match.status,
          p1Faction: match.p1Faction || null,
          p2Faction: match.p2Faction || null,
          winner:
            match.status === 'completed'
              ? match.gameSystem === 'necromunda' && match.necromundaState
                ? match.necromundaState.p1Vp > match.necromundaState.p2Vp
                  ? match.p1Name
                  : match.necromundaState.p2Vp > match.necromundaState.p1Vp
                  ? match.p2Name
                  : 'Draw'
                : match.gameSystem === 'w40k_11e' && match.w40kState
                ? (() => {
                    const p1 = getW40kTotalVp(match.w40kState, 1);
                    const p2 = getW40kTotalVp(match.w40kState, 2);
                    return p1 > p2 ? match.p1Name : p2 > p1 ? match.p2Name : 'Draw';
                  })()
                : match.starcraftState
                ? match.starcraftState.p1Vp > match.starcraftState.p2Vp
                  ? match.p1Name
                  : match.starcraftState.p2Vp > match.starcraftState.p1Vp
                  ? match.p2Name
                  : 'Draw'
                : match.winnerPlayerIndex === 1
                ? match.p1Name
                : match.winnerPlayerIndex === 2
                ? match.p2Name
                : 'Draw'
              : null,
        }),
      }).catch(() => {});

      if (match.status === 'completed') {
        fetch('/api/history', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ match: updatedMatch }),
        }).catch(() => {});
      }
    }
  }
}

export function deleteMatch(roomCode: string): void {
  if (!isClient) return;
  const normalized = roomCode.toUpperCase().trim();
  const matches = getSavedMatches();
  delete matches[normalized];
  saveAllMatches(matches);
  try {
    const activeCode = localStorage.getItem(ACTIVE_MATCH_KEY);
    if (activeCode && activeCode.toUpperCase().trim() === normalized) {
      localStorage.removeItem(ACTIVE_MATCH_KEY);
    }
  } catch {
    // ignore
  }
}

// Generate human-readable room codes (e.g. TERRAN-42, NECRON-07, HIVE-13)
export function generateRandomRoomCode(system: GameSystem): string {
  const w40kPrefixes = ['TERRAN', 'NECRON', 'AELDARI', 'ORK', 'TYRANID', 'CHAOS', 'VOYAGER', 'CADIA', 'VULKAN', 'LEVIATHAN'];
  const scPrefixes = ['ZERG', 'PROTOSS', 'RAYNOR', 'KERRIGAN', 'KOPRULU', 'CHAR', 'AIUR', 'SHAKURAS', 'VALKYRIE', 'SIEGE'];
  const necroPrefixes = ['HIVE', 'SUMP', 'ESCHER', 'GOLIATH', 'ORLOCK', 'VANSAAR', 'CAWDOR', 'DELAQUE', 'DOME', 'SPIRES'];

  const list =
    system === 'necromunda' ? necroPrefixes : system === 'w40k_11e' ? w40kPrefixes : scPrefixes;
  const prefix = list[Math.floor(Math.random() * list.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${prefix}-${num}`;
}

// Clubs Storage
export function getSavedClubs(): Club[] {
  if (!isClient) return SAMPLE_CLUBS;
  try {
    const raw = localStorage.getItem(CLUBS_KEY);
    if (!raw) {
      localStorage.setItem(CLUBS_KEY, JSON.stringify(SAMPLE_CLUBS));
      return SAMPLE_CLUBS;
    }
    return JSON.parse(raw);
  } catch {
    return SAMPLE_CLUBS;
  }
}

export function saveClubs(clubs: Club[]): void {
  if (!isClient) return;
  localStorage.setItem(CLUBS_KEY, JSON.stringify(clubs));
  for (const club of clubs) {
    fetch('/api/clubs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ club }),
    }).catch(() => {});
  }
}

export async function hydrateClubsFromCloud(): Promise<Club[]> {
  if (!isClient) return SAMPLE_CLUBS;
  try {
    const res = await fetch('/api/clubs', { credentials: 'include' });
    if (!res.ok) return getSavedClubs();
    const data = await res.json();
    if (Array.isArray(data.clubs) && data.clubs.length > 0) {
      const byId = new Map<string, Club>();
      for (const s of SAMPLE_CLUBS) byId.set(s.id, s);
      for (const c of data.clubs as Club[]) byId.set(c.id, c);
      const merged = Array.from(byId.values());
      localStorage.setItem(CLUBS_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      return merged;
    }
  } catch {
    // fallback to local
  }
  return getSavedClubs();
}

export async function hydrateMatchHistoryFromCloud(): Promise<Record<string, MatchRoom>> {
  if (!isClient) return {};
  try {
    const res = await fetch('/api/history', { credentials: 'include' });
    if (!res.ok) return getSavedMatches();
    const data = await res.json();
    if (Array.isArray(data.matches) && data.matches.length > 0) {
      const existing = getSavedMatches();
      const merged: Record<string, MatchRoom> = { ...existing };
      for (const m of data.matches as MatchRoom[]) {
        if (m.roomCode) {
          merged[m.roomCode.toUpperCase().trim()] = m;
        }
      }
      saveAllMatches(merged);
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      return merged;
    }
  } catch {
    // fallback to local
  }
  return getSavedMatches();
}

// Tournaments Storage
export function getSavedTournaments(): Tournament[] {
  if (!isClient) return SAMPLE_TOURNAMENTS;
  try {
    const raw = localStorage.getItem(TOURNAMENTS_KEY);
    if (!raw) {
      localStorage.setItem(TOURNAMENTS_KEY, JSON.stringify(SAMPLE_TOURNAMENTS));
      return SAMPLE_TOURNAMENTS;
    }
    return JSON.parse(raw);
  } catch {
    return SAMPLE_TOURNAMENTS;
  }
}

export function saveTournaments(tournaments: Tournament[]): void {
  if (!isClient) return;
  localStorage.setItem(TOURNAMENTS_KEY, JSON.stringify(tournaments));
  // Sync tournaments to Cloudflare D1 in background
  for (const t of tournaments) {
    fetch('/api/tournaments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ tournament: t }),
    }).catch(() => {});
  }
}

export async function hydrateTournamentsFromCloud(): Promise<Tournament[]> {
  if (!isClient) return SAMPLE_TOURNAMENTS;
  try {
    const res = await fetch('/api/tournaments', { credentials: 'include' });
    if (!res.ok) return getSavedTournaments();
    const data = await res.json();
    if (Array.isArray(data.tournaments) && data.tournaments.length > 0) {
      // Merge cloud tournaments with seed tournaments by id (cloud wins)
      const byId = new Map<string, Tournament>();
      for (const s of SAMPLE_TOURNAMENTS) byId.set(s.id, s);
      for (const c of data.tournaments as Tournament[]) byId.set(c.id, c);
      const merged = Array.from(byId.values());
      localStorage.setItem(TOURNAMENTS_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      return merged;
    }
  } catch {
    // fallback to local cache
  }
  return getSavedTournaments();
}

// ==========================================
// ACTIVE MATCH RESUME HELPERS
// ==========================================

export function getActiveMatchRoomCode(): string | null {
  if (!isClient) return null;
  return localStorage.getItem(ACTIVE_MATCH_KEY);
}

export function setActiveMatchRoomCode(roomCode: string | null): void {
  if (!isClient) return;
  if (roomCode) {
    localStorage.setItem(ACTIVE_MATCH_KEY, roomCode.toUpperCase().trim());
  } else {
    localStorage.removeItem(ACTIVE_MATCH_KEY);
  }
}

export function getActiveMatch(): MatchRoom | null {
  if (!isClient) return null;
  const code = getActiveMatchRoomCode();
  const matches = getSavedMatches();
  if (code && matches[code] && matches[code].status === 'in_progress') {
    return matches[code];
  }
  // Fallback: find most recently updated in_progress match
  const inProgress = Object.values(matches)
    .filter((m) => m.status === 'in_progress')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return inProgress[0] || null;
}

// ==========================================
// USER ACCOUNTS (Local-First Auth)
// ==========================================

export function getCurrentUser(): UserAccount | null {
  if (!isClient) return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getAllUsers(): UserAccount[] {
  if (!isClient) return [];
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function signInOrRegisterUser(
  username: string,
  displayName?: string,
  email?: string,
  authProvider: AuthProvider = 'direct',
  location: string = 'Melbourne, Victoria'
): UserAccount {
  const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const users = getAllUsers();
  const existing = users.find((u) => u.username === cleanUsername);

  if (existing) {
    const normalized: UserAccount = {
      ...existing,
      authProvider: existing.authProvider || authProvider,
      tier: existing.tier || 'free',
      location: existing.location || location,
      organizerStatus: existing.organizerStatus || 'none',
    };
    if (isClient) {
      localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    }
    return normalized;
  }

  const newUser: UserAccount = {
    id: `usr_${Date.now()}`,
    username: cleanUsername || `commander_${Math.floor(100 + Math.random() * 899)}`,
    displayName: displayName?.trim() || username.trim() || 'Commander',
    email: email?.trim() || undefined,
    authProvider,
    tier: 'free',
    location: location.trim() || 'Melbourne, Victoria',
    organizerStatus: 'none',
    createdAt: new Date().toISOString(),
  };

  if (isClient) {
    localStorage.setItem(USERS_DB_KEY, JSON.stringify([newUser, ...users]));
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
  }
  return newUser;
}

export function updateCurrentUser(updates: Partial<UserAccount>): UserAccount | null {
  if (!isClient) return null;
  const current = getCurrentUser();
  if (!current) return null;
  const updated: UserAccount = { ...current, ...updates };
  localStorage.setItem(USER_KEY, JSON.stringify(updated));
  const users = getAllUsers().map((u) => (u.id === updated.id ? updated : u));
  localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
  return updated;
}

export function isProUser(): boolean {
  const u = getCurrentUser();
  return u?.tier === 'pro';
}

export function signOutUser(): void {
  if (!isClient) return;
  localStorage.removeItem(USER_KEY);
}

// ==========================================
// SAVED USER ARMIES (My Armies)
// ==========================================

export function getSavedArmies(gameSystem?: GameSystem, userId?: string): SavedArmy[] {
  if (!isClient) return [];
  try {
    const raw = localStorage.getItem(SAVED_ARMIES_KEY);
    const list: SavedArmy[] = raw ? JSON.parse(raw) : [];
    return list.filter((a) => {
      if (gameSystem && a.gameSystem !== gameSystem) return false;
      if (userId && a.userId !== userId && a.userId !== 'guest') return false;
      return true;
    });
  } catch {
    return [];
  }
}

export function saveUserArmy(army: SavedArmy): SavedArmy {
  if (!isClient) return army;
  const raw = localStorage.getItem(SAVED_ARMIES_KEY);
  const list: SavedArmy[] = raw ? JSON.parse(raw) : [];
  const idx = list.findIndex((a) => a.id === army.id);
  const updated: SavedArmy = {
    ...army,
    updatedAt: new Date().toISOString(),
  };
  if (idx !== -1) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  localStorage.setItem(SAVED_ARMIES_KEY, JSON.stringify(list));
  fetch('/api/armies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ army: updated }),
  }).catch(() => {});
  return updated;
}

export function deleteUserArmy(armyId: string): void {
  if (!isClient) return;
  const raw = localStorage.getItem(SAVED_ARMIES_KEY);
  const list: SavedArmy[] = raw ? JSON.parse(raw) : [];
  const filtered = list.filter((a) => a.id !== armyId);
  localStorage.setItem(SAVED_ARMIES_KEY, JSON.stringify(filtered));
  fetch(`/api/armies?id=${encodeURIComponent(armyId)}`, {
    method: 'DELETE',
    credentials: 'include',
  }).catch(() => {});
}

export async function hydrateArmiesFromCloud(): Promise<SavedArmy[]> {
  if (!isClient) return [];
  try {
    const res = await fetch('/api/armies', { credentials: 'include' });
    if (!res.ok) return getSavedArmies();
    const data = await res.json();
    if (Array.isArray(data.armies)) {
      const localRaw = localStorage.getItem(SAVED_ARMIES_KEY);
      const localList: SavedArmy[] = localRaw ? JSON.parse(localRaw) : [];
      const byId = new Map<string, SavedArmy>();
      for (const a of localList) byId.set(a.id, a);
      for (const c of data.armies as SavedArmy[]) byId.set(c.id, c);
      const merged = Array.from(byId.values());
      localStorage.setItem(SAVED_ARMIES_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      return merged;
    }
  } catch {
    // fallback to local cache
  }
  return getSavedArmies();
}

// ==========================================
// COMMUNITY MESSAGE BOARD (Forum)
// ==========================================

const SEED_FORUM_POSTS: ForumPost[] = [
  {
    id: 'post_sc_1',
    title: 'Feedback on my 1,000M Terran Goliath + Firebat + Raynor list?',
    content:
      'Running Jim Raynor, 1x Marine Squad (Combat Shields), 1x Firebat Squad (Infernal Pre-Igniters), 1x Goliath (Charon Boosters), and 1x Medic for Lost Temple. Struggling a bit against Protoss Immortals holding the high ground—should I swap the Firebats for Marauders with Concussive Shells?',
    category: 'army_feedback',
    gameSystem: 'starcraft_tmg',
    authorId: 'seed_1',
    authorName: 'Jim Raynor',
    authorLocation: 'Melbourne, Victoria',
    attachedArmySummary: 'Terran 1,000 M — Raynor, Marines, Firebats, Goliath, Medic (10 Supply)',
    likes: 7,
    replies: [
      {
        id: 'rep_1',
        authorId: 'seed_2',
        authorName: 'Sarah Kerrigan',
        authorLocation: 'Melbourne, Victoria',
        content:
          'Against Protoss Immortals, Marauders are huge because Punisher Grenades trigger bonus damage vs [Armoured]. Keep the Goliath for flexible mid-board pressure!',
        createdAt: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
  },
  {
    id: 'post_sc_2',
    title: 'Melbourne Victoria — StarCraft: TMG 1,000M Monthly Open (Lost Temple)',
    content:
      'Looking to gauge numbers for a 3-round Swiss StarCraft: TMG tournament in Melbourne CBD next month! Standard 1,000 Mineral lists, Lost Temple ramps on every table. Reply below if you are keen or register in the Tournaments tab.',
    category: 'tournaments_lfg',
    gameSystem: 'starcraft_tmg',
    authorId: 'seed_3',
    authorName: 'Executor Artanis',
    authorLocation: 'Melbourne, Victoria',
    likes: 12,
    replies: [],
    createdAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
  },
  {
    id: 'post_sc_3',
    title: 'Rules Q: Does Surge bypass Protoss Plasma Shields or only Armour Rolls?',
    content:
      'Quick rules check for new players: when a Marauder triggers Surge vs an Armoured Stalker, the Surge hits skip the Armour Pool block roll—do those hits still get absorbed by the Stalker\'s Plasma Shields before touching HP?',
    category: 'rules_qa',
    gameSystem: 'starcraft_tmg',
    authorId: 'seed_4',
    authorName: 'Marcus Bell',
    authorLocation: 'Sydney, NSW',
    likes: 5,
    replies: [
      {
        id: 'rep_2',
        authorId: 'seed_3',
        authorName: 'Executor Artanis',
        authorLocation: 'Melbourne, Victoria',
        content:
          'Yes! Surge skips the Armour Save dice roll (so the defender cannot block those hits), sending them straight to the Damage Pool. Once damage is applied, Protoss Shields always absorb damage before Health.',
        createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
  },
];

export function getForumPosts(): ForumPost[] {
  if (!isClient) return SEED_FORUM_POSTS;
  try {
    const raw = localStorage.getItem(FORUM_POSTS_KEY);
    if (!raw) {
      localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(SEED_FORUM_POSTS));
      return SEED_FORUM_POSTS;
    }
    return JSON.parse(raw);
  } catch {
    return SEED_FORUM_POSTS;
  }
}

function syncForumPostToCloud(post: ForumPost | undefined): void {
  if (!isClient || !post) return;
  fetch('/api/community', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ thread: post }),
  }).catch(() => {});
}

export async function hydrateCommunityFromCloud(): Promise<ForumPost[]> {
  if (!isClient) return SEED_FORUM_POSTS;
  try {
    const res = await fetch('/api/community', { credentials: 'include' });
    if (!res.ok) return getForumPosts();
    const data = await res.json();
    if (Array.isArray(data.threads) && data.threads.length > 0) {
      const byId = new Map<string, ForumPost>();
      for (const s of SEED_FORUM_POSTS) byId.set(s.id, s);
      for (const c of data.threads as ForumPost[]) byId.set(c.id, c);
      const merged = Array.from(byId.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      return merged;
    }
  } catch {
    // fallback to local
  }
  return getForumPosts();
}

export function createForumPost(post: ForumPost): ForumPost[] {
  const existing = getForumPosts();
  const updated = [post, ...existing];
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    syncForumPostToCloud(post);
  }
  return updated;
}

export function addForumReply(postId: string, reply: ForumReply): ForumPost[] {
  const updated = getForumPosts().map((p) =>
    p.id === postId ? { ...p, replies: [...p.replies, reply] } : p
  );
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    syncForumPostToCloud(updated.find((p) => p.id === postId));
  }
  return updated;
}

export function likeForumPost(postId: string): ForumPost[] {
  const updated = getForumPosts().map((p) =>
    p.id === postId ? { ...p, likes: p.likes + 1 } : p
  );
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    syncForumPostToCloud(updated.find((p) => p.id === postId));
  }
  return updated;
}

export function deleteForumPost(postId: string): ForumPost[] {
  const updated = getForumPosts().filter((p) => p.id !== postId);
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    fetch(`/api/community?id=${encodeURIComponent(postId)}`, {
      method: 'DELETE',
      credentials: 'include',
    }).catch(() => {});
  }
  return updated;
}

export function togglePinForumPost(postId: string): ForumPost[] {
  const updated = getForumPosts().map((p) =>
    p.id === postId ? { ...p, isPinned: !p.isPinned } : p
  );
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    syncForumPostToCloud(updated.find((p) => p.id === postId));
  }
  return updated;
}

export function toggleLockForumPost(postId: string): ForumPost[] {
  const updated = getForumPosts().map((p) =>
    p.id === postId ? { ...p, isLocked: !p.isLocked } : p
  );
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    syncForumPostToCloud(updated.find((p) => p.id === postId));
  }
  return updated;
}

export function deleteForumReply(postId: string, replyId: string): ForumPost[] {
  const updated = getForumPosts().map((p) =>
    p.id === postId
      ? { ...p, replies: p.replies.filter((r) => r.id !== replyId) }
      : p
  );
  if (isClient) {
    localStorage.setItem(FORUM_POSTS_KEY, JSON.stringify(updated));
    syncForumPostToCloud(updated.find((p) => p.id === postId));
  }
  return updated;
}

// ==========================================
// SITE ADMIN FEATURE FLAGS & ROLES (RBAC)
// ==========================================

const SITE_SETTINGS_KEY = 'tabletop_command_site_settings';

export const DEFAULT_SITE_SETTINGS: SiteFeatureFlags = {
  enableTournaments: true,
  enableCommunity: true,
  enableClubs: true,
  enableRules: true,
  enableQuickLog: true,
  enableW40k: true,
  enableNecromunda: true,
};

export function getSiteSettings(): SiteFeatureFlags {
  if (!isClient) return DEFAULT_SITE_SETTINGS;
  try {
    const raw = localStorage.getItem(SITE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SITE_SETTINGS;
    return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function saveSiteSettings(partial: Partial<SiteFeatureFlags>): SiteFeatureFlags {
  const updated: SiteFeatureFlags = { ...getSiteSettings(), ...partial };
  if (isClient) {
    localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('tabletop-settings-changed'));
    fetch('/api/site-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ settings: updated }),
    }).catch(() => {});
  }
  return updated;
}

export async function hydrateSiteSettingsFromCloud(): Promise<SiteFeatureFlags> {
  if (!isClient) return DEFAULT_SITE_SETTINGS;
  try {
    const res = await fetch('/api/site-settings');
    if (!res.ok) return getSiteSettings();
    const data = await res.json();
    if (data?.settings) {
      const merged: SiteFeatureFlags = { ...DEFAULT_SITE_SETTINGS, ...data.settings };
      localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(merged));
      window.dispatchEvent(new Event('tabletop-settings-changed'));
      return merged;
    }
  } catch {
    // fallback to local cache
  }
  return getSiteSettings();
}

export function getEffectiveUserRole(user?: UserAccount | null): SiteRole {
  const active = user !== undefined ? user : getCurrentUser();
  if (!active) return 'non_member';
  return active.role || 'member';
}

export function isAdminUser(user?: UserAccount | null): boolean {
  return getEffectiveUserRole(user) === 'admin';
}

export function canModerateCommunity(user?: UserAccount | null): boolean {
  const role = getEffectiveUserRole(user);
  return role === 'admin' || role === 'moderator';
}
