import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";

const createQuizSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(400),
  category: z.string().min(2).max(80),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  timeLimitSeconds: z.number().int().min(60).max(3600),
  xpReward: z.number().int().min(10).max(2000),
  questionPrompt: z.string().min(5),
  questionType: z.enum(["multiple_choice", "true_false", "scenario"]),
  options: z.array(z.string().min(1)).min(2),
  correctAnswer: z.string().min(1),
  explanation: z.string().min(5),
});

const patchQuizSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(3).max(120).optional(),
  xpReward: z.number().int().min(10).max(2000).optional(),
  isPublished: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid quiz payload" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const slug = `${slugify(parsed.data.title)}-${Date.now().toString(36)}`;

  const { data: quiz, error } = await admin
    .from("quizzes")
    .insert({
      title: parsed.data.title,
      slug,
      description: parsed.data.description,
      category: parsed.data.category,
      difficulty: parsed.data.difficulty,
      time_limit_seconds: parsed.data.timeLimitSeconds,
      xp_reward: parsed.data.xpReward,
      is_published: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error || !quiz) {
    return NextResponse.json(
      { error: error?.message ?? "Could not create quiz" },
      { status: 500 }
    );
  }

  const { error: qErr } = await admin.from("questions").insert({
    quiz_id: quiz.id,
    question_type: parsed.data.questionType,
    prompt: parsed.data.questionPrompt,
    options: parsed.data.options,
    correct_answer: parsed.data.correctAnswer,
    explanation: parsed.data.explanation,
    points: 25,
    order_index: 1,
  });

  if (qErr) {
    return NextResponse.json({ error: qErr.message }, { status: 500 });
  }

  return NextResponse.json({ quiz }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = patchQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const updates: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;
  if (parsed.data.xpReward !== undefined) updates.xp_reward = parsed.data.xpReward;
  if (parsed.data.isPublished !== undefined)
    updates.is_published = parsed.data.isPublished;

  const { error } = await admin
    .from("quizzes")
    .update(updates)
    .eq("id", parsed.data.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing quiz id" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin.from("quizzes").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
