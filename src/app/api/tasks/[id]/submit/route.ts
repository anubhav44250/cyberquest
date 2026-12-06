import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const submitTaskSchema = z.object({
  answer: z.string().min(1, "Enter an answer to verify this task."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: taskId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = submitTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid submission" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: task } = await admin
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("is_published", true)
    .maybeSingle();

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const accepted = Array.isArray(task.accepted_answers)
    ? (task.accepted_answers as string[])
    : [];
  const candidate = parsed.data.answer.trim().toLowerCase();
  const isCorrect = accepted.some((ans) => ans.trim().toLowerCase() === candidate);

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "task")
    .eq("challenge_id", task.id)
    .maybeSingle();

  const attempts = (existingSub?.attempts ?? 0) + 1;
  let xpAwarded = existingSub?.xp_awarded ?? 0;
  let newlyUnlocked: string[] = [];

  if (isCorrect && existingSub?.status !== "completed") {
    const award = await awardXpOnce({
      userId: auth.userId,
      amount: task.xp_reward,
      sourceType: "task",
      sourceId: task.id,
      description: `Completed ${task.tier} task: ${task.title}`,
    });
    if (award.awarded) xpAwarded = award.xpAdded;
    await recordDailyActivity(auth.userId);
    newlyUnlocked = await evaluateAchievements(auth.userId);
  }

  const completed = isCorrect || existingSub?.status === "completed";

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "task",
      challenge_id: task.id,
      status: completed ? "completed" : "in_progress",
      attempts,
      hints_used: existingSub?.hints_used ?? 0,
      progress_data: { lastAnswer: parsed.data.answer.trim() },
      score: completed ? task.xp_reward : 0,
      xp_awarded: xpAwarded,
      completed_at: completed
        ? existingSub?.completed_at ?? new Date().toISOString()
        : null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    isCorrect,
    xpAwarded: isCorrect && existingSub?.status !== "completed" ? xpAwarded : 0,
    explanation: completed ? task.explanation : null,
    newlyUnlocked,
  });
}
