// Tabletop Command - Game Engine Constants

import { W40kSecondaryMission, TacticalCard, CombatTag } from './types';

// Feature flag: hide Warhammer 40k UI during StarCraft: TMG beta testing (flip to true to re-enable)
export const ENABLE_W40K_MODE = false;

export const W40K_PHASES = [
  { id: 'command', name: 'Command', description: 'Generate CP, perform Battle-shock tests, score command phase objectives.' },
  { id: 'movement', name: 'Movement', description: 'Declare Normal Moves, Advances, Falls Back, and arrive from Reserves.' },
  { id: 'shooting', name: 'Shooting', description: 'Resolve ranged weapons, hazardous tests, and [PSYCHIC] attack checks.' },
  { id: 'charge', name: 'Charge', description: 'Declare 2D6 charges against eligible enemy units. Successful chargers gain Fights First.' },
  { id: 'fight', name: 'Fight', description: 'Step 1: Fights First units alternate. Step 2: Remaining Combats alternate starting with defender.' },
] as const;

export const STARCRAFT_COMBAT_TAGS: Record<CombatTag, { label: string; color: string; description: string }> = {
  Light: { label: 'Light', color: 'bg-emerald-950 text-emerald-400 border-emerald-800', description: 'Infantry and agile swarming elements. Vulnerable to anti-light weaponry.' },
  Armoured: { label: 'Armoured', color: 'bg-blue-950 text-blue-400 border-blue-800', description: 'Heavily plated chassis or dense chitin. Mitigates light blast damage.' },
  Biological: { label: 'Biological', color: 'bg-lime-950 text-lime-400 border-lime-800', description: 'Living flesh and organic units. Affected by biotic abilities and healing.' },
  Mechanical: { label: 'Mechanical', color: 'bg-amber-950 text-amber-400 border-amber-800', description: 'Robotic, cybernetic or vehicular constructs. Repairable by SCVs.' },
  Psionic: { label: 'Psionic', color: 'bg-purple-950 text-purple-400 border-purple-800', description: 'Mind-wielders channeling Khala or Void energy. Vulnerable to EMP, excels in energy shields.' },
  Massive: { label: 'Massive', color: 'bg-rose-950 text-rose-400 border-rose-800', description: 'Colossal capital walkers, behemoths, or battlecruisers. Crushes low terrain.' },
};

export const SAMPLE_W40K_SECONDARIES: W40kSecondaryMission[] = [
  {
    id: 'sec_1',
    title: 'Assassination',
    description: 'Score 4 VP for each enemy CHARACTER model destroyed, up to a maximum of 16 VP.',
    category: 'Purge the Enemy',
    vpAvailable: 16,
    currentVp: 0,
    isCompleted: false,
    isDiscarded: false,
  },
  {
    id: 'sec_2',
    title: 'Cleanse',
    description: '1 or more units start cleansing an objective in your shooting phase. Score 3 VP at end of turn if completed.',
    category: 'Shadow Operations',
    vpAvailable: 15,
    currentVp: 0,
    isCompleted: false,
    isDiscarded: false,
  },
  {
    id: 'sec_3',
    title: 'Bring It Down',
    description: 'Score 2-4 VP for each enemy MONSTER or VEHICLE destroyed based on initial wound count.',
    category: 'Purge the Enemy',
    vpAvailable: 15,
    currentVp: 0,
    isCompleted: false,
    isDiscarded: false,
  },
  {
    id: 'sec_4',
    title: 'Deploy Teleport Homer',
    description: 'Perform action in opponent deployment zone (4 VP) or in the center of the battlefield (2 VP).',
    category: 'Shadow Operations',
    vpAvailable: 16,
    currentVp: 0,
    isCompleted: false,
    isDiscarded: false,
  },
  {
    id: 'sec_5',
    title: 'Storm Hostile Objective',
    description: 'Score 4 VP at the end of your turn if you control at least one objective marker that was controlled by opponent at start of turn.',
    category: 'Tactical',
    vpAvailable: 16,
    currentVp: 0,
    isCompleted: false,
    isDiscarded: false,
  },
  {
    id: 'sec_6',
    title: 'Overwhelming Force',
    description: 'Score 3 VP if at least one enemy unit that was within range of an objective was destroyed this turn.',
    category: 'Tactical',
    vpAvailable: 15,
    currentVp: 0,
    isCompleted: false,
    isDiscarded: false,
  },
];

export const SAMPLE_STARCRAFT_TACTICAL_CARDS: TacticalCard[] = [
  {
    id: 'tc_p1',
    name: 'Psionic Storm',
    faction: 'Protoss',
    vespeneCost: 2,
    timing: 'Action',
    effect: 'Target an enemy unit within 6" of a High Templar. Deal 3 mortal hits to all Light models and 1 mortal hit to Armoured models.',
    flavorText: 'Energy crackles across the battlefield as the templar unleash the raw fury of the Khala.',
    isRevealed: false,
  },
  {
    id: 'tc_p2',
    name: 'Guardian Shield',
    faction: 'Protoss',
    vespeneCost: 1,
    timing: 'Reaction',
    effect: 'Play when a friendly squad within 4" of a Sentry is targeted by ranged attack. Increase Shield Save by +1 against all attacks this step.',
    flavorText: 'An iridescent dome shimmers into existence, deflecting incoming kinetic fire.',
    isRevealed: false,
  },
  {
    id: 'tc_p3',
    name: 'Blink Manoeuvre',
    faction: 'Protoss',
    vespeneCost: 1,
    timing: 'Action',
    effect: 'Target Stalker unit immediately teleports up to 4", ignoring terrain height and models. May still shoot.',
    flavorText: 'Matter dissolves in a flash of light, reforming across the battlefield in an instant.',
    isRevealed: false,
  },
  {
    id: 'tc_t1',
    name: 'Stimpack Overdrive',
    faction: 'Terran',
    vespeneCost: 1,
    timing: 'Action',
    effect: 'Target Marine or Marauder unit suffers 1 wound on one model. Gains +2" Move and +1 Attack per model until end of round.',
    flavorText: 'Adrenaline and neuro-boosters flood the bloodstream.',
    isRevealed: false,
  },
  {
    id: 'tc_t2',
    name: 'Siege Mode Lockdown',
    faction: 'Terran',
    vespeneCost: 1,
    timing: 'Action',
    effect: 'Siege Tank plants hydraulic braces. Range increases to 14", gains [MASSIVE BLAST] damage, cannot move this round.',
    flavorText: 'Crucio cannons deployed and targeting sensors locked.',
    isRevealed: false,
  },
  {
    id: 'tc_z1',
    name: 'Burrow Ambush',
    faction: 'Zerg',
    vespeneCost: 1,
    timing: 'Reaction',
    effect: 'When an enemy unit moves within 3" of an unrevealed burrow marker, emerge with Roaches or Zerglings and gain Free Charge with Surge.',
    flavorText: 'The ground erupts in razors and acidic spit.',
    isRevealed: false,
  },
  {
    id: 'tc_z2',
    name: 'Metabolic Frenzy',
    faction: 'Zerg',
    vespeneCost: 1,
    timing: 'Action',
    effect: 'Target Zergling Swarm adds +3" to Movement and re-rolls wound rolls of 1 in the combat step.',
    flavorText: 'Winged appendages flap rapidly as the swarm accelerates.',
    isRevealed: false,
  },
];
