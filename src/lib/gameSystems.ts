// Tabletop Command - Scalable Multi-Game System Registry & Workspace Preference Manager
// Designed to scale seamlessly from 2 systems to 15+ tabletop wargames.

import { GameSystem, SiteFeatureFlags } from './types';

export interface GameSystemDefinition {
  id: GameSystem;
  name: string;
  shortName: string;
  edition: string;
  category: 'Sci-Fi' | 'Grimdark' | 'Fantasy' | 'Skirmish' | 'Historical';
  tagline: string;
  description: string;
  theme: 'starcraft' | 'w40k';
  accent: 'cyan' | 'amber';
  status: 'live' | 'beta';
  badgeText: string;
  demoRoomCode: string;
  demoLabel: string;
  defaultCapLabel: string;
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
      'Run StarCraft: TMG turn by turn at the table—track alternating activations, D6 combat rolls, dynamic Supply, AoE hazard tokens, and saved Terran, Zerg & Protoss lists.',
    theme: 'starcraft',
    accent: 'cyan',
    status: 'beta',
    badgeText: 'OPEN BETA',
    demoRoomCode: 'ZERG-89',
    demoLabel: 'Try SC:TMG Demo (ZERG-89)',
    defaultCapLabel: '1000 M',
    playModeSummary: {
      guided:
        'Step-by-step alternating activation walkthroughs, AoE tokens, Surge abilities, and automatic Supply tracking.',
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
      'Command your army across all 5 phases—track Command Points, Battle-shock tests, S vs T combat math, 44"×60" terrain deployments, and 8+ expandable factions.',
    theme: 'w40k',
    accent: 'amber',
    status: 'beta',
    badgeText: 'OPEN BETA',
    demoRoomCode: 'WAAAGH-42',
    demoLabel: 'Try 40k Demo (WAAAGH-42)',
    defaultCapLabel: '2000 pts',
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
];

export const ACTIVE_GAME_STORAGE_KEY = 'tabletop_command_active_game';
export const ACTIVE_GAME_PICKED_KEY = 'tabletop_command_game_picked';
export const GAME_CHANGED_EVENT = 'tabletop-game-changed';

export function isValidGameSystem(val: unknown): val is GameSystem {
  return GAME_SYSTEMS.some((g) => g.id === val);
}

export function getGameSystemDef(id: GameSystem): GameSystemDefinition {
  return GAME_SYSTEMS.find((g) => g.id === id) || GAME_SYSTEMS[0];
}

export function getEnabledGameSystems(settings?: SiteFeatureFlags | null): GameSystemDefinition[] {
  if (!settings) return GAME_SYSTEMS;
  return GAME_SYSTEMS.filter((g) => {
    if (!g.siteFlagKey) return true;
    return Boolean(settings[g.siteFlagKey]);
  });
}

export function applyGameTheme(system: GameSystem): void {
  if (typeof document === 'undefined') return;
  const def = getGameSystemDef(system);
  document.documentElement.dataset.gameTheme = def.theme;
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
