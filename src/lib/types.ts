// Tabletop Command - Core TypeScript Types

export type GameSystem = 'w40k_11e' | 'starcraft_tmg' | 'necromunda';
export type VisualMode = 'immersive' | 'simple';
export type DepthMode = 'guided' | 'scorekeeper' | 'quick_log';
export type MatchStatus = 'lobby' | 'in_progress' | 'completed' | 'abandoned';
export type PlayerIndex = 1 | 2;

// ==========================================
// WARHAMMER 40,000 (11th EDITION) TYPES
// ==========================================

export type W40kPhase = 'command' | 'movement' | 'shooting' | 'charge' | 'fight';
export type W40kFightStep = 'fights_first' | 'remaining_combats';

export interface W40kWeapon {
  id: string;
  name: string;
  range: string;
  attacks: string;
  bsWs: string;
  strength: number;
  ap: number;
  damage: string;
  keywords: string[]; // e.g. ["HAZARDOUS", "INDIRECT FIRE", "PSYCHIC", "SUSTAINED HITS 1"]
}

export interface W40kUnit {
  id: string;
  datasheetId?: string;
  name: string;
  faction?: string;
  role: 'Character' | 'Battleline' | 'Infantry' | 'Mounted' | 'Monster' | 'Vehicle' | 'Dedicated Transport' | 'Fortification';
  modelCount: number;
  initialModelCount: number;
  movement?: string; // e.g. '6"'
  woundsPerModel: number;
  currentWoundsOnActiveModel: number;
  toughness: number;
  save: string;
  invulnerableSave?: string;
  fnp?: string; // e.g. '5+'
  leadership?: number; // e.g. 6 (means 6+)
  oc?: number; // Objective Control per model
  points: number;
  detachmentPoints?: number;
  isEpicHero?: boolean;
  isWarlord?: boolean;
  abilities?: string[];
  keywords: string[];
  weapons: W40kWeapon[];
  isBattleShocked: boolean;
  hasFightsFirst: boolean;
  hasCharged: boolean;
  hasActedInPhase: boolean;
  inReserves: boolean;
  hasDeepStrike: boolean;
  advancedThisTurn: boolean;
  fellBackThisTurn: boolean;
  remainedStationary: boolean;
}

export interface W40kMapConfig {
  gameSize: 'combat_patrol' | 'incursion' | 'strike_force' | 'onslaught' | 'custom';
  pointsCap: number;
  maxRounds: number;
  boardSize: string; // e.g. '44" × 60"'
  deploymentMap: 'Crucible of Battle' | 'Dawn of War' | 'Hammer and Anvil' | 'Search and Destroy' | 'Tipping Point';
  primaryMission: string;
  missionRule: string;
  terrainPreset: string;
}

export interface W40kActiveEffect {
  id: string;
  name: string; // e.g. "Oath of Moment", "Armour of Contempt", "Waaagh!"
  ownerPlayer: PlayerIndex;
  targetDescription: string;
  effectText: string;
  expiresAt: 'end_of_phase' | 'end_of_turn' | 'end_of_round';
  createdRound: number;
}

export interface W40kSecondaryMission {
  id: string;
  title: string;
  description: string;
  category: 'Purge the Enemy' | 'No Mercy, No Respite' | 'Warpcraft' | 'Shadow Operations' | 'Tactical';
  vpAvailable: number;
  currentVp: number;
  isCompleted: boolean;
  isDiscarded: boolean;
}

export interface W40kGameState {
  phase: W40kPhase;
  activePlayer: PlayerIndex;
  attackerPlayer?: PlayerIndex;
  fightStep: W40kFightStep;
  pointsCap?: number;
  maxRounds?: number;
  mapConfig?: W40kMapConfig;
  p1Detachment?: string;
  p2Detachment?: string;
  p1Cp: number;
  p2Cp: number;
  p1Units: W40kUnit[];
  p2Units: W40kUnit[];
  p1PrimaryVp: number;
  p2PrimaryVp: number;
  p1SecondaryVp: number;
  p2SecondaryVp: number;
  p1PaintBonus: boolean;
  p2PaintBonus: boolean;
  p1Secondaries: W40kSecondaryMission[];
  p2Secondaries: W40kSecondaryMission[];
  p1SecondaryDeck: W40kSecondaryMission[];
  p2SecondaryDeck: W40kSecondaryMission[];
  activeEffects?: W40kActiveEffect[];
  activeCombatUnitId?: string;
  battleRound: number;
  turnCompletedInRound: number; // 0 or 1
  setupCompleted?: boolean;
  setupStep?: number;
  matchCompleted?: boolean;
  roundScoreProposal?: {
    round: number;
    proposedBy: PlayerIndex;
    proposedByName: string;
    p1PrimaryDelta: number;
    p2PrimaryDelta: number;
    p1SecondaryDelta: number;
    p2SecondaryDelta: number;
  } | null;
}

