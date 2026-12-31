// Tabletop Command - Expandable Warhammer 40,000 Faction, Detachment & Datasheet Registry
// Designed for easy expansion: add new factions, codex detachments, or Munitorum points updates
// directly into W40K_FACTIONS or import a JSON expansion pack via registerCustomW40kPack().

import { W40kUnit, W40kWeapon } from './types';

export const W40K_CATALOG_VERSION = '2026.1-Beta';

export interface W40kDetachmentDef {
  id: string;
  name: string;
  ruleName: string;
  ruleSummary: string;
  keyStratagems: Array<{ name: string; cp: number; timing: string; effect: string }>;
}

export interface W40kDatasheetTemplate {
  datasheetId: string;
  name: string;
  role: W40kUnit['role'];
  modelCount: number;
  movement: string;
  toughness: number;
  save: string;
  invulnerableSave?: string;
  fnp?: string;
  woundsPerModel: number;
  leadership: number;
  oc: number;
  points: number;
  isEpicHero?: boolean;
  hasDeepStrike?: boolean;
  hasFightsFirst?: boolean;
  abilities: string[];
  keywords: string[];
  weapons: Omit<W40kWeapon, 'id'>[];
}

export interface W40kFactionDefinition {
  id: string;
  name: string;
  superFaction: 'Imperium' | 'Chaos' | 'Xenos';
  accentColor: string;
  armyRuleName: string;
  armyRuleSummary: string;
  detachments: W40kDetachmentDef[];
  datasheets: W40kDatasheetTemplate[];
}

export const W40K_GAME_SIZES = [
  { id: 'combat_patrol', label: 'Combat Patrol', pointsCap: 500, maxRounds: 5, boardSize: '44" × 30"', desc: 'Introductory skirmish format' },
  { id: 'incursion', label: 'Incursion', pointsCap: 1000, maxRounds: 5, boardSize: '44" × 60"', desc: 'Fast 1,000 pt matched play' },
  { id: 'strike_force', label: 'Strike Force', pointsCap: 2000, maxRounds: 5, boardSize: '44" × 60"', desc: 'Standard tournament format' },
  { id: 'onslaught', label: 'Onslaught', pointsCap: 3000, maxRounds: 5, boardSize: '44" × 90"', desc: 'Massive heavy-armor battle' },
] as const;

export const W40K_PRIMARY_MISSIONS = [
  'Take and Hold (5 VP per objective controlled in Command Phase, max 15/round)',
  'Linchpin (3 VP home + 5 VP each No Man’s Land objective if home held)',
  'Purge the Foe (4 VP kill ≥1 unit, 4 VP kill more, 4 VP hold ≥1, 4 VP hold more)',
  'Supply Drop (Center objective scales to 8 VP in Rd 4 and 15 VP in Rd 5)',
  'Scorched Earth (5 VP per objective held; option to burn enemy/NML objectives)',
];

export const W40K_MISSION_RULES = [
  'Chilling Rain (Standard matched play — no extra mission twist)',
  'Hidden Supplies (Extra 6th objective marker in No Man’s Land)',
  'Raise Banners (Stickied objectives grant +1 VP at end of turn)',
  'Swift Action (Units may perform Actions after Advancing)',
  'Prepared Positions (Go to Ground Stratagem costs 0 CP once per turn)',
];

