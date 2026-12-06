import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";

const createMonthlySchema = z.object({
  title: z.string().min(3).max(120),
  monthLabel: z.string().min(3).max(40),
  description: z.string().min(10),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  briefing: z.string().min(10),
  artifact: z.string().min(3),
  prompt: z.string().min(5),
  acceptedAnswer: z.string().min(1),
  explanation: z.string().min(5),
  startsAt: z.string().min(4),
  endsAt: z.string().min(4),
  xpReward: z.number().int().min(50).max(5000),
  isFeatured: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createMonthlySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid competition payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const admin = createAdminClient();

  if (d.isFeatured) {
    await admin
      .from("monthly_challenges")
      .update({ is_featured: false })
      .eq("is_featured", true);
  }

  const { data: challenge, error } = await admin
    .from("monthly_challenges")
    .insert({
      title: d.title,
      slug: `${slugify(d.title)}-${Date.now().toString(36)}`,
      month_label: d.monthLabel,
      description: d.description,
      difficulty: d.difficulty,
      challenge_payload: {
        briefing: d.briefing,
        artifact: d.artifact,
        prompt: d.prompt,
        weeklyMinis: [],
      },
      solution_payload: {
        acceptedAnswers: [d.acceptedAnswer],
        explanation: d.explanation,
        weeklyAnswers: {},
      },
      starts_at: new Date(d.startsAt).toISOString(),
      ends_at: new Date(d.endsAt).toISOString(),
      xp_reward: d.xpReward,
      badge_slug: "top-performer",
      is_featured: Boolean(d.isFeatured),
      is_published: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ challenge }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      id: z.string().uuid(),
      isFeatured: z.boolean().optional(),
      isPublished: z.boolean().optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const admin = createAdminClient();
  if (parsed.data.isFeatured) {
    await admin
      .from("monthly_challenges")
      .update({ is_featured: false })
      .eq("is_featured", true);
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.isFeatured !== undefined)
    updates.is_featured = parsed.data.isFeatured;
  if (parsed.data.isPublished !== undefined)
    updates.is_published = parsed.data.isPublished;

  const { error } = await admin
    .from("monthly_challenges")
    .update(updates)
    .eq("id", parsed.data.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
