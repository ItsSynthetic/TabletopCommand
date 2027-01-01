// Tabletop Command - Rulebook & Errata Knowledge Base (RAG)

import { RuleChunk, GameSystem } from './types';

export const RULE_CHUNKS: RuleChunk[] = [
  // ===================================================
  // WARHAMMER 40,000 (11th EDITION) RULES & ERRATA
  // ===================================================
  {
    id: 'w40k_core_command_phase',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Command Phase - Battle-shock Tests & CP Generation',
    pageNumber: 11,
    content: `At the start of your Command Phase, both players gain 1 Command Point (CP).
Then, you must take a Battle-shock test for each of your units on the battlefield that is Below Half-strength.
To take a Battle-shock test, roll 2D6. If the result is greater than or equal to the unit's Leadership characteristic (Ld), the test is passed.
Otherwise, the unit is Battle-shocked until the start of your next Command Phase.
While a unit is Battle-shocked:
1. Its Objective Control (OC) characteristic is 0.
2. Its controlling player cannot use Stratagems targeting that unit.
3. If it falls back, it must take a Desperate Escape test for every model.`,
    keywords: ['command', 'battle-shock', 'cp', 'leadership', 'half-strength', 'objective control', 'oc'],
  },
  {
    id: 'w40k_core_movement_advance',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Movement Phase - Advances, Falls Back, and Eligible Shooters',
    pageNumber: 14,
    content: `When a unit makes an Advance move, roll D6 and add the result to the Move characteristic of each model in that unit.
A unit that has Advanced this turn is NOT eligible to shoot in the subsequent Shooting Phase, UNLESS:
1. It is equipped with weapons bearing the [ASSAULT] weapon ability.
2. A specific faction or detachment rule explicitly allows shooting after advancing.
A unit that Advanced cannot declare a Charge in the Charge Phase unless it has an ability that specifically permits Charging after Advancing.
Units arriving from Strategic Reserves or Deep Strike enter during the Reinforcements step at the end of the Movement Phase, more than 9" horizontally away from all enemy models.`,
    keywords: ['movement', 'advance', 'assault', 'charge', 'shoot', 'deep strike', 'reserves', 'reinforcements'],
  },
  {
    id: 'w40k_core_shooting_hazardous',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Shooting Phase - [HAZARDOUS] & [INDIRECT FIRE] Weapons',
    pageNumber: 28,
    content: `[HAZARDOUS]: After an attacking unit finishes resolving all attacks with weapons that have the [HAZARDOUS] ability, you must roll one D6 for each Hazardous weapon used.
For each roll of 1:
- If one or more Character models in the unit made attacks with that weapon, select one of those Characters: that model suffers 3 mortal wounds.
- Otherwise, select one model in the unit equipped with that weapon: that model is destroyed.
[INDIRECT FIRE]: Attacks made with weapons targeting units not visible to the firing model suffer -1 to the Hit roll, and the target unit gains the Benefit of Cover against that attack. In 11th edition, unmodified hit rolls of 1-3 always fail for Indirect Fire.`,
    keywords: ['shooting', 'hazardous', 'indirect fire', 'mortal wounds', 'cover', 'hit roll'],
  },
  {
    id: 'w40k_core_charge_fights_first',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Charge & Fight Phases - Fights First Sequence',
    pageNumber: 32,
    content: `To declare a charge, the target must be within 12" and visible. Roll 2D6. If the distance rolled is sufficient to reach Engagement Range (within 1") of all declared targets, the charge is successful.
Units that made a successful charge this turn gain the [FIGHTS FIRST] ability until the end of the turn.
Combat is resolved in two distinct steps:
1. Fights First Step: Starting with the active player, players alternate selecting eligible units that have Fights First to fight.
2. Remaining Combats Step: Starting with the INACTIVE player (defender), players alternate selecting eligible units that do NOT have Fights First to fight.
If both players have Fights First units, the player whose turn it is always chooses the first unit.`,
    keywords: ['charge', 'fight', 'fights first', 'engagement range', 'remaining combats', 'alternating'],
  },
  {
    id: 'w40k_core_terrain_ruins',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Terrain - Ruins, Line of Sight, and Visibility',
    pageNumber: 44,
    content: `Models cannot see through or over Ruins. Models outside a Ruin cannot draw Line of Sight to models on the other side of a Ruin, even if physical windows or apertures exist.
Models inside a Ruin can see out normally, and can be seen normally by models outside.
INFANTRY, BEASTS, and FLY models can move through the walls of Ruins freely.
MONSTERS and VEHICLES cannot move through Ruin walls unless they possess the TOWERING keyword or Titanic abilities, and cannot end a move overlapping walls.`,
    keywords: ['terrain', 'ruins', 'line of sight', 'los', 'obscuring', 'infantry', 'vehicles', 'towering'],
  },
  {
    id: 'w40k_core_cover_saves_invuln',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Saving Throws - Benefit of Cover, AP 0, Invulnerable & Feel No Pain',
    pageNumber: 22,
    content: `Benefit of Cover adds +1 to Armour Saving throws against ranged attacks.
IMPORTANT AP 0 EXCEPTION: Models with a Save characteristic of 3+ or better CANNOT have the Benefit of Cover against attacks with an Armour Penetration (AP) characteristic of 0.
Invulnerable Saves (e.g. 4++): Never modified by Armour Penetration (AP) and never gain Benefit of Cover. Choose either the modified Armour Save or Invulnerable Save, whichever is better.
Feel No Pain (e.g. 5+++): After an attack deals damage (including Mortal Wounds and Devastating Wounds), roll one D6 for each point of damage lost; each roll meeting or beating the FNP value ignores that point of damage.`,
    keywords: ['cover', 'benefit of cover', 'ap 0', 'save', 'saving throw', 'invulnerable', 'invuln', 'fnp', 'feel no pain', 'mortal wounds'],
  },
  {
    id: 'w40k_core_weapon_keywords',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Weapon Abilities - Lethal Hits, Sustained Hits, Devastating Wounds & Blast',
    pageNumber: 25,
    content: `[LETHAL HITS]: Unmodified Hit rolls of 6 (Critical Hits) automatically wound the target (no Wound roll needed; target still gets normal/invuln saves).
[SUSTAINED HITS X]: Each Critical Hit (unmodified 6) scores X additional hits. (Note: if combined with Lethal Hits, the original Critical Hit auto-wounds while the extra Sustained Hits still roll to wound.)
[DEVASTATING WOUNDS]: Unmodified Wound rolls of 6 (Critical Wounds) inflict damage that cannot be saved by Armour OR Invulnerable saves (only Feel No Pain applies). Unlike standard Mortal Wounds, excess Devastating Wounds damage does NOT spill over to other models.
[BLAST]: Add +1 to the Attacks characteristic for every 5 models in the target unit (rounded down). Cannot be fired into Engagement Range of friendly units.
[TORRENT]: Attacks automatically hit (no Hit roll required; cannot trigger Critical Hit abilities like Lethal or Sustained Hits).`,
    keywords: ['lethal hits', 'sustained hits', 'devastating wounds', 'blast', 'torrent', 'critical hit', 'critical wound', 'weapon keywords'],
  },
  {
    id: 'w40k_core_overwatch_reserves',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k 11th Edition Core Rules',
    sectionTitle: 'Core Stratagems - Fire Overwatch & Strategic Reserves / Deep Strike',
    pageNumber: 42,
    content: `Fire Overwatch (1 CP): Used once per turn in your opponent's Movement or Charge phase, right after an enemy unit is set up or starts/ends a Normal, Advance, Fall Back, or Charge move within 24" of one of your eligible units. Your unit shoots that enemy unit as if it were your Shooting phase, but hits ONLY on unmodified rolls of 6 (unless an ability overrides it, or using [TORRENT] weapons which auto-hit). TITANIC units cannot use Fire Overwatch.
Deep Strike & Strategic Reserves: Maximum 50% of total army points and units may start in Reserves (and max 25% of points in Strategic Reserves). Deep Strike units cannot arrive in Battle Round 1 in Matched Play (except via special abilities like Drop Pods) and must arrive by the end of Battle Round 3 or be destroyed.`,
    keywords: ['overwatch', 'fire overwatch', 'stratagem', 'cp', 'deep strike', 'reserves', 'strategic reserves', 'round 1', 'round 3'],
  },
  {
    id: 'w40k_core_scoring_caps',
    gameSystem: 'w40k_11e',
    sourceDocument: 'Warhammer 40k Matched Play Mission Pack',
    sectionTitle: 'Matched Play Victory Points - Primary, Secondary & Paint Caps',
    pageNumber: 6,
    content: `A standard Matched Play game lasts 5 Battle Rounds with a maximum score of 100 Victory Points:
- Primary Mission VP: Maximum 50 VP total across the game (typically scored in Command Phases from Battle Round 2 onward, or end of Round 5 for the player going second).
- Secondary Missions VP: Maximum 40 VP total (using either Fixed or Tactical Secondary deck; up to 2 active Tactical cards; discarding an unachieved Tactical Secondary at end of turn grants +1 CP, max 1 extra CP per battle round).
- Battle-Ready Paint Bonus: +10 VP if the entire army is painted to a Battle-Ready standard.`,
    keywords: ['scoring', 'vp', 'victory points', 'primary', 'secondary', 'tactical', 'fixed', 'paint', 'cap', '100 vp'],
  },

  // ===================================================
  // STARCRAFT: TABLETOP MINIATURES GAME (TMG) RULES
  // ===================================================
  {
    id: 'sc_tmg_alternating_activations',
    gameSystem: 'starcraft_tmg',
    sourceDocument: 'StarCraft TMG Core Rulebook v2.0',
    sectionTitle: 'Round Structure - Alternating Activations & Supply Casualties',
    pageNumber: 8,
    content: `In StarCraft: TMG, rounds do not use IGOUGO turns. Instead, players alternate activating 1 unit or squad.
When a unit is activated, it may perform up to 2 distinct actions: Move, Attack, Tactical Ability, or Surge.
Dynamic Supply Rule:
Every unit has a Supply cost (e.g., Zergling unit = 2 Supply; Siege Tank = 3 Supply).
As models within a multi-model squad suffer casualties, the active Supply of that unit scales down proportionately:
- When a squad drops below 50% model count, its active Supply is reduced by half (rounded up).
- If completely eliminated, its Supply contribution to table presence is 0.
Players track both initial roster supply and current surviving active supply on the board.`,
    keywords: ['activations', 'alternating', 'supply', 'casualties', 'actions', 'squad', 'dynamic supply'],
  },
  {
    id: 'sc_tmg_strategic_pass',
    gameSystem: 'starcraft_tmg',
    sourceDocument: 'StarCraft TMG Core Rulebook v2.0',
    sectionTitle: 'Strategic Passing & Initiative Handoff',
    pageNumber: 12,
    content: `During any activation step, if a player has fewer ready units or wishes to preserve actions, they may declare a Strategic Pass.
Rules for Strategic Passing:
1. The first player to Pass in a round immediately claims the First Player Marker for the following round.
2. A player who has passed cannot activate any further units during the current round, UNLESS they spend 1 Vespene Gas per reaction or hold an unrevealed Tactical card that triggers upon enemy actions.
3. If both players pass consecutively, the activation phase ends immediately and the Harvest & Cleanup phase begins.`,
    keywords: ['strategic pass', 'pass', 'initiative', 'first player', 'vespene', 'harvest', 'cleanup'],
  },
  {
    id: 'sc_tmg_objective_control',
    gameSystem: 'starcraft_tmg',
    sourceDocument: 'StarCraft TMG Core Rulebook v2.0',
    sectionTitle: 'Objective Control - 3 Inch Radius & Combat Tags',
    pageNumber: 18,
    content: `Objective Markers represent Mineral nodes, Xel'Naga Watchtowers, or Communications Uplinks.
At the end of each round, objective control is scored:
- A player controls an objective marker if the sum of their models' active Supply within 3" of the marker is greater than their opponent's.
- Ties or 0-0 models result in a Contested status (0 VP awarded).
Tag Modifiers:
- Units with the [MASSIVE] tag count as +2 additional Supply for the purpose of objective calculation.
- Units with the [LIGHT] tag suffer -1 Supply against [ARMOURED] units in contested 3" radius zones.
Controlling an objective yields Victory Points (typically 3 VP per node) and 1 Vespene Gas during the Harvest step.`,
    keywords: ['objective', 'control', '3 inch', 'radius', 'supply', 'massive', 'light', 'armoured', 'harvest', 'vp'],
  },
  {
    id: 'sc_tmg_tactical_cards_gas',
    gameSystem: 'starcraft_tmg',
    sourceDocument: 'StarCraft TMG Core Rulebook v2.0',
    sectionTitle: 'Tactical Cards & Vespene Gas Economy',
    pageNumber: 22,
    content: `Each player maintains a private hand of Tactical Cards drafted or purchased during roster building.
Playing a Tactical Card requires spending the specified amount of Vespene Gas from the player's pool.
Timings:
- [Action]: Played during your activation before or after moving/attacking.
- [Reaction]: Played immediately in response to an enemy declaration (e.g. Guardian Shield during enemy ranged attack, Burrow Ambush when enemy approaches).
- [Harvest Phase]: Played at the start of a round to boost economy or reposition reserves.
Tactical cards in hand remain strictly hidden from your opponent until played to the table.`,
    keywords: ['tactical cards', 'vespene gas', 'reaction', 'action', 'hidden', 'private', 'hand'],
  },
  {
    id: 'sc_tmg_terrain_height_los',
    gameSystem: 'starcraft_tmg',
    sourceDocument: 'StarCraft TMG Core Rulebook v2.0',
    sectionTitle: 'Terrain - Elevation Levels, Creep & Line of Sight',
    pageNumber: 26,
    content: `Elevation Levels in StarCraft TMG:
- Level 0: Standard battlefield ground.
- Level 1: Low hills, ramps, and light barricades. Grants Cover (+1 Defense against ground fire).
- Level 2: High cliffs and plateau structures. Units on Level 2 ignore Level 1 terrain for Line of Sight purposes against targets on Level 0.
Attacking uphill (from Level 0 to Level 2) suffers -1 Damage and cannot target models further than 2" from the ledge unless using [MASSIVE] or Artillery weapons.
Creep: Zerg units on Creep add +1" to Move actions and gain +1 on Surge activation rolls.`,
    keywords: ['terrain', 'elevation', 'height', 'cliff', 'los', 'cover', 'creep', 'uphill'],
  },

  // ===================================================
  // NECROMUNDA (UNDERHIVE CORE RULEBOOK) RULES
  // ===================================================
  {
    id: 'necro_priority_group_activation',
    gameSystem: 'necromunda',
    sourceDocument: 'Necromunda Core Rulebook (Underhive)',
    sectionTitle: 'Round Structure — Priority Roll-Off, Alternating & Group Activations',
    pageNumber: 54,
    content: `Each Necromunda round has 3 phases: 1. Priority Phase, 2. Action Phase, 3. End Phase.
Priority Roll-Off: Both players roll a D6. Highest wins the Priority Marker and activates first. On a TIE, the player who did NOT hold Priority in the previous round wins Priority!
Alternating Activations: All surviving (non-OOA) fighters start the Action Phase Ready with 2 Actions (Simple, Basic, or 1 Double Action). Basic actions can only be taken once per activation; Simple actions can be taken twice.
Group Activation (GA): When activating a Leader (typically GA 2) or Champion (typically GA 1), you may declare a Group Activation and nominate up to that many Ready friendly fighters within 4". They activate consecutively before your opponent gets a turn!`,
    keywords: ['priority', 'round', 'phase', 'activation', 'group activation', 'leader', 'champion', 'actions', 'simple', 'basic', 'double'],
  },
  {
    id: 'necro_pinning_cover_charge',
    gameSystem: 'necromunda',
    sourceDocument: 'Necromunda Core Rulebook (Underhive)',
    sectionTitle: 'Action Phase — Fighter Status, Pinning, Stand Up, Cover & Charges',
    pageNumber: 62,
    content: `Pinning: Whenever a Standing & Active fighter is HIT by a ranged attack (even if the wound roll fails or Armour Save succeeds!), they immediately become Prone & Pinned.
Standing Up: A Prone & Pinned fighter must spend a Stand Up (Basic — 1 Action) action to return to Standing & Active before moving or shooting normally, leaving 1 Action remaining (e.g., Stand Up + Shoot!).
Cover Modifiers: Partial Cover (up to 50% obscured) imposes -1 to Hit; Full Cover (more than 50% obscured) imposes -2 to Hit. Aim (Basic — 1 Action) grants +1 to Hit on the next Shoot action during the same activation.
Charge (Double — 2 Actions): Move M + D3" toward a visible enemy. If the fighter reaches base-to-base contact (Engaged), they immediately make a free Fight (Basic) action with +1 Attack!`,
    keywords: ['pinning', 'pinned', 'prone', 'stand up', 'cover', 'partial cover', 'full cover', 'aim', 'charge', 'melee', 'fight'],
  },
  {
    id: 'necro_ammo_rapid_fire',
    gameSystem: 'necromunda',
    sourceDocument: 'Necromunda Core Rulebook (Underhive)',
    sectionTitle: 'Shooting — Firepower Die, Ammo Checks, Rapid Fire & Reload',
    pageNumber: 74,
    content: `Every ranged attack rolls a Firepower Die alongside the Hit roll. If the Ammo Check symbol is rolled, the weapon MUST pass an Ammo Check (roll 2D6 ≥ the weapon's Ammo stat, e.g. 4+, 5+, 6+).
If failed, the weapon is marked Out of Ammo (though the current shot still resolves). Weapons with the [Scarce] trait cannot be reloaded at all during the battle; [Plentiful] weapons reload automatically on a Reload (Simple) action.
To reload a normal Out of Ammo weapon, spend a Reload (Simple — 1 Action) action and roll 2D6 ≥ the weapon's Ammo value.
[Rapid Fire (X)]: Roll X Firepower Dice; each bullet hole symbol adds hits (1–3 hits per die) which can be split among targets within 3" of the primary target.`,
    keywords: ['ammo', 'ammo check', 'firepower', 'out of ammo', 'reload', 'rapid fire', 'scarce', 'plentiful', 'shooting', 'click'],
  },
  {
    id: 'necro_injury_flesh_wounds',
    gameSystem: 'necromunda',
    sourceDocument: 'Necromunda Core Rulebook (Underhive)',
    sectionTitle: 'Damage & Injury Dice — Flesh Wounds, Serious Injury & Coup de Grace',
    pageNumber: 79,
    content: `When a fighter's Wounds are reduced to 0, roll a number of Injury Dice equal to the weapon's remaining Damage that took them to 0 Wounds (minimum 1 die).
Injury Die outcomes:
- Flesh Wound (1–2): Fighter suffers -1 Toughness for the rest of the battle. CRITICAL RULE: If a fighter's Toughness is ever reduced to 0 by Flesh Wounds, they immediately go Out of Action!
- Serious Injury (3–5): Fighter becomes Prone & Seriously Injured (can only Crawl half Movement as a Double action and must take Recovery tests in the End Phase).
- Out of Action (6): Fighter is immediately removed from the battlefield (rolls Lasting Injury in campaign post-battle).
Coup de Grace (Simple — 1 Action): Any Standing, unengaged fighter within 1" of a Seriously Injured enemy automatically takes that enemy Out of Action!`,
    keywords: ['injury', 'injury dice', 'flesh wound', 'toughness', 'serious injury', 'out of action', 'ooa', 'coup de grace', 'toxin', 'blaze'],
  },
  {
    id: 'necro_bottle_recovery_rally',
    gameSystem: 'necromunda',
    sourceDocument: 'Necromunda Core Rulebook (Underhive)',
    sectionTitle: 'End Phase — Bottle Tests, Voluntary Bottling, Recovery & Rally',
    pageNumber: 88,
    content: `End Phase Sequence:
1. Bottle Tests: If a gang has 1 or more Seriously Injured or Out of Action fighters, roll D6 and add the total number of Seriously Injured + OOA fighters. If the total is GREATER than the gang's Starting Crew Size, the gang Bottles Out! (A gang may also voluntarily Bottle Out at the start of any End Phase.)
Once a gang has Bottled Out, at the start of every Action Phase each Standing fighter must pass a Cool check (2D6 ≥ Cl) or immediately flee the battlefield!
2. Recovery Tests: Every Seriously Injured fighter rolls 1 Injury Die. On a Flesh Wound they gain +1 Flesh Wound (-1 T) and recover to Prone & Pinned (1W); on a Serious Injury they gain +1 Flesh Wound and remain Seriously Injured; on Out of Action they are removed.
3. Rally Tests: Broken fighters roll a Cool check (2D6 ≥ Cl, +1 per friendly fighter within 3") to return to Standing.`,
    keywords: ['end phase', 'bottle', 'bottle test', 'voluntary bottle', 'flee', 'cool', 'recovery', 'rally', 'broken'],
  },
  {
    id: 'necro_gang_hierarchy_doors',
    gameSystem: 'necromunda',
    sourceDocument: 'Necromunda Core Rulebook (Underhive)',
    sectionTitle: 'Gang Creation & Underhive Terrain — Hierarchy Rule, Doors & Pitch Black',
    pageNumber: 102,
    content: `Standard Starting Gang Budget: 1,000 Credits (Skirmish / Campaign Foundation) or 1,250–1,500 Cr for expanded turf wars.
Gang Hierarchy Rule: A legal gang must have exactly 1 Leader, and the total number of Gangers + Juves + Prospects must be EQUAL TO OR GREATER THAN the combined number of Leader + Champions + Specialists.
Zone Mortalis Bulkhead Doors: Fighters within 1" of a door panel may spend an Operate Door (Simple — 1 Action) action to open/close it, or make an Intelligence check to lock/override a terminal.
Pitch Black Rules: Maximum Visibility is 12". Fighters cannot draw Line of Sight beyond 12" unless the target is Revealed (shot a non-Silent weapon, is on fire with Blaze, or attacker wears Photo-Goggles / Infra-Sight).`,
    keywords: ['gang', 'hierarchy', 'credits', 'escher', 'goliath', 'van saar', 'orlock', 'cawdor', 'delaque', 'enforcers', 'corpse grinder', 'zone mortalis', 'door', 'pitch black', 'loot casket'],
  },
];

