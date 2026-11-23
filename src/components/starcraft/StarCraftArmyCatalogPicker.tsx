'use client';

import React, { useState, useEffect } from 'react';
import { StarCraftUnit, StarCraftFaction, UnitUpgrade, SavedArmy } from '@/lib/types';
import { SC_UNIT_CATALOG, SC_AVAILABLE_UPGRADES } from '@/lib/scUnitCatalog';
import { SAMPLE_STARCRAFT_ARMIES } from '@/lib/seedData';
import { STARCRAFT_COMBAT_TAGS } from '@/lib/constants';
import { validateStarCraftArmy } from '@/lib/starcraftEngine';
import { getSavedArmies, saveUserArmy, getCurrentUser } from '@/lib/storage';
import {
  Search,
  Plus,
  Trash2,
  Shield,
  Zap,
  Sword,
  Check,
  CheckCircle2,
  Sparkles,
  Info,
  Tag,
  Sliders,
  Bookmark,
  FolderOpen,
} from 'lucide-react';

interface StarCraftArmyCatalogPickerProps {
  faction: StarCraftFaction;
  playerName: string;
  currentUnits: StarCraftUnit[];
  mineralCap?: number;
  onSaveRoster: (units: StarCraftUnit[], faction: StarCraftFaction) => void;
  onCancel?: () => void;
}

