import Link from "next/link";
import {
  Flame,
  Trophy,
  Target,
  Zap,
  Award,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  ShieldAlert,
  Search,
  Puzzle,
  Megaphone,
  ListChecks,
  AlertTriangle,
} from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLevelInfo } from "@/lib/gamification/levels";
import { formatXp } from "@/lib/utils";
import { AppShell } from "@/components/layout/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { XpProgressChart } from "@/components/dashboard/xp-chart";

export const dynamic = "force-dynamic";

function computeDaysUntil(isoDate: string): number {
  const diffMs = new Date(isoDate).getTime() - new Date().getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export default async function DashboardPage() {
  const session = await requireUser("/dashboard");
  const admin = createAdminClient();
  const userId = session.userId;

  const [
    { data: streakRow },
    { data: quizAttempts },
    { data: challengeSubs },
    { data: tasks },
    { data: quizzes, error: schemaProbeError },
    { data: scenarios },
    { data: investigations },
    { data: puzzles },
    { data: monthly },
    { data: xpTx },
    { data: userAchievements },
    { data: allAchievements },
    { data: leaderboardPreview },
    { data: announcements },
  ] = await Promise.all([
    admin.from("user_streaks").select("*").eq("user_id", userId).maybeSingle(),
    admin
      .from("quiz_attempts")
      .select("id, quiz_id, percentage, xp_awarded, completed_at")
      .eq("user_id", userId)
      .order("completed_at", { ascending: false })
      .limit(20),
    admin
      .from("challenge_submissions")
      .select("challenge_type, challenge_id, status, xp_awarded, completed_at")
      .eq("user_id", userId)
      .eq("status", "completed"),
    admin.from("tasks").select("id, title, tier, xp_reward").eq("is_published", true).order("order_index"),
    admin.from("quizzes").select("id, title, category, difficulty, xp_reward").eq("is_published", true),
    admin.from("scenarios").select("id, title, category, difficulty, xp_reward").eq("is_published", true),
    admin.from("investigations").select("id, title, category, difficulty, xp_reward").eq("is_published", true),
    admin.from("puzzles").select("id, title, category, difficulty, base_points").eq("is_published", true),
    admin
      .from("monthly_challenges")
      .select("id, title, month_label, description, ends_at, xp_reward")
      .eq("is_published", true)
      .eq("is_featured", true)
      .order("ends_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("xp_transactions")
      .select("id, amount, source_type, description, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(12),
    admin
      .from("user_achievements")
      .select("achievement_id, unlocked_at")
      .eq("user_id", userId),
    admin.from("achievements").select("id, slug, title, description, category, xp_bonus"),
    admin.rpc("get_leaderboard", { p_scope: "global", p_limit: 5 }),
    admin
      .from("announcements")
      .select("id, title, body, severity, is_pinned, created_at")
      .eq("is_active", true)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  const dbNeedsMigrations = Boolean(schemaProbeError);
  const levelInfo = getLevelInfo(session.profile.total_xp);

  const passedQuizIds = new Set(
    (quizAttempts ?? []).filter((a) => Number(a.percentage) >= 60).map((a) => a.quiz_id)
  );
  const completedTaskIds = new Set(
    (challengeSubs ?? []).filter((s) => s.challenge_type === "task").map((s) => s.challenge_id)
  );
  const completedScenarioIds = new Set(
    (challengeSubs ?? []).filter((s) => s.challenge_type === "scenario").map((s) => s.challenge_id)
  );
  const completedInvIds = new Set(
    (challengeSubs ?? []).filter((s) => s.challenge_type === "investigation").map((s) => s.challenge_id)
  );
  const completedPuzzleIds = new Set(
    (challengeSubs ?? []).filter((s) => s.challenge_type === "puzzle").map((s) => s.challenge_id)
  );

  const totalCatalogCount =
    (tasks?.length ?? 0) +
    (quizzes?.length ?? 0) +
    (scenarios?.length ?? 0) +
    (investigations?.length ?? 0) +
    (puzzles?.length ?? 0);

  const totalCompletedCount =
    completedTaskIds.size +
    passedQuizIds.size +
    completedScenarioIds.size +
    completedInvIds.size +
    completedPuzzleIds.size;

  const completionPct =
    totalCatalogCount > 0
      ? Math.min(100, Math.round((totalCompletedCount / totalCatalogCount) * 100))
      : 0;

  const avgQuizScore =
    quizAttempts && quizAttempts.length > 0
      ? Math.round(
          quizAttempts.reduce((acc, row) => acc + Number(row.percentage), 0) /
            quizAttempts.length
        )
      : 0;

  const chronologicalTx = [...(xpTx ?? [])].reverse();
  const baseXp = Math.max(
    0,
    session.profile.total_xp -
      chronologicalTx.reduce((sum, tx) => sum + tx.amount, 0)
  );
  const chartData = chronologicalTx.reduce<Array<{ label: string; xp: number }>>(
    (acc, tx, idx) => {
      const prev = idx === 0 ? baseXp : acc[idx - 1].xp;
      acc.push({ label: `#${idx + 1}`, xp: prev + tx.amount });
      return acc;
    },
    []
  );

  const recommended = [
    ...(tasks ?? [])
      .filter((t) => !completedTaskIds.has(t.id))
      .slice(0, 1)
      .map((t) => ({
        kind: "Task",
        href: "/tasks",
        title: t.title,
        difficulty: t.tier,
        xp: t.xp_reward,
        icon: ListChecks,
      })),
    ...(quizzes ?? [])
      .filter((q) => !passedQuizIds.has(q.id))
      .slice(0, 1)
      .map((q) => ({
        kind: "Quiz",
        href: `/quizzes/${q.id}`,
        title: q.title,
        difficulty: q.difficulty,
        xp: q.xp_reward,
        icon: ClipboardCheck,
      })),
    ...(scenarios ?? [])
      .filter((s) => !completedScenarioIds.has(s.id))
      .slice(0, 1)
      .map((s) => ({
        kind: "Scenario",
        href: `/scenarios/${s.id}`,
        title: s.title,
        difficulty: s.difficulty,
        xp: s.xp_reward,
        icon: ShieldAlert,
      })),
    ...(investigations ?? [])
      .filter((i) => !completedInvIds.has(i.id))
      .slice(0, 1)
      .map((i) => ({
        kind: "Investigation",
        href: `/investigations/${i.id}`,
        title: i.title,
        difficulty: i.difficulty,
        xp: i.xp_reward,
        icon: Search,
      })),
    ...(puzzles ?? [])
      .filter((p) => !completedPuzzleIds.has(p.id))
      .slice(0, 1)
      .map((p) => ({
        kind: "Puzzle",
        href: `/puzzles/${p.id}`,
        title: p.title,
        difficulty: p.difficulty,
        xp: p.base_points,
        icon: Puzzle,
      })),
  ];

  const unlockedMap = new Map(
    (userAchievements ?? []).map((ua) => [ua.achievement_id, ua.unlocked_at])
  );

  const daysRemaining = monthly ? computeDaysUntil(monthly.ends_at) : 0;

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        {dbNeedsMigrations && (
          <div className="rounded-xl border border-white/40 bg-white/10 p-4 flex items-start gap-3 text-xs text-white">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-sm">
                Database Schema Not Initialized in Supabase
              </div>
              <p className="text-neutral-200 leading-relaxed">
                Run <code className="font-mono bg-black px-1.5 py-0.5 rounded">supabase/RUN_ALL_IN_SQL_EDITOR.sql</code> in your Supabase SQL Editor, then refresh this page. That creates all tables, seeds tasks/quizzes/scenarios/puzzles, and activates your Super Admin access.
              </p>
            </div>
          </div>
        )}

        {/* Welcome Banner */}
        <div className="rounded-2xl border border-neutral-800 bg-gradient-to-br from-neutral-950 via-[#0a0a0a] to-black p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="default">
                  Level {levelInfo.current.level} &bull; {levelInfo.current.title}
                </Badge>
                {session.profile.college_name && (
                  <Badge variant="secondary">{session.profile.college_name}</Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                Welcome back, {session.profile.full_name || session.profile.username}
              </h1>
              <p className="text-sm text-neutral-400">
                {levelInfo.next
                  ? `${formatXp(levelInfo.xpForNextLevel)} XP needed to reach Level ${levelInfo.next.level} (${levelInfo.next.title}).`
                  : "Maximum Cyber Guardian rank achieved. Keep defending the leaderboard!"}
              </p>
            </div>

            <div className="w-full lg:w-80 space-y-2 rounded-xl border border-neutral-800 bg-black p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-400">Level Progress</span>
                <span className="font-mono text-white font-semibold">
                  {formatXp(session.profile.total_xp)} XP ({levelInfo.progressPercent}%)
                </span>
              </div>
              <Progress value={levelInfo.progressPercent} />
              <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
                <span>Lvl {levelInfo.current.level}</span>
                <span>
                  {levelInfo.next ? `Lvl ${levelInfo.next.level} (${levelInfo.next.minXp} XP)` : "MAX"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Announcements Strip */}
        {announcements && announcements.length > 0 && (
          <div className="rounded-xl border border-neutral-800 bg-[#0a0a0a] px-4 py-3 flex items-start gap-3">
            <Megaphone className="h-4 w-4 text-white shrink-0 mt-0.5" />
            <div className="text-xs text-neutral-300 space-y-0.5">
              <div className="font-semibold text-white">{announcements[0].title}</div>
              <p className="text-neutral-400">{announcements[0].body}</p>
            </div>
          </div>
        )}

        {/* Key Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Daily Streak</span>
                <Flame className="h-4 w-4 text-white" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {streakRow?.current_streak ?? 0} days
              </div>
              <div className="mt-1 text-[11px] text-neutral-500">
                Best: {streakRow?.longest_streak ?? 0} days
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Challenges Completed</span>
                <Target className="h-4 w-4 text-white" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {totalCompletedCount} / {totalCatalogCount}
              </div>
              <div className="mt-1 text-[11px] text-neutral-300">
                {completionPct}% platform mastery
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Avg Quiz Score</span>
                <ClipboardCheck className="h-4 w-4 text-white" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {avgQuizScore}%
              </div>
              <div className="mt-1 text-[11px] text-neutral-500">
                {quizAttempts?.length ?? 0} attempts logged
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Badges Unlocked</span>
                <Award className="h-4 w-4 text-white" />
              </div>
              <div className="mt-2 text-2xl font-bold font-mono text-white">
                {unlockedMap.size} / {allAchievements?.length ?? 0}
              </div>
              <div className="mt-1 text-[11px] text-neutral-500">
                Total verified achievements
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Two-Column Content */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>XP Progression Trajectory</CardTitle>
                  <CardDescription>
                    Server-verified XP ledger across recent completions
                  </CardDescription>
                </div>
                <Badge variant="default">
                  <Zap className="h-3 w-3" />
                  {formatXp(session.profile.total_xp)} Total XP
                </Badge>
              </CardHeader>
              <CardContent>
                <XpProgressChart data={chartData} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Recommended Next Operations</CardTitle>
                  <CardDescription>
                    Unfinished tasks &amp; challenges from Beginner to Advanced
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {recommended.length === 0 ? (
                  <p className="text-sm text-neutral-300">
                    {dbNeedsMigrations
                      ? "Run the SQL setup script in Supabase to populate tasks and challenges."
                      : "Incredible work — you have completed every published training item!"}
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {recommended.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.title}
                          href={item.href}
                          className="task-pop-card group rounded-xl border border-neutral-800 bg-black p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-neutral-400">
                              <Icon className="h-4 w-4 text-white" />
                              <span>{item.kind}</span>
                            </div>
                            <Badge variant={difficultyBadgeVariant(item.difficulty)}>
                              {item.difficulty}
                            </Badge>
                          </div>
                          <div className="font-semibold text-sm text-white group-hover:underline">
                            {item.title}
                          </div>
                          <div className="flex items-center justify-between text-xs text-neutral-400">
                            <span className="font-mono text-white">+{item.xp} XP</span>
                            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activity Ledger</CardTitle>
                <CardDescription>Latest verified XP awards and completions</CardDescription>
              </CardHeader>
              <CardContent>
                {!xpTx || xpTx.length === 0 ? (
                  <div className="text-sm text-neutral-400 py-4 text-center">
                    No activity yet. Start with a Beginner task or quiz!
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-800">
                    {xpTx.slice(0, 6).map((tx) => (
                      <div
                        key={tx.id}
                        className="py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="text-neutral-200 truncate">{tx.description}</div>
                          <div className="text-xs text-neutral-500 font-mono uppercase">
                            {tx.source_type} &bull;{" "}
                            {new Date(tx.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <Badge variant="default" className="shrink-0 font-mono">
                          +{tx.amount} XP
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card className="border-white/25 bg-gradient-to-b from-white/[0.06] to-[#0a0a0a]">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="cyan">
                    <CalendarClock className="h-3 w-3" />
                    Monthly Event
                  </Badge>
                  {monthly && (
                    <span className="text-xs font-mono text-white">
                      {daysRemaining}d left
                    </span>
                  )}
                </div>
                <CardTitle className="mt-2">
                  {monthly ? monthly.title : "Monthly Challenge"}
                </CardTitle>
                <CardDescription>
                  {monthly
                    ? monthly.description
                    : "Check back soon for the next monthly cybersecurity tournament."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full">
                  <Link href="/monthly">
                    Enter Competition
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-white" />
                  Top Analysts
                </CardTitle>
                <Link
                  href="/leaderboards"
                  className="text-xs text-neutral-300 hover:text-white hover:underline"
                >
                  Full Board
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {!leaderboardPreview || leaderboardPreview.length === 0 ? (
                  <p className="text-xs text-neutral-500">No ranked analysts yet.</p>
                ) : (
                  leaderboardPreview.map(
                    (row: {
                      user_id: string;
                      username: string;
                      total_xp: number;
                      rank: number;
                    }) => (
                      <div
                        key={row.user_id}
                        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-black px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-neutral-500 w-4">#{row.rank}</span>
                          <span className="font-medium text-neutral-200 truncate">
                            @{row.username}
                          </span>
                        </div>
                        <span className="font-mono text-white shrink-0">
                          {formatXp(row.total_xp)} XP
                        </span>
                      </div>
                    )
                  )
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-white" />
                  Achievements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {(allAchievements ?? []).slice(0, 6).map((ach) => {
                  const unlocked = unlockedMap.has(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`rounded-lg border px-3 py-2.5 text-xs ${
                        unlocked
                          ? "border-white/40 bg-white/10"
                          : "border-neutral-800 bg-black opacity-65"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{ach.title}</span>
                        <span className="font-mono text-[11px] text-neutral-200">
                          {unlocked ? "UNLOCKED" : `+${ach.xp_bonus} XP`}
                        </span>
                      </div>
                      <div className="text-neutral-400 mt-0.5">{ach.description}</div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