export function searchRuleChunks(
  gameSystem: GameSystem,
  query: string,
  phaseOrContext?: string
): RuleChunk[] {
  const normalizedQuery = query.toLowerCase();
  const normalizedPhase = phaseOrContext ? phaseOrContext.toLowerCase() : '';

  // Filter by game system
  const systemChunks = RULE_CHUNKS.filter((c) => c.gameSystem === gameSystem);

  // Score each chunk
  const scored = systemChunks.map((chunk) => {
    let score = 0;
    const contentLower = chunk.content.toLowerCase();
    const titleLower = chunk.sectionTitle.toLowerCase();

    // Keyword matches
    for (const kw of chunk.keywords) {
      if (normalizedQuery.includes(kw)) score += 5;
      if (normalizedPhase && normalizedPhase.includes(kw)) score += 3;
    }

    // Query term search
    const queryTokens = normalizedQuery.split(/\s+/).filter((t) => t.length > 2);
    for (const token of queryTokens) {
      if (titleLower.includes(token)) score += 6;
      if (contentLower.includes(token)) score += 2;
    }

    return { chunk, score };
  });

  // Sort descending by score
  scored.sort((a, b) => b.score - a.score);

  // Return top 3 chunks (or fallback to top 2 if no strong score)
  const topMatches = scored.filter((s) => s.score > 0).slice(0, 3).map((s) => s.chunk);
  if (topMatches.length > 0) {
    return topMatches;
  }

  // Fallback to first 2 general chunks for the system
  return systemChunks.slice(0, 2);
}
