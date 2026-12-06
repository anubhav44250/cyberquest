import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  MonthlyHub,
  type MonthlyChallengeView,
  type WeeklyMini,
} from "@/components/monthly/monthly-hub";

export const dynamic = "force-dynamic";

export default async function MonthlyPage() {
  const session = await requireUser("/monthly");
  const admin = createAdminClient();

  const [{ data: challenges }, { data: subs }, { data: monthlyLb }] =
    await Promise.all([
      admin
        .from("monthly_challenges")
        .select("*")
        .eq("is_published", true)
        .order("starts_at", { ascending: false }),
      admin
        .from("challenge_submissions")
        .select("*")
        .eq("user_id", session.userId)
        .eq("challenge_type", "monthly"),
      admin.rpc("get_leaderboard", { p_scope: "monthly", p_limit: 10 }),
    ]);

  const winnerIds = Array.from(
    new Set(
      (challenges ?? [])
        .map((c) => c.winner_user_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const winnerMap = new Map<string, string>();
  if (winnerIds.length > 0) {
    const { data: winnerProfiles } = await admin
      .from("profiles")
      .select("id, username")
      .in("id", winnerIds);
    for (const wp of winnerProfiles ?? []) {
      winnerMap.set(wp.id, wp.username);
    }
  }

  const subMap = new Map((subs ?? []).map((s) => [s.challenge_id, s]));

  const views: MonthlyChallengeView[] = (challenges ?? []).map((c) => {
    const payload = (c.challenge_payload as {
      briefing?: string;
      artifact?: string;
      prompt?: string;
      weeklyMinis?: WeeklyMini[];
    }) ?? {};
    const solution = (c.solution_payload as { explanation?: string }) ?? {};
    const sub = subMap.get(c.id);
    const prog = (sub?.progress_data as {
      mainSolved?: boolean;
      solvedMinis?: string[];
    }) ?? {};
    const mainSolved = Boolean(prog.mainSolved || sub?.status === "completed");

    return {
      id: c.id,
      title: c.title,
      month_label: c.month_label,
      description: c.description,
      difficulty: c.difficulty,
      starts_at: c.starts_at,
      ends_at: c.ends_at,
      xp_reward: c.xp_reward,
      is_featured: c.is_featured,
      briefing: payload.briefing ?? "",
      artifact: payload.artifact ?? "",
      prompt: payload.prompt ?? "",
      weeklyMinis: payload.weeklyMinis ?? [],
      winnerUsername: c.winner_user_id ? winnerMap.get(c.winner_user_id) ?? null : null,
      mainSolved,
      solvedMinis: prog.solvedMinis ?? [],
      explanation: mainSolved ? solution.explanation ?? null : null,
    };
  });

  const featured = views.find((v) => v.is_featured) ?? views[0] ?? null;
  const past = views.filter((v) => v.id !== featured?.id);

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100">
            Monthly Challenges &amp; Competitions
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Compete in flagship monthly security operations, tackle weekly mini-challenges, and earn exclusive competition badges.
          </p>
        </div>

        <MonthlyHub
          featured={featured}
          pastChallenges={past}
          monthlyLeaderboard={monthlyLb ?? []}
          participationHistory={(subs ?? []).map((s) => ({
            challenge_id: s.challenge_id,
            status: s.status,
            xp_awarded: s.xp_awarded,
            attempts: s.attempts,
            updated_at: s.updated_at,
          }))}
        />
      </div>
    </AppShell>
  );
}
