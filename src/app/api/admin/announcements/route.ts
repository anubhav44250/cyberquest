import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";

const announcementSchema = z.object({
  title: z.string().min(3).max(120),
  body: z.string().min(5).max(500),
  severity: z.enum(["info", "competition", "security", "maintenance"]),
  isPinned: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = announcementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid announcement" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: announcement, error } = await admin
    .from("announcements")
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      severity: parsed.data.severity,
      is_pinned: Boolean(parsed.data.isPinned),
      is_active: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ announcement }, { status: 201 });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin.from("announcements").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
