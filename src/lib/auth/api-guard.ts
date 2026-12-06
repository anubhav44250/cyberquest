import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import type { AppRole } from "./super-admin";

export type ApiAuthResult =
  | { ok: true; userId: string; email: string; role: AppRole }
  | { ok: false; response: NextResponse };

export async function requireApiUser(): Promise<ApiAuthResult> {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Backend Supabase configuration is incomplete." },
        { status: 503 }
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  const admin = createAdminClient();
  const [{ data: profile }, { data: roleRow }] = await Promise.all([
    admin.from("profiles").select("is_suspended").eq("id", user.id).maybeSingle(),
    admin.from("roles").select("role").eq("user_id", user.id).maybeSingle(),
  ]);

  if (profile?.is_suspended) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Account is suspended." }, { status: 403 }),
    };
  }

  return {
    ok: true,
    userId: user.id,
    email: user.email ?? "",
    role: (roleRow?.role as AppRole | undefined) ?? "user",
  };
}

export async function requireSuperAdminApi(): Promise<ApiAuthResult> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth;

  if (auth.role !== "super_admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: Super Admin privileges required." },
        { status: 403 }
      ),
    };
  }

  return auth;
}
