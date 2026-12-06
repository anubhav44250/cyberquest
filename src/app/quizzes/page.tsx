import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { QuizCatalog, type QuizCatalogItem } from "@/components/quizzes/quiz-catalog";

export const dynamic = "force-dynamic";

export default async function QuizzesPage() {
  const session = await requireUser("/quizzes");
  const admin = createAdminClient();

  const [{ data: quizzes }, { data: questions }, { data: attempts }] = await Promise.all([
    admin
      .from("quizzes")
      .select("id, title, description, category, difficulty, time_limit_seconds, xp_reward")
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    admin.from("questions").select("quiz_id"),
    admin
      .from("quiz_attempts")
      .select("quiz_id, percentage, passed")
      .eq("user_id", session.userId),
  ]);

  const countMap = new Map<string, number>();
  for (const row of questions ?? []) {
    countMap.set(row.quiz_id, (countMap.get(row.quiz_id) ?? 0) + 1);
  }

  const bestMap = new Map<string, { best: number; passed: boolean }>();
  for (const a of attempts ?? []) {
    const prev = bestMap.get(a.quiz_id);
    const pct = Number(a.percentage);
    bestMap.set(a.quiz_id, {
      best: prev ? Math.max(prev.best, pct) : pct,
      passed: Boolean(prev?.passed || a.passed),
    });
  }

  const items: QuizCatalogItem[] = (quizzes ?? []).map((q) => {
    const stat = bestMap.get(q.id);
    return {
      ...q,
      questionCount: countMap.get(q.id) ?? 0,
      bestPercentage: stat ? stat.best : null,
      passed: stat?.passed ?? false,
    };
  });

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100">
            Cybersecurity Quizzes & Tests
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Timed assessments with instant answer validation, detailed explanations, and server-verified XP rewards.
          </p>
        </div>

        <QuizCatalog items={items} />
      </div>
    </AppShell>
  );
}
