'use client';

import React, { useState, useMemo } from 'react';
import { W40kUnit } from '@/lib/types';
import {
  getAllW40kFactions,
  instantiateW40kDatasheet,
  registerCustomW40kFactionPack,
  validateW40kArmy,
  W40K_CATALOG_VERSION,
  W40kFactionDefinition,
} from '@/lib/w40kCatalog';
import {
  Shield,
  Plus,
  Trash2,
  Check,
  Search,
  Crown,
  AlertTriangle,
  CheckCircle2,
  Upload,
  Sparkles,
  FileJson,
} from 'lucide-react';

interface W40kRosterBuilderProps {
  currentUnits: W40kUnit[];
  initialFaction?: string;
  initialDetachment?: string;
  initialArmyName?: string;
  pointsCap?: number;
  onSaveRoster: (
    units: W40kUnit[],
    armyName: string,
    faction: string,
    detachment?: string
  ) => void;
  onCancel?: () => void;
}

const ROLES = [
  'All',
  'Character',
  'Battleline',
  'Infantry',
  'Mounted',
  'Monster',
  'Vehicle',
  'Dedicated Transport',
] as const;

export function W40kRosterBuilder({
  currentUnits,
  initialFaction,
  initialDetachment,
  initialArmyName,
  pointsCap = 2000,
  onSaveRoster,
  onCancel,
}: W40kRosterBuilderProps) {
  const [factions, setFactions] = useState<W40kFactionDefinition[]>(() => getAllW40kFactions());
  const defaultFactionObj =
    factions.find((f) => f.name.toLowerCase() === (initialFaction || '').toLowerCase()) ||
    factions[0];

  const [selectedFactionId, setSelectedFactionId] = useState<string>(defaultFactionObj.id);
  const activeFaction = useMemo(
    () => factions.find((f) => f.id === selectedFactionId) || factions[0],
    [factions, selectedFactionId]
  );

  const [detachment, setDetachment] = useState<string>(
    initialDetachment || activeFaction.detachments[0]?.name || ''
  );
  const [armyName, setArmyName] = useState<string>(
    initialArmyName || `${activeFaction.name} Strike Force`
  );
  const [units, setUnits] = useState<W40kUnit[]>(currentUnits);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [showCustomUnit, setShowCustomUnit] = useState(false);

  // Custom new-release unit creator state
  const [customName, setCustomName] = useState('');
  const [customRole, setCustomRole] = useState<W40kUnit['role']>('Infantry');
  const [customModels, setCustomModels] = useState(5);
  const [customPoints, setCustomPoints] = useState(100);
  const [customToughness, setCustomToughness] = useState(4);
  const [customWounds, setCustomWounds] = useState(2);
  const [customSave, setCustomSave] = useState('3+');
  const [customInvuln, setCustomInvuln] = useState('');
  const [customOc, setCustomOc] = useState(2);

  const activeDetachmentObj =
    activeFaction.detachments.find((d) => d.name === detachment) || activeFaction.detachments[0];

  const validation = useMemo(() => validateW40kArmy(units, pointsCap), [units, pointsCap]);

  const filteredDatasheets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeFaction.datasheets.filter((d) => {
      if (roleFilter !== 'All' && d.role !== roleFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.keywords.some((k) => k.toLowerCase().includes(q)) ||
        d.abilities.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [activeFaction, searchTerm, roleFilter]);

  const handleSelectFaction = (fid: string) => {
    const nextFac = factions.find((f) => f.id === fid);
    if (!nextFac) return;
    setSelectedFactionId(fid);
    setDetachment(nextFac.detachments[0]?.name || '');
    if (!initialArmyName) {
      setArmyName(`${nextFac.name} Force`);
    }
  };

  const handleAddDatasheet = (ds: W40kFactionDefinition['datasheets'][number]) => {
    const inst = instantiateW40kDatasheet(ds, activeFaction.name);
    // Auto-designate first Character as Warlord
    if (
      (inst.role === 'Character' || inst.keywords.includes('CHARACTER')) &&
      !units.some((u) => u.isWarlord)
    ) {
      inst.isWarlord = true;
    }
    setUnits((prev) => [...prev, inst]);
  };

  const handleAddCustomUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const uid = `custom_40k_${Date.now()}`;
    const unit: W40kUnit = {
      id: uid,
      datasheetId: uid,
      name: customName.trim(),
      faction: activeFaction.name,
      role: customRole,
      modelCount: Math.max(1, customModels),
      initialModelCount: Math.max(1, customModels),
      movement: '6"',
      woundsPerModel: Math.max(1, customWounds),
      currentWoundsOnActiveModel: Math.max(1, customWounds),
      toughness: Math.max(1, customToughness),
      save: customSave || '3+',
      invulnerableSave: customInvuln.trim() || undefined,
      leadership: 6,
      oc: Math.max(0, customOc),
      points: Math.max(0, customPoints),
      isWarlord: customRole === 'Character' && !units.some((u) => u.isWarlord),
      abilities: ['Custom / New Release Datasheet'],
      keywords: [customRole.toUpperCase(), activeFaction.name.toUpperCase()],
      weapons: [
        {
          id: `${uid}_w1`,
          name: 'Primary Weapon',
          range: '24"',
          attacks: '2',
          bsWs: '3+',
          strength: 4,
          ap: 1,
          damage: '1',
          keywords: [],
        },
      ],
      isBattleShocked: false,
      hasFightsFirst: false,
      hasCharged: false,
      hasActedInPhase: false,
      inReserves: false,
      hasDeepStrike: false,
      advancedThisTurn: false,
      fellBackThisTurn: false,
      remainedStationary: true,
    };
    setUnits((prev) => [...prev, unit]);
    setCustomName('');
    setShowCustomUnit(false);
  };

  const handleToggleWarlord = (unitId: string) => {
    setUnits((prev) =>
      prev.map((u) => ({
        ...u,
        isWarlord: u.id === unitId,
      }))
    );
  };

  const handleRemoveUnit = (id: string) => {
    setUnits((prev) => prev.filter((u) => u.id !== id));
  };

  const handleImport = () => {
    setImportMessage(null);
    if (!importText.trim()) return;
    try {
      const parsed = JSON.parse(importText);
      // Case A: Custom Faction Expansion Pack JSON
      if (parsed.id && parsed.name && Array.isArray(parsed.datasheets)) {
        const updatedFactions = registerCustomW40kFactionPack(parsed as W40kFactionDefinition);
        setFactions(updatedFactions);
        setSelectedFactionId(parsed.id);
        setDetachment(parsed.detachments?.[0]?.name || '');
        setImportMessage(`Added custom faction pack "${parsed.name}" (${parsed.datasheets.length} datasheets)!`);
        setImportText('');
        return;
      }
      // Case B: Roster JSON
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.units) ? parsed.units : null;
      if (list) {
        setUnits(list);
        if (parsed.name) setArmyName(parsed.name);
        setShowImportPanel(false);
        return;
      }
    } catch {
      // Case C: BattleScribe / New Recruit plain-text list parser
      const lines = importText.split('\n').filter((l) => l.trim().length > 0);
      const parsedUnits: W40kUnit[] = [];
      lines.forEach((line, idx) => {
        const ptsMatch = line.match(/\[(\d+)\s*pts\]/i) || line.match(/\((\d+)\s*pts\)/i);
        if (!ptsMatch) return;
        const points = parseInt(ptsMatch[1], 10);
        const namePart = line.split('[')[0].split('(')[0].replace(/^[+\-*•\s]+/, '').trim();
        if (namePart.length < 2) return;

        // Try matching a known datasheet first for full stats & weapons!
        const matched = activeFaction.datasheets.find(
          (d) =>
            d.name.toLowerCase() === namePart.toLowerCase() ||
            namePart.toLowerCase().includes(d.name.toLowerCase())
        );
        if (matched) {
          const inst = instantiateW40kDatasheet(matched, activeFaction.name);
          inst.points = points;
          parsedUnits.push(inst);
        } else {
          const isChar = /captain|lord|boss|farseer|overlord|commander|tyrant|solar/i.test(namePart);
          parsedUnits.push({
            id: `imp_${idx}_${Date.now()}`,
            name: namePart,
            faction: activeFaction.name,
            role: isChar ? 'Character' : 'Infantry',
            modelCount: isChar ? 1 : 5,
            initialModelCount: isChar ? 1 : 5,
            movement: '6"',
            woundsPerModel: isChar ? 5 : 2,
            currentWoundsOnActiveModel: isChar ? 5 : 2,
            toughness: 4,
            save: '3+',
            leadership: 6,
            oc: isChar ? 1 : 2,
            points,
            keywords: [isChar ? 'CHARACTER' : 'INFANTRY', activeFaction.name.toUpperCase()],
            weapons: [],
            isBattleShocked: false,
            hasFightsFirst: false,
            hasCharged: false,
            hasActedInPhase: false,
            inReserves: false,
            hasDeepStrike: /terminator|crisis|jump/i.test(namePart),
            advancedThisTurn: false,
            fellBackThisTurn: false,
            remainedStationary: true,
          });
        }
      });

      if (parsedUnits.length > 0) {
        setUnits(parsedUnits);
        setShowImportPanel(false);
        return;
      }
      setImportMessage('No units recognized. Use BattleScribe/New Recruit lines with (100 pts) or a Faction Pack JSON.');
    }
  };

  return (
    <div className="tabletop-card rounded-md p-4 sm:p-5 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2b3440]">
        <div>
          <div className="flex items-center space-x-2">
            <Shield className="h-4 w-4 text-[#d99b26]" />
            <h3 className="text-sm font-mono font-black uppercase tracking-wider text-white">
              Warhammer 40,000 Army Forge
            </h3>
            <span className="px-1.5 py-0.5 rounded-sm bg-[#202730] border border-[#3a4654] font-mono text-[9px] text-slate-400">
              Catalog v{W40K_CATALOG_VERSION} · {factions.length} Factions
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Select a Faction &amp; Detachment, add datasheets, or create/import new codex releases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomUnit((v) => !v)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-[#d99b26] border border-[#d99b26]/40 text-xs font-mono font-bold uppercase"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Custom / New Release Unit</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImportPanel((v) => !v)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#1b222c] hover:bg-[#26303e] text-slate-200 border border-[#323d4b] text-xs font-mono font-bold uppercase"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            <span>Import List / Faction JSON</span>
          </button>
        </div>
      </div>

      {/* Import List or Expandable Faction JSON Pack */}
      {showImportPanel && (
        <div className="p-4 rounded-sm bg-[#11151b] border border-sky-500/40 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase text-sky-300 flex items-center space-x-1.5">
              <FileJson className="h-3.5 w-3.5" />
              <span>Paste BattleScribe / New Recruit List OR Custom Faction Expansion Pack JSON</span>
            </span>
          </div>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'Captain in Terminator Armour (95 pts)\nIntercessor Squad (80 pts)\nRedemptor Dreadnought (210 pts)\n\n— OR paste a Faction Expansion JSON pack with { id, name, datasheets: [...] }'}
            className="w-full rounded-sm bg-[#0b0f14] border border-[#2b3440] p-2.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-sky-400"
          />
          {importMessage && (
            <p className="text-xs font-mono text-amber-300">{importMessage}</p>
          )}
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setShowImportPanel(false)}
              className="px-3 py-1.5 text-xs font-mono text-slate-400 hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleImport}
              className="px-4 py-1.5 rounded-sm bg-sky-500 hover:bg-sky-400 text-[#050a0e] font-mono text-xs font-black uppercase"
            >
              Import Now
            </button>
          </div>
        </div>
      )}

      {/* Custom / New Release Unit Form */}
      {showCustomUnit && (
        <form
          onSubmit={handleAddCustomUnit}
          className="p-4 rounded-sm bg-[#11151b] border border-[#d99b26]/50 space-y-3"
        >
          <span className="font-mono text-[11px] font-bold uppercase text-[#d99b26] block">
            Add Custom / Newly Released {activeFaction.name} Datasheet
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="col-span-2">
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Unit Name *</label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Jump Pack Intercessors"
                className="w-full px-2.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Role</label>
              <select
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value as W40kUnit['role'])}
                className="w-full px-2 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white"
              >
                {ROLES.filter((r) => r !== 'All').map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Points</label>
              <input
                type="number"
                value={customPoints}
                onChange={(e) => setCustomPoints(parseInt(e.target.value, 10) || 0)}
                className="w-full px-2.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Models</label>
              <input
                type="number"
                min={1}
                value={customModels}
                onChange={(e) => setCustomModels(parseInt(e.target.value, 10) || 1)}
                className="w-full px-2.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Toughness (T)</label>
              <input
                type="number"
                min={1}
                value={customToughness}
                onChange={(e) => setCustomToughness(parseInt(e.target.value, 10) || 4)}
                className="w-full px-2.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Wounds (W)</label>
              <input
                type="number"
                min={1}
                value={customWounds}
                onChange={(e) => setCustomWounds(parseInt(e.target.value, 10) || 1)}
                className="w-full px-2.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-slate-400 mb-1">Save / Invuln / OC</label>
              <div className="flex space-x-1">
                <input
                  type="text"
                  value={customSave}
                  onChange={(e) => setCustomSave(e.target.value)}
                  placeholder="3+"
                  className="w-1/3 px-1.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono text-center"
                />
                <input
                  type="text"
                  value={customInvuln}
                  onChange={(e) => setCustomInvuln(e.target.value)}
                  placeholder="4+"
                  className="w-1/3 px-1.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono text-center"
                />
                <input
                  type="number"
                  value={customOc}
                  onChange={(e) => setCustomOc(parseInt(e.target.value, 10) || 1)}
                  className="w-1/3 px-1.5 py-1.5 rounded-sm bg-[#0b0f14] border border-[#323d4b] text-white font-mono text-center"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setShowCustomUnit(false)}
              className="px-3 py-1.5 text-xs font-mono text-slate-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono text-xs font-black uppercase"
            >
              Add to Roster
            </button>
          </div>
        </form>
      )}

      {/* Faction & Detachment Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block font-mono text-[10px] font-bold uppercase text-slate-400 mb-1">
            Faction ({factions.length} Available)
          </label>
          <select
            value={selectedFactionId}
            onChange={(e) => handleSelectFaction(e.target.value)}
            className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#323d4b] text-xs font-bold text-white focus:border-[#d99b26] focus:outline-none"
          >
            {(['Imperium', 'Chaos', 'Xenos'] as const).map((group) => (
              <optgroup key={group} label={group}>
                {factions
                  .filter((f) => f.superFaction === group)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.datasheets.length} units)
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-mono text-[10px] font-bold uppercase text-slate-400 mb-1">
            Detachment
          </label>
          <select
            value={detachment}
            onChange={(e) => setDetachment(e.target.value)}
            className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#323d4b] text-xs font-bold text-white focus:border-[#d99b26] focus:outline-none"
          >
            {activeFaction.detachments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-mono text-[10px] font-bold uppercase text-slate-400 mb-1">
            Roster Title
          </label>
          <input
            type="text"
            value={armyName}
            onChange={(e) => setArmyName(e.target.value)}
            className="w-full px-3 py-2 rounded-sm bg-[#101418] border border-[#323d4b] text-xs text-white focus:border-[#d99b26] focus:outline-none"
          />
        </div>
      </div>

      {/* Army Rule & Detachment Rule Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
        <div className="p-2.5 rounded-sm bg-[#11151b] border border-[#28313d]">
          <span className="font-mono text-[10px] font-bold uppercase text-[#d99b26] block">
            Army Rule · {activeFaction.armyRuleName}
          </span>
          <p className="text-slate-300 mt-0.5 leading-snug">{activeFaction.armyRuleSummary}</p>
        </div>
        {activeDetachmentObj && (
          <div className="p-2.5 rounded-sm bg-[#11151b] border border-[#28313d]">
            <span className="font-mono text-[10px] font-bold uppercase text-sky-400 block">
              Detachment · {activeDetachmentObj.ruleName}
            </span>
            <p className="text-slate-300 mt-0.5 leading-snug">{activeDetachmentObj.ruleSummary}</p>
          </div>
        )}
      </div>

      {/* Main Split: Left Catalog | Right Active Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Datasheet Catalog (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Search ${activeFaction.name} datasheets...`}
                className="w-full pl-8 pr-3 py-1.5 rounded-sm bg-[#101418] border border-[#2b3440] text-xs text-white focus:border-[#d99b26] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {['All', 'Character', 'Battleline', 'Infantry', 'Vehicle', 'Monster'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2 py-1 rounded-sm font-mono text-[10px] font-bold uppercase border ${
                    roleFilter === r
                      ? 'bg-[#d99b26] text-[#101418] border-[#d99b26]'
                      : 'bg-[#101418] text-slate-400 border-[#2b3440] hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {filteredDatasheets.map((ds) => (
              <div
                key={ds.datasheetId}
                className="p-3 rounded-sm bg-[#11151b] border border-[#28313d] hover:border-[#3d4a5a] flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-xs text-white">{ds.name}</span>
                    <span className="px-1.5 py-0.5 rounded-sm bg-[#1d242e] text-[9px] font-mono uppercase text-slate-300">
                      {ds.role}
                    </span>
                    {ds.isEpicHero && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-amber-950/70 border border-amber-500/40 text-[9px] font-mono uppercase text-amber-300">
                        Epic Hero
                      </span>
                    )}
                    <span className="font-mono text-[11px] font-black text-[#d99b26]">
                      {ds.points} pts
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 flex flex-wrap gap-x-2.5 gap-y-0.5">
                    <span>Models: {ds.modelCount}</span>
                    <span>M {ds.movement}</span>
                    <span>T {ds.toughness}</span>
                    <span>Sv {ds.save}{ds.invulnerableSave ? `/${ds.invulnerableSave}++` : ''}</span>
                    <span>W {ds.woundsPerModel}</span>
                    <span>Ld {ds.leadership}+</span>
                    <span>OC {ds.oc}</span>
                  </div>
                  {ds.abilities[0] && (
                    <p className="text-[10px] text-slate-400 truncate">
                      <Sparkles className="h-2.5 w-2.5 inline text-[#d99b26] mr-1" />
                      {ds.abilities[0]}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleAddDatasheet(ds)}
                  className="px-3 py-1.5 rounded-sm bg-[#202730] hover:bg-[#d99b26] text-white hover:text-[#101418] border border-[#3a4654] hover:border-[#d99b26] font-mono text-[11px] font-black uppercase shrink-0 transition-colors"
                >
                  + Add
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Current Roster & Matched Play Validation (5 cols) */}
        <div className="lg:col-span-5 rounded-sm bg-[#0f1318] border border-[#2b3440] p-3.5 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#242c36] pb-2">
              <span className="font-mono text-xs font-black uppercase text-white">
                Active Roster ({units.length} Units)
              </span>
              <span
                className={`font-mono text-xs font-black ${
                  validation.totalPoints > pointsCap ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {validation.totalPoints} / {pointsCap} pts
              </span>
            </div>

            {/* Points Progress Bar */}
            <div className="w-full h-1.5 rounded-full bg-[#1a2028] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  validation.totalPoints > pointsCap ? 'bg-rose-500' : 'bg-[#d99b26]'
                }`}
                style={{
                  width: `${Math.min(100, Math.round((validation.totalPoints / Math.max(1, pointsCap)) * 100))}%`,
                }}
              />
            </div>

            {/* Validation Alerts */}
            {validation.errors.length > 0 ? (
              <div className="p-2.5 rounded-sm bg-rose-950/40 border border-rose-500/40 space-y-1 text-[11px] text-rose-200">
                {validation.errors.map((err, i) => (
                  <div key={i} className="flex items-start space-x-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span>{err}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-2 rounded-sm bg-emerald-950/40 border border-emerald-600/40 text-[11px] text-emerald-300 flex items-center space-x-1.5 font-mono">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Legal Matched Play Roster (Rule of 3/6 &amp; Warlord OK)</span>
              </div>
            )}

            {/* Roster Unit Rows */}
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
              {units.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  Click <strong>+ Add</strong> on any datasheet to build your army.
                </p>
              ) : (
                units.map((u) => {
                  const isChar = u.role === 'Character' || u.keywords.includes('CHARACTER');
                  return (
                    <div
                      key={u.id}
                      className="p-2.5 rounded-sm bg-[#161b22] border border-[#28313d] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-bold text-white truncate">{u.name}</span>
                          {u.isWarlord && (
                            <span className="px-1.5 py-0.5 rounded-sm bg-[#d99b26]/20 border border-[#d99b26]/60 text-[9px] font-mono font-black text-[#d99b26] uppercase">
                              Warlord
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">
                          {u.modelCount} models · {u.points} pts · T{u.toughness} Sv{u.save}
                        </span>
                      </div>

                      <div className="flex items-center space-x-1 shrink-0">
                        {isChar && !u.isWarlord && (
                          <button
                            type="button"
                            onClick={() => handleToggleWarlord(u.id)}
                            title="Set as Warlord"
                            className="p-1.5 rounded-sm bg-[#1d242e] hover:bg-[#2a3340] text-slate-400 hover:text-[#d99b26]"
                          >
                            <Crown className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveUnit(u.id)}
                          className="p-1.5 rounded-sm text-slate-500 hover:text-rose-400"
                          title="Remove unit"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Save / Cancel Footer */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#242c36]">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-3.5 py-2 rounded-sm text-xs font-mono text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={!validation.isValid}
              onClick={() =>
                onSaveRoster(
                  units,
                  armyName.trim() || `${activeFaction.name} Force`,
                  activeFaction.name,
                  detachment
                )
              }
              className="flex items-center space-x-1.5 px-5 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase disabled:opacity-40 transition-colors"
            >
              <Check className="h-4 w-4" />
              <span>Save 40k Roster</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
