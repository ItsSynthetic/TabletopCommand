// Tabletop Command - Expandable Necromunda Gang & Fighter Archetype Catalog
// Supports 8 iconic Underhive gangs + custom fighters + JSON Gang Pack expansion!

import {
  NecromundaFighter,
  NecromundaFighterRole,
  NecromundaWeapon,
} from './types';

export const NECROMUNDA_CATALOG_VERSION = '2026.1-Underhive';
const CUSTOM_NECRO_PACKS_KEY = 'tabletop_command_custom_necro_gangs_v1';

export interface NecromundaArchetype {
  id: string;
  name: string;
  role: NecromundaFighterRole;
  credits: number;
  movement: number;
  ws: string;
  bs: string;
  strength: number;
  toughness: number;
  wounds: number;
  initiative: string;
  attacks: number;
  leadership: string;
  cool: string;
  willpower: string;
  intelligence: string;
  armourSave: string;
  groupActivation: number;
  skills: string[];
  wargear: string[];
  weapons: Omit<NecromundaWeapon, 'id'>[];
  notes?: string;
}

export interface NecromundaGangPack {
  id: string;
  name: string;
  houseTag: string;
  playstyle: string;
  houseRule: {
    name: string;
    summary: string;
  };
  archetypes: NecromundaArchetype[];
}

