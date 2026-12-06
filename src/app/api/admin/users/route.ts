import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAuthorizedInitialAdminEmail } from "@/lib/auth/super-admin";

const userActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set_role"),
    targetUserId: z.string().uuid(),
    role: z.enum(["user", "admin"]),
  }),
  z.object({
    action: z.literal("toggle_suspend"),
    targetUserId: z.string().uuid(),
    isSuspended: z.boolean(),
  }),
  z.object({
    action: z.literal("adjust_xp"),
    targetUserId: z.string().uuid(),
    amount: z.number().int().min(-5000).max(5000),
    reason: z.string().min(3).max(160),
  }),
]);

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = userActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid user action" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const data = parsed.data;

  // Protect the initial ADMIN_EMAIL Super Admin from suspension or demotion
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, email, username")
    .eq("id", data.targetUserId)
    .maybeSingle();

  if (!targetProfile) {
    return NextResponse.json({ error: "Target user not found" }, { status: 404 });
  }

  if (data.action === "set_role") {
    if (isAuthorizedInitialAdminEmail(targetProfile.email)) {
      return NextResponse.json(
        { error: "Cannot downgrade the primary ADMIN_EMAIL Super Admin." },
        { status: 403 }
      );
    }

    const { error } = await admin.from("roles").upsert(
      {
        user_id: data.targetUserId,
        role: data.role,
        assigned_by: auth.userId,
      },
      { onConflict: "user_id" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "toggle_suspend") {
    if (data.targetUserId === auth.userId || isAuthorizedInitialAdminEmail(targetProfile.email)) {
      return NextResponse.json(
        { error: "Cannot suspend your own or primary Super Admin account." },
        { status: 403 }
      );
    }

    const { error } = await admin
      .from("profiles")
      .update({ is_suspended: data.isSuspended })
      .eq("id", data.targetUserId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "adjust_xp") {
    const { error } = await admin.from("xp_transactions").insert({
      user_id: data.targetUserId,
      amount: data.amount,
      source_type: "admin_adjustment",
      description: `Admin XP adjustment: ${data.reason}`,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
