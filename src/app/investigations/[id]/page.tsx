import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  InvestigationBoard,
  type EvidenceItem,
  type SuspectItem,
  type TimelineEvent,
} from "@/components/investigations/investigation-board";

export const dynamic = "force-dynamic";

export default async function InvestigationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireUser("/investigations");
  const { id } = await params;
  const admin = createAdminClient();

  const [{ data: inv }, { data: evidence }, { data: sub }] = await Promise.all([
    admin
      .from("investigations")
      .select("*")
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle(),
    admin
      .from("investigation_evidence")
      .select("id, title, evidence_type, source, timestamp_label, content, clue_summary, order_index")
      .eq("investigation_id", id)
      .order("order_index", { ascending: true }),
    admin
      .from("challenge_submissions")
      .select("*")
      .eq("user_id", session.userId)
      .eq("challenge_type", "investigation")
      .eq("challenge_id", id)
      .maybeSingle(),
  ]);

  if (!inv) {
    notFound();
  }

  const isCompleted = sub?.status === "completed";
  const solution = inv.solution as { reportSummary?: string };
  const progress = (sub?.progress_data as { collectedEvidenceIds?: string[] }) ?? {};

  return (
    <AppShell session={session}>
      <div className="space-y-4">
        <Link
          href="/investigations"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Case Files
        </Link>

        <InvestigationBoard
          investigationId={inv.id}
          caseNumber={inv.case_number}
          title={inv.title}
          category={inv.category}
          difficulty={inv.difficulty}
          briefing={inv.briefing}
          suspects={(inv.suspects as SuspectItem[]) ?? []}
          evidence={(evidence as EvidenceItem[]) ?? []}
          timelineEvents={(inv.timeline_events as TimelineEvent[]) ?? []}
          totalHintsCount={Array.isArray(inv.hints) ? inv.hints.length : 0}
          xpReward={inv.xp_reward}
          initialCompleted={isCompleted}
          initialReportSummary={isCompleted ? solution.reportSummary ?? null : null}
          initialPinnedIds={progress.collectedEvidenceIds ?? []}
        />
      </div>
    </AppShell>
  );
}
