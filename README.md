# Tabletop Command ⚔️

**Tabletop Command** is a production-grade, dual-system tabletop wargaming companion, AI-grounded rules referee, community leaderboard, and tournament manager built for **Warhammer 40,000 (11th Edition)** and the **StarCraft Tabletop Miniatures Game (TMG)**.

---

## 🌟 Key Features

### 1. Dual-System Engine & Pluggable Ruleset Adapters
- **Warhammer 40,000 (11th Edition)**:
  - Strict sequential IGOUGO turn flow (Command $\rightarrow$ Movement $\rightarrow$ Shooting $\rightarrow$ Charge $\rightarrow$ Fight).
  - Automated Battle-shock triggers for units Below Half-strength ($2\text{D}6$ vs Leadership).
  - CP generation and resource dials.
  - Deep Strike / Strategic Reserves arrival windows.
  - Two-step combat resolution sequence: **Step 1: Fights First alternating pool** (chargers & abilities) followed by **Step 2: Remaining Combats** (starting with the defender).
  - Unit-by-unit wound allocation, model casualties, and weapon ability reminders (`[HAZARDOUS]`, `[INDIRECT FIRE]`, `[PSYCHIC]`, `[LETHAL HITS]`).
  - Secondary Mission tracker (Tactical deck draw, scoring, and discard for $+1\text{ CP}$).
  - Battle-Ready paint bonus toggle ($+10\text{ VP}$).
- **StarCraft: Tabletop Miniatures Game (TMG)**:
  - **Alternating Activations**: Players alternate activating 1 squad or unit.
  - **Dynamic Supply Reduction**: As models suffer casualties, active unit Supply automatically degrades, altering board control in real-time.
  - **Strategic Passing**: Declare a pass to claim the First Player Token for the next round; consecutive passes trigger Round End & Harvest Phase.
  - **3" Objective Control Scanner**: Automated calculation summing surviving model Supply within $3"$ of mineral fields and watchtowers, accounting for `[MASSIVE]` ($+2\text{ Supply}$) and `[LIGHT]` vs `[ARMOURED]` modifiers.
  - **Vespene Gas & Tactical Cards**: Draft and play faction Tactical Cards (*Psionic Storm*, *Stimpack*, *Burrow Ambush*, *Siege Mode*) with private hand concealment.
  - Combat tags: `Light`, `Armoured`, `Biological`, `Mechanical`, `Psionic`, `Massive`.

### 2. Three UX Depth Modes (Per-Player Configurable)
1. **Guided Mode (Step-by-Step)**: Enforces phase checklists, wound/supply allocation, Battle-shock prompts, and embedded AI referee drawer.
2. **Scorekeeper Mode (Fast Table Play)**: High-speed tabletop scoreboard with rapid round VP matrices, CP/Gas counters, and round timers.
3. **Quick Log Mode (Post-Game Entry)**: 30-second form to record completed tabletop games directly into match history and club leaderboards.

### 3. Local-First Offline & Multi-Device Drop-In Sync
- **Zero-Friction Start**: Creating a match immediately initializes a local session and assigns a short tactical code (e.g., `WAAAGH-42`, `ZERG-89`) plus a scannable **QR Code**.
- **Single-Device Pass-and-Play**: Quick Player 1 / Player 2 view switcher with private hand concealment.
- **Drop-In Multi-Device Sync**: Opponents can scan the QR code on their phone or tablet to join without creating an account. Synced via Supabase Realtime Channels.

### 4. Grounded Gemini 2.5 Flash Rules Referee
- Direct integration using the official `@google/genai` SDK.
- **Bring Your Own Key (BYOK)**: Store your free Gemini API key in local browser storage for zero server costs, with server-side environment key fallback.
- **RAG & Context Injection**: Automatically injects current round, active phase, active units, and relevant rulebook excerpts with exact page citations.

### 5. Community Hubs, Club Elo & Swiss Tournaments
- **Community Clubs**: Private club spaces with invite codes, tracking separate Elo ratings, faction win rates, and multi-week Escalation / Slow-Grow Leagues.
- **Automated Swiss Pairing Engine**:
  - Validates roster locks (Points/DP for 40k; Minerals/Supply/Gas for StarCraft).
  - Handles byes, table assignments, and avoids rematches where possible.
  - System-specific tiebreakers:
    - 40k: W/L/D, Total VP, Opponents' Win Rate (OWP), Paint scores.
    - StarCraft TMG: VP differential converted into **Match Points (MP)** and **Tournament Points (TP)**.
- **Live Event Wall**: Spectator projector view with round countdown clock and live table pairings.

---

## 🛠️ Tech Stack
- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + Lucide Icons + Canvas QR Code
- **AI Engine**: `@google/genai` SDK (`gemini-2.5-flash`)
- **Backend / Realtime**: Supabase (PostgreSQL 16, pgvector, Realtime Channels)
- **Local-First Layer**: `localStorage` and `IndexedDB` with offline queue

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js 18+ or 20+
- npm or pnpm

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/your-org/tabletop-command.git
cd tabletop-command

# Install dependencies
npm install
```

### 3. Environment Configuration
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in the values:
```env
# Optional: Server fallback for Gemini Rules Referee
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: Supabase for Cloud Sync (App runs 100% offline without these)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 4. Database Setup (Optional for Cloud Sync)
Run the SQL migration in `supabase/migrations/20261122_tabletop_command_init.sql` inside your Supabase SQL Editor.

### 5. Run the Application
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📱 PWA & Tabletop Mobile Installation
On iOS (Safari) or Android (Chrome), tap **Share** or the browser menu and select **"Add to Home Screen"** for full-screen standalone table play.
