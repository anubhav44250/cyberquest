import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const miniSchema = z.object({
  miniId: z.string().min(1),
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
  const parsed = miniSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid mini-challenge answer" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: mc } = await admin
    .from("monthly_challenges")
    .select("*")
    .eq("id", monthlyId)
    .eq("is_published", true)
    .maybeSingle();

  if (!mc) {
    return NextResponse.json({ error: "Competition not found" }, { status: 404 });
  }

  const payload = mc.challenge_payload as {
    weeklyMinis?: Array<{ id: string; title: string; xp: number }>;
  };
  const solution = mc.solution_payload as {
    weeklyAnswers?: Record<string, string[]>;
  };

  const mini = (payload.weeklyMinis ?? []).find((m) => m.id === parsed.data.miniId);
  const accepted = solution.weeklyAnswers?.[parsed.data.miniId] ?? [];
  if (!mini || accepted.length === 0) {
    return NextResponse.json({ error: "Mini-challenge not found" }, { status: 404 });
  }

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

  const solvedMinis = new Set<string>(prevProgress.solvedMinis ?? []);
  let xpGranted = 0;
  let newlyUnlocked: string[] = [];

  if (isCorrect && !solvedMinis.has(mini.id)) {
    solvedMinis.add(mini.id);
    const award = await awardXpOnce({
      userId: auth.userId,
      amount: mini.xp,
      sourceType: "monthly_mini",
      sourceId: mc.id,
      subKey: mini.id,
      description: `Solved ${mini.title} (${mc.month_label})`,
    });
    if (award.awarded) xpGranted = award.xpAdded;
    await recordDailyActivity(auth.userId);
    newlyUnlocked = await evaluateAchievements(auth.userId);
  }

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "monthly",
      challenge_id: mc.id,
      status: prevProgress.mainSolved ? "completed" : "in_progress",
      attempts: (existingSub?.attempts ?? 0) + 1,
      hints_used: existingSub?.hints_used ?? 0,
      progress_data: {
        ...prevProgress,
        solvedMinis: Array.from(solvedMinis),
      },
      score: existingSub?.score ?? 0,
      xp_awarded: (existingSub?.xp_awarded ?? 0) + xpGranted,
      completed_at: existingSub?.completed_at ?? null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    isCorrect,
    xpAwarded: xpGranted,
    solvedMinis: Array.from(solvedMinis),
    newlyUnlocked,
  });
}
