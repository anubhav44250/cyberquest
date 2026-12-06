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
