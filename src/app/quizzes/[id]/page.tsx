import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { QuizPlayer, type PublicQuestion } from "@/components/quizzes/quiz-player";

export const dynamic = "force-dynamic";

export default async function QuizDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireUser("/quizzes");
  const { id } = await params;
  const admin = createAdminClient();

  const { data: quiz } = await admin
    .from("quizzes")
    .select("id, title, category, difficulty, time_limit_seconds, xp_reward, is_published")
    .eq("id", id)
    .maybeSingle();

  if (!quiz || !quiz.is_published) {
    notFound();
  }

  // Strictly omit correct_answer and explanation before submission
  const { data: rawQuestions } = await admin
    .from("questions")
    .select("id, question_type, prompt, context_snippet, options, points, order_index")
    .eq("quiz_id", quiz.id)
    .order("order_index", { ascending: true });

  const questions: PublicQuestion[] = (rawQuestions ?? []).map((q) => ({
    id: q.id,
    question_type: q.question_type,
    prompt: q.prompt,
    context_snippet: q.context_snippet,
    options: Array.isArray(q.options) ? (q.options as string[]) : [],
    points: q.points,
    order_index: q.order_index,
  }));

  return (
    <AppShell session={session}>
      <div className="space-y-4">
        <Link
          href="/quizzes"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Quizzes & Tests
        </Link>

        <QuizPlayer
          quizId={quiz.id}
          title={quiz.title}
          category={quiz.category}
          difficulty={quiz.difficulty}
          timeLimitSeconds={quiz.time_limit_seconds}
          xpReward={quiz.xp_reward}
          questions={questions}
        />
      </div>
    </AppShell>
  );
}