// ==========================================
// STARCRAFT: TABLETOP MINIATURES GAME (TMG)
// ==========================================

export type StarCraftFaction = 'Protoss' | 'Terran' | 'Zerg';
export type CombatTag = 'Light' | 'Armoured' | 'Biological' | 'Mechanical' | 'Psionic' | 'Massive';

export interface StarCraftSurge {
  name: string;
  trigger: string;
  effect: string;
  cost: string; // e.g. "Free", "1 Mineral", "1 Gas"
}

export interface StarCraftAbility {
  name: string;
  timing: 'Action' | 'Reaction' | 'Passive';
  description: string;
}

export interface UnitUpgrade {
  id: string;
  name: string;
  mineralCost: number;
  vespeneCost?: number;
  effect: string;
}

export interface StarCraftUnit {
  id: string;
  name: string;
  faction: StarCraftFaction;
  mineralCost: number;
  vespeneCost: number;
  supplyCost: number;
  currentSupply: number;
  modelCount: number;
  initialModelCount: number;
  healthPerModel: number;
  currentHealthOnActiveModel: number;
  shieldsPerModel?: number;
  currentShieldsOnActiveModel?: number;
  tags: CombatTag[];
  range: number;
  damage: number;
  speed: number;
  isActivatedThisRound: boolean;
  inReserves: boolean;
  surge?: StarCraftSurge;
  abilities: StarCraftAbility[];
  upgrades?: UnitUpgrade[];
}

export interface TacticalCard {
  id: string;
  name: string;
  faction: StarCraftFaction;
  vespeneCost: number;
  timing: 'Action' | 'Reaction' | 'Harvest Phase' | 'Combat Step';
  effect: string;
  flavorText?: string;
  isRevealed: boolean;
}

export interface ObjectiveMarker {
  id: string;
  name: string;
  label: string;
  x: number; // 0-100 representation
  y: number; // 0-100 representation
  controlledBy: 0 | 1 | 2; // 0 = Contested/Neutral
  p1SupplyWithin3: number;
  p2SupplyWithin3: number;
  vpValue: number;
}

export type BoardEffectKind = 'hazard' | 'zone' | 'barrier' | 'buff_debuff' | 'summon';

export interface ActiveBoardEffect {
  id: string;
  name: string;
  sourceUnitName: string;
  ownerPlayer: PlayerIndex;
  kind: BoardEffectKind;
  templateDesc: string;
  tabletopRule: string;
  triggerDamage?: number;
  bonusVsTag?: { tag: CombatTag; bonusDamage: number };
  placedOnRound: number;
  durationRounds: number; // 1 = expires at End of This Round, 2+ = multi-round, -1 = Permanent until destroyed
  roundsRemaining: number;
  targetUnitName?: string;
}

export type GuidedWorkflowStep =
  | 'army_setup'
  | 'mission_brief'
  | 'initiative_roll'
  | 'deployment'
  | 'select_unit'
  | 'action_1'
  | 'action_2'
  | 'casualty_resolution'
  | 'pass_or_continue'
  | 'round_scoring';

export interface StarCraftMapConfig {
  gameSize: 'skirmish' | 'standard' | 'large' | 'epic' | 'custom';
  mineralCap: number;
  maxRounds: number;
  mapName: string;
  playmatSize: string;
  missionCard: string;
  deploymentCard: string;
  terrainRules: string;
  diceMode?: 'physical' | 'digital';
}