export function StarCraftArmyCatalogPicker({
  faction: initialFaction,
  playerName,
  currentUnits,
  mineralCap = 1000,
  onSaveRoster,
  onCancel,
}: StarCraftArmyCatalogPickerProps) {
  const [faction, setFaction] = useState<StarCraftFaction>(initialFaction);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [armyUnits, setArmyUnits] = useState<StarCraftUnit[]>(currentUnits || []);

  // Currently inspected / configuring unit
  const [configuringUnit, setConfiguringUnit] = useState<StarCraftUnit | null>(null);
  const [activeUpgrades, setActiveUpgrades] = useState<UnitUpgrade[]>([]);
  const [customUpgradeName, setCustomUpgradeName] = useState('');
  const [customUpgradeCost, setCustomUpgradeCost] = useState<number>(25);

  // Saved Armies state
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);
  const [savedArmySearch, setSavedArmySearch] = useState('');
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [saveArmyName, setSaveArmyName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [ruleErrorToast, setRuleErrorToast] = useState('');

  useEffect(() => {
    const user = getCurrentUser();
    setSavedArmies(getSavedArmies('starcraft_tmg', user?.id));
  }, []);

  const showRuleError = (msg: string) => {
    setRuleErrorToast(msg);
    setTimeout(() => setRuleErrorToast(''), 3500);
  };

  // Quick 1-click Add Base Unit (enforces Unique Hero limit & Mineral Cap)
  const handleQuickAddBase = (unit: StarCraftUnit) => {
    const isHero = unit.name.toLowerCase().includes('(hero)');
    if (isHero && armyUnits.some((u) => u.name === unit.name)) {
      showRuleError(`Unique Hero Rule: You can only field 1x ${unit.name} per army.`);
      return;
    }
    const currentTotal = armyUnits.reduce((acc, u) => acc + u.mineralCost, 0);
    if (currentTotal + unit.mineralCost > mineralCap) {
      showRuleError(
        `Mineral Cap Reached: Adding ${unit.name} (${unit.mineralCost}M) would exceed ${mineralCap}M.`
      );
      return;
    }
    const baseCopy: StarCraftUnit = {
      ...unit,
      id: `squad_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      upgrades: [],
    };
    setArmyUnits((prev) => [...prev, baseCopy]);
  };

  // Load a saved army composition
  const handleLoadSavedArmy = (saved: SavedArmy) => {
    if (saved.scUnits && saved.scUnits.length > 0) {
      setFaction(saved.faction as StarCraftFaction);
      setArmyUnits(
        saved.scUnits.map((u, idx) => ({
          ...u,
          id: `loaded_${Date.now()}_${idx}`,
        }))
      );
      setShowSavedDrawer(false);
    }
  };

  // Save current composition to user's My Armies (enforces strict validation)
  const handleSaveCurrentArmy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveArmyName.trim()) return;
    const validation = validateStarCraftArmy(armyUnits, faction, mineralCap);
    if (!validation.valid) {
      showRuleError(validation.errors[0]);
      return;
    }
    const user = getCurrentUser();
    const saved = saveUserArmy({
      id: `army_${Date.now()}`,
      userId: user?.id || 'guest',
      name: saveArmyName.trim(),
      gameSystem: 'starcraft_tmg',
      faction,
      cap: mineralCap,
      scUnits: armyUnits,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setSavedArmies((prev) => [saved, ...prev]);
    setSaveArmyName('');
    setShowSaveInput(false);
    setSavedToast(`Saved "${saved.name}" to My Armies!`);
    setTimeout(() => setSavedToast(''), 2500);
  };

  const filteredSavedArmies = savedArmies.filter((a) => {
    const q = savedArmySearch.toLowerCase().trim();
    if (!q) return true;
    return (
      a.name.toLowerCase().includes(q) ||
      a.faction.toLowerCase().includes(q) ||
      (a.scUnits || []).some((u) => u.name.toLowerCase().includes(q))
    );
  });

  // Available units for chosen faction
  const factionUnits = SC_UNIT_CATALOG.filter((u) => u.faction === faction);
  const availableUpgrades = SC_AVAILABLE_UPGRADES[faction] || [];

  // Filter catalog by query and tags
  const filteredCatalog = factionUnits.filter((u) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.tags.some((t) => t.toLowerCase().includes(q)) ||
      u.abilities.some((a) => a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q));

    const matchesTag = selectedTag === 'All' || u.tags.includes(selectedTag as any);

    return matchesQuery && matchesTag;
  });

  // Calculate live totals for the army (u.mineralCost already includes attached upgrades)
  const totalMinerals = armyUnits.reduce((acc, u) => acc + u.mineralCost, 0);

  const totalSupply = armyUnits.reduce((acc, u) => acc + u.supplyCost, 0);

  // Load starter preset for current faction (optional quick-fill)
  const handleLoadPreset = () => {
    const preset = SAMPLE_STARCRAFT_ARMIES.find((a) => a.faction === faction);
    if (preset) {
      setArmyUnits(
        preset.units.map((u, idx) => ({
          ...u,
          id: `preset_${Date.now()}_${idx}`,
          upgrades: u.upgrades || [],
        }))
      );
    }
  };

  // Start configuring a unit from catalog
  const handleStartConfigure = (unit: StarCraftUnit) => {
    setConfiguringUnit({ ...unit });
    setActiveUpgrades([]);
  };

  // Toggle an upgrade on configuring unit
  const handleToggleUpgrade = (upgrade: UnitUpgrade) => {
    if (activeUpgrades.some((u) => u.id === upgrade.id)) {
      setActiveUpgrades(activeUpgrades.filter((u) => u.id !== upgrade.id));
    } else {
      setActiveUpgrades([...activeUpgrades, upgrade]);
    }
  };

  // Add custom addition (e.g. custom Bayonet or Shield)
  const handleAddCustomUpgrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUpgradeName.trim()) return;

    const custom: UnitUpgrade = {
      id: `custom_upg_${Date.now()}`,
      name: customUpgradeName.trim(),
      mineralCost: customUpgradeCost,
      effect: 'Custom unit wargear addition',
    };

    setActiveUpgrades([...activeUpgrades, custom]);
    setCustomUpgradeName('');
  };

  // Add configured squad to army
  const handleAddConfiguredSquad = () => {
    if (!configuringUnit) return;

    const upgradeMineralTotal = activeUpgrades.reduce((acc, u) => acc + u.mineralCost, 0);

    // Apply stat bonuses if upgrades contain them
    let extraHealth = 0;
    let extraShields = 0;
    let extraDamage = 0;

    activeUpgrades.forEach((u) => {
      if (u.name.toLowerCase().includes('shield')) extraShields += 2;
      if (u.name.toLowerCase().includes('bayonet') || u.name.toLowerCase().includes('armor') || u.name.toLowerCase().includes('plating')) {
        extraHealth += 1;
      }
      if (u.name.toLowerCase().includes('blade') || u.name.toLowerCase().includes('bayonet')) {
        extraDamage += 1;
      }
    });

    const isHero = configuringUnit.name.toLowerCase().includes('(hero)');
    if (isHero && armyUnits.some((u) => u.name === configuringUnit.name)) {
      showRuleError(`Unique Hero Rule: You can only field 1x ${configuringUnit.name} per army.`);
      return;
    }
    if (totalMinerals + configuringUnit.mineralCost + upgradeMineralTotal > mineralCap) {
      showRuleError(
        `Mineral Cap Reached: This unit (${configuringUnit.mineralCost + upgradeMineralTotal}M) would exceed ${mineralCap}M.`
      );
      return;
    }

    const newUnit: StarCraftUnit = {
      ...configuringUnit,
      id: `squad_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      mineralCost: configuringUnit.mineralCost + upgradeMineralTotal,
      healthPerModel: configuringUnit.healthPerModel + extraHealth,
      currentHealthOnActiveModel: configuringUnit.healthPerModel + extraHealth,
      shieldsPerModel: configuringUnit.shieldsPerModel ? configuringUnit.shieldsPerModel + extraShields : extraShields > 0 ? extraShields : undefined,
      currentShieldsOnActiveModel: configuringUnit.shieldsPerModel ? configuringUnit.shieldsPerModel + extraShields : extraShields > 0 ? extraShields : undefined,
      damage: configuringUnit.damage + extraDamage,
      upgrades: [...activeUpgrades],
    };

    setArmyUnits([...armyUnits, newUnit]);
    setConfiguringUnit(null);
    setActiveUpgrades([]);
  };

  // Remove squad from army
  const handleRemoveSquad = (unitId: string) => {
    setArmyUnits(armyUnits.filter((u) => u.id !== unitId));
  };

  const armyValidation = validateStarCraftArmy(armyUnits, faction, mineralCap);

  // Strictly Validated Confirm Roster (no bypass allowed)
  const handleConfirmRoster = () => {
    if (!armyValidation.valid) {
      showRuleError(armyValidation.errors[0]);
      return;
    }
    onSaveRoster(armyUnits, faction);
  };

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-cyan-500/30 bg-tactical-950 p-4 sm:p-6 shadow-2xl space-y-5 sm:space-y-6">
      {/* Header & Faction Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-tactical-800">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400">
            Searchable Unit Armory & Wargear Customizer
          </span>
          <h2 className="text-lg sm:text-xl font-black text-white">
            Build Army for {playerName}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Search units, attach additions (shields, bayonets, plating, abilities), and confirm your roster.
          </p>
        </div>

        {/* Faction Pills */}
        <div className="flex items-center space-x-1.5 p-1 rounded-2xl bg-tactical-900 border border-tactical-800">
          {(['Protoss', 'Terran', 'Zerg'] as StarCraftFaction[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                if (f !== faction && armyUnits.some((u) => u.faction !== f)) {
                  setArmyUnits([]);
                  showRuleError(`Switched to ${f} — cleared previous faction squads.`);
                }
                setFaction(f);
                setConfiguringUnit(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                faction === f
                  ? 'bg-cyan-500 text-tactical-950 shadow-md font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Main Builder Grid: Search Catalog on Left, Current Army List on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Search & Unit Catalog (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Search Bar & Tag Filters */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${faction} units (e.g. Goliath, Marine, Firebat, Siege Tank, Reaver, Stalker, Ravager, Defiler, Kerrigan)...`}
                className="w-full rounded-xl border border-tactical-700 bg-tactical-900 pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {/* Combat Tag Filter Pills */}
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {['All', 'Light', 'Armoured', 'Biological', 'Mechanical', 'Psionic', 'Massive'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={`px-2 py-0.5 rounded-lg font-medium transition-all ${
                    selectedTag === tag
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'bg-tactical-900 text-slate-400 border border-tactical-800 hover:text-white'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Unit Catalog Grid */}
          <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
            {filteredCatalog.map((unit) => {
              const isSelected = configuringUnit?.id === unit.id;
              return (
                <div
                  key={unit.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isSelected
                      ? 'border-cyan-400 bg-cyan-950/30 ring-1 ring-cyan-400'
                      : 'border-tactical-800 bg-tactical-900 hover:border-tactical-700'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-white">{unit.name}</span>
                        <span className="text-[10px] font-mono text-cyan-400 font-bold">
                          {unit.mineralCost} M
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          ({unit.supplyCost} Supply)
                        </span>
                      </div>

                      {/* Tags */}
                      <div className="flex flex-wrap gap-1 mt-1">
                        {unit.tags.map((t) => (
                          <span
                            key={t}
                            className={`text-[9px] px-1.5 py-0.2 rounded font-semibold border ${
                              STARCRAFT_COMBAT_TAGS[t]?.color || 'bg-tactical-800 text-slate-300'
                            }`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>

                      <div className="mt-1.5 text-[11px] text-slate-300 font-mono">
                        Models: {unit.modelCount} • HP: {unit.healthPerModel} {unit.shieldsPerModel ? `(+${unit.shieldsPerModel} Shield)` : ''} • Range: {unit.range}&quot; • Dmg: {unit.damage} • Spd: {unit.speed}&quot;
                      </div>

                      {unit.surge && (
                        <div className="mt-1.5 text-[10px] text-amber-300">
                          <strong>Surge:</strong> {unit.surge.name} ({unit.surge.effect})
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => handleQuickAddBase(unit)}
                        className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 transition-all"
                        title="Add default base unit immediately"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Base</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartConfigure(unit)}
                        className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold border border-cyan-500/30 transition-all"
                        title="Attach upgrades and additions before adding"
                      >
                        <Sliders className="h-3.5 w-3.5" />
                        <span>Customize</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* UNIT CUSTOMIZER & ADDITIONS DRAWER (When a unit is clicked) */}
          {configuringUnit && (
            <div className="p-4 rounded-2xl bg-cyan-950/20 border border-cyan-500/40 space-y-4">
              <div className="flex items-center justify-between border-b border-cyan-500/30 pb-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center space-x-1.5">
                    <Sliders className="h-4 w-4 text-cyan-400" />
                    <span>Customize Additions: {configuringUnit.name}</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Select wargear additions (shields, bayonets, plating, reactors)
                  </span>
                </div>
                <button
                  onClick={() => setConfiguringUnit(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>

              {/* Available Faction Wargear Upgrades */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-2">
                  Available Additions & Upgrades:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {availableUpgrades.map((upg) => {
                    const isAttached = activeUpgrades.some((u) => u.id === upg.id);
                    return (
                      <button
                        key={upg.id}
                        type="button"
                        onClick={() => handleToggleUpgrade(upg)}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                          isAttached
                            ? 'border-emerald-500 bg-emerald-950/40 text-emerald-200'
                            : 'border-tactical-800 bg-tactical-900 text-slate-300 hover:border-tactical-700'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span>{upg.name}</span>
                          <span className="font-mono text-[10px] text-amber-400">
                            +{upg.mineralCost} M
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{upg.effect}</p>
                        {isAttached && (
                          <div className="mt-1 flex items-center space-x-1 text-[10px] text-emerald-400 font-semibold">
                            <Check className="h-3 w-3" />
                            <span>Attached to Squad</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Wargear Addition Input */}
              <form onSubmit={handleAddCustomUpgrade} className="pt-2 border-t border-tactical-800">
                <span className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Add Custom Addition (e.g. Reinforced Bayonets, Custom Shields)
                </span>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={customUpgradeName}
                    onChange={(e) => setCustomUpgradeName(e.target.value)}
                    placeholder="Addition Name (e.g. Bayonets, Extra Shields)..."
                    className="flex-1 rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    value={customUpgradeCost}
                    onChange={(e) => setCustomUpgradeCost(parseInt(e.target.value, 10) || 0)}
                    placeholder="M Cost"
                    className="w-20 rounded-xl border border-tactical-700 bg-tactical-950 px-2.5 py-1.5 text-xs text-amber-400 font-mono focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-tactical-800 hover:bg-tactical-700 text-slate-200 text-xs font-bold border border-tactical-700"
                  >
                    Attach
                  </button>
                </div>
              </form>

              {/* Currently Attached Additions Preview */}
              {activeUpgrades.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {activeUpgrades.map((upg) => (
                    <button
                      key={upg.id}
                      type="button"
                      onClick={() => handleToggleUpgrade(upg)}
                      className="flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded-lg bg-emerald-950/60 text-emerald-300 border border-emerald-500/40 hover:bg-rose-950/60 hover:text-rose-300 hover:border-rose-500/40 transition-colors"
                      title="Click to remove addition"
                    >
                      <span>+{upg.name} ({upg.mineralCost}M)</span>
                      <span className="font-bold">×</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Add to Army Button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleAddConfiguredSquad}
                  className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-tactical-950 font-black text-xs shadow-md shadow-cyan-500/20"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    Add {configuringUnit.name} to Army (
                    {configuringUnit.mineralCost + activeUpgrades.reduce((s, u) => s + u.mineralCost, 0)} M)
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Confirmed Army List & Budget (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-3xl bg-tactical-900 border border-tactical-800 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-tactical-800">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  Confirmed Roster
                </span>
                <h3 className="text-sm font-bold text-white">{playerName}&apos;s Forces</h3>
              </div>
              <div className="text-right">
                <div
                  className={`font-mono text-base font-black ${
                    totalMinerals > mineralCap ? 'text-rose-400' : 'text-cyan-400'
                  }`}
                >
                  {totalMinerals} / {mineralCap} M
                </div>
                <span className="text-[10px] font-mono text-slate-400">Total Supply: {totalSupply}</span>
              </div>
            </div>

            {/* Quick Helpers: Load Saved Army / Starter Preset / Clear List */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => setShowSavedDrawer(!showSavedDrawer)}
                  className="flex items-center space-x-1 text-amber-400 hover:text-amber-300 font-semibold hover:underline"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>My Saved Armies ({savedArmies.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadPreset}
                  className="text-cyan-400 hover:text-cyan-300 font-semibold hover:underline"
                >
                  + Starter Preset
                </button>
              </div>
              {armyUnits.length > 0 && (
                <button
                  type="button"
                  onClick={() => setArmyUnits([])}
                  className="text-slate-400 hover:text-rose-400 hover:underline"
                >
                  Clear List
                </button>
              )}
            </div>

            {/* Searchable Saved Armies Drawer */}
            {showSavedDrawer && (
              <div className="p-3 rounded-2xl bg-tactical-950 border border-amber-500/30 space-y-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={savedArmySearch}
                    onChange={(e) => setSavedArmySearch(e.target.value)}
                    placeholder="Search saved armies by name, faction, or unit..."
                    className="w-full rounded-xl border border-tactical-700 bg-tactical-900 pl-8 pr-3 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
                {filteredSavedArmies.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic text-center py-2">
                    No saved armies found. Build one here or in &quot;My Armies&quot; and save it!
                  </p>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1.5">
                    {filteredSavedArmies.map((sa) => (
                      <button
                        key={sa.id}
                        type="button"
                        onClick={() => handleLoadSavedArmy(sa)}
                        className="w-full p-2 rounded-xl bg-tactical-900 hover:bg-tactical-800 border border-tactical-800 text-left flex items-center justify-between text-xs transition-colors"
                      >
                        <div>
                          <span className="font-bold text-white block">{sa.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {sa.faction} • {sa.scUnits?.length || 0} squads •{' '}
                            {(sa.scUnits || []).reduce((s, u) => s + u.mineralCost, 0)} M
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-400">Select</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Save Current Army to Profile */}
            {armyUnits.length > 0 && (
              <div className="pt-1">
                {!showSaveInput ? (
                  <button
                    type="button"
                    onClick={() => setShowSaveInput(true)}
                    className="flex items-center space-x-1.5 text-[11px] text-slate-300 hover:text-amber-300 font-medium"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-amber-400" />
                    <span>Save this composition to My Armies</span>
                  </button>
                ) : (
                  <form onSubmit={handleSaveCurrentArmy} className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={saveArmyName}
                      onChange={(e) => setSaveArmyName(e.target.value)}
                      placeholder="Army name (e.g. Raynor Mech 1000M)"
                      className="flex-1 rounded-xl border border-tactical-700 bg-tactical-950 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-tactical-950 text-xs font-bold"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSaveInput(false)}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      ×
                    </button>
                  </form>
                )}
                {savedToast && (
                  <p className="text-[11px] text-emerald-400 font-semibold mt-1">{savedToast}</p>
                )}
              </div>
            )}

            {/* Squads in Current Roster */}
            <div className="max-h-[380px] overflow-y-auto space-y-2 pr-1">
              {armyUnits.length === 0 ? (
                <div className="p-6 text-center text-slate-500 text-xs italic">
                  No squads added yet. Search or customize a squad on the left to add it!
                </div>
              ) : (
                armyUnits.map((u, idx) => (
                  <div
                    key={u.id}
                    className="p-3 rounded-2xl bg-tactical-950 border border-tactical-800 flex items-start justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center space-x-1.5 font-bold text-white">
                        <span>{idx + 1}.</span>
                        <span>{u.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {u.modelCount} Models • HP {u.healthPerModel} {u.shieldsPerModel ? `(+${u.shieldsPerModel} Shield)` : ''} • Supply: {u.supplyCost}
                      </div>

                      {/* Display attached wargear upgrades */}
                      {u.upgrades && u.upgrades.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {u.upgrades.map((upg, uIdx) => (
                            <span
                              key={uIdx}
                              className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-semibold"
                            >
                              +{upg.name} (+{upg.mineralCost}M)
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 shrink-0 ml-2">
                      <span className="font-mono font-bold text-cyan-400">{u.mineralCost} M</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSquad(u.id)}
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-tactical-900 transition-colors"
                        title="Remove squad"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Rules Validation Banner & Confirm Army Button */}
            <div className="pt-3 border-t border-tactical-800 space-y-2">
              {ruleErrorToast && (
                <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/50 text-[11px] text-rose-200 font-semibold">
                  {ruleErrorToast}
                </div>
              )}
              {!armyValidation.valid && armyUnits.length > 0 && (
                <div className="p-2.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-[11px] text-rose-300 space-y-1">
                  <span className="font-mono font-bold uppercase block">Army Rules Violation:</span>
                  {armyValidation.errors.map((err, i) => (
                    <p key={i}>• {err}</p>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={!armyValidation.valid}
                onClick={handleConfirmRoster}
                className="w-full flex items-center justify-center space-x-2 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-tactical-950 font-black text-xs shadow-lg shadow-cyan-500/20 transition-all"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>CONFIRM & DEPLOY {playerName.toUpperCase()}&apos;S ARMY</span>
              </button>

              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full mt-2 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
