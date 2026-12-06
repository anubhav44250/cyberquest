import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { PuzzleWorkspace } from "@/components/puzzles/puzzle-workspace";

export const dynamic = "force-dynamic";

export default async function PuzzleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireUser("/puzzles");
  const { id } = await params;
  const admin = createAdminClient();

  const [{ data: puzzle }, { data: sub }] = await Promise.all([
    admin
      .from("puzzles")
      .select("*")
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle(),
    admin
      .from("challenge_submissions")
      .select("*")
      .eq("user_id", session.userId)
      .eq("challenge_type", "puzzle")
      .eq("challenge_id", id)
      .maybeSingle(),
  ]);

  if (!puzzle) {
    notFound();
  }

  const solved = sub?.status === "completed";

  return (
    <AppShell session={session}>
      <div className="space-y-4">
        <Link
          href="/puzzles"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Cyber Puzzles
        </Link>

        <PuzzleWorkspace
          puzzleId={puzzle.id}
          title={puzzle.title}
          category={puzzle.category}
          difficulty={puzzle.difficulty}
          prompt={puzzle.prompt}
          workspaceData={(puzzle.workspace_data as Record<string, unknown>) ?? {}}
          basePoints={puzzle.base_points}
          initialSolved={solved}
          initialAttempts={sub?.attempts ?? 0}
          initialScore={sub?.xp_awarded ?? 0}
          initialExplanation={solved ? puzzle.solution_explanation : null}
        />
      </div>
    </AppShell>
  );
}
