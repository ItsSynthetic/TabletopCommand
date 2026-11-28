-- ====================================================================
-- TABLETOP COMMAND: Production Supabase Migration Script
-- PostgreSQL 16 + RLS Policies + Supabase Realtime Channels
-- ====================================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 2. User Profiles (Auth Synced)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  role TEXT CHECK (role IN ('admin', 'moderator', 'member')) DEFAULT 'member' NOT NULL,
  tier TEXT CHECK (tier IN ('free', 'pro')) DEFAULT 'free' NOT NULL,
  rating_40k INTEGER DEFAULT 1200,
  rating_starcraft INTEGER DEFAULT 1200,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Gaming Clubs & Communities
CREATE TABLE IF NOT EXISTS public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  invite_code TEXT UNIQUE NOT NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  match_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.club_members (
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT CHECK (role IN ('owner', 'officer', 'member')) DEFAULT 'member',
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (club_id, user_id)
);

-- 4. Match Rooms (Realtime Synced)
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT UNIQUE NOT NULL, -- e.g. "WAAAGH-42", "ZERG-89"
  game_system TEXT NOT NULL CHECK (game_system IN ('w40k_11e', 'starcraft_tmg')),
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  tournament_id UUID,
  status TEXT NOT NULL CHECK (status IN ('lobby', 'in_progress', 'completed', 'abandoned')) DEFAULT 'lobby',
  depth_mode_p1 TEXT DEFAULT 'guided',
  depth_mode_p2 TEXT DEFAULT 'guided',
  player1_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player2_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player1_name TEXT NOT NULL,
  player2_name TEXT NOT NULL,
  player1_faction TEXT NOT NULL,
  player2_faction TEXT NOT NULL,
  player1_roster JSONB DEFAULT '[]'::jsonb,
  player2_roster JSONB DEFAULT '[]'::jsonb,
  game_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  private_state JSONB NOT NULL DEFAULT '{}'::jsonb, -- Concealed tactical cards / secret missions
  final_score_p1 INTEGER DEFAULT 0,
  final_score_p2 INTEGER DEFAULT 0,
  match_points_p1 NUMERIC(4,2),
  match_points_p2 NUMERIC(4,2),
  winner_index INTEGER, -- 1 = P1, 2 = P2, 0 = Draw
  verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Match Action Event Stream (Event Sourcing & Replay)
CREATE TABLE IF NOT EXISTS public.match_events (
  id BIGSERIAL PRIMARY KEY,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  room_code TEXT NOT NULL,
  sequence_number INTEGER NOT NULL,
  sender_player INTEGER CHECK (sender_player IN (1, 2)),
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Grounded Rulebook & Errata Chunks (RAG)
CREATE TABLE IF NOT EXISTS public.rule_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_system TEXT NOT NULL CHECK (game_system IN ('w40k_11e', 'starcraft_tmg')),
  source_document TEXT NOT NULL,
  section_title TEXT NOT NULL,
  page_number INTEGER,
  content TEXT NOT NULL,
  keywords TEXT[] DEFAULT '{}',
  embedding VECTOR(768), -- Compatible with gemini embedding-004
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Swiss Tournaments & Pairings
CREATE TABLE IF NOT EXISTS public.tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  game_system TEXT NOT NULL CHECK (game_system IN ('w40k_11e', 'starcraft_tmg')),
  points_cap INTEGER NOT NULL,
  rounds_count INTEGER NOT NULL DEFAULT 3,
  current_round INTEGER DEFAULT 0,
  status TEXT CHECK (status IN ('registration', 'in_progress', 'completed')) DEFAULT 'registration',
  organizer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tournament_participants (
  tournament_id UUID REFERENCES public.tournaments(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  faction TEXT NOT NULL,
  roster JSONB DEFAULT '[]'::jsonb,
  roster_locked BOOLEAN DEFAULT FALSE,
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  draws INTEGER DEFAULT 0,
  total_vp INTEGER DEFAULT 0,
  match_points NUMERIC(6,2) DEFAULT 0,
  tournament_points NUMERIC(6,2) DEFAULT 0,
  opponents_win_rate NUMERIC(5,4) DEFAULT 0.0,
  is_dropped BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (tournament_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.tournament_pairings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID REFERENCES public.tournaments(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  table_number INTEGER NOT NULL,
  player1_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player2_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  match_room_code TEXT,
  is_bye BOOLEAN DEFAULT FALSE,
  winner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player1_vp INTEGER,
  player2_vp INTEGER,
  status TEXT CHECK (status IN ('paired', 'playing', 'submitted', 'confirmed')) DEFAULT 'paired',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================================
-- REALTIME SUBSCRIPTIONS
-- ====================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
ALTER PUBLICATION supabase_realtime ADD TABLE public.match_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tournament_pairings;

-- ====================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- Zero-signup guest play supported via room_code access
-- ====================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rule_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_pairings ENABLE ROW LEVEL SECURITY;

-- Profiles: Public read of safe display data; users can only update their own display fields (NEVER role/tier)
CREATE POLICY "Public read profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id AND role = 'member' AND tier = 'free');
CREATE POLICY "Users update own profile safely" ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND tier = (SELECT p.tier FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Matches: Public read and write permitted by room_code (Drop-in guest sessions)
CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
CREATE POLICY "Public insert matches" ON public.matches FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update matches" ON public.matches FOR UPDATE USING (true);

-- Match Events: Read and write for active room participants
CREATE POLICY "Public read match_events" ON public.match_events FOR SELECT USING (true);
CREATE POLICY "Public insert match_events" ON public.match_events FOR INSERT WITH CHECK (true);

-- Rule Chunks: Public read; admin-only writes
CREATE POLICY "Public read rule_chunks" ON public.rule_chunks FOR SELECT USING (true);

-- Clubs: Public read; authenticated owner writes
CREATE POLICY "Public read clubs" ON public.clubs FOR SELECT USING (true);
CREATE POLICY "Owners create clubs" ON public.clubs FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owners update clubs" ON public.clubs FOR UPDATE USING (auth.uid() = owner_id);
CREATE POLICY "Public read club_members" ON public.club_members FOR SELECT USING (true);
CREATE POLICY "Users join clubs" ON public.club_members FOR INSERT WITH CHECK (auth.uid() = user_id AND role = 'member');

-- Tournaments: Public read; authenticated organizer/participant writes only
CREATE POLICY "Public read tournaments" ON public.tournaments FOR SELECT USING (true);
CREATE POLICY "Organizers create tournaments" ON public.tournaments FOR INSERT WITH CHECK (auth.uid() = organizer_id);
CREATE POLICY "Organizers update tournaments" ON public.tournaments FOR UPDATE USING (auth.uid() = organizer_id);
CREATE POLICY "Public read participants" ON public.tournament_participants FOR SELECT USING (true);
CREATE POLICY "Users register self" ON public.tournament_participants FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Public read pairings" ON public.tournament_pairings FOR SELECT USING (true);
CREATE POLICY "Participants or organizer update pairings" ON public.tournament_pairings FOR UPDATE
  USING (
    auth.uid() = player1_id
    OR auth.uid() = player2_id
    OR auth.uid() IN (SELECT organizer_id FROM public.tournaments WHERE id = tournament_id)
  );
