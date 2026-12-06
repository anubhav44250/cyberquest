import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  ensureInitialSuperAdmin,
  isAuthorizedInitialAdminEmail,
  type AppRole,
} from "./super-admin";

export interface SessionProfile {
  id: string;
  email: string;
  username: string;
  full_name: string | null;
  avatar_url: string | null;
  college_name: string | null;
  skill_level: string;
  bio: string | null;
  total_xp: number;
  current_level: number;
  is_suspended: boolean;
}

export interface SessionContext {
  userId: string;
  email: string;
  role: AppRole;
  profile: SessionProfile;
}

export async function getCurrentSession(): Promise<SessionContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  // Idempotently promote ADMIN_EMAIL once email is verified
  if (isAuthorizedInitialAdminEmail(user.email) && Boolean(user.email_confirmed_at)) {
    await ensureInitialSuperAdmin({
      userId: user.id,
      email: user.email,
      emailConfirmed: Boolean(user.email_confirmed_at),
    });
  }

  const db = isSupabaseAdminConfigured() ? createAdminClient() : supabase;

  const [{ data: profile }, { data: roleRow }] = await Promise.all([
    db
      .from("profiles")
      .select(
        "id, email, username, full_name, avatar_url, college_name, skill_level, bio, total_xp, current_level, is_suspended"
      )
      .eq("id", user.id)
      .maybeSingle(),
    db.from("roles").select("role").eq("user_id", user.id).maybeSingle(),
  ]);

  const safeRole = (roleRow?.role as AppRole | undefined) ?? "user";

  if (!profile) {
    return {
      userId: user.id,
      email: user.email ?? "",
      role: safeRole,
      profile: {
        id: user.id,
        email: user.email ?? "",
        username: (user.email ?? "agent").split("@")[0],
        full_name: null,
        avatar_url: null,
        college_name: null,
        skill_level: "Beginner",
        bio: null,
        total_xp: 0,
        current_level: 1,
        is_suspended: false,
      },
    };
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email ?? "",
    role: safeRole,
    profile: profile as SessionProfile,
  };
}

export async function requireUser(nextPath = "/dashboard"): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (session.profile.is_suspended) {
    redirect("/login?error=suspended");
  }
  return session;
}

export async function requireSuperAdmin(): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login?next=/admin");
  }
  if (session.role !== "super_admin") {
    redirect("/dashboard");
  }
  return session;
}