export const BUILTIN_NECROMUNDA_GANGS: NecromundaGangPack[] = [
  {
    id: 'house_escher',
    name: 'House Escher',
    houseTag: 'Clan House · Chem-Alchemy & Speed',
    playstyle: 'Lightning-fast Initiative, Toxin/Gas chem-blades, cheap Lasguns & deadly Death-Maidens.',
    houseRule: {
      name: 'Chem-Alchemy & Agile Reflexes',
      summary: 'High Initiative (2+/3+) for dodging blasts and leaping gaps; access to Toxin, Gas, and Needle weaponry.',
    },
    archetypes: [
      {
        id: 'esch_queen',
        name: 'Escher Gang Queen',
        role: 'Leader',
        credits: 215,
        movement: 5,
        ws: '3+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '2+',
        attacks: 3,
        leadership: '5+',
        cool: '6+',
        willpower: '6+',
        intelligence: '6+',
        armourSave: '5+',
        groupActivation: 2,
        skills: ['Spring Up', 'Overseer'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Plasma Pistol', shortRange: '6"', longRange: '12"', shortAcc: '+2', longAcc: '-', strength: 5, ap: -1, damage: 2, ammo: '5+', traits: ['Pistol', 'Scarce'], isMelee: false },
          { name: 'Power Sword', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 4, ap: -2, damage: 1, ammo: '-', traits: ['Melee', 'Parry', 'Power'], isMelee: true },
        ],
      },
      {
        id: 'esch_maiden',
        name: 'Death-Maiden',
        role: 'Champion',
        credits: 205,
        movement: 6,
        ws: '2+',
        bs: '5+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '2+',
        attacks: 3,
        leadership: '8+',
        cool: '5+',
        willpower: '7+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Combat Virtuoso', 'Spring Up'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Venom Claw', shortRange: 'E', longRange: '-', shortAcc: '+1', longAcc: '-', strength: 3, ap: -1, damage: 1, ammo: '-', traits: ['Melee', 'Toxin'], isMelee: true },
          { name: 'Needle Pistol', shortRange: '4"', longRange: '9"', shortAcc: '+2', longAcc: '-', strength: 4, ap: -1, damage: 1, ammo: '6+', traits: ['Pistol', 'Scarce', 'Toxin'], isMelee: false },
        ],
      },
      {
        id: 'esch_matriarch',
        name: 'Escher Matriarch',
        role: 'Champion',
        credits: 195,
        movement: 5,
        ws: '3+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '2+',
        attacks: 2,
        leadership: '6+',
        cool: '6+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Dodge'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Plasma Gun', shortRange: '12"', longRange: '24"', shortAcc: '+2', longAcc: '-', strength: 5, ap: -1, damage: 2, ammo: '5+', traits: ['Rapid Fire (1)', 'Scarce'], isMelee: false },
          { name: 'Stiletto Knife', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 3, ap: -1, damage: 1, ammo: '-', traits: ['Melee', 'Toxin'], isMelee: true },
        ],
      },
      {
        id: 'esch_sister_las',
        name: 'Gang Sister (Lasgun)',
        role: 'Ganger',
        credits: 70,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '3+',
        attacks: 1,
        leadership: '7+',
        cool: '7+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '6+',
        groupActivation: 0,
        skills: [],
        wargear: ['Flak Armour'],
        weapons: [
          { name: 'Lasgun', shortRange: '18"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '2+', traits: ['Plentiful'], isMelee: false },
        ],
      },
      {
        id: 'esch_specialist_chem',
        name: 'Gang Specialist (Chem-Thrower)',
        role: 'Specialist',
        credits: 185,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '3+',
        attacks: 1,
        leadership: '7+',
        cool: '7+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 0,
        skills: [],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Chem-Thrower', shortRange: 'T', longRange: '-', shortAcc: '-', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '5+', traits: ['Gas', 'Template'], isMelee: false },
        ],
      },
      {
        id: 'esch_little',
        name: 'Little Sister (Dual Stiletto)',
        role: 'Juve',
        credits: 55,
        movement: 6,
        ws: '4+',
        bs: '5+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '3+',
        attacks: 2,
        leadership: '9+',
        cool: '8+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '-',
        groupActivation: 0,
        skills: [],
        wargear: [],
        weapons: [
          { name: 'Stub Gun', shortRange: '6"', longRange: '12"', shortAcc: '+2', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '4+', traits: ['Pistol', 'Plentiful'], isMelee: false },
          { name: 'Stiletto Knife', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 3, ap: -1, damage: 1, ammo: '-', traits: ['Melee', 'Toxin'], isMelee: true },
        ],
      },
    ],
  },
  {
    id: 'house_goliath',
    name: 'House Goliath',
    houseTag: 'Clan House · Gene-Smithed Brutes',
    playstyle: 'Unstoppable Toughness 4+ muscle, Nerves of Steel anti-pinning, Renderizers & Grenade Launchers.',
    houseRule: {
      name: 'Gene-Smithing & Iron Flesh',
      summary: 'Baseline Strength 4 & Toughness 4 shrugs off Flesh Wounds and small-arms fire while dominating close combat.',
    },
    archetypes: [
      {
        id: 'gol_tyrant',
        name: 'Forge Tyrant',
        role: 'Leader',
        credits: 240,
        movement: 4,
        ws: '3+',
        bs: '3+',
        strength: 4,
        toughness: 4,
        wounds: 3,
        initiative: '4+',
        attacks: 3,
        leadership: '5+',
        cool: '5+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 2,
        skills: ['Nerves of Steel', 'True Grit'],
        wargear: ['Furnace Plates (5+ Front)'],
        weapons: [
          { name: 'Renderizer Serrated Axe', shortRange: 'E', longRange: '2"', shortAcc: '-', longAcc: '-', strength: 6, ap: -1, damage: 2, ammo: '-', traits: ['Melee', 'Pulverise', 'Versatile'], isMelee: true },
          { name: 'Stub Cannon', shortRange: '9"', longRange: '18"', shortAcc: '-', longAcc: '-', strength: 5, ap: 0, damage: 1, ammo: '3+', traits: ['Knockback'], isMelee: false },
        ],
      },
      {
        id: 'gol_stimmer',
        name: 'Goliath Stimmer',
        role: 'Champion',
        credits: 215,
        movement: 5,
        ws: '2+',
        bs: '5+',
        strength: 4,
        toughness: 4,
        wounds: 3,
        initiative: '4+',
        attacks: 3,
        leadership: '7+',
        cool: '5+',
        willpower: '9+',
        intelligence: '9+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Nerves of Steel'],
        wargear: ['Furnace Plates', 'Stim-Slug Stash (+2M/+2S/+2T)'],
        weapons: [
          { name: 'Paired Pulverizers', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 5, ap: -1, damage: 2, ammo: '-', traits: ['Melee', 'Paired', 'Pulverise'], isMelee: true },
        ],
      },
      {
        id: 'gol_boss',
        name: 'Forge Boss (Grenade Launcher)',
        role: 'Champion',
        credits: 195,
        movement: 4,
        ws: '3+',
        bs: '4+',
        strength: 4,
        toughness: 4,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '6+',
        cool: '5+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Nerves of Steel'],
        wargear: ['Furnace Plates'],
        weapons: [
          { name: 'Grenade Launcher (Frag)', shortRange: '6"', longRange: '24"', shortAcc: '-1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '6+', traits: ['Blast (3")', 'Knockback'], isMelee: false },
          { name: 'Grenade Launcher (Krak)', shortRange: '6"', longRange: '24"', shortAcc: '-1', longAcc: '-', strength: 6, ap: -2, damage: 2, ammo: '6+', traits: ['Scarce'], isMelee: false },
        ],
      },
      {
        id: 'gol_bruiser_stub',
        name: 'Goliath Bruiser (Stub Cannon)',
        role: 'Ganger',
        credits: 85,
        movement: 4,
        ws: '4+',
        bs: '4+',
        strength: 4,
        toughness: 4,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '8+',
        cool: '6+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 0,
        skills: [],
        wargear: ['Furnace Plates'],
        weapons: [
          { name: 'Stub Cannon', shortRange: '9"', longRange: '18"', shortAcc: '-', longAcc: '-', strength: 5, ap: 0, damage: 1, ammo: '3+', traits: ['Knockback'], isMelee: false },
        ],
      },
      {
        id: 'gol_bruiser_shotgun',
        name: 'Goliath Bruiser (Combat Shotgun)',
        role: 'Ganger',
        credits: 120,
        movement: 4,
        ws: '4+',
        bs: '4+',
        strength: 4,
        toughness: 4,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '8+',
        cool: '6+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 0,
        skills: [],
        wargear: ['Furnace Plates'],
        weapons: [
          { name: 'Combat Shotgun (Salvo)', shortRange: '4"', longRange: '12"', shortAcc: '+1', longAcc: '-', strength: 4, ap: 0, damage: 1, ammo: '4+', traits: ['Knockback', 'Rapid Fire (1)'], isMelee: false },
          { name: 'Combat Shotgun (Shredder)', shortRange: 'T', longRange: '-', shortAcc: '-', longAcc: '-', strength: 2, ap: 0, damage: 1, ammo: '4+', traits: ['Scattershot', 'Template'], isMelee: false },
        ],
      },
      {
        id: 'gol_bully',
        name: 'Forge-Born Bully',
        role: 'Juve',
        credits: 60,
        movement: 5,
        ws: '4+',
        bs: '5+',
        strength: 4,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '9+',
        cool: '7+',
        willpower: '9+',
        intelligence: '9+',
        armourSave: '6+',
        groupActivation: 0,
        skills: [],
        wargear: ['Furnace Plates'],
        weapons: [
          { name: 'Spud-Jacker', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 4, ap: 0, damage: 1, ammo: '-', traits: ['Knockback', 'Melee'], isMelee: true },
          { name: 'Stub Gun', shortRange: '6"', longRange: '12"', shortAcc: '+2', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '4+', traits: ['Pistol', 'Plentiful'], isMelee: false },
        ],
      },
    ],
  },
  {
    id: 'house_van_saar',
    name: 'House Van Saar',
    houseTag: 'Clan House · Archeotech Marksmen',
    playstyle: 'Deadly 2+/3+ Ballistic Skill, armoured Bodysuits + Energy Shields, and lethal Plasma/Rad firepower.',
    houseRule: {
      name: 'Armoured Bodyglove & Tech Mastery',
      summary: 'Every fighter wears a 6+ Bodyglove (stacks to 4+ with Mesh) and wields pinpoint high-tech firepower.',
    },
    archetypes: [
      {
        id: 'vs_prime',
        name: 'Van Saar Prime',
        role: 'Leader',
        credits: 235,
        movement: 4,
        ws: '4+',
        bs: '2+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '5+',
        cool: '6+',
        willpower: '6+',
        intelligence: '5+',
        armourSave: '4+',
        groupActivation: 2,
        skills: ['Fast Shot', 'Hip Shooting'],
        wargear: ['Armoured Bodyglove + Mesh (4+)'],
        weapons: [
          { name: 'Plasma Gun', shortRange: '12"', longRange: '24"', shortAcc: '+2', longAcc: '-', strength: 5, ap: -1, damage: 2, ammo: '5+', traits: ['Rapid Fire (1)', 'Scarce'], isMelee: false },
          { name: 'Shock Stave', shortRange: 'E', longRange: '2"', shortAcc: '-', longAcc: '-', strength: 4, ap: 0, damage: 1, ammo: '-', traits: ['Melee', 'Shock', 'Versatile'], isMelee: true },
        ],
      },
      {
        id: 'vs_augmek',
        name: 'Van Saar Augmek',
        role: 'Champion',
        credits: 210,
        movement: 4,
        ws: '4+',
        bs: '2+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '6+',
        cool: '6+',
        willpower: '7+',
        intelligence: '5+',
        armourSave: '4+',
        groupActivation: 1,
        skills: ['Fast Shot'],
        wargear: ['Armoured Bodyglove + Mesh (4+)', 'Energy Shield (+2 Save Front)'],
        weapons: [
          { name: 'Suppression Laser', shortRange: '12"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 4, ap: -1, damage: 1, ammo: '4+', traits: ['Rapid Fire (1)', 'Shock'], isMelee: false },
        ],
      },
      {
        id: 'vs_tek',
        name: 'Van Saar Tek (Las Carbine)',
        role: 'Ganger',
        credits: 100,
        movement: 4,
        ws: '5+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '7+',
        cool: '7+',
        willpower: '7+',
        intelligence: '6+',
        armourSave: '4+',
        groupActivation: 0,
        skills: [],
        wargear: ['Armoured Bodyglove + Mesh (4+)'],
        weapons: [
          { name: 'Las Carbine', shortRange: '10"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '4+', traits: ['Plentiful', 'Rapid Fire (1)'], isMelee: false },
        ],
      },
      {
        id: 'vs_subtek',
        name: 'Van Saar Subtek',
        role: 'Juve',
        credits: 65,
        movement: 5,
        ws: '5+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '8+',
        cool: '8+',
        willpower: '8+',
        intelligence: '7+',
        armourSave: '6+',
        groupActivation: 0,
        skills: [],
        wargear: ['Armoured Bodyglove (6+)'],
        weapons: [
          { name: 'Lasgun', shortRange: '18"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '2+', traits: ['Plentiful'], isMelee: false },
        ],
      },
    ],
  },
  {
    id: 'house_orlock',
    name: 'House Orlock',
    houseTag: 'Clan House · Iron Outriders',
    playstyle: 'Balanced tough midrange skirmishers with legendary names, Cyber-Mastiffs, Jump-Pack Wreckers & Heavy Bolters.',
    houseRule: {
      name: 'Legendary Names & Grit',
      summary: 'Reliable Cool checks, durable mid-range shotguns/autoguns, and explosive Wrecker jump-boosters.',
    },
    archetypes: [
      {
        id: 'orl_captain',
        name: 'Orlock Road Captain',
        role: 'Leader',
        credits: 215,
        movement: 5,
        ws: '3+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 3,
        leadership: '5+',
        cool: '5+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 2,
        skills: ['Nerves of Steel', 'True Grit'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Boltgun', shortRange: '12"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 4, ap: -1, damage: 2, ammo: '6+', traits: ['Rapid Fire (1)'], isMelee: false },
          { name: 'Chainsword', shortRange: 'E', longRange: '-', shortAcc: '+1', longAcc: '-', strength: 3, ap: -1, damage: 1, ammo: '-', traits: ['Melee', 'Parry', 'Rending'], isMelee: true },
        ],
      },
      {
        id: 'orl_armsmaster',
        name: 'Orlock Arms Master',
        role: 'Champion',
        credits: 185,
        movement: 5,
        ws: '3+',
        bs: '4+',
        strength: 4,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '6+',
        cool: '5+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Nerves of Steel'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Arc Hammer', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 6, ap: -2, damage: 2, ammo: '-', traits: ['Melee', 'Power', 'Shock'], isMelee: true },
        ],
      },
      {
        id: 'orl_gunner',
        name: 'Orlock Gunner (Combat Shotgun)',
        role: 'Ganger',
        credits: 115,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '7+',
        cool: '6+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 0,
        skills: [],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Combat Shotgun', shortRange: '4"', longRange: '12"', shortAcc: '+1', longAcc: '-', strength: 4, ap: 0, damage: 1, ammo: '4+', traits: ['Knockback', 'Rapid Fire (1)'], isMelee: false },
        ],
      },
      {
        id: 'orl_wrecker',
        name: 'Orlock Wrecker (Jump Booster)',
        role: 'Prospect',
        credits: 95,
        movement: 6,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '3+',
        attacks: 1,
        leadership: '8+',
        cool: '7+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '6+',
        groupActivation: 0,
        skills: [],
        wargear: ['Jump Booster (+D3" / Fly)', 'Flak Armour'],
        weapons: [
          { name: 'Sawn-Off Shotgun', shortRange: '4"', longRange: '8"', shortAcc: '+2', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '6+', traits: ['Plentiful', 'Scattershot'], isMelee: false },
          { name: 'Demo Charge', shortRange: '6"', longRange: '-', shortAcc: '-', longAcc: '-', strength: 8, ap: -3, damage: 3, ammo: 'Auto', traits: ['Blast (5")', 'Scarce'], isMelee: false },
        ],
      },
    ],
  },
  {
    id: 'house_cawdor',
    name: 'House Cawdor',
    houseTag: 'Clan House · Fanatical Zealot Horde',
    playstyle: 'Massive gang numbers, Articles of Faith miracles, and fiery Blunderpole Blaze templates.',
    houseRule: {
      name: 'Devout Masses & Articles of Faith',
      summary: 'Field extra Brethren beyond normal scenario crew caps and burn enemies with Blaze polearms.',
    },
    archetypes: [
      {
        id: 'caw_wordkeeper',
        name: 'Cawdor Word-Keeper',
        role: 'Leader',
        credits: 175,
        movement: 5,
        ws: '3+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '5+',
        cool: '6+',
        willpower: '6+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 2,
        skills: ['Inspirational'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Chainglaive', shortRange: 'E', longRange: '2"', shortAcc: '-', longAcc: '-', strength: 5, ap: -2, damage: 2, ammo: '-', traits: ['Melee', 'Rending', 'Versatile'], isMelee: true },
          { name: 'Reclaimed Autogun', shortRange: '8"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '5+', traits: ['Rapid Fire (1)'], isMelee: false },
        ],
      },
      {
        id: 'caw_firebrand',
        name: 'Cawdor Firebrand',
        role: 'Champion',
        credits: 165,
        movement: 5,
        ws: '3+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '6+',
        cool: '6+',
        willpower: '6+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Step Aside'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Long Rifle', shortRange: '24"', longRange: '48"', shortAcc: '-', longAcc: '+1', strength: 4, ap: -1, damage: 1, ammo: '4+', traits: ['Knockback'], isMelee: false },
        ],
      },
      {
        id: 'caw_brethren_blunder',
        name: 'Cawdor Brethren (Blunderpole)',
        role: 'Ganger',
        credits: 85,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '7+',
        cool: '7+',
        willpower: '6+',
        intelligence: '8+',
        armourSave: '6+',
        groupActivation: 0,
        skills: [],
        wargear: ['Flak Armour'],
        weapons: [
          { name: 'Polearm / Blunderbuss (Purgation)', shortRange: 'T', longRange: '-', shortAcc: '-', longAcc: '-', strength: 2, ap: 0, damage: 1, ammo: '6+', traits: ['Blaze', 'Template'], isMelee: false },
          { name: 'Polearm Blade', shortRange: 'E', longRange: '2"', shortAcc: '-', longAcc: '-', strength: 4, ap: 0, damage: 1, ammo: '-', traits: ['Melee', 'Versatile'], isMelee: true },
        ],
      },
      {
        id: 'caw_bonepicker',
        name: 'Cawdor Bonepicker',
        role: 'Juve',
        credits: 45,
        movement: 5,
        ws: '5+',
        bs: '5+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '9+',
        cool: '8+',
        willpower: '8+',
        intelligence: '9+',
        armourSave: '-',
        groupActivation: 0,
        skills: [],
        wargear: [],
        weapons: [
          { name: 'Stub Gun', shortRange: '6"', longRange: '12"', shortAcc: '+2', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '4+', traits: ['Pistol', 'Plentiful'], isMelee: false },
          { name: 'Flail', shortRange: 'E', longRange: '-', shortAcc: '+1', longAcc: '-', strength: 4, ap: 0, damage: 1, ammo: '-', traits: ['Entangle', 'Melee'], isMelee: true },
        ],
      },
    ],
  },
  {
    id: 'house_delaque',
    name: 'House Delaque',
    houseTag: 'Clan House · Shadow & Web Assassins',
    playstyle: 'Psychoteric whispers, Infiltrating Nacht-Ghul assassins, and auto-incapacitating Web Guns.',
    houseRule: {
      name: 'Silent Conspiracy & Web Weapons',
      summary: 'Web ignores Wounds & Armour (rolls straight on Injury-like Webbed status); dominate Pitch Black sectors.',
    },
    archetypes: [
      {
        id: 'del_master',
        name: 'Master of Shadow',
        role: 'Leader',
        credits: 210,
        movement: 5,
        ws: '3+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '3+',
        attacks: 2,
        leadership: '5+',
        cool: '6+',
        willpower: '6+',
        intelligence: '6+',
        armourSave: '5+',
        groupActivation: 2,
        skills: ['Infiltrate', 'Overwatch'],
        wargear: ['Mesh Armour', 'Photo-Goggles'],
        weapons: [
          { name: 'Web Gauntlet', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '-', traits: ['Melee', 'Web'], isMelee: true },
          { name: 'Flechette Pistol', shortRange: '4"', longRange: '12"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '5+', traits: ['Fleshbane', 'Pistol', 'Rapid Fire (1)'], isMelee: false },
        ],
      },
      {
        id: 'del_nachtghul',
        name: 'Delaque Nacht-Ghul',
        role: 'Champion',
        credits: 205,
        movement: 6,
        ws: '2+',
        bs: '5+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '2+',
        attacks: 3,
        leadership: '7+',
        cool: '5+',
        willpower: '6+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Spring Up', 'From the Shadows'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Shiver Sword', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 3, ap: -2, damage: 1, ammo: '-', traits: ['Backstab', 'Melee', 'Sever'], isMelee: true },
        ],
      },
      {
        id: 'del_phantom',
        name: 'Delaque Phantom (Web Gun)',
        role: 'Champion',
        credits: 215,
        movement: 5,
        ws: '4+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '3+',
        attacks: 2,
        leadership: '6+',
        cool: '6+',
        willpower: '6+',
        intelligence: '6+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Infiltrate'],
        wargear: ['Mesh Armour'],
        weapons: [
          { name: 'Web Gun', shortRange: 'T', longRange: '-', shortAcc: '-', longAcc: '-', strength: 5, ap: 0, damage: 1, ammo: '5+', traits: ['Template', 'Web'], isMelee: false },
        ],
      },
      {
        id: 'del_ghost',
        name: 'Delaque Ghost (Lasgun)',
        role: 'Ganger',
        credits: 75,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '7+',
        cool: '7+',
        willpower: '7+',
        intelligence: '6+',
        armourSave: '6+',
        groupActivation: 0,
        skills: [],
        wargear: ['Flak Armour'],
        weapons: [
          { name: 'Lasgun', shortRange: '18"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '2+', traits: ['Plentiful'], isMelee: false },
        ],
      },
    ],
  },
  {
    id: 'palanite_enforcers',
    name: 'Palanite Enforcers',
    houseTag: 'Imperial Law · Riot Control & Boltguns',
    playstyle: 'Heavily armoured Patrolmen & Subjugators with Concussion Carbines, Boltguns, and Vigilance Shields.',
    houseRule: {
      name: 'Precision Discipline & Riot Gear',
      summary: 'Start with free Flak/Layered Flak armour, Stub Guns, and high-impact Concussion & Bolt weaponry.',
    },
    archetypes: [
      {
        id: 'enf_captain',
        name: 'Palanite Captain',
        role: 'Leader',
        credits: 225,
        movement: 5,
        ws: '3+',
        bs: '3+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 3,
        leadership: '5+',
        cool: '6+',
        willpower: '6+',
        intelligence: '6+',
        armourSave: '4+',
        groupActivation: 2,
        skills: ['Got Your Six', 'Fast Shot'],
        wargear: ['Layered Flak (4+ vs Blast / 5+)'],
        weapons: [
          { name: 'Enforcer Boltgun', shortRange: '12"', longRange: '24"', shortAcc: '+1', longAcc: '-', strength: 4, ap: -1, damage: 2, ammo: '4+', traits: ['Rapid Fire (1)'], isMelee: false },
          { name: 'Shock Baton', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '-', traits: ['Melee', 'Parry', 'Shock'], isMelee: true },
        ],
      },
      {
        id: 'enf_subjugator',
        name: 'Subjugator Sergeant',
        role: 'Champion',
        credits: 210,
        movement: 4,
        ws: '3+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 2,
        initiative: '4+',
        attacks: 2,
        leadership: '6+',
        cool: '6+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '3+',
        groupActivation: 1,
        skills: ['Threat Response'],
        wargear: ['Layered Flak + Vigilance Assault Shield (3+ Front)'],
        weapons: [
          { name: 'SLHG Assault Ram (Grenade)', shortRange: '6"', longRange: '18"', shortAcc: '-', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '5+', traits: ['Blast (3")', 'Concussion', 'Knockback'], isMelee: false },
          { name: 'Assault Ram', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 5, ap: -1, damage: 2, ammo: '-', traits: ['Knockback', 'Melee'], isMelee: true },
        ],
      },
      {
        id: 'enf_patrolman',
        name: 'Palanite Patrolman (Concussion Carbine)',
        role: 'Ganger',
        credits: 105,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '4+',
        attacks: 1,
        leadership: '7+',
        cool: '7+',
        willpower: '7+',
        intelligence: '7+',
        armourSave: '5+',
        groupActivation: 0,
        skills: [],
        wargear: ['Flak Armour'],
        weapons: [
          { name: 'Concussion Carbine', shortRange: '9"', longRange: '18"', shortAcc: '+1', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '4+', traits: ['Blast (3")', 'Concussion', 'Seismic'], isMelee: false },
        ],
      },
    ],
  },
  {
    id: 'corpse_grinder_cult',
    name: 'Corpse Grinder Cult',
    houseTag: 'Chaos Cult · Terrifying Melee Fanatics',
    playstyle: 'Insane melee output, Terrifying Butcher Masks requiring Willpower checks to target, and Infiltrating Initiates.',
    houseRule: {
      name: 'First to the Fray & Cult Masks',
      summary: 'Enemies must pass Willpower tests to attack Butchers/Cutters; Initiates infiltrate with ranged harassment.',
    },
    archetypes: [
      {
        id: 'cgc_butcher',
        name: 'Corpse Grinder Butcher',
        role: 'Leader',
        credits: 235,
        movement: 5,
        ws: '2+',
        bs: '6+',
        strength: 4,
        toughness: 4,
        wounds: 3,
        initiative: '3+',
        attacks: 3,
        leadership: '5+',
        cool: '5+',
        willpower: '6+',
        intelligence: '8+',
        armourSave: '4+',
        groupActivation: 2,
        skills: ['Nerves of Steel', 'Avatar of Blood'],
        wargear: ['Butcher Mask (4+ & Terrifying)'],
        weapons: [
          { name: 'Paired Heavy Chain Cleavers', shortRange: 'E', longRange: '-', shortAcc: '-', longAcc: '-', strength: 5, ap: -2, damage: 2, ammo: '-', traits: ['Melee', 'Paired', 'Sever'], isMelee: true },
        ],
      },
      {
        id: 'cgc_cutter',
        name: 'Corpse Grinder Cutter',
        role: 'Champion',
        credits: 175,
        movement: 5,
        ws: '3+',
        bs: '6+',
        strength: 4,
        toughness: 3,
        wounds: 2,
        initiative: '3+',
        attacks: 2,
        leadership: '7+',
        cool: '6+',
        willpower: '7+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 1,
        skills: ['Slaughterborn'],
        wargear: ['Cutter Mask (5+ & Terrifying)'],
        weapons: [
          { name: 'Rotary Flensing Saw', shortRange: 'E', longRange: '2"', shortAcc: '-', longAcc: '-', strength: 5, ap: -2, damage: 2, ammo: '-', traits: ['Melee', 'Rending', 'Versatile'], isMelee: true },
        ],
      },
      {
        id: 'cgc_skinner',
        name: 'Corpse Grinder Skinner',
        role: 'Ganger',
        credits: 95,
        movement: 5,
        ws: '3+',
        bs: '6+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '3+',
        attacks: 2,
        leadership: '8+',
        cool: '6+',
        willpower: '7+',
        intelligence: '8+',
        armourSave: '5+',
        groupActivation: 0,
        skills: [],
        wargear: ['Skinner Mask (5+)'],
        weapons: [
          { name: 'Butcher’s Chain Cleaver', shortRange: 'E', longRange: '-', shortAcc: '+1', longAcc: '-', strength: 4, ap: -1, damage: 1, ammo: '-', traits: ['Melee', 'Rending'], isMelee: true },
        ],
      },
      {
        id: 'cgc_initiate',
        name: 'Corpse Grinder Initiate',
        role: 'Juve',
        credits: 55,
        movement: 5,
        ws: '4+',
        bs: '4+',
        strength: 3,
        toughness: 3,
        wounds: 1,
        initiative: '3+',
        attacks: 1,
        leadership: '9+',
        cool: '7+',
        willpower: '8+',
        intelligence: '8+',
        armourSave: '6+',
        groupActivation: 0,
        skills: ['Infiltrate'],
        wargear: ['Initiate Mask (6+)'],
        weapons: [
          { name: 'Stub Gun', shortRange: '6"', longRange: '12"', shortAcc: '+2', longAcc: '-', strength: 3, ap: 0, damage: 1, ammo: '4+', traits: ['Pistol', 'Plentiful'], isMelee: false },
          { name: 'Boning Sword', shortRange: 'E', longRange: '-', shortAcc: '+1', longAcc: '-', strength: 3, ap: -1, damage: 1, ammo: '-', traits: ['Melee', 'Parry'], isMelee: true },
        ],
      },
    ],
  },
];

