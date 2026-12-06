import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  PuzzleCatalog,
  type PuzzleCatalogItem,
} from "@/components/puzzles/puzzle-catalog";

export const dynamic = "force-dynamic";

export default async function PuzzlesPage() {
  const session = await requireUser("/puzzles");
  const admin = createAdminClient();

  const [{ data: puzzles }, { data: subs }] = await Promise.all([
    admin
      .from("puzzles")
      .select("id, title, category, difficulty, prompt, base_points")
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    admin
      .from("challenge_submissions")
      .select("challenge_id, status, xp_awarded")
      .eq("user_id", session.userId)
      .eq("challenge_type", "puzzle"),
  ]);

  const subMap = new Map((subs ?? []).map((s) => [s.challenge_id, s]));

  const items: PuzzleCatalogItem[] = (puzzles ?? []).map((p) => {
    const sub = subMap.get(p.id);
    return {
      ...p,
      solved: sub?.status === "completed",
      earnedXp: sub?.xp_awarded ?? 0,
    };
  });

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100">
            Cybersecurity Puzzles &amp; Challenges
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Decode ciphers, dissect Apache logs, carve magic bytes, and solve security logic exercises with dynamic point scoring.
          </p>
        </div>

        <PuzzleCatalog items={items} />
      </div>
    </AppShell>
  );
}
