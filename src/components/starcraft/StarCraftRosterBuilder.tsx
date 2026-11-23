'use client';

import React from 'react';
import { StarCraftUnit, StarCraftFaction } from '@/lib/types';
import { StarCraftArmyCatalogPicker } from './StarCraftArmyCatalogPicker';

interface StarCraftRosterBuilderProps {
  currentUnits: StarCraftUnit[];
  mineralCap?: number;
  onSaveRoster: (units: StarCraftUnit[], rosterName: string, faction: string) => void;
  onCancel?: () => void;
}

export function StarCraftRosterBuilder({
  currentUnits,
  mineralCap = 1000,
  onSaveRoster,
  onCancel,
}: StarCraftRosterBuilderProps) {
  const initialFaction = currentUnits[0]?.faction || 'Protoss';

  return (
    <StarCraftArmyCatalogPicker
      faction={initialFaction}
      playerName="Active Player"
      currentUnits={currentUnits}
      mineralCap={mineralCap}
      onSaveRoster={(customizedUnits, newFaction) => {
        onSaveRoster(customizedUnits, `${newFaction} Strike Force`, newFaction);
      }}
      onCancel={onCancel}
    />
  );
}
