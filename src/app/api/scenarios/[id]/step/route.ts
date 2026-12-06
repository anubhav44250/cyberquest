import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const stepSchema = z.object({
  stepNumber: z.number().int().min(1),
  answer: z.string().min(1),
});

interface ScenarioStep {
  stepNumber: number;
  title: string;
  prompt: string;
  options: string[];
  hint: string;
  expectedAnswer: string;
  explanation: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: scenarioId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = stepSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid step submission" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: scenario } = await admin
    .from("scenarios")
    .select("*")
    .eq("id", scenarioId)
    .eq("is_published", true)
    .maybeSingle();

  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }

  const steps = Array.isArray(scenario.steps) ? (scenario.steps as ScenarioStep[]) : [];
  const step = steps.find((s) => s.stepNumber === parsed.data.stepNumber);
  if (!step) {
    return NextResponse.json({ error: "Scenario step not found" }, { status: 404 });
  }

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "scenario")
    .eq("challenge_id", scenarioId)
    .maybeSingle();

  const progress = (existingSub?.progress_data as {
    completedSteps?: number[];
    stepExplanations?: Record<number, string>;
  }) ?? { completedSteps: [], stepExplanations: {} };

  const completedSteps = new Set<number>(progress.completedSteps ?? []);
  const stepExplanations: Record<number, string> = {
    ...(progress.stepExplanations ?? {}),
  };

  const isCorrect =
    parsed.data.answer.trim().toLowerCase() === step.expectedAnswer.trim().toLowerCase();

  const nextAttempts = (existingSub?.attempts ?? 0) + 1;

  if (isCorrect) {
    completedSteps.add(step.stepNumber);
    stepExplanations[step.stepNumber] = step.explanation;
  }

  const allDone =
    steps.length > 0 && steps.every((s) => completedSteps.has(s.stepNumber));

  let xpAwarded = existingSub?.xp_awarded ?? 0;
  let newlyUnlocked: string[] = [];

  if (allDone && existingSub?.status !== "completed") {
    const award = await awardXpOnce({
      userId: auth.userId,
      amount: scenario.xp_reward,
      sourceType: "scenario",
      sourceId: scenario.id,
      description: `Resolved cyber scenario: ${scenario.title}`,
    });
    if (award.awarded) {
      xpAwarded = award.xpAdded;
    }
    await recordDailyActivity(auth.userId);
    newlyUnlocked = await evaluateAchievements(auth.userId);
  }

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "scenario",
      challenge_id: scenario.id,
      status: allDone ? "completed" : "in_progress",
      attempts: nextAttempts,
      hints_used: existingSub?.hints_used ?? 0,
      progress_data: {
        completedSteps: Array.from(completedSteps).sort((a, b) => a - b),
        stepExplanations,
      },
      score: completedSteps.size,
      xp_awarded: xpAwarded,
      completed_at: allDone
        ? existingSub?.completed_at ?? new Date().toISOString()
        : null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    isCorrect,
    explanation: isCorrect ? step.explanation : null,
    completedSteps: Array.from(completedSteps).sort((a, b) => a - b),
    allCompleted: allDone,
    finalVerdict: allDone ? scenario.final_verdict : null,
    detailedExplanation: allDone ? scenario.detailed_explanation : null,
    xpAwarded,
    newlyUnlocked,
  });
}