export function getCustomNecromundaGangPacks(): NecromundaGangPack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_NECRO_PACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function registerCustomNecromundaGangPack(pack: NecromundaGangPack): NecromundaGangPack[] {
  const existing = getCustomNecromundaGangPacks().filter((p) => p.id !== pack.id);
  const updated = [...existing, pack];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CUSTOM_NECRO_PACKS_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  }
  return updated;
}

export function getAllNecromundaGangs(): NecromundaGangPack[] {
  const custom = getCustomNecromundaGangPacks();
  const byId = new Map<string, NecromundaGangPack>();
  for (const g of BUILTIN_NECROMUNDA_GANGS) byId.set(g.id, g);
  for (const c of custom) byId.set(c.id, c);
  return Array.from(byId.values());
}

export function instantiateNecromundaArchetype(
  arch: NecromundaArchetype,
  gangName: string,
  customName?: string
): NecromundaFighter {
  const uid = `nf_${arch.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: uid,
    archetypeId: arch.id,
    name: customName || arch.name,
    gang: gangName,
    role: arch.role,
    credits: arch.credits,
    movement: arch.movement,
    ws: arch.ws,
    bs: arch.bs,
    strength: arch.strength,
    toughness: arch.toughness,
    wounds: arch.wounds,
    currentWounds: arch.wounds,
    initiative: arch.initiative,
    attacks: arch.attacks,
    leadership: arch.leadership,
    cool: arch.cool,
    willpower: arch.willpower,
    intelligence: arch.intelligence,
    armourSave: arch.armourSave,
    fleshWounds: 0,
    status: 'standing',
    isReady: true,
    actionsRemaining: 2,
    isEngaged: false,
    isBlazing: false,
    isWebbed: false,
    groupActivation: arch.groupActivation,
    skills: [...arch.skills],
    wargear: [...arch.wargear],
    weapons: arch.weapons.map((w, idx) => ({
      ...w,
      id: `${uid}_w${idx}`,
      traits: [...w.traits],
      isOutOfAmmo: false,
    })),
  };
}

export interface NecromundaValidationResult {
  isValid: boolean;
  totalCredits: number;
  errors: string[];
  warnings: string[];
}

/**
 * Authentic Necromunda Gang Creation Legality Rules:
 * 1. Total Credits <= Credits Cap
 * 2. Exactly 1 Leader required
 * 3. Gang Hierarchy Rule: Gangers + Juves + Prospects must be >= Leader + Champions + Specialists
 * 4. Advisory: Max 2 Champions at gang founding, min 3 fighters recommended
 */
export function validateNecromundaGang(
  fighters: NecromundaFighter[],
  creditsCap: number = 1000
): NecromundaValidationResult {
  const totalCredits = fighters.reduce((s, f) => s + (f.credits || 0), 0);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (fighters.length === 0) {
    errors.push('Add at least 3 fighters to form a valid Underhive gang.');
  }
  if (totalCredits > creditsCap) {
    errors.push(`Gang exceeds ${creditsCap} Cr cap by ${totalCredits - creditsCap} Cr.`);
  }

  const leaders = fighters.filter((f) => f.role === 'Leader').length;
  const champions = fighters.filter((f) => f.role === 'Champion').length;
  const specialists = fighters.filter((f) => f.role === 'Specialist').length;
  const rankAndFile = fighters.filter((f) =>
    ['Ganger', 'Juve', 'Prospect'].includes(f.role)
  ).length;
  const hierarchyCount = leaders + champions + specialists;

  if (leaders === 0) {
    errors.push('Gang must include 1 Leader (e.g. Gang Queen, Forge Tyrant, Prime, Road Captain).');
  } else if (leaders > 1) {
    errors.push(`Only 1 Leader is permitted per gang (currently ${leaders}).`);
  }

  if (fighters.length > 0 && rankAndFile < hierarchyCount) {
    errors.push(
      `Gang Composition Rule: Gangers/Juves/Prospects (${rankAndFile}) must equal or exceed Leader + Champions + Specialists (${hierarchyCount}).`
    );
  }

  if (champions > 2) {
    warnings.push(
      `Founding Gang Advisory: Standard 1000 Cr gangs allow up to 2 Champions at creation (currently ${champions}).`
    );
  }
  if (fighters.length > 0 && fighters.length < 5) {
    warnings.push(
      `Small Crew (${fighters.length} fighters): Bottle Tests will become dangerous quickly after 1–2 casualties.`
    );
  }

  return {
    isValid: errors.length === 0,
    totalCredits,
    errors,
    warnings,
  };
}
