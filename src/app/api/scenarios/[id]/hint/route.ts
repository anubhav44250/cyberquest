import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

const hintSchema = z.object({
  stepNumber: z.number().int().min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: scenarioId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = hintSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid step number" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: scenario } = await admin
    .from("scenarios")
    .select("id, steps")
    .eq("id", scenarioId)
    .eq("is_published", true)
    .maybeSingle();

  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }

  const steps = Array.isArray(scenario.steps)
    ? (scenario.steps as { stepNumber: number; hint: string }[])
    : [];
  const step = steps.find((s) => s.stepNumber === parsed.data.stepNumber);
  if (!step) {
    return NextResponse.json({ error: "Step not found" }, { status: 404 });
  }

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "scenario")
    .eq("challenge_id", scenarioId)
    .maybeSingle();

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "scenario",
      challenge_id: scenarioId,
      status: existingSub?.status ?? "in_progress",
      attempts: existingSub?.attempts ?? 0,
      hints_used: (existingSub?.hints_used ?? 0) + 1,
      progress_data: existingSub?.progress_data ?? { completedSteps: [] },
      score: existingSub?.score ?? 0,
      xp_awarded: existingSub?.xp_awarded ?? 0,
      completed_at: existingSub?.completed_at ?? null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({ hint: step.hint });
}
