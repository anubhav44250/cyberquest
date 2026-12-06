import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const submitQuizSchema = z.object({
  answers: z.record(z.string(), z.string()),
  timeTakenSeconds: z.number().int().min(0).max(7200),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: quizId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = submitQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz payload" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: quiz, error: quizErr } = await admin
    .from("quizzes")
    .select("id, title, xp_reward, is_published")
    .eq("id", quizId)
    .maybeSingle();

  if (quizErr || !quiz || !quiz.is_published) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  const { data: questions, error: qErr } = await admin
    .from("questions")
    .select("id, prompt, question_type, correct_answer, explanation, points, order_index")
    .eq("quiz_id", quizId)
    .order("order_index", { ascending: true });

  if (qErr || !questions?.length) {
    return NextResponse.json({ error: "Quiz has no questions" }, { status: 400 });
  }

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;

  const results = questions.map((q) => {
    const userAnswer = (parsed.data.answers[q.id] ?? "").trim();
    const isCorrect = userAnswer === q.correct_answer.trim();
    maxScore += q.points;
    if (isCorrect) {
      score += q.points;
      correctCount += 1;
    }
    return {
      questionId: q.id,
      prompt: q.prompt,
      questionType: q.question_type,
      userAnswer,
      correctAnswer: q.correct_answer,
      isCorrect,
      explanation: q.explanation,
      points: q.points,
    };
  });

  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 10000) / 100 : 0;
  const passed = percentage >= 60;

  // Server-calculated XP: full quiz xp_reward if >= 80%, 75% if 60-79%, 0 if < 60%
  const eligibleXp =
    percentage >= 80
      ? quiz.xp_reward
      : passed
      ? Math.round(quiz.xp_reward * 0.75)
      : 0;

  let xpAwarded = 0;
  let duplicateReward = false;

  if (eligibleXp > 0) {
    const award = await awardXpOnce({
      userId: auth.userId,
      amount: eligibleXp,
      sourceType: "quiz",
      sourceId: quiz.id,
      description: `Passed quiz: ${quiz.title} (${Math.round(percentage)}%)`,
    });
    xpAwarded = award.xpAdded;
    duplicateReward = award.duplicate;
  }

  const { error: attemptErr } = await admin.from("quiz_attempts").insert({
    user_id: auth.userId,
    quiz_id: quiz.id,
    score,
    max_score: maxScore,
    percentage,
    passed,
    time_taken_seconds: parsed.data.timeTakenSeconds,
    answers: parsed.data.answers,
    xp_awarded: xpAwarded,
  });

  if (attemptErr) {
    return NextResponse.json({ error: attemptErr.message }, { status: 500 });
  }

  await recordDailyActivity(auth.userId);
  const newlyUnlocked = await evaluateAchievements(auth.userId);

  return NextResponse.json({
    score,
    maxScore,
    percentage,
    passed,
    correctCount,
    totalQuestions: questions.length,
    xpAwarded,
    duplicateReward,
    newlyUnlocked,
    results,
  });
}
