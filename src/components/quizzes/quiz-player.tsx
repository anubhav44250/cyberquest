"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Award,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatDuration } from "@/lib/utils";

export interface PublicQuestion {
  id: string;
  question_type: "multiple_choice" | "true_false" | "scenario";
  prompt: string;
  context_snippet: string | null;
  options: string[];
  points: number;
  order_index: number;
}

interface CheckedState {
  isCorrect: boolean;
  correctAnswer: string;
  explanation: string;
}

interface QuizResultResponse {
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  xpAwarded: number;
  duplicateReward: boolean;
  newlyUnlocked: string[];
  results: {
    questionId: string;
    prompt: string;
    questionType: string;
    userAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
    points: number;
  }[];
}

export function QuizPlayer({
  quizId,
  title,
  category,
  difficulty,
  timeLimitSeconds,
  xpReward,
  questions,
}: {
  quizId: string;
  title: string;
  category: string;
  difficulty: string;
  timeLimitSeconds: number;
  xpReward: number;
  questions: PublicQuestion[];
}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, CheckedState>>({});
  const [secondsLeft, setSecondsLeft] = useState(timeLimitSeconds);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [finalResult, setFinalResult] = useState<QuizResultResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (finalResult) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [finalResult]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (secondsLeft === 0 && !finalResult && !submitting) {
      void submitFinalQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  const currentQ = questions[currentIdx];

  async function handleSelectOption(option: string) {
    if (!currentQ || checked[currentQ.id] || finalResult) return;

    setAnswers((prev) => ({ ...prev, [currentQ.id]: option }));
    setChecking(true);
    setError(null);

    try {
      const res = await fetch(`/api/quizzes/${quizId}/check-question`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: currentQ.id,
          selectedAnswer: option,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not validate answer.");
        return;
      }
      setChecked((prev) => ({
        ...prev,
        [currentQ.id]: {
          isCorrect: data.isCorrect,
          correctAnswer: data.correctAnswer,
          explanation: data.explanation,
        },
      }));
    } catch {
      setError("Network error validating answer.");
    } finally {
      setChecking(false);
    }
  }

  async function submitFinalQuiz() {
    setSubmitting(true);
    setError(null);
    const timeTakenSeconds = Math.max(0, timeLimitSeconds - secondsLeft);

    try {
      const res = await fetch(`/api/quizzes/${quizId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers,
          timeTakenSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to grade quiz.");
        return;
      }
      setFinalResult(data);
    } catch {
      setError("Network error submitting quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetQuiz() {
    setAnswers({});
    setChecked({});
    setCurrentIdx(0);
    setSecondsLeft(timeLimitSeconds);
    setFinalResult(null);
    setError(null);
  }

  if (finalResult) {
    return (
      <div className="space-y-6">
        <Card className="border-white/40 bg-gradient-to-br from-[#0a0a0a] to-[#0a0a0a]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge variant={finalResult.passed ? "default" : "rose"}>
                {finalResult.passed ? "ASSESSMENT PASSED" : "NEEDS REVIEW (< 60%)"}
              </Badge>
              <Badge variant="cyan" className="font-mono">
                <Zap className="h-3 w-3" />
                {finalResult.xpAwarded > 0
                  ? `+${finalResult.xpAwarded} XP Awarded`
                  : finalResult.duplicateReward
                  ? "XP Already Claimed"
                  : "Score >= 60% to earn XP"}
              </Badge>
            </div>
            <CardTitle className="text-2xl mt-2">{title} — Performance Analysis</CardTitle>
            <CardDescription>
              You answered {finalResult.correctCount} of {finalResult.totalQuestions} questions correctly ({Math.round(finalResult.percentage)}%).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-xl border border-neutral-800 bg-[#000000] p-4">
                <div className="text-xs text-neutral-400">Final Score</div>
                <div className="text-xl font-bold font-mono text-white mt-1">
                  {finalResult.score} / {finalResult.maxScore}
                </div>
              </div>
              <div className="rounded-xl border border-neutral-800 bg-[#000000] p-4">
                <div className="text-xs text-neutral-400">Accuracy</div>
                <div className="text-xl font-bold font-mono text-neutral-200 mt-1">
                  {Math.round(finalResult.percentage)}%
                </div>
              </div>
              <div className="rounded-xl border border-neutral-800 bg-[#000000] p-4">
                <div className="text-xs text-neutral-400">Time Used</div>
                <div className="text-xl font-bold font-mono text-neutral-100 mt-1">
                  {formatDuration(timeLimitSeconds - secondsLeft)}
                </div>
              </div>
            </div>

            {finalResult.newlyUnlocked.length > 0 && (
              <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-4 flex items-center gap-3 text-sm text-neutral-200">
                <Award className="h-5 w-5 text-neutral-200 shrink-0" />
                <span>
                  Achievement Unlocked:{" "}
                  <strong>{finalResult.newlyUnlocked.join(", ")}</strong>
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button onClick={resetQuiz} variant="outline">
                <RotateCcw className="h-4 w-4" />
                Retake Quiz
              </Button>
              <Button asChild>
                <Link href="/quizzes">
                  Back to Quizzes
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-neutral-100">Question Review</h2>
          {finalResult.results.map((r, i) => (
            <Card key={r.questionId}>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-medium text-neutral-100">
                    {i + 1}. {r.prompt}
                  </div>
                  {r.isCorrect ? (
                    <Badge variant="default">Correct</Badge>
                  ) : (
                    <Badge variant="rose">Incorrect</Badge>
                  )}
                </div>
                <div className="text-xs text-neutral-400">
                  Your answer:{" "}
                  <span className={r.isCorrect ? "text-white" : "text-neutral-200"}>
                    {r.userAnswer || "(Unanswered)"}
                  </span>{" "}
                  &bull; Correct answer:{" "}
                  <span className="text-white">{r.correctAnswer}</span>
                </div>
                <div className="rounded-lg bg-[#0a0a0a] border border-neutral-800 p-3 text-xs text-neutral-300">
                  {r.explanation}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!currentQ) return null;

  const currentChecked = checked[currentQ.id];
  const answeredCount = Object.keys(answers).length;
  const progressPct = Math.round(((currentIdx + 1) / questions.length) * 100);

  return (
    <div className="space-y-6">
      {/* Quiz Header Bar */}
      <Card>
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{category}</Badge>
              <Badge variant="cyan">{difficulty}</Badge>
              <span className="text-xs font-mono text-white">+{xpReward} XP</span>
            </div>
            <h1 className="text-xl font-bold text-neutral-100">{title}</h1>
          </div>

          <div className="flex items-center gap-4">
            <div
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-sm ${
                secondsLeft < 45
                  ? "border-neutral-700 bg-neutral-900 text-neutral-200"
                  : "border-neutral-800 bg-[#0a0a0a] text-white"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatDuration(secondsLeft)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-2">
        <div className="flex justify-between text-xs text-neutral-400 font-mono">
          <span>
            Question {currentIdx + 1} of {questions.length}
          </span>
          <span>{answeredCount} answered</span>
        </div>
        <Progress value={progressPct} />
      </div>

      {error && (
        <div className="rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
          {error}
        </div>
      )}

      {/* Active Question */}
      <Card key={currentQ.id} className="animate-tab-enter border-neutral-800">
        <CardHeader>
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="uppercase text-[10px]">
              {currentQ.question_type.replace("_", " ")}
            </Badge>
            <span className="text-xs font-mono text-neutral-400">
              {currentQ.points} pts
            </span>
          </div>
          <CardTitle className="text-lg leading-relaxed pt-2">
            {currentQ.prompt}
          </CardTitle>
          {currentQ.context_snippet && (
            <pre className="mt-3 rounded-lg border border-neutral-800 bg-[#000000] p-3.5 text-xs font-mono text-neutral-200 overflow-x-auto whitespace-pre-wrap">
              {currentQ.context_snippet}
            </pre>
          )}
        </CardHeader>

        <CardContent className="space-y-3">
          {currentQ.options.map((opt) => {
            const isSelected = answers[currentQ.id] === opt;
            const isCorrectOpt = currentChecked?.correctAnswer === opt;
            let borderClass =
              "border-neutral-800 bg-[#0a0a0a] hover:border-neutral-700 text-neutral-200";

            if (currentChecked) {
              if (isCorrectOpt) {
                borderClass =
                  "border-white/40 bg-white/10 text-white";
              } else if (isSelected && !currentChecked.isCorrect) {
                borderClass = "border-neutral-700 bg-neutral-900 text-neutral-200";
              } else {
                borderClass = "border-neutral-800/60 bg-[#0a0a0a]/60 text-neutral-500";
              }
            } else if (isSelected) {
              borderClass = "border-white/40 bg-white/10 text-white";
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={Boolean(currentChecked) || checking}
                onClick={() => handleSelectOption(opt)}
                className={`click-press w-full text-left rounded-xl border p-4 text-sm transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${borderClass}`}
              >
                <span>{opt}</span>
                {currentChecked && isCorrectOpt && (
                  <CheckCircle2 className="h-4 w-4 text-white shrink-0" />
                )}
                {currentChecked && isSelected && !currentChecked.isCorrect && (
                  <XCircle className="h-4 w-4 text-neutral-200 shrink-0" />
                )}
              </button>
            );
          })}

          {currentChecked && (
            <div
              className={`animate-tab-enter mt-4 rounded-xl border p-4 text-xs leading-relaxed ${
                currentChecked.isCorrect
                  ? "border-white/40 bg-white/10 text-white"
                  : "border-neutral-700 bg-neutral-900 text-neutral-200"
              }`}
            >
              <div className="font-semibold mb-1">
                {currentChecked.isCorrect
                  ? "Correct! Explanation:"
                  : `Incorrect — Correct Answer: ${currentChecked.correctAnswer}`}
              </div>
              <p className="text-neutral-200">{currentChecked.explanation}</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-neutral-800/80">
            <Button
              variant="outline"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              Previous
            </Button>

            {currentIdx < questions.length - 1 ? (
              <Button
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              >
                Next Question
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submitFinalQuiz} disabled={submitting}>
                {submitting ? "Grading Assessment..." : "Finish & Claim Score"}
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
