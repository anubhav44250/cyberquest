import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const submitMonthlySchema = z.object({
  answer: z.string().min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: monthlyId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = submitMonthlySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Answer is required." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: mc } = await admin
    .from("monthly_challenges")
    .select("*")
    .eq("id", monthlyId)
    .eq("is_published", true)
    .maybeSingle();

  if (!mc) {
    return NextResponse.json(
      { error: "Monthly challenge not found." },
      { status: 404 }
    );
  }

  const now = Date.now();
  const ended = new Date(mc.ends_at).getTime() < now;
  const solution = mc.solution_payload as {
    acceptedAnswers?: string[];
    explanation?: string;
  };
  const accepted = solution.acceptedAnswers ?? [];
  const candidate = parsed.data.answer.trim().toLowerCase();
  const isCorrect = accepted.some((a) => a.trim().toLowerCase() === candidate);

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "monthly")
    .eq("challenge_id", mc.id)
    .maybeSingle();

  const prevProgress = (existingSub?.progress_data as {
    solvedMinis?: string[];
    mainSolved?: boolean;
  }) ?? { solvedMinis: [], mainSolved: false };

  let xpAwarded = existingSub?.xp_awarded ?? 0;
  let newlyUnlocked: string[] = [];

  // Archive challenges can still be practiced, but full competition XP applies during active window (or 50% practice XP if ended)
  const rewardAmount = ended ? Math.round(mc.xp_reward * 0.5) : mc.xp_reward;

  if (isCorrect && !prevProgress.mainSolved) {
    const award = await awardXpOnce({
      userId: auth.userId,
      amount: rewardAmount,
      sourceType: "monthly",
      sourceId: mc.id,
      description: `Completed Monthly Challenge: ${mc.title}`,
    });
    if (award.awarded) xpAwarded += award.xpAdded;
    await recordDailyActivity(auth.userId);
    newlyUnlocked = await evaluateAchievements(auth.userId);
  }

  const mainSolved = isCorrect || Boolean(prevProgress.mainSolved);

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "monthly",
      challenge_id: mc.id,
      status: mainSolved ? "completed" : "in_progress",
      attempts: (existingSub?.attempts ?? 0) + 1,
      hints_used: existingSub?.hints_used ?? 0,
      progress_data: {
        ...prevProgress,
        mainSolved,
      },
      score: mainSolved ? 100 : existingSub?.score ?? 0,
      xp_awarded: xpAwarded,
      completed_at: mainSolved
        ? existingSub?.completed_at ?? new Date().toISOString()
        : null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    isCorrect,
    xpAwarded: isCorrect && !prevProgress.mainSolved ? rewardAmount : 0,
    explanation: mainSolved ? solution.explanation ?? "" : null,
    newlyUnlocked,
  });
}
