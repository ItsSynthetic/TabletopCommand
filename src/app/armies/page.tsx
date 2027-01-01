'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  SavedArmy,
  GameSystem,
  UserAccount,
  StarCraftFaction,
  StarCraftUnit,
  W40kUnit,
  NecromundaFighter,
} from '@/lib/types';
import {
  getCurrentUser,
  getSavedArmies,
  saveUserArmy,
  deleteUserArmy,
  getSiteSettings,
} from '@/lib/storage';
import { GAME_CHANGED_EVENT, getActiveGameSystem } from '@/lib/gameSystems';
import { StarCraftArmyCatalogPicker } from '@/components/starcraft/StarCraftArmyCatalogPicker';
import { W40kRosterBuilder } from '@/components/w40k/W40kRosterBuilder';
import { NecromundaRosterBuilder } from '@/components/necromunda/NecromundaRosterBuilder';
import { AuthModal } from '@/components/AuthModal';
import { PageHeroBanner } from '@/components/PageHeroBanner';
import {
  Layers,
  Plus,
  Search,
  Trash2,
  Edit3,
  Shield,
  Radio,
  User,
  Bookmark,
} from 'lucide-react';

export default function MyArmiesPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserAccount | null>(null);
  const [armies, setArmies] = useState<SavedArmy[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGame, setActiveGame] = useState<GameSystem>('starcraft_tmg');
  const [filterSystem, setFilterSystem] = useState<'all' | GameSystem>('all');
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Builder modal state
  const [builderMode, setBuilderMode] = useState<'none' | GameSystem>('none');
  const [editingArmy, setEditingArmy] = useState<SavedArmy | null>(null);
  const [armyNameInput, setArmyNameInput] = useState('');
  const [mineralCapInput, setMineralCapInput] = useState<number>(1000);
  const [w40kPointsCapInput, setW40kPointsCapInput] = useState<number>(2000);
  const [necroCreditsCapInput, setNecroCreditsCapInput] = useState<number>(1000);
  const [w40kEnabled, setW40kEnabled] = useState<boolean>(true);
  const [necroEnabled, setNecroEnabled] = useState<boolean>(true);

  const reloadArmies = (activeUser: UserAccount | null) => {
    setArmies(getSavedArmies(undefined, activeUser?.id));
  };

  useEffect(() => {
    const initialSettings = getSiteSettings();
    const initialSys = getActiveGameSystem(initialSettings);
    setActiveGame(initialSys);
    setFilterSystem(initialSys);

    const syncData = () => {
      const u = getCurrentUser();
      const settings = getSiteSettings();
      setUser(u);
      setW40kEnabled(settings.enableW40k);
      setNecroEnabled(settings.enableNecromunda !== false);
      setActiveGame(getActiveGameSystem(settings));
      reloadArmies(u);
    };
    const onGameChange = () => {
      const sys = getActiveGameSystem(getSiteSettings());
      setActiveGame(sys);
      setFilterSystem(sys);
    };
    syncData();
    window.addEventListener('tabletop-settings-changed', syncData);
    window.addEventListener(GAME_CHANGED_EVENT, onGameChange);
    return () => {
      window.removeEventListener('tabletop-settings-changed', syncData);
      window.removeEventListener(GAME_CHANGED_EVENT, onGameChange);
    };
  }, []);

  const filteredArmies = armies.filter((a) => {
    if (filterSystem !== 'all' && a.gameSystem !== filterSystem) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const unitMatch =
      (a.scUnits || []).some((u) => u.name.toLowerCase().includes(q)) ||
      (a.w40kUnits || []).some((u) => u.name.toLowerCase().includes(q)) ||
      (a.necromundaFighters || []).some((f) => f.name.toLowerCase().includes(q));
    return (
      a.name.toLowerCase().includes(q) ||
      a.faction.toLowerCase().includes(q) ||
      unitMatch
    );
  });

  const handleSaveScArmy = (units: StarCraftUnit[], faction: StarCraftFaction) => {
    const saved = saveUserArmy({
      id: editingArmy?.id || `army_sc_${Date.now()}`,
      userId: user?.id || 'guest',
      name: armyNameInput.trim() || `${faction} Strike Force (${mineralCapInput} M)`,
      gameSystem: 'starcraft_tmg',
      faction,
      cap: mineralCapInput,
      scUnits: units,
      createdAt: editingArmy?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    reloadArmies(user);
    setBuilderMode('none');
    setEditingArmy(null);
    setArmyNameInput('');
  };

  const handleSaveW40kArmy = (
    units: W40kUnit[],
    name: string,
    faction: string,
    detachment?: string
  ) => {
    saveUserArmy({
      id: editingArmy?.id || `army_40k_${Date.now()}`,
      userId: user?.id || 'guest',
      name: armyNameInput.trim() || name || `${faction} Strike Force`,
      gameSystem: 'w40k_11e',
      faction,
      detachment,
      cap: w40kPointsCapInput,
      w40kUnits: units,
      createdAt: editingArmy?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    reloadArmies(user);
    setBuilderMode('none');
    setEditingArmy(null);
    setArmyNameInput('');
  };

  const handleSaveNecroGang = (
    fighters: NecromundaFighter[],
    gangName: string,
    houseName: string
  ) => {
    saveUserArmy({
      id: editingArmy?.id || `army_necro_${Date.now()}`,
      userId: user?.id || 'guest',
      name: armyNameInput.trim() || gangName || `${houseName} Gang`,
      gameSystem: 'necromunda',
      faction: houseName,
      cap: necroCreditsCapInput,
      necromundaFighters: fighters,
      createdAt: editingArmy?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    reloadArmies(user);
    setBuilderMode('none');
    setEditingArmy(null);
    setArmyNameInput('');
  };

  const handleDelete = (id: string) => {
    if (confirm('Delete this saved army composition?')) {
      deleteUserArmy(id);
      reloadArmies(user);
    }
  };

  const handleStartEdit = (army: SavedArmy) => {
    setEditingArmy(army);
    setArmyNameInput(army.name);
    if (army.gameSystem === 'starcraft_tmg') {
      setMineralCapInput(army.cap || 1000);
    } else if (army.gameSystem === 'necromunda') {
      setNecroCreditsCapInput(army.cap || 1000);
    } else {
      setW40kPointsCapInput(army.cap || 2000);
    }
    setBuilderMode(army.gameSystem);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Cinematic Armory Banner */}
      <PageHeroBanner
        scene="armory"
        eyebrow="Army Builder & Saved Rosters"
        title="My Armies"
        description="Build, validate, import, and save your army lists so you can load them in one tap inside any live match table."
        actions={
          <>
            {!user && (
              <button
                onClick={() => setShowAuthModal(true)}
                className="flex items-center space-x-1.5 px-4 py-2.5 rounded-md bg-black/60 hover:bg-black/80 text-slate-200 border border-white/20 text-xs font-mono font-bold uppercase backdrop-blur-md"
              >
                <User className="h-4 w-4 text-[#d99b26]" />
                <span>Sign In</span>
              </button>
            )}
            <button
              onClick={() => {
                setEditingArmy(null);
                setArmyNameInput('');
                setMineralCapInput(1000);
                setBuilderMode('starcraft_tmg');
              }}
              className={`flex items-center space-x-1.5 px-4 py-2.5 rounded-md font-mono font-black text-xs uppercase transition-all ${
                activeGame === 'starcraft_tmg'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-[#051018] shadow-lg'
                  : 'bg-black/60 hover:bg-black/80 text-cyan-300 border border-cyan-400/40 backdrop-blur-md'
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>New StarCraft Army</span>
            </button>
            {w40kEnabled && (
              <button
                onClick={() => {
                  setEditingArmy(null);
                  setArmyNameInput('');
                  setW40kPointsCapInput(2000);
                  setBuilderMode('w40k_11e');
                }}
                className={`flex items-center space-x-1.5 px-4 py-2.5 rounded-md font-mono font-black text-xs uppercase transition-all ${
                  activeGame === 'w40k_11e'
                    ? 'bg-gradient-to-r from-[#d99b26] to-[#ebb74d] text-[#110c07] shadow-lg'
                    : 'bg-black/60 hover:bg-black/80 text-[#f0be59] border border-[#d99b26]/50 backdrop-blur-md'
                }`}
              >
                <Plus className="h-4 w-4" />
                <span>New 40k Army</span>
              </button>
            )}
            {necroEnabled && (
              <button
                onClick={() => {
                  setEditingArmy(null);
                  setArmyNameInput('');
                  setNecroCreditsCapInput(1000);
                  setBuilderMode('necromunda');
                }}
                className={`flex items-center space-x-1.5 px-4 py-2.5 rounded-md font-mono font-black text-xs uppercase transition-all ${
                  activeGame === 'necromunda'
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-[#120b07] shadow-lg'
                    : 'bg-black/60 hover:bg-black/80 text-orange-300 border border-orange-500/50 backdrop-blur-md'
                }`}
              >
                <Plus className="h-4 w-4" />
                <span>New Necromunda Gang</span>
              </button>
            )}
          </>
        }
      />

      {/* Active Army Builder View */}
      {builderMode !== 'none' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-tactical-800 bg-tactical-950 p-4 flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                {builderMode === 'necromunda' ? 'Saved Gang Name' : 'Saved Army Name'}
              </label>
              <input
                type="text"
                value={armyNameInput}
                onChange={(e) => setArmyNameInput(e.target.value)}
                placeholder={
                  builderMode === 'necromunda'
                    ? 'e.g. Sump Vipers (House Escher 1000 Cr)'
                    : 'e.g. Raynor Goliath Mech (1000 M)'
                }
                className="w-full rounded-xl border border-tactical-700 bg-tactical-900 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {builderMode === 'starcraft_tmg' ? (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Mineral Limit
                </label>
                <div className="flex items-center space-x-1.5">
                  {[500, 1000, 1500, 2000].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setMineralCapInput(cap)}
                      className={`px-2.5 py-2 rounded-xl text-xs font-mono font-bold border ${
                        mineralCapInput === cap
                          ? 'bg-cyan-500 text-tactical-950 border-cyan-400'
                          : 'bg-tactical-900 text-slate-400 border-tactical-700 hover:text-white'
                      }`}
                    >
                      {cap} M
                    </button>
                  ))}
                </div>
              </div>
            ) : builderMode === 'necromunda' ? (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Gang Credits Budget (Cr)
                </label>
                <div className="flex items-center space-x-1.5">
                  {[500, 1000, 1250, 1500, 2000].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setNecroCreditsCapInput(cap)}
                      className={`px-2.5 py-2 rounded-sm text-xs font-mono font-bold border ${
                        necroCreditsCapInput === cap
                          ? 'bg-orange-500 text-[#120b07] border-orange-400'
                          : 'bg-[#101418] text-slate-400 border-[#2b3440] hover:text-white'
                      }`}
                    >
                      {cap} Cr
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Points Limit (Battle Size)
                </label>
                <div className="flex items-center space-x-1.5">
                  {[500, 1000, 2000, 3000].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setW40kPointsCapInput(cap)}
                      className={`px-2.5 py-2 rounded-sm text-xs font-mono font-bold border ${
                        w40kPointsCapInput === cap
                          ? 'bg-[#d99b26] text-[#101418] border-[#d99b26]'
                          : 'bg-[#101418] text-slate-400 border-[#2b3440] hover:text-white'
                      }`}
                    >
                      {cap} pts
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {builderMode === 'starcraft_tmg' ? (
            <StarCraftArmyCatalogPicker
              faction={(editingArmy?.faction as StarCraftFaction) || 'Terran'}
              playerName={user?.displayName || 'Commander'}
              currentUnits={editingArmy?.scUnits || []}
              mineralCap={mineralCapInput}
              onSaveRoster={handleSaveScArmy}
              onCancel={() => {
                setBuilderMode('none');
                setEditingArmy(null);
              }}
            />
          ) : builderMode === 'necromunda' ? (
            <NecromundaRosterBuilder
              currentFighters={editingArmy?.necromundaFighters || []}
              initialGang={editingArmy?.faction}
              initialGangName={armyNameInput || editingArmy?.name}
              creditsCap={necroCreditsCapInput}
              onSaveRoster={handleSaveNecroGang}
              onCancel={() => {
                setBuilderMode('none');
                setEditingArmy(null);
              }}
            />
          ) : (
            <W40kRosterBuilder
              currentUnits={editingArmy?.w40kUnits || []}
              initialFaction={editingArmy?.faction}
              initialDetachment={editingArmy?.detachment}
              initialArmyName={armyNameInput || editingArmy?.name}
              pointsCap={w40kPointsCapInput}
              onSaveRoster={handleSaveW40kArmy}
              onCancel={() => {
                setBuilderMode('none');
                setEditingArmy(null);
              }}
            />
          )}
        </div>
      )}

      {/* Search & Filter Saved Armies */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tactical-800 bg-tactical-950 p-4 shadow-xl">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved armies & gangs by name, faction, or fighter (e.g. Escher, Goliath, Stalker)..."
            className="w-full rounded-xl border border-tactical-700 bg-tactical-900 pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-tactical-900 border border-tactical-800 text-xs">
          {(['all', 'starcraft_tmg', 'w40k_11e', 'necromunda'] as const).map((sys) => (
            <button
              key={sys}
              onClick={() => setFilterSystem(sys)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                filterSystem === sys
                  ? 'bg-tactical-800 text-amber-400 border border-amber-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {sys === 'all'
                ? 'All Systems'
                : sys === 'starcraft_tmg'
                  ? 'StarCraft: TMG'
                  : sys === 'necromunda'
                    ? 'Necromunda'
                    : 'Warhammer 40k'}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Armies Grid */}
      {filteredArmies.length === 0 ? (
        <div className="rounded-3xl border border-tactical-800 bg-tactical-950 p-12 text-center space-y-3">
          <Bookmark className="h-10 w-10 text-slate-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No Saved Rosters Yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click <strong>New StarCraft Army</strong>, <strong>New 40k Army</strong>, or <strong>New Necromunda Gang</strong> above to build and save rosters for 1-tap loading at any table!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredArmies.map((army) => {
            const isSc = army.gameSystem === 'starcraft_tmg';
            const isNecro = army.gameSystem === 'necromunda';
            const totalCost = isNecro
              ? (army.necromundaFighters || []).reduce((s, f) => s + f.credits, 0)
              : isSc
                ? (army.scUnits || []).reduce((s, u) => s + u.mineralCost, 0)
                : (army.w40kUnits || []).reduce((s, u) => s + u.points, 0);
            const unitCount = isNecro
              ? army.necromundaFighters?.length || 0
              : isSc
                ? army.scUnits?.length || 0
                : army.w40kUnits?.length || 0;

            return (
              <div
                key={army.id}
                className="p-5 rounded-3xl border border-tactical-800 bg-tactical-950 hover:border-tactical-700 transition-all shadow-xl flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        isNecro
                          ? 'border-orange-500/40 bg-orange-950/35 text-orange-300'
                          : isSc
                            ? 'border-cyan-500/40 bg-cyan-950/30 text-cyan-300'
                            : 'border-amber-500/40 bg-amber-950/30 text-amber-300'
                      }`}
                    >
                      {isNecro ? 'Necromunda Underhive' : isSc ? 'StarCraft: TMG' : 'Warhammer 40k 11th'}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-300">
                      {totalCost} / {army.cap} {isNecro ? 'Cr' : isSc ? 'M' : 'pts'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white">{army.name}</h3>
                  <p className="text-xs text-slate-400 mb-3">
                    {army.faction}
                    {!isSc && !isNecro && army.detachment ? ` · ${army.detachment}` : ''} • {unitCount}{' '}
                    {isNecro ? 'Fighters' : isSc ? 'Squads' : 'Units'}
                  </p>

                  <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                    {isNecro &&
                      (army.necromundaFighters || []).map((f) => (
                        <div key={f.id} className="text-[11px] text-slate-300 flex justify-between">
                          <span className="truncate">
                            {f.name} <span className="text-slate-500">({f.role})</span>
                          </span>
                          <span className="font-mono text-orange-400 shrink-0 ml-2">{f.credits} Cr</span>
                        </div>
                      ))}
                    {isSc &&
                      (army.scUnits || []).map((u) => (
                        <div key={u.id} className="text-[11px] text-slate-300 flex justify-between">
                          <span className="truncate">{u.name}</span>
                          <span className="font-mono text-cyan-400 shrink-0 ml-2">{u.mineralCost} M</span>
                        </div>
                      ))}
                    {!isSc &&
                      !isNecro &&
                      (army.w40kUnits || []).map((u) => (
                        <div key={u.id} className="text-[11px] text-slate-300 flex justify-between">
                          <span className="truncate">{u.name}</span>
                          <span className="font-mono text-amber-400 shrink-0 ml-2">{u.points} pts</span>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-tactical-800 flex items-center justify-between">
                  <button
                    onClick={() => handleStartEdit(army)}
                    className="flex items-center space-x-1 text-xs font-bold text-cyan-400 hover:text-cyan-300"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit List</span>
                  </button>

                  <button
                    onClick={() => handleDelete(army.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-tactical-900"
                    title="Delete army"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthChange={(u) => {
            setUser(u);
            reloadArmies(u);
          }}
        />
      )}
    </div>
  );
}
