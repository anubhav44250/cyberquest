import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import { TasksBoard, type TaskItem } from "@/components/tasks/tasks-board";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const session = await requireUser("/tasks");
  const admin = createAdminClient();

  const [{ data: tasks }, { data: subs }] = await Promise.all([
    admin
      .from("tasks")
      .select(
        "id, title, tier, category, objective, instructions, lab_artifact, verification_question, explanation, xp_reward, order_index"
      )
      .eq("is_published", true)
      .order("order_index", { ascending: true }),
    admin
      .from("challenge_submissions")
      .select("challenge_id, status")
      .eq("user_id", session.userId)
      .eq("challenge_type", "task"),
  ]);

  const solvedSet = new Set(
    (subs ?? []).filter((s) => s.status === "completed").map((s) => s.challenge_id)
  );

  const items: TaskItem[] = (tasks ?? []).map((t) => {
    const solved = solvedSet.has(t.id);
    return {
      id: t.id,
      title: t.title,
      tier: t.tier as "Beginner" | "Intermediate" | "Advanced",
      category: t.category,
      objective: t.objective,
      instructions: t.instructions,
      lab_artifact: t.lab_artifact,
      verification_question: t.verification_question,
      xp_reward: t.xp_reward,
      order_index: t.order_index,
      solved,
      explanation: solved ? t.explanation : null,
    };
  });

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            Guided Tasks: Beginner to Advanced
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Step-by-step practical cybersecurity tasks progressing from foundational Linux &amp; networking to cloud IAM, forensics, and active defense.
          </p>
        </div>

        <TasksBoard initialTasks={items} />
      </div>
    </AppShell>
  );
}
