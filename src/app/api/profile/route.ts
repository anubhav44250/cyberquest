import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

const updateProfileSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  fullName: z.string().max(80).optional().nullable(),
  collegeName: z.string().max(120).optional().nullable(),
  avatarUrl: z
    .string()
    .url("Avatar URL must be a valid URL.")
    .regex(/^https?:\/\//i, "Avatar URL must use http:// or https://.")
    .max(300)
    .optional()
    .nullable()
    .or(z.literal("")),
  skillLevel: z.enum(["Beginner", "Intermediate", "Advanced", "Expert"]),
  bio: z.string().max(400).optional().nullable(),
});

export async function PATCH(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile update" },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const normalizedUsername = parsed.data.username.trim().toLowerCase();

  // Check username uniqueness against other users
  const { data: conflict } = await admin
    .from("profiles")
    .select("id")
    .eq("username", normalizedUsername)
    .neq("id", auth.userId)
    .maybeSingle();

  if (conflict) {
    return NextResponse.json(
      { error: "Username is already in use by another analyst." },
      { status: 409 }
    );
  }

  const { error } = await admin
    .from("profiles")
    .update({
      username: normalizedUsername,
      full_name: parsed.data.fullName?.trim() || null,
      college_name: parsed.data.collegeName?.trim() || null,
      avatar_url: parsed.data.avatarUrl?.trim() || null,
      skill_level: parsed.data.skillLevel,
      bio: parsed.data.bio?.trim() || null,
    })
    .eq("id", auth.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
