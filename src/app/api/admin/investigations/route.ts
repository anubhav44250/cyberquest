import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdminApi } from "@/lib/auth/api-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils";

const createInvestigationSchema = z.object({
  caseNumber: z.string().min(3).max(30),
  title: z.string().min(3).max(120),
  category: z.string().min(2).max(80),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  briefing: z.string().min(15),
  culpritName: z.string().min(2),
  culpritRole: z.string().min(2),
  compromisedAccount: z.string().min(2),
  suspiciousIp: z.string().min(3),
  evidenceTitle: z.string().min(3),
  evidenceContent: z.string().min(10),
  hint: z.string().min(3),
  reportSummary: z.string().min(10),
  xpReward: z.number().int().min(10).max(2000),
});

export async function POST(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createInvestigationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid investigation payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const admin = createAdminClient();
  const culpritId = `suspect-${slugify(d.culpritName)}`;

  const { data: inv, error } = await admin
    .from("investigations")
    .insert({
      case_number: d.caseNumber,
      title: d.title,
      slug: `${slugify(d.title)}-${Date.now().toString(36)}`,
      category: d.category,
      difficulty: d.difficulty,
      briefing: d.briefing,
      suspects: [
        {
          id: culpritId,
          name: d.culpritName,
          role: d.culpritRole,
          department: "Target Org",
          alibi: "Under active forensic review.",
        },
        {
          id: "suspect-decoy",
          name: "Jordan Blake",
          role: "Systems Auditor",
          department: "Compliance",
          alibi: "Verified off-duty during incident window.",
        },
      ],
      timeline_events: [
        { id: "tl-1", label: "Initial suspicious access event logged" },
        { id: "tl-2", label: "Correlated indicator flagged in evidence locker" },
      ],
      hints: [d.hint],
      solution: {
        culpritId,
        compromisedAccount: d.compromisedAccount,
        suspiciousIp: d.suspiciousIp,
        reportSummary: d.reportSummary,
      },
      xp_reward: d.xpReward,
      is_published: true,
      created_by: auth.userId,
    })
    .select("*")
    .single();

  if (error || !inv) {
    return NextResponse.json(
      { error: error?.message ?? "Failed to create case" },
      { status: 500 }
    );
  }

  await admin.from("investigation_evidence").insert({
    investigation_id: inv.id,
    title: d.evidenceTitle,
    evidence_type: "log",
    source: "soc-siem",
    timestamp_label: "Incident Window",
    content: d.evidenceContent,
    clue_summary: "Primary digital evidence artifact.",
    is_key_evidence: true,
    order_index: 1,
  });

  return NextResponse.json({ investigation: inv }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ id: z.string().uuid(), isPublished: z.boolean() })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("investigations")
    .update({ is_published: parsed.data.isPublished })
    .eq("id", parsed.data.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdminApi();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const admin = createAdminClient();
  const { error } = await admin.from("investigations").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
