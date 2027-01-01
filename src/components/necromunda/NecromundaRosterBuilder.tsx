'use client';

import React, { useState, useMemo } from 'react';
import { NecromundaFighter, NecromundaFighterRole } from '@/lib/types';
import {
  NECROMUNDA_CATALOG_VERSION,
  NecromundaGangPack,
  getAllNecromundaGangs,
  instantiateNecromundaArchetype,
  registerCustomNecromundaGangPack,
  validateNecromundaGang,
} from '@/lib/necromundaCatalog';
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Upload,
  Sparkles,
  Users,
  Save,
  X,
} from 'lucide-react';

interface NecromundaRosterBuilderProps {
  currentFighters: NecromundaFighter[];
  initialGang?: string;
  initialGangName?: string;
  creditsCap?: number;
  onSaveRoster: (fighters: NecromundaFighter[], gangName: string, houseName: string) => void;
  onCancel?: () => void;
}

const ROLE_FILTERS: ('All' | NecromundaFighterRole)[] = [
  'All',
  'Leader',
  'Champion',
  'Specialist',
  'Ganger',
  'Juve',
  'Prospect',
];

export function NecromundaRosterBuilder({
  currentFighters,
  initialGang,
  initialGangName,
  creditsCap = 1000,
  onSaveRoster,
  onCancel,
}: NecromundaRosterBuilderProps) {
  const [gangPacks, setGangPacks] = useState<NecromundaGangPack[]>(() => getAllNecromundaGangs());
  const defaultPack =
    gangPacks.find(
      (g) => g.name.toLowerCase() === (initialGang || currentFighters[0]?.gang || '').toLowerCase()
    ) || gangPacks[0];

  const [selectedGangId, setSelectedGangId] = useState<string>(defaultPack.id);
  const [fighters, setFighters] = useState<NecromundaFighter[]>(() => currentFighters || []);
  const [gangName, setGangName] = useState<string>(
    initialGangName || `${defaultPack.name} Crew`
  );
  const [roleFilter, setRoleFilter] = useState<'All' | NecromundaFighterRole>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Expandable tools: Custom Fighter / Import Text or JSON Gang Pack
  const [showCustomFighter, setShowCustomFighter] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Custom Fighter Form State
  const [cfName, setCfName] = useState('');
  const [cfRole, setCfRole] = useState<NecromundaFighterRole>('Ganger');
  const [cfCredits, setCfCredits] = useState(95);
  const [cfMove, setCfMove] = useState(5);
  const [cfWs, setCfWs] = useState('4+');
  const [cfBs, setCfBs] = useState('4+');
  const [cfS, setCfS] = useState(3);
  const [cfT, setCfT] = useState(3);
  const [cfW, setCfW] = useState(1);
  const [cfSave, setCfSave] = useState('5+');
  const [cfWeaponName, setCfWeaponName] = useState('Autogun');
  const [cfWeaponStr, setCfWeaponStr] = useState(3);
  const [cfWeaponAp, setCfWeaponAp] = useState(0);
  const [cfWeaponDmg, setCfWeaponDmg] = useState(1);
  const [cfWeaponAmmo, setCfWeaponAmmo] = useState('4+');

  const activePack = useMemo(
    () => gangPacks.find((g) => g.id === selectedGangId) || gangPacks[0],
    [gangPacks, selectedGangId]
  );

  const validation = useMemo(
    () => validateNecromundaGang(fighters, creditsCap),
    [fighters, creditsCap]
  );

  const visibleArchetypes = activePack.archetypes.filter((a) => {
    if (roleFilter !== 'All' && a.role !== roleFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      a.weapons.some((w) => w.name.toLowerCase().includes(q)) ||
      a.skills.some((s) => s.toLowerCase().includes(q))
    );
  });

  const handleAddArchetype = (archId: string) => {
    const arch = activePack.archetypes.find((a) => a.id === archId);
    if (!arch) return;
    const existingCount = fighters.filter((f) => f.archetypeId === arch.id).length;
    const label = existingCount > 0 ? `${arch.name} #${existingCount + 1}` : arch.name;
    setFighters((prev) => [...prev, instantiateNecromundaArchetype(arch, activePack.name, label)]);
  };

  const handleRemoveFighter = (id: string) => {
    setFighters((prev) => prev.filter((f) => f.id !== id));
  };

  const handleRenameFighter = (id: string, newName: string) => {
    setFighters((prev) => prev.map((f) => (f.id === id ? { ...f, name: newName } : f)));
  };

  const handleCreateCustomFighter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfName.trim()) return;
    const uid = `nf_custom_${Date.now()}`;
    const created: NecromundaFighter = {
      id: uid,
      name: cfName.trim(),
      gang: activePack.name,
      role: cfRole,
      credits: Math.max(10, cfCredits),
      movement: Math.max(2, cfMove),
      ws: cfWs,
      bs: cfBs,
      strength: cfS,
      toughness: cfT,
      wounds: Math.max(1, cfW),
      currentWounds: Math.max(1, cfW),
      initiative: '4+',
      attacks: cfRole === 'Leader' ? 3 : cfRole === 'Champion' ? 2 : 1,
      leadership: cfRole === 'Leader' ? '5+' : '7+',
      cool: '7+',
      willpower: '7+',
      intelligence: '7+',
      armourSave: cfSave || '-',
      fleshWounds: 0,
      status: 'standing',
      isReady: true,
      actionsRemaining: 2,
      isEngaged: false,
      groupActivation: cfRole === 'Leader' ? 2 : cfRole === 'Champion' ? 1 : 0,
      skills: [],
      wargear: cfSave && cfSave !== '-' ? [`Armour (${cfSave})`] : [],
      weapons: [
        {
          id: `${uid}_w1`,
          name: cfWeaponName.trim() || 'Autogun',
          shortRange: '8"',
          longRange: '24"',
          shortAcc: '+1',
          longAcc: '-',
          strength: cfWeaponStr,
          ap: cfWeaponAp,
          damage: Math.max(1, cfWeaponDmg),
          ammo: cfWeaponAmmo || '4+',
          traits: ['Rapid Fire (1)'],
          isMelee: false,
          isOutOfAmmo: false,
        },
      ],
    };
    setFighters((prev) => [...prev, created]);
    setCfName('');
    setShowCustomFighter(false);
  };

  const handleImportRosterOrPack = () => {
    const raw = importText.trim();
    if (!raw) return;
    setImportNotice(null);

    // 1. Try JSON Custom Gang Pack import
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as NecromundaGangPack;
        if (parsed.id && parsed.name && Array.isArray(parsed.archetypes)) {
          const updatedPacks = registerCustomNecromundaGangPack(parsed);
          setGangPacks(updatedPacks);
          setSelectedGangId(parsed.id);
          setImportNotice(`Registered custom Gang Pack "${parsed.name}" (${parsed.archetypes.length} fighters)!`);
          setImportText('');
          return;
        }
      } catch {
        setImportNotice('Invalid JSON format — check brackets and required fields (id, name, archetypes).');
        return;
      }
    }

    // 2. Parse YakTribe / Munda Manager plain-text gang roster lines (e.g. "Viper Queen - Leader (215 cr)")
    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    const parsedFighters: NecromundaFighter[] = [];
    for (const line of lines) {
      const crMatch = line.match(/(\d+)\s*(?:cr|credits|pts)/i);
      if (!crMatch) continue;
      const credits = parseInt(crMatch[1], 10) || 80;
      const cleanName = line.replace(/\s*[-–(].*$/, '').trim() || 'Underhive Fighter';
      const lower = line.toLowerCase();
      const role: NecromundaFighterRole =
        lower.includes('leader') || lower.includes('queen') || lower.includes('tyrant') || lower.includes('prime') || lower.includes('captain')
          ? 'Leader'
          : lower.includes('champion') || lower.includes('matriarch') || lower.includes('stimmer') || lower.includes('augmek') || lower.includes('boss')
          ? 'Champion'
          : lower.includes('specialist')
          ? 'Specialist'
          : lower.includes('juve') || lower.includes('little') || lower.includes('bully')
          ? 'Juve'
          : 'Ganger';

      const baseArch =
        activePack.archetypes.find((a) => a.role === role) || activePack.archetypes[0];
      const f = instantiateNecromundaArchetype(baseArch, activePack.name, cleanName);
      f.credits = credits;
      parsedFighters.push(f);
    }

    if (parsedFighters.length === 0) {
      setImportNotice('No fighters detected. Include credit values like "Viper Queen - Leader (215 cr)" or paste a Gang Pack JSON.');
      return;
    }

    setFighters((prev) => [...prev, ...parsedFighters]);
    setImportNotice(`Imported ${parsedFighters.length} fighter(s) into ${activePack.name}!`);
    setImportText('');
    setShowImportModal(false);
  };

  const remainingCredits = creditsCap - validation.totalCredits;

  return (
    <div className="space-y-4">
      {/* Top Gang Selector & Validation Bar */}
      <div className="tabletop-card-active rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-orange-400">
              Necromunda Gang Forge · Catalog {NECROMUNDA_CATALOG_VERSION}
            </span>
            <h2 className="world-display-title text-xl font-bold text-white uppercase">
              Build Your Underhive Gang
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCustomFighter((v) => !v)}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-md bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-mono font-bold text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-orange-400" />
              <span>Custom Fighter</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal((v) => !v)}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-md bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-mono font-bold text-white"
            >
              <Upload className="h-3.5 w-3.5 text-lime-400" />
              <span>Import Text / JSON</span>
            </button>
          </div>
        </div>

        {/* House / Gang Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {gangPacks.map((g) => {
            const active = g.id === selectedGangId;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGangId(g.id);
                  if (!initialGangName) setGangName(`${g.name} Crew`);
                }}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  active
                    ? 'border-orange-500 bg-orange-500/15 text-white ring-1 ring-orange-500/40'
                    : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-bold text-xs truncate">{g.name}</div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">{g.houseTag}</div>
              </button>
            );
          })}
        </div>

        {/* House Rule Strip */}
        <div className="rounded-lg bg-black/40 border border-orange-500/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase text-orange-400 mr-2">
              {activePack.houseRule.name}:
            </span>
            <span className="text-slate-300">{activePack.houseRule.summary}</span>
          </div>
          <div className="font-mono text-xs font-black">
            <span className={remainingCredits < 0 ? 'text-rose-400' : 'text-lime-400'}>
              {validation.totalCredits}
            </span>
            <span className="text-slate-400"> / {creditsCap} Cr</span>
          </div>
        </div>

        {/* Custom Fighter Mini-Creator */}
        {showCustomFighter && (
          <form
            onSubmit={handleCreateCustomFighter}
            className="rounded-lg bg-black/55 border border-orange-500/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-orange-300">
                Add Custom / New Release Fighter
              </span>
              <button type="button" onClick={() => setShowCustomFighter(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <input
                type="text"
                required
                placeholder="Fighter Name"
                value={cfName}
                onChange={(e) => setCfName(e.target.value)}
                className="col-span-2 rounded bg-black/60 border border-white/15 px-3 py-2 text-white"
              />
              <select
                value={cfRole}
                onChange={(e) => setCfRole(e.target.value as NecromundaFighterRole)}
                className="rounded bg-black/60 border border-white/15 px-2.5 py-2 text-white"
              >
                {(['Leader', 'Champion', 'Specialist', 'Ganger', 'Juve', 'Prospect', 'Brute'] as const).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <input
                type="number"
                value={cfCredits}
                onChange={(e) => setCfCredits(parseInt(e.target.value, 10) || 0)}
                placeholder="Credits"
                className="rounded bg-black/60 border border-white/15 px-3 py-2 text-white font-mono"
              />
              <input type="number" value={cfMove} onChange={(e) => setCfMove(parseInt(e.target.value, 10) || 5)} placeholder="M" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" title="Movement" />
              <input type="text" value={cfWs} onChange={(e) => setCfWs(e.target.value)} placeholder="WS (4+)" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="text" value={cfBs} onChange={(e) => setCfBs(e.target.value)} placeholder="BS (4+)" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="text" value={cfSave} onChange={(e) => setCfSave(e.target.value)} placeholder="Save (5+)" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="number" value={cfS} onChange={(e) => setCfS(parseInt(e.target.value, 10) || 3)} placeholder="S" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="number" value={cfT} onChange={(e) => setCfT(parseInt(e.target.value, 10) || 3)} placeholder="T" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="number" value={cfW} onChange={(e) => setCfW(parseInt(e.target.value, 10) || 1)} placeholder="W" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="text" value={cfWeaponName} onChange={(e) => setCfWeaponName(e.target.value)} placeholder="Primary Weapon" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white" />
              <input type="number" value={cfWeaponStr} onChange={(e) => setCfWeaponStr(parseInt(e.target.value, 10) || 3)} placeholder="Wpn S" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="number" value={cfWeaponAp} onChange={(e) => setCfWeaponAp(parseInt(e.target.value, 10) || 0)} placeholder="AP (0/-1)" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="number" value={cfWeaponDmg} onChange={(e) => setCfWeaponDmg(parseInt(e.target.value, 10) || 1)} placeholder="Dmg" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
              <input type="text" value={cfWeaponAmmo} onChange={(e) => setCfWeaponAmmo(e.target.value)} placeholder="Ammo (4+)" className="rounded bg-black/60 border border-white/15 px-2.5 py-1.5 text-white font-mono" />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-orange-500 hover:bg-orange-400 text-[#120a05] font-mono text-xs font-black uppercase"
            >
              + Add Custom Fighter to Gang
            </button>
          </form>
        )}

        {/* Import Modal */}
        {showImportModal && (
          <div className="rounded-lg bg-black/55 border border-lime-500/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-lime-300">
                Paste YakTribe / Munda Manager Text OR Custom Gang Pack JSON
              </span>
              <button type="button" onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={'Example:\nViper Queen - Leader (215 cr)\nNyx - Champion (195 cr)\nSable - Ganger (70 cr)'}
              className="w-full rounded bg-black/60 border border-white/15 p-3 font-mono text-xs text-white"
            />
            {importNotice && <p className="text-xs text-amber-300">{importNotice}</p>}
            <button
              type="button"
              onClick={handleImportRosterOrPack}
              className="px-4 py-2 rounded bg-lime-500 hover:bg-lime-400 text-[#0d1405] font-mono text-xs font-black uppercase"
            >
              Import Fighters / Pack
            </button>
          </div>
        )}
      </div>

      {/* Split Workspace: Fighter Catalog (Left) + Current Gang Roster (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Catalog */}
        <div className="lg:col-span-7 tabletop-card rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${activePack.name} fighters, weapons, skills...`}
                className="w-full rounded-md bg-black/45 border border-white/15 pl-8 pr-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {ROLE_FILTERS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2 py-1 rounded text-[10px] font-mono font-bold border ${
                    roleFilter === r
                      ? 'bg-orange-500 text-[#120a05] border-orange-400'
                      : 'bg-black/40 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            {visibleArchetypes.map((arch) => (
              <div
                key={arch.id}
                className="p-3.5 rounded-lg bg-black/40 border border-white/10 hover:border-orange-500/50 transition-all space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{arch.name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-orange-950/70 border border-orange-500/40 font-mono text-[9px] font-bold uppercase text-orange-300">
                        {arch.role}
                      </span>
                      {arch.groupActivation > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-lime-950/70 border border-lime-500/40 font-mono text-[9px] font-bold text-lime-300">
                          GA ({arch.groupActivation})
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 mt-1">
                      M{arch.movement}&quot; · WS {arch.ws} · BS {arch.bs} · S{arch.strength} · T{arch.toughness} · W{arch.wounds} · I {arch.initiative} · A{arch.attacks} · Cl {arch.cool} · Sv {arch.armourSave}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddArchetype(arch.id)}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 text-[#120a05] font-mono text-xs font-black shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{arch.credits} Cr</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {arch.weapons.map((w, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/10 text-slate-200 font-mono"
                    >
                      {w.name} (S{w.strength} AP{w.ap} D{w.damage} Am {w.ammo})
                    </span>
                  ))}
                  {arch.skills.map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-amber-950/50 border border-amber-600/40 text-amber-300 font-mono">
                      Skill: {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active Gang Roster + Validation */}
        <div className="lg:col-span-5 tabletop-card rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div className="flex items-center space-x-2">
                <Users className="h-4 w-4 text-orange-400" />
                <span className="font-mono text-xs font-bold uppercase text-white">
                  Gang Roster ({fighters.length} Fighters)
                </span>
              </div>
              <span
                className={`font-mono text-xs font-black ${
                  remainingCredits < 0 ? 'text-rose-400' : 'text-lime-400'
                }`}
              >
                {remainingCredits >= 0 ? `${remainingCredits} Cr left` : `${Math.abs(remainingCredits)} Cr over!`}
              </span>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                Gang Name
              </label>
              <input
                type="text"
                value={gangName}
                onChange={(e) => setGangName(e.target.value)}
                placeholder="e.g. Sump Queens of Sector 7"
                className="w-full rounded-md bg-black/50 border border-white/15 px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            {/* Legality Banner */}
            <div
              className={`p-3 rounded-lg border text-xs space-y-1 ${
                validation.isValid
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
              }`}
            >
              <div className="flex items-center space-x-1.5 font-mono text-[10px] font-bold uppercase">
                {validation.isValid ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Gang Legal for Skirmish &amp; Tournament Play</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    <span>Gang Composition Checks</span>
                  </>
                )}
              </div>
              {validation.errors.map((err, i) => (
                <p key={i} className="text-[11px] text-rose-300">
                  • {err}
                </p>
              ))}
              {validation.warnings.map((w, i) => (
                <p key={i} className="text-[11px] text-amber-300/90">
                  • {w}
                </p>
              ))}
            </div>

            {/* Recruited Fighters List */}
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {fighters.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-white/10 rounded-lg">
                  Click fighters on the left to recruit your Underhive gang.
                </div>
              ) : (
                fighters.map((f) => (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={f.name}
                        onChange={(e) => handleRenameFighter(f.id, e.target.value)}
                        className="w-full bg-transparent text-xs font-bold text-white focus:outline-none focus:text-orange-300"
                      />
                      <div className="font-mono text-[10px] text-slate-400">
                        {f.role} · {f.weapons.map((w) => w.name).join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      <span className="font-mono text-xs font-bold text-orange-300">
                        {f.credits} Cr
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFighter(f.id)}
                        className="p-1 rounded text-slate-500 hover:text-rose-400"
                        title="Remove fighter"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Save & Cancel */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-md bg-white/5 hover:bg-white/10 text-xs font-mono font-bold text-slate-300"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={fighters.length === 0}
              onClick={() =>
                onSaveRoster(fighters, gangName.trim() || `${activePack.name} Crew`, activePack.name)
              }
              className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-md bg-gradient-to-r from-orange-500 to-amber-500 hover:brightness-110 disabled:opacity-40 text-[#120a05] font-mono text-xs font-black uppercase"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Gang ({validation.totalCredits} Cr)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
