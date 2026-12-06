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
