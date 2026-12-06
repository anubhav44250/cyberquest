import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell } from "@/components/layout/app-shell";
import {
  ScenarioWorkspace,
  type SanitizedScenarioStep,
} from "@/components/scenarios/scenario-workspace";

export const dynamic = "force-dynamic";

export default async function ScenarioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireUser("/scenarios");
  const { id } = await params;
  const admin = createAdminClient();

  const [{ data: scenario }, { data: sub }] = await Promise.all([
    admin
      .from("scenarios")
      .select("*")
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle(),
    admin
      .from("challenge_submissions")
      .select("*")
      .eq("user_id", session.userId)
      .eq("challenge_type", "scenario")
      .eq("challenge_id", id)
      .maybeSingle(),
  ]);

  if (!scenario) {
    notFound();
  }

  const rawSteps = Array.isArray(scenario.steps)
    ? (scenario.steps as Array<{
        stepNumber: number;
        title: string;
        prompt: string;
        inputType: string;
        options: string[];
      }>)
    : [];

  // Strip expectedAnswer, hint, and explanation until validated on server
  const sanitizedSteps: SanitizedScenarioStep[] = rawSteps.map((s) => ({
    stepNumber: s.stepNumber,
    title: s.title,
    prompt: s.prompt,
    inputType: s.inputType,
    options: Array.isArray(s.options) ? s.options : [],
  }));

  const progress = (sub?.progress_data as {
    completedSteps?: number[];
    stepExplanations?: Record<number, string>;
  }) ?? {};

  const isCompleted = sub?.status === "completed";

  return (
    <AppShell session={session}>
      <div className="space-y-4">
        <Link
          href="/scenarios"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Cyber Scenarios
        </Link>

        <ScenarioWorkspace
          scenarioId={scenario.id}
          title={scenario.title}
          category={scenario.category}
          difficulty={scenario.difficulty}
          incidentDescription={scenario.incident_description}
          environmentData={(scenario.environment_data as Record<string, unknown>) ?? {}}
          steps={sanitizedSteps}
          xpReward={scenario.xp_reward}
          initialCompletedSteps={progress.completedSteps ?? []}
          initialExplanations={progress.stepExplanations ?? {}}
          initialCompleted={isCompleted}
          initialVerdict={isCompleted ? scenario.final_verdict : null}
          initialDetailedExplanation={
            isCompleted ? scenario.detailed_explanation : null
          }
        />
      </div>
    </AppShell>
  );
}
