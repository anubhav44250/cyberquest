import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

const hintSchema = z.object({
  hintIndex: z.number().int().min(0).max(10),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id: investigationId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = hintSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid hint request" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: inv } = await admin
    .from("investigations")
    .select("id, hints")
    .eq("id", investigationId)
    .eq("is_published", true)
    .maybeSingle();

  if (!inv) {
    return NextResponse.json({ error: "Case not found" }, { status: 404 });
  }

  const hints = Array.isArray(inv.hints) ? (inv.hints as string[]) : [];
  const hint = hints[parsed.data.hintIndex];
  if (!hint) {
    return NextResponse.json({ error: "No further hints available" }, { status: 404 });
  }

  const { data: existingSub } = await admin
    .from("challenge_submissions")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("challenge_type", "investigation")
    .eq("challenge_id", investigationId)
    .maybeSingle();

  await admin.from("challenge_submissions").upsert(
    {
      user_id: auth.userId,
      challenge_type: "investigation",
      challenge_id: investigationId,
      status: existingSub?.status ?? "in_progress",
      attempts: existingSub?.attempts ?? 0,
      hints_used: Math.max(existingSub?.hints_used ?? 0, parsed.data.hintIndex + 1),
      progress_data: existingSub?.progress_data ?? {},
      score: existingSub?.score ?? 0,
      xp_awarded: existingSub?.xp_awarded ?? 0,
      completed_at: existingSub?.completed_at ?? null,
    },
    { onConflict: "user_id,challenge_type,challenge_id" }
  );

  return NextResponse.json({
    hintIndex: parsed.data.hintIndex,
    hint,
    totalHints: hints.length,
  });
}
