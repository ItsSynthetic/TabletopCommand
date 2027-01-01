// Tabletop Command - Scalable Multi-Game System Registry & Visual Workspace Manager
// Designed to scale seamlessly from 2 systems to 15+ tabletop wargames.

import { GameSystem, SiteFeatureFlags, VisualMode } from './types';

export interface GameSystemArtwork {
  heroBackdrop: string;
  tableScene: string;
  armoryScene: string;
}

export interface GameSystemDefinition {
  id: GameSystem;
  name: string;
  shortName: string;
  edition: string;
  category: 'Sci-Fi' | 'Grimdark' | 'Fantasy' | 'Skirmish' | 'Historical';
  tagline: string;
  description: string;
  theme: 'starcraft' | 'w40k' | 'necromunda';
  accent: 'cyan' | 'amber' | 'orange';
  status: 'live' | 'beta';
  badgeText: string;
  demoRoomCode: string;
  demoLabel: string;
  defaultCapLabel: string;
  artwork: GameSystemArtwork;
  playModeSummary: {
    guided: string;
    scorekeeper: string;
  };
  highlights: string[];
  siteFlagKey?: keyof SiteFeatureFlags;
}

export const GAME_SYSTEMS: GameSystemDefinition[] = [
  {
    id: 'starcraft_tmg',
    name: 'StarCraft: TMG',
    shortName: 'SC:TMG',
    edition: 'Core Rules v2.0',
    category: 'Sci-Fi',
    tagline: 'Alternating Activations · Dynamic Supply · Vespene Surge',
    description:
      'Master alternating activations, dynamic Supply casualties, AoE hazard tokens, and live 2-device matches right beside the battlemat.',
    theme: 'starcraft',
    accent: 'cyan',
    status: 'beta',
    badgeText: 'OPEN BETA',
    demoRoomCode: 'ZERG-89',
    demoLabel: 'Play SC:TMG Demo',
    defaultCapLabel: '1000 M',
    artwork: {
      heroBackdrop: '/themes/sc-hero.jpg',
      tableScene: '/themes/sc-table.jpg',
      armoryScene: '/themes/sc-armory.jpg',
    },
    playModeSummary: {
      guided:
        'Step-by-step alternating activations, AoE Flame Wall hazards, Shield Recharge, and automatic Supply tracking.',
      scorekeeper:
        'Fast table play: rapid VP & 3" objective matrix, Vespene Gas tallies, and compact squad casualties.',
    },
    highlights: [
      'Alternating unit activations & Strategic Passing',
      'Auto AoE hazard tokens, Shields & Rapid Regen',
      'Terran, Zerg & Protoss army builder + Map Guide',
    ],
  },
  {
    id: 'w40k_11e',
    name: 'Warhammer 40,000',
    shortName: 'WH40K',
    edition: '11th Edition · Matched Play',
    category: 'Grimdark',
    tagline: '5-Phase IGOUGO · Command CP · 100 VP Matched Play',
    description:
      'Command 8+ expandable factions through every battle round with S vs T combat math, 44"×60" terrain guides, Battle-shock tracking, and live 2-device sync.',
    theme: 'w40k',
    accent: 'amber',
    status: 'beta',
    badgeText: 'OPEN BETA',
    demoRoomCode: 'WAAAGH-42',
    demoLabel: 'Play 40k Demo',
    defaultCapLabel: '2000 pts',
    artwork: {
      heroBackdrop: '/themes/w40k-hero.jpg',
      tableScene: '/themes/w40k-table.jpg',
      armoryScene: '/themes/w40k-armory.jpg',
    },
    playModeSummary: {
      guided:
        'Full 5-phase walkthrough (Command → Fight), S vs T combat resolver, Battle-shock, Stratagems, and Secondaries.',
      scorekeeper:
        'Fast table play: rapid 50 Primary / 40 Secondary / 10 Paint matrix, CP counters, and instant Battle Report.',
    },
    highlights: [
      'Full 5-Phase assistant + Fights First sequencing',
      'Interactive S vs T, AP, Cover & Invuln resolver',
      '8 factions + Custom Units & JSON Pack expansion',
    ],
    siteFlagKey: 'enableW40k',
  },
  {
    id: 'necromunda',
    name: 'Necromunda',
    shortName: 'NECRO',
    edition: 'Underhive · Core Rules',
    category: 'Skirmish',
    tagline: 'Alternating & Group Activations · Pinning · Bottle & Injury Dice',
    description:
      'Lead your Underhive gang across Zone Mortalis corridors and Ash Wastes—track Priority, 2-action fighter activations, Pinning, Flesh Wounds, Ammo Checks, Bottle Tests, and 8+ expandable Houses.',
    theme: 'necromunda',
    accent: 'orange',
    status: 'beta',
    badgeText: 'OPEN BETA',
    demoRoomCode: 'HIVE-13',
    demoLabel: 'Play Necromunda Demo',
    defaultCapLabel: '1000 Cr',
    artwork: {
      heroBackdrop: '/themes/necro-hero.jpg',
      tableScene: '/themes/necro-table.jpg',
      armoryScene: '/themes/necro-armory.jpg',
    },
    playModeSummary: {
      guided:
        'Full 3-Phase walkthrough (Priority → Action → End), Group Activations, Pinning, Ammo & Injury Dice, and Auto Bottle Tests.',
      scorekeeper:
        'Fast skirmish & tournament tracker: VP scoring, Round tracking, Bottle thresholds, and instant gang casualties.',
    },
    highlights: [
      'Priority, 2-Action & Group Activation sequencing',
      'Auto Pinning, Flesh Wounds (-1 T), Ammo & Injury Dice',
      '8 Underhive Gangs + Custom Fighters & JSON Pack import',
    ],
    siteFlagKey: 'enableNecromunda',
  },
];

