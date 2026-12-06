import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import {
  ensureInitialSuperAdmin,
  isAuthorizedInitialAdminEmail,
} from "@/lib/auth/super-admin";

const registerSchema = z.object({
  email: z.string().email("Valid email address is required."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters.")
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username may only contain letters, numbers, _, ., and -."),
  fullName: z.string().max(80).optional(),
  collegeName: z.string().max(120).optional(),
  skillLevel: z
    .enum(["Beginner", "Intermediate", "Advanced", "Expert"])
    .optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration input." },
      { status: 400 }
    );
  }

  // Note: Any client-supplied role field is completely ignored by schema & server.
  const { email, password, username, fullName, collegeName, skillLevel } = parsed.data;
  const normalizedEmail = email.trim().toLowerCase();

  // Check username uniqueness cleanly before signup if admin client is available
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    const { data: existingUsername } = await admin
      .from("profiles")
      .select("id")
      .eq("username", username.toLowerCase())
      .maybeSingle();

    if (existingUsername) {
      return NextResponse.json(
        { error: "That username is already taken. Choose another handle." },
        { status: 409 }
      );
    }
  }

  const supabase = await createClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        username: username.toLowerCase(),
        full_name: fullName?.trim() || null,
        college_name: collegeName?.trim() || null,
        skill_level: skillLevel ?? "Beginner",
      },
    },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const user = data.user;
  if (user && isSupabaseAdminConfigured()) {
    const admin = createAdminClient();
    // Ensure baseline profile & 'user' role exist even if trigger lags
    await admin.from("roles").upsert(
      { user_id: user.id, role: "user" },
      { onConflict: "user_id", ignoreDuplicates: true }
    );

    // Securely assign Super Admin ONLY when registering with exact ADMIN_EMAIL
    // and the email is verified (or auto-confirmed by project settings).
    if (isAuthorizedInitialAdminEmail(user.email) && Boolean(user.email_confirmed_at)) {
      await ensureInitialSuperAdmin({
        userId: user.id,
        email: user.email,
        emailConfirmed: true,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    requiresEmailConfirmation: !data.session,
    userId: user?.id ?? null,
  });
}
