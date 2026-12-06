import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";

const createPuzzleSchema = z.object({
  title: z.string().min(3).max(120),
  category: z.string().min(2).max(80),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  prompt: z.string().min(10),
  artifact: z.string().min(2),
  hint: z.string().min(3),
  acceptedAnswer: z.string().min(1),
  solutionExplanation: z.string().min(5),
  basePoints: z.number().int().min(10).max(2000),
});

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createPuzzleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid puzzle payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const admin = createAdminClient();
  const { data: puzzle, error } = await admin
    .from("puzzles")
    .insert({
      title: d.title,
      slug: `${slugify(d.title)}-${Date.now().toString(36)}`,
      category: d.category,
      difficulty: d.difficulty,
      prompt: d.prompt,
      workspace_data: { artifact: d.artifact },
      hint: d.hint,
      accepted_answers: [d.acceptedAnswer],
      solution_explanation: d.solutionExplanation,
      base_points: d.basePoints,
      is_published: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ puzzle }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ id: z.string().uuid(), isPublished: z.boolean() })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("puzzles")
    .update({ is_published: parsed.data.isPublished })
    .eq("id", parsed.data.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin.from("puzzles").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