export interface StarCraftGameState {
  activeRound: number;
  maxRounds?: number;
  mineralCap: number;
  mapConfig?: StarCraftMapConfig;
  p1Minerals: number;
  p2Minerals: number;
  p1Vespene: number;
  p2Vespene: number;
  p1Units: StarCraftUnit[];
  p2Units: StarCraftUnit[];
  firstPlayerToken: PlayerIndex;
  activeActivationPlayer: PlayerIndex;
  passedPlayers: PlayerIndex[]; // if a player passes
  p1Hand: TacticalCard[];
  p2Hand: TacticalCard[];
  playedCardsLog: Array<{ card: TacticalCard; player: PlayerIndex; round: number }>;
  objectives: ObjectiveMarker[];
  p1Vp: number;
  p2Vp: number;
  p1MatchPoints: number;
  p2MatchPoints: number;
  // Guided Walkthrough State
  setupCompleted: boolean;
  setupStep?: number;
  currentGuidedStep: GuidedWorkflowStep;
  activeUnitId?: string;
  actionsTakenCount: number; // 0, 1, or 2
  p1RollOffResult?: number;
  p2RollOffResult?: number;
  matchCompleted?: boolean;
  surgeUsedThisActivation?: boolean;
  // Persistent board tokens, AoE hazards, barriers & multi-turn effects
  activeBoardEffects?: ActiveBoardEffect[];
  // 2-Device PvP Dual-Confirm End-of-Round VP Proposal
  roundScoreProposal?: {
    round: number;
    proposedBy: PlayerIndex;
    proposedByName: string;
    p1VpDelta: number;
    p2VpDelta: number;
    bonusP1Vp: number;
    bonusP2Vp: number;
  } | null;
}

// ==========================================
// SHARED MATCH & ROOM STATE
// ==========================================

export interface MatchLogEntry {
  id: string;
  timestamp: string;
  round: number;
  player: PlayerIndex;
  title: string;
  description: string;
  category: 'phase' | 'score' | 'wound' | 'card' | 'referee' | 'timer' | 'setup';
}

export interface MatchPhoto {
  id: string;
  dataUrl: string;
  caption: string;
  round: number;
  timestamp: string;
  uploadedBy?: string;
}

export interface PendingMatchAction {
  id: string;
  type: 'end_match' | 'cancel_match' | 'restart_setup';
  requestedBy: PlayerIndex;
  requestedByName: string;
  summary: string;
  createdAt: string;
}

