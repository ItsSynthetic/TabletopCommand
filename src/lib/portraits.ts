// Tabletop Command - StarCraft: TMG Faction Portrait Catalog & Profile Avatars
// 3 selectable portraits per race (1 default + 2 alternates), plus architecture for future Tournament Winner unlocks.

import { PreferredPortraits, StarCraftFaction, UserAccount } from './types';

export interface PortraitOption {
  id: string;
  faction: StarCraftFaction;
  name: string;
  title: string;
  imageUrl: string;
  isDefault?: boolean;
  locked?: boolean;
  unlockRequirement?: string;
}

export const FACTION_PORTRAITS: Record<StarCraftFaction, PortraitOption[]> = {
  Terran: [
    {
      id: 'terran_raynor',
      faction: 'Terran',
      name: 'Marine Commander',
      title: 'Dominion Vanguard (Default)',
      imageUrl: '/portraits/terran.jpg',
      isDefault: true,
    },
    {
      id: 'terran_ghost',
      faction: 'Terran',
      name: 'Ghost Operative',
      title: 'Covert Psionic Sniper',
      imageUrl: '/portraits/terran_ghost.jpg',
    },
    {
      id: 'terran_firebat',
      faction: 'Terran',
      name: 'Firebat Incinerator',
      title: 'Heavy Perdition Trooper',
      imageUrl: '/portraits/terran_firebat.jpg',
    },
  ],
  Zerg: [
    {
      id: 'zerg_kerrigan',
      faction: 'Zerg',
      name: 'Swarm Queen',
      title: 'Queen of Blades (Default)',
      imageUrl: '/portraits/zerg.jpg',
      isDefault: true,
    },
    {
      id: 'zerg_hydralisk',
      faction: 'Zerg',
      name: 'Hydralisk Alpha',
      title: 'Apex Brood Hunter',
      imageUrl: '/portraits/zerg_hydralisk.jpg',
    },
    {
      id: 'zerg_broodmother',
      faction: 'Zerg',
      name: 'Broodmother',
      title: 'Hive Cluster Matriarch',
      imageUrl: '/portraits/zerg_broodmother.jpg',
    },
  ],
  Protoss: [
    {
      id: 'protoss_artanis',
      faction: 'Protoss',
      name: 'Templar Executor',
      title: 'Daelaam Hierarch (Default)',
      imageUrl: '/portraits/protoss.jpg',
      isDefault: true,
    },
    {
      id: 'protoss_zeratul',
      faction: 'Protoss',
      name: 'Dark Prelate',
      title: 'Nerazim Shadow Assassin',
      imageUrl: '/portraits/protoss_zeratul.jpg',
    },
    {
      id: 'protoss_alarak',
      faction: 'Protoss',
      name: "Tal'darim Highlord",
      title: 'Ascendant Warlord',
      imageUrl: '/portraits/protoss_alarak.jpg',
    },
  ],
};

export const DEFAULT_PREFERRED_PORTRAITS: PreferredPortraits = {
  Terran: '/portraits/terran.jpg',
  Zerg: '/portraits/zerg.jpg',
  Protoss: '/portraits/protoss.jpg',
};

export const ALL_PORTRAITS: PortraitOption[] = [
  ...FACTION_PORTRAITS.Terran,
  ...FACTION_PORTRAITS.Zerg,
  ...FACTION_PORTRAITS.Protoss,
];

export function normalizeFaction(faction: string): StarCraftFaction {
  const f = faction.toLowerCase();
  if (f.includes('zerg') || f.includes('swarm') || f.includes('tyranid')) return 'Zerg';
  if (f.includes('protoss') || f.includes('necron') || f.includes('eldar') || f.includes('templar')) {
    return 'Protoss';
  }
  return 'Terran';
}

export function getPortraitForFaction(
  faction: string,
  preferred?: Partial<PreferredPortraits>,
  explicitOverride?: string
): PortraitOption {
  if (explicitOverride) {
    const found = ALL_PORTRAITS.find((p) => p.imageUrl === explicitOverride);
    if (found) return found;
  }
  const norm = normalizeFaction(faction);
  const prefUrl = preferred?.[norm];
  if (prefUrl) {
    const found = FACTION_PORTRAITS[norm].find((p) => p.imageUrl === prefUrl);
    if (found) return found;
  }
  return FACTION_PORTRAITS[norm][0];
}

/** Deterministic avatar for seeded/leaderboard players who haven't set a custom avatar */
export function getAvatarForPlayerName(name: string, explicitAvatar?: string): string {
  if (explicitAvatar) return explicitAvatar;
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return ALL_PORTRAITS[hash % ALL_PORTRAITS.length].imageUrl;
}

export function getUserAvatar(user: UserAccount | null | undefined): string {
  if (!user) return DEFAULT_PREFERRED_PORTRAITS.Terran;
  if (user.avatarUrl) return user.avatarUrl;
  if (user.preferredPortraits?.Terran) return user.preferredPortraits.Terran;
  return getAvatarForPlayerName(user.displayName);
}
