import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";

export type AppRole = "user" | "admin" | "super_admin";

export function normalizeEmail(email?: string | null): string {
  return (email ?? "").trim().toLowerCase();
}

export function getConfiguredAdminEmail(): string {
  return normalizeEmail(process.env.ADMIN_EMAIL);
}

export function isAuthorizedInitialAdminEmail(email?: string | null): boolean {
  const configured = getConfiguredAdminEmail();
  const candidate = normalizeEmail(email);
  return Boolean(configured && candidate && configured === candidate);
}

export interface BootstrapResult {
  promoted: boolean;
  alreadySuperAdmin?: boolean;
  reason: string;
}

/**
 * Idempotent server-side bootstrap that assigns 'super_admin' ONLY to the
 * verified account matching process.env.ADMIN_EMAIL.
 * Never trusts client-provided roles and prevents any other account from
 * gaining initial Super Admin privileges.
 */
export async function ensureInitialSuperAdmin(params: {
  userId: string;
  email?: string | null;
  emailConfirmed?: boolean;
}): Promise<BootstrapResult> {
  if (!isSupabaseAdminConfigured()) {
    return { promoted: false, reason: "Supabase admin client not configured." };
  }

  const configuredAdminEmail = getConfiguredAdminEmail();
  if (!configuredAdminEmail) {
    return { promoted: false, reason: "ADMIN_EMAIL environment variable is not set." };
  }

  if (!isAuthorizedInitialAdminEmail(params.email)) {
    return { promoted: false, reason: "Email does not match ADMIN_EMAIL." };
  }

  if (params.emailConfirmed === false) {
    return {
      promoted: false,
      reason: "Initial Super Admin email must be verified before role promotion.",
    };
  }

  const admin = createAdminClient();

  // Check if this user already holds super_admin
  const { data: existingRole } = await admin
    .from("roles")
    .select("user_id, role")
    .eq("user_id", params.userId)
    .maybeSingle();

  if (existingRole?.role === "super_admin") {
    return {
      promoted: false,
      alreadySuperAdmin: true,
      reason: "User is already Super Admin.",
    };
  }

  // Ensure profile and streak rows exist (idempotent safeguard)
  const fallbackUsername =
    normalizeEmail(params.email)
      .split("@")[0]
      .replace(/[^a-z0-9_.-]/g, "") || `admin_${params.userId.slice(0, 6)}`;

  await admin.from("profiles").upsert(
    {
      id: params.userId,
      email: normalizeEmail(params.email),
      username: fallbackUsername,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  await admin.from("user_streaks").upsert(
    {
      user_id: params.userId,
      current_streak: 0,
      longest_streak: 0,
    },
    { onConflict: "user_id", ignoreDuplicates: true }
  );

  const { error: upsertError } = await admin.from("roles").upsert(
    {
      user_id: params.userId,
      role: "super_admin",
      assigned_by: params.userId,
    },
    { onConflict: "user_id" }
  );

  if (upsertError) {
    return { promoted: false, reason: upsertError.message };
  }

  return {
    promoted: true,
    reason: "Initial Super Admin role assigned to authorized ADMIN_EMAIL.",
  };
}
