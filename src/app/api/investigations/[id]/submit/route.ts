import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  awardXpOnce,
  evaluateAchievements,
  recordDailyActivity,
} from "@/lib/gamification/engine";

const submitInvestigationSchema = z.object({
  culpritId: z.string().min(1),
  compromisedAccount: z.string().min(1),
  suspiciousIp: z.string().min(1),
  collectedEvidenceIds: z.array(z.string()).optional(),
});

interface InvestigationSolution {
  culpritId: string;
  compromisedAccount: string;
  suspiciousIp: string;
  reportSummary: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: investigationId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = submitInvestigationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please complete all fields in your Final Investigation Report." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: inv } = await admin
    .from("investigations")
    .select("*")
    .eq("id", investigationId)
    .eq("is_published", true)
    .maybeSingle();

  if (!inv) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }

  const solution = inv.solution as InvestigationSolution;
  const culpritCorrect =
    parsed.data.culpritId.trim().toLowerCase() ===
    solution.culpritId.trim().toLowerCase();
  const accountCorrect =
    parsed.data.compromisedAccount.trim().toLowerCase() ===
    solution.compromisedAccount.trim().toLowerCase();
  const ipCorrect =
    parsed.data.suspiciousIp.trim().toLowerCase() ===
    solution.suspiciousIp.trim().toLowerCase();

  const solved = culpritCorrect && accountCorrect && ipCorrect;

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "investigation")
    .eq("challenge_id", inv.id)
    .maybeSingle();

  const nextAttempts = (existingSub?.attempts ?? 0) + 1;
  let xpAwarded = existingSub?.xp_awarded ?? 0;
  let newlyUnlocked: string[] = [];

  if (solved && existingSub?.status !== "completed") {
    const award = await awardXpOnce({
      userId: auth.userId,
      amount: inv.xp_reward,
      sourceType: "investigation",
      sourceId: inv.id,
      description: `Solved investigation ${inv.case_number}: ${inv.title}`,
    });
    if (award.awarded) xpAwarded = award.xpAdded;
    await recordDailyActivity(auth.userId);
    newlyUnlocked = await evaluateAchievements(auth.userId);
  }

  const finalCompleted = solved || existingSub?.status === "completed";

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "investigation",
      challenge_id: inv.id,
      status: finalCompleted ? "completed" : "in_progress",
      attempts: nextAttempts,
      hints_used: existingSub?.hints_used ?? 0,
      progress_data: {
        collectedEvidenceIds: parsed.data.collectedEvidenceIds ?? [],
        lastSubmission: {
          culpritId: parsed.data.culpritId,
          compromisedAccount: parsed.data.compromisedAccount,
          suspiciousIp: parsed.data.suspiciousIp,
        },
      },
      score: finalCompleted ? 100 : 0,
      xp_awarded: xpAwarded,
      completed_at: finalCompleted
        ? existingSub?.completed_at ?? new Date().toISOString()
        : null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    solved,
    checks: {
      culpritCorrect,
      accountCorrect,
      ipCorrect,
    },
    reportSummary: solved ? solution.reportSummary : null,
    xpAwarded,
    newlyUnlocked,
  });
}
