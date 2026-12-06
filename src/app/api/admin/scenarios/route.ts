import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";

const createScenarioSchema = z.object({
  title: z.string().min(3).max(120),
  category: z.string().min(2).max(80),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  summary: z.string().min(10).max(300),
  incidentDescription: z.string().min(15),
  logArtifact: z.string().min(5),
  stepPrompt: z.string().min(5),
  stepOptions: z.array(z.string().min(1)).min(2),
  expectedAnswer: z.string().min(1),
  stepHint: z.string().min(3),
  finalVerdict: z.string().min(5),
  detailedExplanation: z.string().min(10),
  xpReward: z.number().int().min(10).max(2000),
});

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid scenario payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const admin = createAdminClient();

  const { data: scenario, error } = await admin
    .from("scenarios")
    .insert({
      title: d.title,
      slug: `${slugify(d.title)}-${Date.now().toString(36)}`,
      category: d.category,
      difficulty: d.difficulty,
      summary: d.summary,
      incident_description: d.incidentDescription,
      environment_data: { simulatedLog: d.logArtifact },
      steps: [
        {
          stepNumber: 1,
          title: "Primary Incident Triage",
          prompt: d.stepPrompt,
          inputType: "multiple_choice",
          options: d.stepOptions,
          hint: d.stepHint,
          expectedAnswer: d.expectedAnswer,
          explanation: d.detailedExplanation,
        },
      ],
      final_verdict: d.finalVerdict,
      detailed_explanation: d.detailedExplanation,
      xp_reward: d.xpReward,
      is_published: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ scenario }, { status: 201 });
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
    .from("scenarios")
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
  const { error } = await admin.from("scenarios").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
