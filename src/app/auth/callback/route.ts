import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  ensureInitialSuperAdmin,
  isAuthorizedInitialAdminEmail,
} from "@/lib/auth/super-admin";
import { getSafeRedirectPath } from "@/lib/utils";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user && isSupabaseAdminConfigured()) {
      if (
        isAuthorizedInitialAdminEmail(data.user.email) &&
        Boolean(data.user.email_confirmed_at)
      ) {
        await ensureInitialSuperAdmin({
          userId: data.user.id,
          email: data.user.email,
          emailConfirmed: true,
        });
      }
      return NextResponse.redirect(`${origin}${getSafeRedirectPath(next)}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
