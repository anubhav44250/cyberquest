import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: puzzleId } = await context.params;
  const admin = createAdminClient();

  const { data: puzzle } = await admin
    .from("puzzles")
    .select("id, hint")
    .eq("id", puzzleId)
    .eq("is_published", true)
    .maybeSingle();

  if (!puzzle) {
    return NextResponse.json({ error: "Puzzle not found" }, { status: 404 });
  }

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "puzzle")
    .eq("challenge_id", puzzleId)
    .maybeSingle();

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "puzzle",
      challenge_id: puzzleId,
      status: existingSub?.status ?? "in_progress",
      attempts: existingSub?.attempts ?? 0,
      hints_used: (existingSub?.hints_used ?? 0) + 1,
      progress_data: existingSub?.progress_data ?? {},
      score: existingSub?.score ?? 0,
      xp_awarded: existingSub?.xp_awarded ?? 0,
      completed_at: existingSub?.completed_at ?? null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({ hint: puzzle.hint });
}
