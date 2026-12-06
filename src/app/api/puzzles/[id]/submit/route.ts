import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const submitPuzzleSchema = z.object({
  answer: z.string().min(1, "Enter an answer before submitting."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: puzzleId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = submitPuzzleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid answer" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: puzzle } = await admin
    .from("puzzles")
    .select("*")
    .eq("id", puzzleId)
    .eq("is_published", true)
    .maybeSingle();

  if (!puzzle) {
    return NextResponse.json({ error: "Puzzle not found" }, { status: 404 });
  }

  const accepted = Array.isArray(puzzle.accepted_answers)
    ? (puzzle.accepted_answers as string[])
    : [];
  const candidate = parsed.data.answer.trim().toLowerCase();
  const isCorrect = accepted.some((ans) => ans.trim().toLowerCase() === candidate);

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "puzzle")
    .eq("challenge_id", puzzle.id)
    .maybeSingle();

  const attempts = (existingSub?.attempts ?? 0) + 1;
  const hintsUsed = existingSub?.hints_used ?? 0;

  let xpAwarded = existingSub?.xp_awarded ?? 0;
  let score = existingSub?.score ?? 0;
  let newlyUnlocked: string[] = [];

  if (isCorrect && existingSub?.status !== "completed") {
    // Points based on difficulty/base_points, wrong attempts (-10% each), hints (-15%)
    const wrongAttempts = Math.max(0, attempts - 1);
    const penaltyFactor = Math.max(
      0.4,
      1 - wrongAttempts * 0.1 - (hintsUsed > 0 ? 0.15 : 0)
    );
    const earnedPoints = Math.max(10, Math.round(puzzle.base_points * penaltyFactor));

    const award = await awardXpOnce({
      userId: auth.userId,
      amount: earnedPoints,
      sourceType: "puzzle",
      sourceId: puzzle.id,
      description: `Solved puzzle: ${puzzle.title} (${puzzle.difficulty})`,
    });

    score = earnedPoints;
    if (award.awarded) xpAwarded = award.xpAdded;

    await recordDailyActivity(auth.userId);
    newlyUnlocked = await evaluateAchievements(auth.userId);
  }

  const finalCompleted = isCorrect || existingSub?.status === "completed";

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "puzzle",
      challenge_id: puzzle.id,
      status: finalCompleted ? "completed" : "in_progress",
      attempts,
      hints_used: hintsUsed,
      progress_data: { lastAnswer: parsed.data.answer.trim() },
      score,
      xp_awarded: xpAwarded,
      completed_at: finalCompleted
        ? existingSub?.completed_at ?? new Date().toISOString()
        : null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    isCorrect,
    attempts,
    score,
    xpAwarded,
    explanation: finalCompleted ? puzzle.solution_explanation : null,
    newlyUnlocked,
  });
}
