import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

const settingsSchema = z.object({
  seasonName: z.string().min(2).max(100),
  scoringRulesSummary: z.string().min(5).max(400),
  showCollegeLeaderboard: z.boolean(),
  minXpToRank: z.number().int().min(0).max(10000),
});

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid leaderboard settings" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("leaderboard_settings")
    .update({
      season_name: parsed.data.seasonName,
      scoring_rules_summary: parsed.data.scoringRulesSummary,
      show_college_leaderboard: parsed.data.showCollegeLeaderboard,
      min_xp_to_rank: parsed.data.minXpToRank,
      updated_by: auth.userId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
