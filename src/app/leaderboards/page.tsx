import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  LeaderboardView,
  type CollegeEntry,
  type LeaderboardEntry,
} from "@/components/leaderboards/leaderboard-view";

export const dynamic = "force-dynamic";

export default async function LeaderboardsPage() {
  const session = await requireUser("/leaderboards");
  const admin = createAdminClient();

  const [{ data: globalLb }, { data: monthlyLb }, { data: collegeLb }, { data: settings }] =
    await Promise.all([
      admin.rpc("get_leaderboard", { p_scope: "global", p_limit: 50 }),
      admin.rpc("get_leaderboard", { p_scope: "monthly", p_limit: 50 }),
      admin.rpc("get_college_leaderboard", { p_limit: 25 }),
      admin.from("leaderboard_settings").select("*").eq("id", 1).maybeSingle(),
    ]);

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100">
            Leaderboards &amp; Standings
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Live global, monthly competition, and campus rankings driven directly by server-verified XP ledgers.
          </p>
        </div>

        <LeaderboardView
          currentUserId={session.userId}
          globalBoard={(globalLb as LeaderboardEntry[]) ?? []}
          monthlyBoard={(monthlyLb as LeaderboardEntry[]) ?? []}
          collegeBoard={(collegeLb as CollegeEntry[]) ?? []}
          settings={
            settings ?? {
              season_name: "Season 1: Genesis Ops",
              scoring_rules_summary:
                "Rankings are computed directly from verified server-side XP transactions.",
              show_college_leaderboard: true,
              min_xp_to_rank: 0,
            }
          }
        />
      </div>
    </AppShell>
  );
}