export const ACTIVE_GAME_STORAGE_KEY = 'tabletop_command_active_game';
export const ACTIVE_GAME_PICKED_KEY = 'tabletop_command_game_picked';
export const VISUAL_MODE_STORAGE_KEY = 'tabletop_command_visual_mode';
export const GAME_CHANGED_EVENT = 'tabletop-game-changed';
export const VISUAL_MODE_CHANGED_EVENT = 'tabletop-visual-mode-changed';

export function isValidGameSystem(val: unknown): val is GameSystem {
  return GAME_SYSTEMS.some((g) => g.id === val);
}

export function isValidVisualMode(val: unknown): val is VisualMode {
  return val === 'immersive' || val === 'simple';
}

export function getGameSystemDef(id: GameSystem): GameSystemDefinition {
  return GAME_SYSTEMS.find((g) => g.id === id) || GAME_SYSTEMS[0];
}

export function getEnabledGameSystems(settings?: SiteFeatureFlags | null): GameSystemDefinition[] {
  if (!settings) return GAME_SYSTEMS;
  return GAME_SYSTEMS.filter((g) => {
    if (!g.siteFlagKey) return true;
    const val = settings[g.siteFlagKey];
    return val === undefined ? true : Boolean(val);
  });
}

export function applyGameTheme(system: GameSystem): void {
  if (typeof document === 'undefined') return;
  const def = getGameSystemDef(system);
  document.documentElement.dataset.gameTheme = def.theme;
}

export function applyVisualMode(mode: VisualMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.visualMode = mode;
}

export function getVisualMode(): VisualMode {
  if (typeof window === 'undefined') return 'immersive';
  try {
    const raw = localStorage.getItem(VISUAL_MODE_STORAGE_KEY);
    if (isValidVisualMode(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'immersive';
}

export function setVisualMode(
  mode: VisualMode,
  options?: { syncCloud?: boolean }
): void {
  if (!isValidVisualMode(mode)) return;
  const syncCloud = options?.syncCloud !== false;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(VISUAL_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore
    }

    applyVisualMode(mode);
    window.dispatchEvent(new CustomEvent(VISUAL_MODE_CHANGED_EVENT, { detail: { mode } }));
    window.dispatchEvent(new Event('tabletop-settings-changed'));

    if (syncCloud) {
      fetch('/api/auth/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ visualMode: mode }),
      }).catch(() => {});
    }
  }
}

export function getActiveGameSystem(settings?: SiteFeatureFlags | null): GameSystem {
  const enabled = getEnabledGameSystems(settings);
  const fallback: GameSystem = enabled[0]?.id || 'starcraft_tmg';

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(ACTIVE_GAME_STORAGE_KEY);
    if (isValidGameSystem(raw) && enabled.some((g) => g.id === raw)) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function hasExplicitlyPickedGame(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(ACTIVE_GAME_PICKED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setActiveGameSystem(
  system: GameSystem,
  options?: { syncCloud?: boolean; markPicked?: boolean }
): void {
  if (!isValidGameSystem(system)) return;
  const syncCloud = options?.syncCloud !== false;
  const markPicked = options?.markPicked !== false;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ACTIVE_GAME_STORAGE_KEY, system);
      if (markPicked) {
        localStorage.setItem(ACTIVE_GAME_PICKED_KEY, '1');
      }
    } catch {
      // ignore storage errors
    }

    applyGameTheme(system);
    window.dispatchEvent(new CustomEvent(GAME_CHANGED_EVENT, { detail: { system } }));
    window.dispatchEvent(new Event('tabletop-settings-changed'));

    // Persist preference to Cloudflare D1 when user has an active account session
    if (syncCloud) {
      fetch('/api/auth/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ preferredGameSystem: system }),
      }).catch(() => {});
    }
  }
}