export const W40K_FACTIONS: W40kFactionDefinition[] = [
  {
    id: 'adeptus_astartes',
    name: 'Adeptus Astartes',
    superFaction: 'Imperium',
    accentColor: 'text-sky-400',
    armyRuleName: 'Oath of Moment',
    armyRuleSummary: 'In your Command phase, select 1 enemy unit: re-roll all Hit rolls against it until your next Command phase.',
    detachments: [
      {
        id: 'gladius_task_force',
        name: 'Gladius Task Force',
        ruleName: 'Combat Doctrines',
        ruleSummary: 'Once per battle each: Devastator (Advance & Shoot), Tactical (Fall Back & Shoot/Charge), Assault (Advance & Charge).',
        keyStratagems: [
          { name: 'Armour of Contempt', cp: 1, timing: 'Shooting / Fight', effect: 'Worsen AP of incoming attacks by 1 for the phase.' },
          { name: 'Honour the Chapter', cp: 1, timing: 'Fight Phase', effect: 'Melee weapons gain [LANCE] (and +1 AP in Assault Doctrine).' },
          { name: 'Squad Tactics', cp: 1, timing: 'Opponent Movement', effect: 'Reactive normal move up to D6" when enemy ends within 9".' },
        ],
      },
      {
        id: 'firestorm_assault',
        name: 'Firestorm Assault Force',
        ruleName: 'Close-Range Eradication',
        ruleSummary: 'Ranged weapons gain [ASSAULT] and +1 Strength within 12".',
        keyStratagems: [
          { name: 'Immolation Protocols', cp: 2, timing: 'Shooting Phase', effect: 'Torrent weapons gain [DEVASTATING WOUNDS].' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'sm_captain_terminator',
        name: 'Captain in Terminator Armour',
        role: 'Character',
        modelCount: 1,
        movement: '5"',
        toughness: 5,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 6,
        leadership: 6,
        oc: 1,
        points: 95,
        hasDeepStrike: true,
        abilities: ['Rites of Battle (-1 CP Stratagem once/round)', 'Unstoppable Valour (Re-roll Charge rolls)'],
        keywords: ['INFANTRY', 'CHARACTER', 'TERMINATOR', 'IMPERIUM'],
        weapons: [
          { name: 'Storm Bolter', range: '24"', attacks: '2', bsWs: '2+', strength: 4, ap: 0, damage: '1', keywords: ['RAPID FIRE 2'] },
          { name: 'Relic Weapon', range: 'Melee', attacks: '6', bsWs: '2+', strength: 5, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_marneus_calgar',
        name: 'Marneus Calgar',
        role: 'Character',
        modelCount: 3,
        movement: '6"',
        toughness: 6,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 6,
        leadership: 6,
        oc: 1,
        points: 185,
        isEpicHero: true,
        abilities: ['Master Tactician (+1 CP in your Command phase)', 'Inspiring Leader (Advance/Fall Back & Shoot/Charge)'],
        keywords: ['INFANTRY', 'CHARACTER', 'EPIC HERO', 'GRAVIS', 'IMPERIUM'],
        weapons: [
          { name: 'Gauntlets of Ultramar (Ranged)', range: '18"', attacks: '4', bsWs: '2+', strength: 4, ap: 1, damage: '2', keywords: ['PISTOL', 'TWIN-LINKED'] },
          { name: 'Gauntlets of Ultramar (Melee)', range: 'Melee', attacks: '6', bsWs: '2+', strength: 8, ap: 3, damage: '3', keywords: ['TWIN-LINKED'] },
        ],
      },
      {
        datasheetId: 'sm_intercessors',
        name: 'Intercessor Squad',
        role: 'Battleline',
        modelCount: 5,
        movement: '6"',
        toughness: 4,
        save: '3+',
        woundsPerModel: 2,
        leadership: 6,
        oc: 2,
        points: 80,
        abilities: ['Objective Secured (Sticky Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'GRENADES', 'IMPERIUM'],
        weapons: [
          { name: 'Bolt Rifle', range: '24"', attacks: '2', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: ['ASSAULT', 'HEAVY'] },
          { name: 'Close Combat Weapon', range: 'Melee', attacks: '3', bsWs: '3+', strength: 4, ap: 0, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_assault_intercessors',
        name: 'Assault Intercessor Squad',
        role: 'Battleline',
        modelCount: 5,
        movement: '6"',
        toughness: 4,
        save: '3+',
        woundsPerModel: 2,
        leadership: 6,
        oc: 2,
        points: 75,
        abilities: ['Shock Assault (Re-roll Wound 1s; full re-rolls on Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'GRENADES', 'IMPERIUM'],
        weapons: [
          { name: 'Heavy Bolt Pistol', range: '18"', attacks: '1', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: ['PISTOL'] },
          { name: 'Astartes Chainsword', range: 'Melee', attacks: '4', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_hellblasters',
        name: 'Hellblaster Squad',
        role: 'Infantry',
        modelCount: 5,
        movement: '6"',
        toughness: 4,
        save: '3+',
        woundsPerModel: 2,
        leadership: 6,
        oc: 1,
        points: 115,
        abilities: ['For the Chapter! (Shoot on death on 3+)'],
        keywords: ['INFANTRY', 'GRENADES', 'IMPERIUM'],
        weapons: [
          { name: 'Plasma Incinerator (Supercharge)', range: '24"', attacks: '2', bsWs: '3+', strength: 8, ap: 3, damage: '2', keywords: ['ASSAULT', 'HEAVY', 'HAZARDOUS'] },
          { name: 'Close Combat Weapon', range: 'Melee', attacks: '3', bsWs: '3+', strength: 4, ap: 0, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_terminators',
        name: 'Terminator Squad',
        role: 'Infantry',
        modelCount: 5,
        movement: '5"',
        toughness: 5,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 3,
        leadership: 6,
        oc: 1,
        points: 170,
        hasDeepStrike: true,
        abilities: ['Fury of the First (+1 to Hit vs Oath target)', 'Teleport Homer (0 CP Rapid Ingress)'],
        keywords: ['INFANTRY', 'TERMINATOR', 'IMPERIUM'],
        weapons: [
          { name: 'Storm Bolter', range: '24"', attacks: '2', bsWs: '3+', strength: 4, ap: 0, damage: '1', keywords: ['RAPID FIRE 2'] },
          { name: 'Power Fist', range: 'Melee', attacks: '3', bsWs: '3+', strength: 8, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_bladeguard',
        name: 'Bladeguard Veteran Squad',
        role: 'Infantry',
        modelCount: 3,
        movement: '6"',
        toughness: 4,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 3,
        leadership: 6,
        oc: 1,
        points: 90,
        abilities: ['Shields of the Imperium (Re-roll Hit 1s or Save 1s in Fight phase)'],
        keywords: ['INFANTRY', 'GRENADES', 'IMPERIUM'],
        weapons: [
          { name: 'Heavy Bolt Pistol', range: '18"', attacks: '1', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: ['PISTOL'] },
          { name: 'Master-crafted Power Weapon', range: 'Melee', attacks: '4', bsWs: '3+', strength: 5, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_redemptor',
        name: 'Redemptor Dreadnought',
        role: 'Vehicle',
        modelCount: 1,
        movement: '8"',
        toughness: 10,
        save: '2+',
        woundsPerModel: 12,
        leadership: 6,
        oc: 4,
        points: 210,
        abilities: ['Duty Eternal (-1 Damage from incoming attacks)', 'Deadly Demise D3'],
        keywords: ['VEHICLE', 'WALKER', 'DREADNOUGHT', 'IMPERIUM'],
        weapons: [
          { name: 'Macro Plasma Incinerator (Overcharge)', range: '36"', attacks: 'D6+1', bsWs: '3+', strength: 9, ap: 4, damage: '3', keywords: ['BLAST', 'HAZARDOUS'] },
          { name: 'Redemptor Fist', range: 'Melee', attacks: '5', bsWs: '3+', strength: 12, ap: 2, damage: '3', keywords: [] },
        ],
      },
      {
        datasheetId: 'sm_repulsor_exec',
        name: 'Repulsor Executioner',
        role: 'Vehicle',
        modelCount: 1,
        movement: '10"',
        toughness: 12,
        save: '3+',
        woundsPerModel: 16,
        leadership: 6,
        oc: 5,
        points: 220,
        abilities: ['Executioner (+1 to Hit vs Below Half-strength)', 'Transport (6 Models)', 'Deadly Demise D6'],
        keywords: ['VEHICLE', 'TRANSPORT', 'SMOKE', 'IMPERIUM'],
        weapons: [
          { name: 'Heavy Laser Destroyer', range: '72"', attacks: '2', bsWs: '3+', strength: 16, ap: 4, damage: 'D6+4', keywords: ['HEAVY'] },
          { name: 'Heavy Onslaught Gatling Cannon', range: '24"', attacks: '12', bsWs: '3+', strength: 6, ap: 0, damage: '1', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
      {
        datasheetId: 'sm_impulsor',
        name: 'Impulsor',
        role: 'Dedicated Transport',
        modelCount: 1,
        movement: '12"',
        toughness: 9,
        save: '3+',
        invulnerableSave: '5+',
        woundsPerModel: 11,
        leadership: 6,
        oc: 2,
        points: 80,
        abilities: ['Firing Deck 6', 'Assault Vehicle (Disembark after Advancing)'],
        keywords: ['VEHICLE', 'DEDICATED TRANSPORT', 'TRANSPORT', 'IMPERIUM'],
        weapons: [
          { name: 'Storm Bolters (x2)', range: '24"', attacks: '4', bsWs: '3+', strength: 4, ap: 0, damage: '1', keywords: ['RAPID FIRE 2'] },
        ],
      },
    ],
  },
  {
    id: 'necrons',
    name: 'Necrons',
    superFaction: 'Xenos',
    accentColor: 'text-emerald-400',
    armyRuleName: 'Reanimation Protocols',
    armyRuleSummary: 'At the end of your Command phase, each Necrons unit activates Reanimation Protocols and regains D3 lost wounds / returns destroyed models.',
    detachments: [
      {
        id: 'awakened_dynasty',
        name: 'Awakened Dynasty',
        ruleName: 'Command Protocols',
        ruleSummary: 'While a CHARACTER model is leading a unit, add 1 to Hit rolls for attacks made by models in that unit.',
        keyStratagems: [
          { name: 'Protocol of the Undying Legions', cp: 1, timing: 'Opponent Shooting / Fight', effect: 'Immediately trigger Reanimation Protocols (D3 wounds, or D3+1 if led).' },
          { name: 'Protocol of the Eternal Revenant', cp: 1, timing: 'Any Phase', effect: 'Return a destroyed CHARACTER at half wounds at end of phase.' },
        ],
      },
      {
        id: 'canoptek_court',
        name: 'Canoptek Court',
        ruleName: 'Power Matrix',
        ruleSummary: 'Cryptek & Canoptek units re-roll Hit 1s (or full Hit rolls inside your Power Matrix).',
        keyStratagems: [
          { name: 'Cynosure of Eradication', cp: 2, timing: 'Shooting / Fight', effect: 'Cryptek/Canoptek weapons gain [DEVASTATING WOUNDS].' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'nec_overlord',
        name: 'Overlord',
        role: 'Character',
        modelCount: 1,
        movement: '5"',
        toughness: 5,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 6,
        leadership: 6,
        oc: 1,
        points: 85,
        abilities: ['My Will Be Done (-1 CP Stratagem once/round)', 'Implacable Resilience (-1 Damage)', 'Resurrection Orb (D6 Reanimation once/game)'],
        keywords: ['INFANTRY', 'CHARACTER', 'NOBLE', 'NECRONS'],
        weapons: [
          { name: 'Tachyon Arrow', range: '72"', attacks: '1', bsWs: '2+', strength: 16, ap: 5, damage: 'D6+2', keywords: ['ONE SHOT'] },
          { name: 'Overlord’s Blade', range: 'Melee', attacks: '4', bsWs: '2+', strength: 8, ap: 3, damage: '2', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
      {
        datasheetId: 'nec_imotekh',
        name: 'Imotekh the Stormlord',
        role: 'Character',
        modelCount: 1,
        movement: '5"',
        toughness: 5,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 6,
        leadership: 6,
        oc: 1,
        points: 100,
        isEpicHero: true,
        abilities: ['Grand Strategist (+1 CP every Command phase)', 'Lord of the Storm (Once/game D3 mortal wounds within 12")'],
        keywords: ['INFANTRY', 'CHARACTER', 'EPIC HERO', 'NOBLE', 'NECRONS'],
        weapons: [
          { name: 'Gauntlet of Fire', range: '12"', attacks: 'D6', bsWs: 'N/A', strength: 5, ap: 1, damage: '1', keywords: ['IGNORES COVER', 'TORRENT'] },
          { name: 'Staff of the Destroyer', range: 'Melee', attacks: '4', bsWs: '2+', strength: 6, ap: 3, damage: '2', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
      {
        datasheetId: 'nec_warriors',
        name: 'Necron Warriors',
        role: 'Battleline',
        modelCount: 10,
        movement: '5"',
        toughness: 4,
        save: '4+',
        woundsPerModel: 1,
        leadership: 7,
        oc: 2,
        points: 100,
        abilities: ['Their Number is Legion (Re-roll Reanimation dice)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'NECRONS'],
        weapons: [
          { name: 'Gauss Reaper', range: '12"', attacks: '2', bsWs: '4+', strength: 4, ap: 1, damage: '1', keywords: ['LETHAL HITS'] },
          { name: 'Close Combat Weapon', range: 'Melee', attacks: '1', bsWs: '4+', strength: 4, ap: 0, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'nec_immortals',
        name: 'Immortals',
        role: 'Battleline',
        modelCount: 5,
        movement: '5"',
        toughness: 5,
        save: '3+',
        woundsPerModel: 1,
        leadership: 7,
        oc: 2,
        points: 75,
        abilities: ['Implacable Eradication (Re-roll Wound 1s; full re-rolls vs targets on Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'NECRONS'],
        weapons: [
          { name: 'Tesla Carbine', range: '24"', attacks: '2', bsWs: '3+', strength: 5, ap: 0, damage: '1', keywords: ['ASSAULT', 'SUSTAINED HITS 2'] },
          { name: 'Close Combat Weapon', range: 'Melee', attacks: '2', bsWs: '3+', strength: 4, ap: 0, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'nec_skorpekh',
        name: 'Skorpekh Destroyers',
        role: 'Infantry',
        modelCount: 3,
        movement: '8"',
        toughness: 6,
        save: '3+',
        woundsPerModel: 3,
        leadership: 7,
        oc: 2,
        points: 90,
        abilities: ['Whirling Onslaught (Re-roll Hit 1s; full re-rolls on Charge)', 'Plasmacyte (Once/game [DEVASTATING WOUNDS])'],
        keywords: ['INFANTRY', 'DESTROYER CULT', 'NECRONS'],
        weapons: [
          { name: 'Skorpekh Hyperphase Weapons', range: 'Melee', attacks: '4', bsWs: '3+', strength: 7, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'nec_lychguard',
        name: 'Lychguard',
        role: 'Infantry',
        modelCount: 5,
        movement: '5"',
        toughness: 5,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 2,
        leadership: 7,
        oc: 1,
        points: 85,
        abilities: ['Guardian Protocols (-1 to Wound when led by Noble if S > T)'],
        keywords: ['INFANTRY', 'NECRONS'],
        weapons: [
          { name: 'Hyperphase Sword', range: 'Melee', attacks: '3', bsWs: '3+', strength: 6, ap: 2, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'nec_doomstalker',
        name: 'Canoptek Doomstalker',
        role: 'Vehicle',
        modelCount: 1,
        movement: '8"',
        toughness: 8,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 12,
        leadership: 8,
        oc: 4,
        points: 145,
        abilities: ['Sentinel Construct (Overwatch hits on 5+)', 'Deadly Demise D3'],
        keywords: ['VEHICLE', 'WALKER', 'CANOPTEK', 'NECRONS'],
        weapons: [
          { name: 'Doomsday Blaster', range: '48"', attacks: 'D6+1', bsWs: '4+', strength: 14, ap: 3, damage: '3', keywords: ['BLAST', 'HEAVY'] },
        ],
      },
      {
        datasheetId: 'nec_nightbringer',
        name: "C'tan Shard of the Nightbringer",
        role: 'Monster',
        modelCount: 1,
        movement: '6"',
        toughness: 11,
        save: '4+',
        invulnerableSave: '4+',
        fnp: '5+',
        woundsPerModel: 12,
        leadership: 6,
        oc: 4,
        points: 295,
        isEpicHero: true,
        abilities: ['Necrodermis (Halve incoming Damage)', 'Drain Life (End of Fight phase mortal wounds within 6")'],
        keywords: ['MONSTER', 'CHARACTER', 'EPIC HERO', "C'TAN", 'NECRONS'],
        weapons: [
          { name: 'Gaze of Death', range: '18"', attacks: 'D3', bsWs: '2+', strength: 12, ap: 3, damage: 'D6+3', keywords: ['BLAST'] },
          { name: 'Scythe of the Nightbringer (Strike)', range: 'Melee', attacks: '6', bsWs: '2+', strength: 14, ap: 4, damage: 'D6+2', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
    ],
  },
  {
    id: 'orks',
    name: 'Orks',
    superFaction: 'Xenos',
    accentColor: 'text-lime-400',
    armyRuleName: 'Waaagh!',
    armyRuleSummary: 'Once per battle in your Command phase: Advance & Charge, +1 Strength & +1 Attacks in melee, and 5+ Invulnerable Save army-wide.',
    detachments: [
      {
        id: 'war_horde',
        name: 'War Horde',
        ruleName: 'Get Stuck In',
        ruleSummary: 'All Ork melee weapons gain [SUSTAINED HITS 1].',
        keyStratagems: [
          { name: '‘Ard as Nails', cp: 1, timing: 'Shooting / Fight', effect: '-1 to Wound against incoming attacks.' },
          { name: 'Unbridled Carnage', cp: 1, timing: 'Fight Phase', effect: 'Critical melee hits on unmodified 5+.' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'ork_warboss',
        name: 'Warboss',
        role: 'Character',
        modelCount: 1,
        movement: '6"',
        toughness: 5,
        save: '4+',
        invulnerableSave: '5+',
        woundsPerModel: 6,
        leadership: 6,
        oc: 1,
        points: 65,
        abilities: ['Might is Right (+1 to Hit in melee for unit)', 'Da Biggest and da Best (+4 Attacks during Waaagh!)'],
        keywords: ['INFANTRY', 'CHARACTER', 'GRENADES', 'ORKS'],
        weapons: [
          { name: 'Kombi-weapon', range: '24"', attacks: '1', bsWs: '5+', strength: 4, ap: 0, damage: '1', keywords: ['ANTI-INFANTRY 4+', 'DEVASTATING WOUNDS', 'RAPID FIRE 1'] },
          { name: 'Power Klaw', range: 'Melee', attacks: '4', bsWs: '3+', strength: 10, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'ork_ghazghkull',
        name: 'Ghazghkull Thraka',
        role: 'Character',
        modelCount: 2,
        movement: '5"',
        toughness: 6,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 10,
        leadership: 6,
        oc: 4,
        points: 235,
        isEpicHero: true,
        abilities: ['Prophet of Da Great Waaagh! (+1 Hit & +1 Wound in melee)', 'Makari 2+ Invulnerable Save'],
        keywords: ['INFANTRY', 'CHARACTER', 'EPIC HERO', 'MEGA ARMOUR', 'ORKS'],
        weapons: [
          { name: 'Mork’s Roar', range: '36"', attacks: '12', bsWs: '5+', strength: 5, ap: 0, damage: '1', keywords: ['RAPID FIRE 4'] },
          { name: 'Gork’s Klaw (Strike)', range: 'Melee', attacks: '6', bsWs: '2+', strength: 14, ap: 3, damage: '4', keywords: [] },
        ],
      },
      {
        datasheetId: 'ork_boyz',
        name: 'Boyz',
        role: 'Battleline',
        modelCount: 10,
        movement: '6"',
        toughness: 5,
        save: '5+',
        woundsPerModel: 1,
        leadership: 7,
        oc: 2,
        points: 85,
        abilities: ['Get Da Good Bitz (Sticky Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'MOB', 'GRENADES', 'ORKS'],
        weapons: [
          { name: 'Slugga', range: '12"', attacks: '1', bsWs: '5+', strength: 4, ap: 0, damage: '1', keywords: ['PISTOL'] },
          { name: 'Choppa', range: 'Melee', attacks: '3', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'ork_nobz',
        name: 'Nobz',
        role: 'Infantry',
        modelCount: 5,
        movement: '6"',
        toughness: 5,
        save: '4+',
        woundsPerModel: 2,
        leadership: 7,
        oc: 1,
        points: 105,
        abilities: ['Da Boss’ Ladz (-1 to Wound when led by Warboss if S > T)'],
        keywords: ['INFANTRY', 'GRENADES', 'ORKS'],
        weapons: [
          { name: 'Power Klaw', range: 'Melee', attacks: '3', bsWs: '4+', strength: 9, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'ork_meganobz',
        name: 'Meganobz',
        role: 'Infantry',
        modelCount: 3,
        movement: '5"',
        toughness: 6,
        save: '2+',
        woundsPerModel: 3,
        leadership: 7,
        oc: 1,
        points: 105,
        abilities: ['Krumpin’ Time (5+ Feel No Pain during Waaagh!)'],
        keywords: ['INFANTRY', 'MEGA ARMOUR', 'ORKS'],
        weapons: [
          { name: 'Twin Killsaws', range: 'Melee', attacks: '2', bsWs: '4+', strength: 12, ap: 3, damage: '2', keywords: ['TWIN-LINKED'] },
        ],
      },
      {
        datasheetId: 'ork_deff_dread',
        name: 'Deff Dread',
        role: 'Vehicle',
        modelCount: 1,
        movement: '8"',
        toughness: 9,
        save: '2+',
        woundsPerModel: 8,
        leadership: 7,
        oc: 3,
        points: 130,
        abilities: ['Piston-driven Brutality (Battle-shock test after charging)', 'Deadly Demise 1'],
        keywords: ['VEHICLE', 'WALKER', 'ORKS'],
        weapons: [
          { name: 'Dread Klaw', range: 'Melee', attacks: '5', bsWs: '3+', strength: 12, ap: 2, damage: '3', keywords: ['DEAD CHOPPY'] },
        ],
      },
      {
        datasheetId: 'ork_trukk',
        name: 'Trukk',
        role: 'Dedicated Transport',
        modelCount: 1,
        movement: '12"',
        toughness: 8,
        save: '4+',
        woundsPerModel: 10,
        leadership: 7,
        oc: 2,
        points: 65,
        abilities: ['Firing Deck 12', 'Grot Riggers (Regain 1 wound in Command phase)'],
        keywords: ['VEHICLE', 'DEDICATED TRANSPORT', 'TRANSPORT', 'ORKS'],
        weapons: [
          { name: 'Big Shoota', range: '36"', attacks: '3', bsWs: '5+', strength: 5, ap: 0, damage: '1', keywords: ['RAPID FIRE 2'] },
        ],
      },
    ],
  },
  {
    id: 'tyranids',
    name: 'Tyranids',
    superFaction: 'Xenos',
    accentColor: 'text-purple-400',
    armyRuleName: 'Synapse & Shadow in the Warp',
    armyRuleSummary: 'Units within 6" of SYNAPSE roll 3D6 for Battle-shock & gain +1 Melee Strength. Once/game force Battle-shock on every enemy unit.',
    detachments: [
      {
        id: 'invasion_fleet',
        name: 'Invasion Fleet',
        ruleName: 'Hyper-Adaptations',
        ruleSummary: 'Choose at start of battle: [SUSTAINED HITS 1] vs Infantry, [LETHAL HITS] vs Vehicles/Monsters, or [PRECISION] on Crit Hits vs Characters.',
        keyStratagems: [
          { name: 'Rapid Regeneration', cp: 1, timing: 'Shooting / Fight', effect: 'Gain 6+ Feel No Pain (5+ within Synapse).' },
          { name: 'Endless Swarm', cp: 1, timing: 'Command Phase', effect: 'Return D3+3 models to up to two Endless Multitude units.' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'tyr_hive_tyrant',
        name: 'Hive Tyrant',
        role: 'Character',
        modelCount: 1,
        movement: '8"',
        toughness: 10,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 10,
        leadership: 7,
        oc: 3,
        points: 235,
        abilities: ['Will of the Hive Mind (-1 CP Stratagem within 12")', 'Onslaught Aura ([ASSAULT] & [LETHAL HITS] within 6")'],
        keywords: ['MONSTER', 'CHARACTER', 'PSYKER', 'SYNAPSE', 'TYRANIDS'],
        weapons: [
          { name: 'Heavy Venom Cannon', range: '36"', attacks: 'D3', bsWs: '2+', strength: 9, ap: 2, damage: '3', keywords: ['BLAST'] },
          { name: 'Monstrous Bonesword & Lash Whip', range: 'Melee', attacks: '6', bsWs: '2+', strength: 9, ap: 2, damage: '3', keywords: ['TWIN-LINKED'] },
        ],
      },
      {
        datasheetId: 'tyr_termagants',
        name: 'Termagants',
        role: 'Battleline',
        modelCount: 10,
        movement: '6"',
        toughness: 3,
        save: '5+',
        woundsPerModel: 1,
        leadership: 8,
        oc: 2,
        points: 60,
        abilities: ['Skulking Horrors (Reactive D6" move when enemy ends within 9")'],
        keywords: ['INFANTRY', 'BATTLELINE', 'ENDLESS MULTITUDE', 'TYRANIDS'],
        weapons: [
          { name: 'Fleshborer', range: '18"', attacks: '1', bsWs: '4+', strength: 5, ap: 0, damage: '1', keywords: ['ASSAULT'] },
        ],
      },
      {
        datasheetId: 'tyr_hormagaunts',
        name: 'Hormagaunts',
        role: 'Battleline',
        modelCount: 10,
        movement: '10"',
        toughness: 3,
        save: '5+',
        woundsPerModel: 1,
        leadership: 8,
        oc: 2,
        points: 65,
        abilities: ['Bounding Leap (Eligible to Charge after Advancing)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'ENDLESS MULTITUDE', 'TYRANIDS'],
        weapons: [
          { name: 'Hormagaunt Talons', range: 'Melee', attacks: '3', bsWs: '4+', strength: 3, ap: 1, damage: '1', keywords: [] },
        ],
      },
      {
        datasheetId: 'tyr_zoanthropes',
        name: 'Zoanthropes',
        role: 'Infantry',
        modelCount: 3,
        movement: '5"',
        toughness: 5,
        save: '5+',
        invulnerableSave: '4+',
        woundsPerModel: 3,
        leadership: 7,
        oc: 1,
        points: 100,
        abilities: ['Warp Field (6+ Invulnerable Save aura within 6")', 'Synapse'],
        keywords: ['INFANTRY', 'FLY', 'PSYKER', 'SYNAPSE', 'TYRANIDS'],
        weapons: [
          { name: 'Warp Blast (Focused Witchfire)', range: '24"', attacks: '1', bsWs: '3+', strength: 12, ap: 3, damage: 'D6+1', keywords: ['LETHAL HITS', 'PSYCHIC'] },
        ],
      },
      {
        datasheetId: 'tyr_exocrine',
        name: 'Exocrine',
        role: 'Monster',
        modelCount: 1,
        movement: '8"',
        toughness: 10,
        save: '3+',
        woundsPerModel: 14,
        leadership: 8,
        oc: 4,
        points: 135,
        abilities: ['Symbiotic Targeting (Re-roll Hit 1s for rest of army against hit target)'],
        keywords: ['MONSTER', 'TYRANIDS'],
        weapons: [
          { name: 'Bio-plasmic Cannon', range: '36"', attacks: 'D6+3', bsWs: '3+', strength: 9, ap: 3, damage: '3', keywords: ['BLAST', 'HEAVY'] },
        ],
      },
      {
        datasheetId: 'tyr_tyrannofex',
        name: 'Tyrannofex',
        role: 'Monster',
        modelCount: 1,
        movement: '9"',
        toughness: 12,
        save: '2+',
        woundsPerModel: 16,
        leadership: 8,
        oc: 5,
        points: 190,
        abilities: ['Resilient Organism (Once/game blank 1 attack to Damage 0)'],
        keywords: ['MONSTER', 'TYRANIDS'],
        weapons: [
          { name: 'Rupture Cannon', range: '48"', attacks: '2', bsWs: '3+', strength: 18, ap: 4, damage: 'D6+6', keywords: ['HEAVY'] },
        ],
      },
    ],
  },
  {
    id: 'aeldari',
    name: 'Aeldari',
    superFaction: 'Xenos',
    accentColor: 'text-cyan-400',
    armyRuleName: 'Strands of Fate',
    armyRuleSummary: 'Roll 6 Fate Dice at start of battle; substitute a Fate Die for Hit, Wound, Save, Damage, Advance, or Charge rolls.',
    detachments: [
      {
        id: 'battle_host',
        name: 'Battle Host',
        ruleName: 'Unparalleled Foresight',
        ruleSummary: 'Each time an Aeldari unit shoots or fights, re-roll one Hit roll and one Wound roll.',
        keyStratagems: [
          { name: 'Phantasm', cp: 1, timing: 'Opponent Movement', effect: 'Move an Infantry unit up to D6".' },
          { name: 'Fire and Fade', cp: 2, timing: 'End of Shooting', effect: 'Make a Normal Move after shooting.' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'ael_farseer',
        name: 'Farseer',
        role: 'Character',
        modelCount: 1,
        movement: '7"',
        toughness: 3,
        save: '6+',
        invulnerableSave: '4+',
        woundsPerModel: 4,
        leadership: 6,
        oc: 1,
        points: 80,
        abilities: ['Branching Fates (Turn a Fate Die into an automatic 6 within 12")', 'Fortune (-1 to Wound on friendly unit)'],
        keywords: ['INFANTRY', 'CHARACTER', 'PSYKER', 'AELDARI'],
        weapons: [
          { name: 'Eldritch Storm', range: '24"', attacks: 'D6', bsWs: '3+', strength: 6, ap: 2, damage: 'D3', keywords: ['BLAST', 'PSYCHIC'] },
          { name: 'Singing Spear', range: 'Melee', attacks: '2', bsWs: '2+', strength: 3, ap: 0, damage: '3', keywords: ['PSYCHIC'] },
        ],
      },
      {
        datasheetId: 'ael_guardians',
        name: 'Guardian Defenders',
        role: 'Battleline',
        modelCount: 11,
        movement: '7"',
        toughness: 3,
        save: '4+',
        woundsPerModel: 1,
        leadership: 7,
        oc: 2,
        points: 100,
        abilities: ['Defenders of Fate (Generate 1 extra Fate Die while holding an Objective)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'GRENADES', 'AELDARI'],
        weapons: [
          { name: 'Shuriken Catapult', range: '18"', attacks: '2', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: ['ASSAULT'] },
          { name: 'Bright Lance (Platform)', range: '36"', attacks: '1', bsWs: '3+', strength: 12, ap: 3, damage: 'D6+2', keywords: [] },
        ],
      },
      {
        datasheetId: 'ael_wraithguard',
        name: 'Wraithguard',
        role: 'Infantry',
        modelCount: 5,
        movement: '6"',
        toughness: 7,
        save: '2+',
        woundsPerModel: 3,
        leadership: 7,
        oc: 1,
        points: 180,
        abilities: ['War Construct (Shoot back once/turn when targeted by ranged attacks)'],
        keywords: ['INFANTRY', 'WRAITH CONSTRUCT', 'AELDARI'],
        weapons: [
          { name: 'Wraithcannon', range: '18"', attacks: '1', bsWs: '4+', strength: 14, ap: 4, damage: 'D6', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
      {
        datasheetId: 'ael_fire_prism',
        name: 'Fire Prism',
        role: 'Vehicle',
        modelCount: 1,
        movement: '14"',
        toughness: 9,
        save: '3+',
        woundsPerModel: 12,
        leadership: 7,
        oc: 3,
        points: 170,
        abilities: ['Linked Fire (Draw LoS through another Fire Prism)', 'Crystal Matrix (Re-roll 1 Hit & 1 Wound)'],
        keywords: ['VEHICLE', 'FLY', 'AELDARI'],
        weapons: [
          { name: 'Prism Cannon (Focused Lances)', range: '60"', attacks: '2', bsWs: '3+', strength: 18, ap: 4, damage: '6', keywords: [] },
        ],
      },
    ],
  },
  {
    id: 'chaos_space_marines',
    name: 'Chaos Space Marines',
    superFaction: 'Chaos',
    accentColor: 'text-rose-400',
    armyRuleName: 'Dark Pacts',
    armyRuleSummary: 'When shooting or fighting, pass a Leadership test (or take D3 mortal wounds) to gain [LETHAL HITS] or [SUSTAINED HITS 1].',
    detachments: [
      {
        id: 'pactbound_zealots',
        name: 'Pactbound Zealots',
        ruleName: 'Marks of Chaos',
        ruleSummary: 'Units gain Marks of Chaos granting Critical Hits on 5+ when making Dark Pacts.',
        keyStratagems: [
          { name: 'Profane Zeal', cp: 1, timing: 'Shooting / Fight', effect: 'Chaos Undivided unit re-rolls Wound rolls.' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'csm_abaddon',
        name: 'Abaddon the Despoiler',
        role: 'Character',
        modelCount: 1,
        movement: '5"',
        toughness: 5,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 9,
        leadership: 5,
        oc: 4,
        points: 280,
        isEpicHero: true,
        hasDeepStrike: true,
        abilities: ['Warmaster (Full Hit re-roll aura / 4++ aura / +1 CP aura)'],
        keywords: ['INFANTRY', 'CHARACTER', 'EPIC HERO', 'TERMINATOR', 'CHAOS'],
        weapons: [
          { name: 'Talon of Horus', range: '24"', attacks: '4', bsWs: '2+', strength: 5, ap: 1, damage: '2', keywords: ['SUSTAINED HITS 1'] },
          { name: 'Drach’nyen', range: 'Melee', attacks: '8', bsWs: '2+', strength: 14, ap: 4, damage: '3', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
      {
        datasheetId: 'csm_chaos_lord',
        name: 'Chaos Lord',
        role: 'Character',
        modelCount: 1,
        movement: '6"',
        toughness: 4,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 5,
        leadership: 6,
        oc: 1,
        points: 90,
        abilities: ['Lord of Chaos (-1 CP Stratagem once/round)', 'Chance for Glory (Once/game +1A, +1S, +1AP, +1D)'],
        keywords: ['INFANTRY', 'CHARACTER', 'GRENADES', 'CHAOS'],
        weapons: [
          { name: 'Daemon Hammer', range: 'Melee', attacks: '5', bsWs: '3+', strength: 8, ap: 2, damage: '2', keywords: ['DEVASTATING WOUNDS'] },
        ],
      },
      {
        datasheetId: 'csm_legionaries',
        name: 'Legionaries',
        role: 'Battleline',
        modelCount: 5,
        movement: '6"',
        toughness: 4,
        save: '3+',
        woundsPerModel: 2,
        leadership: 6,
        oc: 2,
        points: 90,
        abilities: ['Veterans of the Long War (Re-roll Wound 1s in melee; full re-rolls on Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'GRENADES', 'CHAOS'],
        weapons: [
          { name: 'Astartes Chainsword', range: 'Melee', attacks: '4', bsWs: '3+', strength: 4, ap: 1, damage: '1', keywords: [] },
          { name: 'Heavy Melee Weapon', range: 'Melee', attacks: '3', bsWs: '4+', strength: 8, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'csm_forgefiend',
        name: 'Forgefiend',
        role: 'Vehicle',
        modelCount: 1,
        movement: '8"',
        toughness: 10,
        save: '3+',
        invulnerableSave: '5+',
        woundsPerModel: 12,
        leadership: 6,
        oc: 3,
        points: 190,
        abilities: ['Daemonic Ordnance (Gains [DEVASTATING WOUNDS] & [HAZARDOUS])'],
        keywords: ['VEHICLE', 'WALKER', 'DAEMON', 'CHAOS'],
        weapons: [
          { name: 'Ectoplasma Cannon (x3)', range: '36"', attacks: '3D3', bsWs: '3+', strength: 10, ap: 3, damage: '3', keywords: ['BLAST'] },
        ],
      },
    ],
  },
  {
    id: 'astra_militarum',
    name: 'Astra Militarum',
    superFaction: 'Imperium',
    accentColor: 'text-amber-400',
    armyRuleName: 'Voice of Command',
    armyRuleSummary: 'OFFICER models issue Orders in the Command phase (Take Aim +1 BS, Move! Move! Move! +3" M, Duty and Honour +1 OC, First Rank Fire +1A).',
    detachments: [
      {
        id: 'combined_regiment',
        name: 'Combined Regiment',
        ruleName: 'Born Soldiers',
        ruleSummary: 'Regiment units gain [LETHAL HITS] vs Infantry; Squadron units gain [LETHAL HITS] vs Vehicles/Monsters.',
        keyStratagems: [
          { name: 'Reinforcements!', cp: 2, timing: 'Any Phase', effect: 'Place a destroyed Regiment unit into Strategic Reserves (once/battle).' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'am_lord_solar',
        name: 'Lord Solar Leontus',
        role: 'Character',
        modelCount: 1,
        movement: '12"',
        toughness: 4,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 8,
        leadership: 6,
        oc: 2,
        points: 125,
        isEpicHero: true,
        abilities: ['The Lord Solar (+1 CP every Command phase)', '3 Orders to ANY Astra Militarum unit', 'Redeploy 3 units'],
        keywords: ['MOUNTED', 'CHARACTER', 'EPIC HERO', 'OFFICER', 'IMPERIUM'],
        weapons: [
          { name: 'Sol’s Righteous Gaze', range: '12"', attacks: '2', bsWs: '2+', strength: 8, ap: 2, damage: '2', keywords: ['PISTOL'] },
          { name: 'Conquest', range: 'Melee', attacks: '6', bsWs: '2+', strength: 6, ap: 2, damage: '2', keywords: [] },
        ],
      },
      {
        datasheetId: 'am_cadians',
        name: 'Cadian Shock Troops',
        role: 'Battleline',
        modelCount: 10,
        movement: '6"',
        toughness: 3,
        save: '5+',
        woundsPerModel: 1,
        leadership: 7,
        oc: 2,
        points: 60,
        abilities: ['Shock Troops (Sticky Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'REGIMENT', 'GRENADES', 'IMPERIUM'],
        weapons: [
          { name: 'Lasgun', range: '24"', attacks: '1', bsWs: '4+', strength: 3, ap: 0, damage: '1', keywords: ['RAPID FIRE 1'] },
        ],
      },
      {
        datasheetId: 'am_leman_russ',
        name: 'Leman Russ Battle Tank',
        role: 'Vehicle',
        modelCount: 1,
        movement: '10"',
        toughness: 11,
        save: '2+',
        woundsPerModel: 13,
        leadership: 7,
        oc: 3,
        points: 170,
        abilities: ['Armoured Spearhead (Re-roll Hit 1s; full re-rolls vs targets on Objectives)'],
        keywords: ['VEHICLE', 'SQUADRON', 'SMOKE', 'IMPERIUM'],
        weapons: [
          { name: 'Leman Russ Battle Cannon', range: '48"', attacks: 'D6+3', bsWs: '4+', strength: 10, ap: 1, damage: '3', keywords: ['BLAST'] },
          { name: 'Lascannon', range: '48"', attacks: '1', bsWs: '4+', strength: 12, ap: 3, damage: 'D6+1', keywords: [] },
        ],
      },
      {
        datasheetId: 'am_rogal_dorn',
        name: 'Rogal Dorn Battle Tank',
        role: 'Vehicle',
        modelCount: 1,
        movement: '10"',
        toughness: 12,
        save: '2+',
        woundsPerModel: 18,
        leadership: 7,
        oc: 5,
        points: 240,
        abilities: ['Ablative Plating (Once/battle reduce 1 attack Damage to 0)'],
        keywords: ['VEHICLE', 'SQUADRON', 'SMOKE', 'IMPERIUM'],
        weapons: [
          { name: 'Oppressor Cannon', range: '72"', attacks: 'D6+3', bsWs: '4+', strength: 12, ap: 2, damage: '3', keywords: ['BLAST'] },
        ],
      },
    ],
  },
  {
    id: 'tau_empire',
    name: "T'au Empire",
    superFaction: 'Xenos',
    accentColor: 'text-orange-400',
    armyRuleName: 'For the Greater Good',
    armyRuleSummary: 'Pair an Observer unit with a Guided unit: the Guided unit improves Ballistic Skill by +1 (and Ignores Cover if Observer has Markerlight).',
    detachments: [
      {
        id: 'kauyon',
        name: 'Kauyon',
        ruleName: 'Patient Hunter',
        ruleSummary: 'From Battle Round 3 onwards, ranged weapons gain [SUSTAINED HITS 1] (or [SUSTAINED HITS 2] while Guided).',
        keyStratagems: [
          { name: 'Combat Embarkation', cp: 1, timing: 'Opponent Charge', effect: 'Embark into nearby Transport when declared as charge target.' },
        ],
      },
    ],
    datasheets: [
      {
        datasheetId: 'tau_coldstar',
        name: 'Commander in Coldstar Battlesuit',
        role: 'Character',
        modelCount: 1,
        movement: '12"',
        toughness: 5,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 6,
        leadership: 7,
        oc: 2,
        points: 95,
        hasDeepStrike: true,
        abilities: ['Coldstar Commander (Unit moves 12" & weapons gain [ASSAULT])'],
        keywords: ['VEHICLE', 'WALKER', 'FLY', 'CHARACTER', 'BATTLESUIT', "T'AU EMPIRE"],
        weapons: [
          { name: 'High-output Burst Cannon', range: '18"', attacks: '8', bsWs: '3+', strength: 5, ap: 0, damage: '1', keywords: [] },
          { name: 'Fusion Blaster (x2)', range: '12"', attacks: '2', bsWs: '3+', strength: 9, ap: 4, damage: 'D6', keywords: ['MELTA 2'] },
        ],
      },
      {
        datasheetId: 'tau_breachers',
        name: 'Breacher Team',
        role: 'Battleline',
        modelCount: 10,
        movement: '6"',
        toughness: 3,
        save: '4+',
        woundsPerModel: 1,
        leadership: 7,
        oc: 2,
        points: 100,
        abilities: ['Breach and Clear (Re-roll Wound rolls vs targets within range of Objectives)'],
        keywords: ['INFANTRY', 'BATTLELINE', 'GRENADES', 'MARKERLIGHT', "T'AU EMPIRE"],
        weapons: [
          { name: 'Pulse Blaster', range: '10"', attacks: '2', bsWs: '3+', strength: 6, ap: 1, damage: '1', keywords: ['ASSAULT'] },
        ],
      },
      {
        datasheetId: 'tau_crisis_sunforge',
        name: 'Crisis Sunforge Battlesuits',
        role: 'Vehicle',
        modelCount: 3,
        movement: '10"',
        toughness: 5,
        save: '3+',
        invulnerableSave: '4+',
        woundsPerModel: 4,
        leadership: 7,
        oc: 2,
        points: 150,
        hasDeepStrike: true,
        abilities: ['Sunforge (Re-roll Wound & Damage rolls vs Vehicles/Monsters)'],
        keywords: ['VEHICLE', 'WALKER', 'FLY', 'BATTLESUIT', "T'AU EMPIRE"],
        weapons: [
          { name: 'Fusion Blaster (x2)', range: '12"', attacks: '2', bsWs: '4+', strength: 9, ap: 4, damage: 'D6', keywords: ['MELTA 2'] },
        ],
      },
      {
        datasheetId: 'tau_riptide',
        name: 'Riptide Battlesuit',
        role: 'Vehicle',
        modelCount: 1,
        movement: '10"',
        toughness: 9,
        save: '2+',
        invulnerableSave: '4+',
        woundsPerModel: 14,
        leadership: 7,
        oc: 4,
        points: 180,
        abilities: ['Nova Charge (Once/battle [DEVASTATING WOUNDS])', 'Battlesuit Support System (Fall Back & Shoot)'],
        keywords: ['VEHICLE', 'WALKER', 'FLY', 'BATTLESUIT', "T'AU EMPIRE"],
        weapons: [
          { name: 'Ion Accelerator (Overcharge)', range: '72"', attacks: '6', bsWs: '4+', strength: 8, ap: 3, damage: '4', keywords: ['HAZARDOUS'] },
        ],
      },
    ],
  },
];

// =========================================================================
// CUSTOM EXPANSION PACK STORAGE (Expand with new Factions / Codex Releases)
// =========================================================================
const CUSTOM_W40K_PACKS_KEY = 'tabletop_custom_w40k_packs_v1';

export function getCustomW40kFactions(): W40kFactionDefinition[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_W40K_PACKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function registerCustomW40kFactionPack(pack: W40kFactionDefinition): W40kFactionDefinition[] {
  if (typeof window === 'undefined') return W40K_FACTIONS;
  const existing = getCustomW40kFactions();
  const filtered = existing.filter((f) => f.id !== pack.id);
  const next = [...filtered, pack];
  localStorage.setItem(CUSTOM_W40K_PACKS_KEY, JSON.stringify(next));
  return getAllW40kFactions();
}

export function getAllW40kFactions(): W40kFactionDefinition[] {
  const custom = getCustomW40kFactions();
  const byId = new Map<string, W40kFactionDefinition>();
  for (const f of W40K_FACTIONS) byId.set(f.id, f);
  for (const c of custom) byId.set(c.id, c);
  return Array.from(byId.values());
}

export function instantiateW40kDatasheet(
  tpl: W40kDatasheetTemplate,
  factionName: string
): W40kUnit {
  const uid = `${tpl.datasheetId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: uid,
    datasheetId: tpl.datasheetId,
    name: tpl.name,
    faction: factionName,
    role: tpl.role,
    modelCount: tpl.modelCount,
    initialModelCount: tpl.modelCount,
    movement: tpl.movement,
    woundsPerModel: tpl.woundsPerModel,
    currentWoundsOnActiveModel: tpl.woundsPerModel,
    toughness: tpl.toughness,
    save: tpl.save,
    invulnerableSave: tpl.invulnerableSave,
    fnp: tpl.fnp,
    leadership: tpl.leadership,
    oc: tpl.oc,
    points: tpl.points,
    isEpicHero: tpl.isEpicHero,
    abilities: [...tpl.abilities],
    keywords: [...tpl.keywords],
    weapons: tpl.weapons.map((w, idx) => ({ ...w, id: `${uid}_w${idx}` })),
    isBattleShocked: false,
    hasFightsFirst: Boolean(tpl.hasFightsFirst),
    hasCharged: false,
    hasActedInPhase: false,
    inReserves: false,
    hasDeepStrike: Boolean(tpl.hasDeepStrike),
    advancedThisTurn: false,
    fellBackThisTurn: false,
    remainedStationary: true,
  };
}

// =========================================================================
// STRICT MATCHED-PLAY ROSTER VALIDATOR (Rule of 3, Rule of 6, Epic Hero, Warlord)
// =========================================================================
export interface W40kValidationResult {
  isValid: boolean;
  totalPoints: number;
  errors: string[];
  warnings: string[];
}

export function validateW40kArmy(
  units: W40kUnit[],
  pointsCap: number = 2000
): W40kValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const totalPoints = units.reduce((sum, u) => sum + (u.points || 0), 0);

  if (units.length === 0) {
    errors.push('Army must contain at least 1 unit.');
  }

  if (totalPoints > pointsCap) {
    errors.push(`Over points limit: ${totalPoints} / ${pointsCap} pts (+${totalPoints - pointsCap} pts over).`);
  }

  const hasCharacter = units.some((u) => u.role === 'Character' || u.keywords.includes('CHARACTER'));
  if (units.length > 0 && !hasCharacter) {
    errors.push('Matched Play requires at least 1 CHARACTER unit to designate as your Warlord.');
  }

  const counts = new Map<string, { count: number; unit: W40kUnit }>();
  for (const u of units) {
    const key = (u.datasheetId || u.name).toLowerCase();
    const prev = counts.get(key);
    counts.set(key, { count: (prev?.count || 0) + 1, unit: u });
  }

  for (const { count, unit } of Array.from(counts.values())) {
    const isEpic = Boolean(unit.isEpicHero || unit.keywords.includes('EPIC HERO'));
    const isBattlelineOrTransport =
      unit.role === 'Battleline' || unit.role === 'Dedicated Transport';

    if (isEpic && count > 1) {
      errors.push(`Epic Hero limit exceeded: "${unit.name}" may only be included once (${count}/1).`);
    } else if (isBattlelineOrTransport && count > 6) {
      errors.push(`Rule of 6 exceeded: "${unit.name}" (${unit.role}) max 6 per army (${count}/6).`);
    } else if (!isEpic && !isBattlelineOrTransport && count > 3) {
      errors.push(`Rule of 3 exceeded: "${unit.name}" max 3 per army (${count}/3).`);
    }
  }

  if (totalPoints > 0 && totalPoints < pointsCap - 150) {
    warnings.push(`You still have ${pointsCap - totalPoints} spare points remaining.`);
  }

  return {
    isValid: errors.length === 0,
    totalPoints,
    errors,
    warnings,
  };
}
