"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  Terminal,
  Zap,
  Award,
  Layers,
  Maximize2,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

export interface TaskItem {
  id: string;
  title: string;
  tier: "Beginner" | "Intermediate" | "Advanced";
  category: string;
  objective: string;
  instructions: string;
  lab_artifact: string | null;
  verification_question: string;
  xp_reward: number;
  order_index: number;
  solved: boolean;
  explanation: string | null;
}

export function TasksBoard({ initialTasks }: { initialTasks: TaskItem[] }) {
  const [tier, setTier] = useState<"All" | "Beginner" | "Intermediate" | "Advanced">("All");
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [hints, setHints] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [poppedTaskId, setPoppedTaskId] = useState<string | null>(null);
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);

  useEffect(() => {
    if (!poppedTaskId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setPoppedTaskId(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [poppedTaskId]);

  const poppedTask = useMemo(
    () => tasks.find((t) => t.id === poppedTaskId) ?? null,
    [tasks, poppedTaskId]
  );

  const tierStats = useMemo(() => {
    const tiers = ["Beginner", "Intermediate", "Advanced"] as const;
    return tiers.map((t) => {
      const list = tasks.filter((x) => x.tier === t);
      const done = list.filter((x) => x.solved).length;
      const pct = list.length > 0 ? Math.round((done / list.length) * 100) : 0;
      return { tier: t, total: list.length, done, pct };
    });
  }, [tasks]);

  const filtered = useMemo(
    () => (tier === "All" ? tasks : tasks.filter((t) => t.tier === tier)),
    [tasks, tier]
  );

  async function submitTask(taskId: string) {
    const answer = inputs[taskId]?.trim();
    if (!answer) return;

    setSubmittingId(taskId);
    setFeedback((prev) => ({ ...prev, [taskId]: "" }));
    setBanner(null);

    try {
      const res = await fetch(`/api/tasks/${taskId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback((prev) => ({
          ...prev,
          [taskId]: data.error || "Unable to verify task.",
        }));
        return;
      }

      if (data.isCorrect) {
        setJustCompletedId(taskId);
        setTimeout(() => {
          setJustCompletedId((prev) => (prev === taskId ? null : prev));
        }, 1400);
        setTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, solved: true, explanation: data.explanation }
              : t
          )
        );
        if (data.xpAwarded > 0) {
          setBanner(
            `Task completed! +${data.xpAwarded} XP awarded${
              data.newlyUnlocked?.length
                ? ` • Unlocked: ${data.newlyUnlocked.join(", ")}`
                : ""
            }`
          );
        }
      } else {
        setFeedback((prev) => ({
          ...prev,
          [taskId]: "Incorrect answer. Re-read the lab output or request a hint.",
        }));
      }
    } finally {
      setSubmittingId(null);
    }
  }

  async function requestHint(taskId: string) {
    if (hints[taskId]) return;
    const res = await fetch(`/api/tasks/${taskId}/hint`, { method: "POST" });
    const data = await res.json();
    if (res.ok && data.hint) {
      setHints((prev) => ({ ...prev, [taskId]: data.hint }));
    }
  }

  function renderTaskBody(task: TaskItem, isModal = false) {
    return (
      <>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={difficultyBadgeVariant(task.tier)}>{task.tier}</Badge>
              <Badge variant="secondary">{task.category}</Badge>
              {task.solved && (
                <Badge
                  variant="default"
                  className={justCompletedId === task.id ? "animate-check-pop" : ""}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-white flex items-center gap-1">
                <Zap className="h-3.5 w-3.5" />+{task.xp_reward} XP
              </span>
              {!isModal ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setPoppedTaskId(task.id)}
                  className="h-7 px-2.5 text-[11px]"
                >
                  <Maximize2 className="h-3 w-3" />
                  Pop Out
                </Button>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setPoppedTaskId(null)}
                  aria-label="Close popped out task"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          <CardTitle className="text-lg pt-1">{task.title}</CardTitle>
          <CardDescription className="text-neutral-300">{task.objective}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-sm text-neutral-300 leading-relaxed">{task.instructions}</p>

          {task.lab_artifact && (
            <div className="rounded-xl border border-neutral-800 bg-black p-4 space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-mono text-neutral-400">
                <Terminal className="h-3.5 w-3.5" />
                <span>SIMULATED LAB ARTIFACT</span>
              </div>
              <pre className="text-xs font-mono text-neutral-100 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {task.lab_artifact}
              </pre>
            </div>
          )}

          {hints[task.id] && (
            <div className="rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
              <strong>Hint:</strong> {hints[task.id]}
            </div>
          )}

          {task.solved && task.explanation ? (
            <div
              className={`rounded-lg border border-white/25 bg-white/[0.06] p-3.5 text-xs text-neutral-100 ${
                justCompletedId === task.id ? "animate-tab-enter" : ""
              }`}
            >
              <strong className="text-white">Verified Solution: </strong>
              {task.explanation}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              <div className="text-xs font-medium text-white">
                {task.verification_question}
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  placeholder="Enter your answer..."
                  className="font-mono"
                  value={inputs[task.id] ?? ""}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      [task.id]: e.target.value,
                    }))
                  }
                />
                <Button
                  type="button"
                  disabled={submittingId === task.id}
                  onClick={() => submitTask(task.id)}
                >
                  {submittingId === task.id ? "Checking..." : "Verify Task"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => requestHint(task.id)}
                  disabled={Boolean(hints[task.id])}
                >
                  <HelpCircle className="h-4 w-4" />
                  Hint
                </Button>
              </div>
              {feedback[task.id] && (
                <div className="flex items-center gap-2 text-xs text-neutral-300">
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>{feedback[task.id]}</span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {/* Progression Summary per Tier */}
      <div className="grid md:grid-cols-3 gap-4">
        {tierStats.map((st) => (
          <Card key={st.tier} className="task-pop-card border-neutral-800 bg-[#0a0a0a]">
            <CardContent className="p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  {st.tier} Track
                </span>
                <span className="font-mono text-xs text-neutral-300">
                  {st.done}/{st.total} ({st.pct}%)
                </span>
              </div>
              <Progress value={st.pct} />
            </CardContent>
          </Card>
        ))}
      </div>

      {banner && (
        <div className="animate-xp-banner rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-xs text-white flex items-center gap-2">
          <Award className="h-4 w-4 shrink-0 animate-check-pop" />
          <span>{banner}</span>
        </div>
      )}

      {/* Tier Filter Buttons */}
      <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1">
        {(["All", "Beginner", "Intermediate", "Advanced"] as const).map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tier === t ? "default" : "secondary"}
            onClick={() => setTier(t)}
            className="transition-all duration-200 shrink-0"
          >
            <Layers className="h-3.5 w-3.5" />
            {t === "All" ? "All Tasks" : t}
          </Button>
        ))}
      </div>

      {/* Tasks List with Tab Transition, Pop-Out Hover & Completion Animation */}
      <div key={tier} className="animate-tab-enter space-y-4">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-neutral-400">
              No tasks available yet. Make sure the SQL migrations have been executed in Supabase.
            </CardContent>
          </Card>
        ) : (
          filtered.map((task) => (
            <Card
              key={task.id}
              className={`task-pop-card ${
                justCompletedId === task.id ? "animate-task-complete " : ""
              }${
                task.solved
                  ? "border-white/40 bg-white/[0.04]"
                  : "border-neutral-800 bg-[#0a0a0a]"
              }`}
            >
              {renderTaskBody(task, false)}
            </Card>
          ))
        )}
      </div>

      {/* Popped-Out Task Spotlight Modal (Bottom Sheet on Mobile, Centered on Desktop) */}
      {poppedTask && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
          onClick={() => setPoppedTaskId(null)}
        >
          <div
            className="animate-pop-out w-full sm:max-w-3xl max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <Card className="rounded-t-2xl rounded-b-none sm:rounded-xl border-white/60 bg-[#0a0a0a] shadow-[0_24px_70px_-12px_rgba(255,255,255,0.28)] pb-[env(safe-area-inset-bottom)]">
              {renderTaskBody(poppedTask, true)}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