export interface MatchRoom {
  id: string;
  roomCode: string;
  gameSystem: GameSystem;
  status: MatchStatus;
  p1UserId?: string;
  p2UserId?: string;
  tournamentId?: string;
  tournamentName?: string;
  tournamentTableNumber?: number;
  pendingAction?: PendingMatchAction | null;
  syncVersion?: number;
  depthModeP1: DepthMode;
  depthModeP2: DepthMode;
  p1Name: string;
  p2Name: string;
  p1Faction: string;
  p2Faction: string;
  p1PortraitUrl?: string;
  p2PortraitUrl?: string;
  // Persistent Elapsed Game Timer
  elapsedSeconds: number;
  timerRunning: boolean;
  timerActive?: boolean;
  isPaused?: boolean;
  splashDismissed?: boolean;
  photos?: MatchPhoto[];
  // Legacy / optional chess clock
  p1TimerSeconds: number;
  p2TimerSeconds: number;
  chessClockActive?: boolean;
  currentTurnTimerActivePlayer: PlayerIndex;
  roundNumber: number;
  maxRounds: number;
  w40kState?: W40kGameState;
  starcraftState?: StarCraftGameState;
  necromundaState?: NecromundaGameState;
  logs: MatchLogEntry[];
  sharedRefereeChat: RefereeChatMessage[];
  verified: boolean;
  winnerPlayerIndex?: PlayerIndex | 0; // 0 = draw
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// REFEREE & RAG TYPES
// ==========================================

export interface RuleChunk {
  id: string;
  gameSystem: GameSystem;
  sourceDocument: string;
  sectionTitle: string;
  pageNumber?: number;
  content: string;
  keywords: string[];
}

export interface RefereeChatMessage {
  id: string;
  sender: 'player1' | 'player2' | 'referee' | 'system';
  senderName: string;
  message: string;
  timestamp: string;
  citation?: {
    sourceDocument: string;
    sectionTitle: string;
    pageNumber?: number;
    exactSnippet?: string;
  };
  tacticalAdvice?: string;
}

export interface RefereeRequest {
  gameSystem: GameSystem;
  roomCode?: string;
  question: string;
  activeContext?: {
    round: number;
    activePlayerName: string;
    phaseOrStep: string;
    selectedUnitName?: string;
    targetUnitName?: string;
    terrainNotes?: string;
  };
  byokApiKey?: string;
}

// ==========================================
// TOURNAMENT & COMMUNITY TYPES
// ==========================================

export interface TournamentParticipant {
  id: string;
  name: string; // Public Username / Display Name shown to all players
  realName?: string; // Private real name — visible ONLY to Tournament Organizers (TOs) & Site Admins
  faction: string;
  avatarUrl?: string;
  rosterSummary: string;
  rosterPointsOrMinerals: number;
  rosterLocked: boolean;
  wins: number;
  losses: number;
  draws: number;
  totalVp: number;
  matchPoints: number;
  tournamentPoints: number;
  opponentsWinRate: number;
  isDropped: boolean;
}

export interface TournamentPairing {
  id: string;
  round: number;
  tableNumber: number;
  player1: TournamentParticipant;
  player2?: TournamentParticipant;
  isBye: boolean;
  status: 'paired' | 'playing' | 'submitted' | 'confirmed';
  p1Vp?: number;
  p2Vp?: number;
  winnerId?: string;
  matchRoomCode?: string;
}

export interface Tournament {
  id: string;
  name: string;
  gameSystem: GameSystem;
  pointsCap: number;
  roundsCount: number;
  currentRound: number;
  status: 'registration' | 'in_progress' | 'completed';
  organizerName: string;
  location?: string; // e.g. "Melbourne, Victoria"
  region?: string;   // e.g. "Victoria"
  venue?: string;
  date?: string;
  participants: TournamentParticipant[];
  pairings: TournamentPairing[];
  createdAt: string;
}

export interface ClubMember {
  id: string;
  name: string;
  avatarUrl?: string;
  role: 'owner' | 'officer' | 'member';
  w40kRating: number;
  starcraftRating: number;
  necromundaRating?: number;
  w40kStats: { played: number; wins: number; winRate: number };
  starcraftStats: { played: number; wins: number; winRate: number };
  necromundaStats?: { played: number; wins: number; winRate: number };
}

export interface Club {
  id: string;
  name: string;
  slug: string;
  description: string;
  inviteCode: string;
  members: ClubMember[];
  matchHistoryCount: number;
  createdAt: string;
}

// ==========================================
// USER ACCOUNTS, TIERS & SAVED ARMIES
// ==========================================

export type SubscriptionTier = 'free' | 'pro';
export type OrganizerAccessStatus = 'none' | 'pending' | 'approved';
export type AuthProvider = 'direct' | 'google' | 'apple';
export type SiteRole = 'admin' | 'moderator' | 'member' | 'non_member';

export interface SiteFeatureFlags {
  enableTournaments: boolean;
  enableCommunity: boolean;
  enableClubs: boolean;
  enableRules: boolean;
  enableQuickLog: boolean;
  enableW40k: boolean;
  enableNecromunda?: boolean;
}

export interface OrganizerApplication {
  clubName: string;
  location: string;
  expectedPlayers: number;
  reason: string;
  appliedAt: string;
}

export interface PreferredPortraits {
  Terran: string;
  Zerg: string;
  Protoss: string;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  realName?: string; // Private real name (only visible to Tournament Organizers & Admins)
  usernameSet?: boolean;
  email?: string;
  authProvider: AuthProvider;
  tier: SubscriptionTier;
  role?: SiteRole; // 'admin' | 'moderator' | 'member'
  preferredGameSystem?: GameSystem; // Last-selected game workspace persisted in Cloudflare D1
  visualMode?: VisualMode; // 'immersive' (default) | 'simple'
  location: string; // e.g. "Melbourne, Victoria"
  avatarUrl?: string; // Primary leaderboard / profile avatar
  preferredPortraits?: PreferredPortraits; // Preferred VS portrait per StarCraft race
  organizerStatus: OrganizerAccessStatus;
  organizerApplication?: OrganizerApplication;
  createdAt: string;
}

export interface SavedArmy {
  id: string;
  userId: string;
  name: string;
  gameSystem: GameSystem;
  faction: string;
  detachment?: string;
  cap: number; // Minerals (SC:TMG), Points (40k), or Credits (Necromunda)
  scUnits?: StarCraftUnit[];
  w40kUnits?: W40kUnit[];
  necromundaFighters?: NecromundaFighter[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// NECROMUNDA (UNDERHIVE / ASH WASTES) TYPES
// ==========================================

export type NecromundaPhase = 'priority' | 'action' | 'end';
export type NecromundaFighterStatus =
  | 'standing'
  | 'pinned'
  | 'seriously_injured'
  | 'out_of_action'
  | 'broken';
export type NecromundaFighterRole =
  | 'Leader'
  | 'Champion'
  | 'Specialist'
  | 'Ganger'
  | 'Juve'
  | 'Prospect'
  | 'Brute';

export interface NecromundaWeapon {
  id: string;
  name: string;
  shortRange: string; // e.g. '8"' or 'E' (Engaged / Melee)
  longRange: string;  // e.g. '24"' or '-'
  shortAcc: string;   // e.g. '+1' or '-'
  longAcc: string;    // e.g. '-1' or '-'
  strength: number;
  ap: number;         // e.g. 0, -1, -2
  damage: number;
  ammo: string;       // e.g. '4+', '5+', '6+', 'Auto', '-'
  traits: string[];   // e.g. ['Rapid Fire (1)', 'Blaze', 'Toxin', 'Template', 'Knockback', 'Scarce']
  isMelee: boolean;
  isOutOfAmmo?: boolean;
}

export interface NecromundaFighter {
  id: string;
  archetypeId?: string;
  name: string;
  gang: string;
  role: NecromundaFighterRole;
  credits: number;
  movement: number;      // e.g. 5 (means 5")
  ws: string;            // e.g. '3+'
  bs: string;            // e.g. '4+'
  strength: number;
  toughness: number;
  wounds: number;
  currentWounds: number;
  initiative: string;    // e.g. '3+'
  attacks: number;
  leadership: string;    // e.g. '6+'
  cool: string;          // e.g. '7+'
  willpower: string;     // e.g. '7+'
  intelligence: string;  // e.g. '7+'
  armourSave: string;    // e.g. '5+', '6+', '-'
  fleshWounds: number;   // Each Flesh Wound reduces Toughness by 1; T=0 -> Out of Action!
  status: NecromundaFighterStatus;
  isReady: boolean;
  actionsRemaining: number; // 2 Actions per activation (Basic / Simple / Double)
  isEngaged: boolean;
  isBlazing?: boolean;
  isWebbed?: boolean;
  groupActivation: number; // Leader usually 2, Champion usually 1, others 0
  skills: string[];
  wargear: string[];
  weapons: NecromundaWeapon[];
}

export interface NecromundaTacticsCard {
  id: string;
  title: string;
  timing: string;
  effect: string;
  isPlayed: boolean;
}

export interface NecromundaMapConfig {
  environment: 'zone_mortalis' | 'sector_mechanicus' | 'ash_wastes';
  creditsCap: number;
  maxRounds: number;
  boardSize: string; // e.g. '36" × 36" (9 Tiles)' or '48" × 48"'
  scenario: 'Stand-Off' | 'Tunnel Skirmish' | 'Border Dispute' | 'Loot Caskets' | 'Ambush';
  lighting: 'Standard' | 'Pitch Black (Visibility 12")';
}

export interface NecromundaGameState {
  phase: NecromundaPhase;
  round: number;
  maxRounds: number;
  priorityPlayer: PlayerIndex;
  activePlayer: PlayerIndex;
  creditsCap: number;
  mapConfig?: NecromundaMapConfig;
  setupCompleted: boolean;
  matchCompleted: boolean;
  p1GangName: string;
  p2GangName: string;
  p1Fighters: NecromundaFighter[];
  p2Fighters: NecromundaFighter[];
  p1StartingCrew: number;
  p2StartingCrew: number;
  p1Bottled: boolean;
  p2Bottled: boolean;
  p1Vp: number;
  p2Vp: number;
  p1Tactics: NecromundaTacticsCard[];
  p2Tactics: NecromundaTacticsCard[];
  activeFighterId?: string | null;
  groupActivationsLeft?: number;
  lastActionLog?: string;
}

// ==========================================
// COMMUNITY MESSAGE BOARD
// ==========================================

export type ForumCategory = 'general' | 'army_feedback' | 'rules_qa' | 'tournaments_lfg';

export interface ForumReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole?: SiteRole;
  authorLocation?: string;
  content: string;
  createdAt: string;
}

export interface ForumPost {
  id: string;
  title: string;
  content: string;
  category: ForumCategory;
  gameSystem: GameSystem | 'both';
  authorId: string;
  authorName: string;
  authorRole?: SiteRole;
  authorLocation: string;
  attachedArmySummary?: string;
  likes: number;
  isPinned?: boolean;
  isLocked?: boolean;
  replies: ForumReply[];
  createdAt: string;
}
