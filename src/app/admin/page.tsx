import { createAdminClient } from "@/lib/supabase/admin";
import { AdminConsole, type AdminUserRow } from "@/components/admin/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = createAdminClient();

  const [
    { data: profiles },
    { data: roles },
    { data: quizzes },
    { data: scenarios },
    { data: investigations },
    { data: puzzles },
    { data: monthlyChallenges },
    { data: lbSettings },
    { data: announcements },
    { data: quizAttempts },
    { data: challengeSubs },
    { data: xpTx },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, username, college_name, total_xp, current_level, is_suspended")
      .order("total_xp", { ascending: false }),
    admin.from("roles").select("user_id, role"),
    admin
      .from("quizzes")
      .select("id, title, category, difficulty, xp_reward, is_published")
      .order("created_at", { ascending: false }),
    admin
      .from("scenarios")
      .select("id, title, category, difficulty, xp_reward, is_published")
      .order("created_at", { ascending: false }),
    admin
      .from("investigations")
      .select("id, case_number, title, difficulty, xp_reward, is_published")
      .order("created_at", { ascending: false }),
    admin
      .from("puzzles")
      .select("id, title, category, difficulty, base_points, is_published")
      .order("created_at", { ascending: false }),
    admin
      .from("monthly_challenges")
      .select("id, title, month_label, xp_reward, is_featured, is_published")
      .order("starts_at", { ascending: false }),
    admin.from("leaderboard_settings").select("*").eq("id", 1).maybeSingle(),
    admin
      .from("announcements")
      .select("id, title, body, severity, is_pinned")
      .order("created_at", { ascending: false }),
    admin.from("quiz_attempts").select("id"),
    admin.from("challenge_submissions").select("challenge_type, status"),
    admin.from("xp_transactions").select("amount"),
  ]);

  const roleMap = new Map((roles ?? []).map((r) => [r.user_id, r.role]));

  const adminUsers: AdminUserRow[] = (profiles ?? []).map((p) => ({
    ...p,
    role: roleMap.get(p.id) ?? "user",
  }));

  const completedSubs = (challengeSubs ?? []).filter((s) => s.status === "completed");
  const totalXpGranted = (xpTx ?? []).reduce(
    (sum, row) => sum + Math.max(0, row.amount),
    0
  );

  const moduleBreakdown = [
    { name: "Quizzes", count: quizAttempts?.length ?? 0 },
    {
      name: "Scenarios",
      count: completedSubs.filter((s) => s.challenge_type === "scenario").length,
    },
    {
      name: "Cases",
      count: completedSubs.filter((s) => s.challenge_type === "investigation").length,
    },
    {
      name: "Puzzles",
      count: completedSubs.filter((s) => s.challenge_type === "puzzle").length,
    },
    {
      name: "Monthly",
      count: completedSubs.filter((s) => s.challenge_type === "monthly").length,
    },
  ];

  return (
    <AdminConsole
      analytics={{
        totalUsers: adminUsers.length,
        totalQuizAttempts: quizAttempts?.length ?? 0,
        totalCompletedChallenges: completedSubs.length,
        totalXpGranted,
        moduleBreakdown,
      }}
      users={adminUsers}
      quizzes={quizzes ?? []}
      scenarios={scenarios ?? []}
      investigations={investigations ?? []}
      puzzles={puzzles ?? []}
      monthlyChallenges={monthlyChallenges ?? []}
      leaderboardSettings={
        lbSettings ?? {
          season_name: "Season 1: Genesis Ops",
          scoring_rules_summary:
            "Rankings are computed directly from verified server-side XP transactions.",
          show_college_leaderboard: true,
          min_xp_to_rank: 0,
        }
      }
      announcements={announcements ?? []}
    />
  );
}
