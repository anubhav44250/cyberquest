import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

const checkSchema = z.object({
  questionId: z.string().uuid(),
  selectedAnswer: z.string().min(1),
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

  const parsed = checkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid question submission" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: question, error } = await admin
    .from("questions")
    .select("id, quiz_id, correct_answer, explanation, points")
    .eq("id", parsed.data.questionId)
    .eq("quiz_id", quizId)
    .maybeSingle();

  if (error || !question) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  const isCorrect =
    parsed.data.selectedAnswer.trim() === question.correct_answer.trim();

  return NextResponse.json({
    questionId: question.id,
    isCorrect,
    correctAnswer: question.correct_answer,
    explanation: question.explanation,
    pointsEarned: isCorrect ? question.points : 0,
  });
}
