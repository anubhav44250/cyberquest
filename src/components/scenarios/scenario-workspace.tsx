"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Terminal,
  Zap,
  Award,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface SanitizedScenarioStep {
  stepNumber: number;
  title: string;
  prompt: string;
  inputType: string;
  options: string[];
}

export function ScenarioWorkspace({
  scenarioId,
  title,
  category,
  difficulty,
  incidentDescription,
  environmentData,
  steps,
  xpReward,
  initialCompletedSteps,
  initialExplanations,
  initialCompleted,
  initialVerdict,
  initialDetailedExplanation,
}: {
  scenarioId: string;
  title: string;
  category: string;
  difficulty: string;
  incidentDescription: string;
  environmentData: Record<string, unknown>;
  steps: SanitizedScenarioStep[];
  xpReward: number;
  initialCompletedSteps: number[];
  initialExplanations: Record<number, string>;
  initialCompleted: boolean;
  initialVerdict: string | null;
  initialDetailedExplanation: string | null;
}) {
  const [completedSteps, setCompletedSteps] = useState<number[]>(initialCompletedSteps);
  const [explanations, setExplanations] = useState<Record<number, string>>(
    initialExplanations
  );
  const [hints, setHints] = useState<Record<number, string>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [stepFeedback, setStepFeedback] = useState<Record<number, string>>({});
  const [loadingStep, setLoadingStep] = useState<number | null>(null);
  const [allCompleted, setAllCompleted] = useState(initialCompleted);
  const [verdict, setVerdict] = useState<string | null>(initialVerdict);
  const [detailedExplanation, setDetailedExplanation] = useState<string | null>(
    initialDetailedExplanation
  );
  const [xpAwarded, setXpAwarded] = useState<number>(0);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);

  async function submitStep(stepNumber: number) {
    const answer = selectedAnswers[stepNumber];
    if (!answer) return;

    setLoadingStep(stepNumber);
    setStepFeedback((prev) => ({ ...prev, [stepNumber]: "" }));

    try {
      const res = await fetch(`/api/scenarios/${scenarioId}/step`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stepNumber, answer }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStepFeedback((prev) => ({
          ...prev,
          [stepNumber]: data.error || "Submission failed.",
        }));
        return;
      }

      if (data.isCorrect) {
        setCompletedSteps(data.completedSteps);
        setExplanations((prev) => ({ ...prev, [stepNumber]: data.explanation }));
        if (data.allCompleted) {
          setAllCompleted(true);
          setVerdict(data.finalVerdict);
          setDetailedExplanation(data.detailedExplanation);
          if (data.xpAwarded) setXpAwarded(data.xpAwarded);
          if (data.newlyUnlocked?.length) setUnlockedBadges(data.newlyUnlocked);
        }
      } else {
        setStepFeedback((prev) => ({
          ...prev,
          [stepNumber]:
            "Not quite right. Re-examine the simulated telemetry or request a hint.",
        }));
      }
    } finally {
      setLoadingStep(null);
    }
  }

  async function requestHint(stepNumber: number) {
    if (hints[stepNumber]) return;
    const res = await fetch(`/api/scenarios/${scenarioId}/hint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepNumber }),
    });
    const data = await res.json();
    if (res.ok && data.hint) {
      setHints((prev) => ({ ...prev, [stepNumber]: data.hint }));
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="cyan">{category}</Badge>
              <Badge variant={difficultyBadgeVariant(difficulty)}>{difficulty}</Badge>
              {allCompleted && (
                <Badge variant="default">
                  <CheckCircle2 className="h-3 w-3" />
                  Resolved
                </Badge>
              )}
            </div>
            <span className="text-xs font-mono text-white flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" />+{xpReward} XP
            </span>
          </div>
          <CardTitle className="text-2xl flex items-center gap-2 pt-1">
            <ShieldAlert className="h-6 w-6 text-white shrink-0" />
            {title}
          </CardTitle>
          <CardDescription className="text-neutral-300 leading-relaxed">
            {incidentDescription}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Evidence Telemetry */}
      <Card className="border-neutral-800 bg-[#0a0a0a]">
        <CardHeader>
          <CardTitle className="text-sm font-mono flex items-center gap-2 text-neutral-200">
            <Terminal className="h-4 w-4" />
            SIMULATED TELEMETRY &amp; EVIDENCE ARTIFACTS
          </CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="rounded-xl border border-neutral-800 bg-[#000000] p-4 text-xs font-mono text-neutral-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {JSON.stringify(environmentData, null, 2)}
          </pre>
        </CardContent>
      </Card>

      {/* Investigation Steps */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-neutral-100">
          Analyst Investigation Steps ({completedSteps.length}/{steps.length})
        </h2>

        {steps.map((step) => {
          const isSolved = completedSteps.includes(step.stepNumber);
          return (
            <Card
              key={step.stepNumber}
              className={
                isSolved ? "border-white/40 bg-white/10" : "border-neutral-800"
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    Step {step.stepNumber}: {step.title}
                  </CardTitle>
                  {isSolved ? (
                    <Badge variant="default">Verified</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => requestHint(step.stepNumber)}
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      Hint
                    </Button>
                  )}
                </div>
                <CardDescription className="text-neutral-300">{step.prompt}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                {hints[step.stepNumber] && (
                  <div className="rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-200">
                    <strong>Analyst Hint:</strong> {hints[step.stepNumber]}
                  </div>
                )}

                {!isSolved && (
                  <>
                    <div className="space-y-2">
                      {step.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [step.stepNumber]: opt,
                            }))
                          }
                          className={`click-press w-full text-left rounded-lg border px-4 py-3 text-sm transition-all cursor-pointer ${
                            selectedAnswers[step.stepNumber] === opt
                              ? "border-white bg-white/10 text-white"
                              : "border-neutral-800 bg-[#0a0a0a] text-neutral-300 hover:border-neutral-700"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>

                    {stepFeedback[step.stepNumber] && (
                      <div className="flex items-center gap-2 text-xs text-neutral-200">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <span>{stepFeedback[step.stepNumber]}</span>
                      </div>
                    )}

                    <Button
                      onClick={() => submitStep(step.stepNumber)}
                      disabled={
                        !selectedAnswers[step.stepNumber] ||
                        loadingStep === step.stepNumber
                      }
                    >
                      {loadingStep === step.stepNumber ? "Verifying..." : "Submit Step Finding"}
                    </Button>
                  </>
                )}

                {isSolved && explanations[step.stepNumber] && (
                  <div className="animate-tab-enter rounded-lg border border-white/40 bg-white/10 p-3 text-xs text-white">
                    <strong>Step Confirmed:</strong> {explanations[step.stepNumber]}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Final Verdict Card */}
      {allCompleted && verdict && (
        <Card className="animate-task-complete border-white/40 bg-gradient-to-br from-white/10 via-[#0a0a0a] to-[#0a0a0a]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">FINAL INCIDENT VERDICT</Badge>
              {xpAwarded > 0 && (
                <Badge variant="cyan" className="font-mono">
                  +{xpAwarded} XP Awarded
                </Badge>
              )}
            </div>
            <CardTitle className="text-xl text-white pt-1">{verdict}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-neutral-200 leading-relaxed">
              {detailedExplanation}
            </p>
            {unlockedBadges.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
                <Award className="h-4 w-4 text-neutral-200" />
                <span>Unlocked: {unlockedBadges.join(", ")}</span>
              </div>
            )}
            <Button asChild variant="outline">
              <Link href="/scenarios">
                Explore More Scenarios
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
