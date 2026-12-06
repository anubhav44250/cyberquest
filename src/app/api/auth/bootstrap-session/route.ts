import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  ensureInitialSuperAdmin,
  isAuthorizedInitialAdminEmail,
} from "@/lib/auth/super-admin";
import { recordDailyActivity } from "@/lib/gamification/engine";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let superAdminPromoted = false;
  if (
    isSupabaseAdminConfigured() &&
    isAuthorizedInitialAdminEmail(user.email) &&
    Boolean(user.email_confirmed_at)
  ) {
    const res = await ensureInitialSuperAdmin({
      userId: user.id,
      email: user.email,
      emailConfirmed: true,
    });
    superAdminPromoted = res.promoted;
  }

  if (isSupabaseAdminConfigured()) {
    await recordDailyActivity(user.id);
  }

  return NextResponse.json({ ok: true, superAdminPromoted });
}
