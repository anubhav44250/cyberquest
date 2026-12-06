"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  Trophy,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatXp } from "@/lib/utils";

export interface WeeklyMini {
  id: string;
  week: number;
  title: string;
  prompt: string;
  xp: number;
  hint?: string;
}

export interface MonthlyChallengeView {
  id: string;
  title: string;
  month_label: string;
  description: string;
  difficulty: string;
  starts_at: string;
  ends_at: string;
  xp_reward: number;
  is_featured: boolean;
  briefing: string;
  artifact: string;
  prompt: string;
  weeklyMinis: WeeklyMini[];
  winnerUsername: string | null;
  mainSolved: boolean;
  solvedMinis: string[];
  explanation: string | null;
}

function CountdownTimer({ endsAt }: { endsAt: string }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, new Date(endsAt).getTime() - Date.now())
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining(Math.max(0, new Date(endsAt).getTime() - Date.now()));
    }, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  const totalSec = Math.floor(remaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  return (
    <div className="flex items-center gap-2 font-mono text-xs sm:text-sm">
      <Clock className="h-4 w-4 text-neutral-200" />
      <span className="text-neutral-300">
        {remaining === 0
          ? "Competition Ended"
          : `${days}d : ${String(hours).padStart(2, "0")}h : ${String(mins).padStart(
              2,
              "0"
            )}m : ${String(secs).padStart(2, "0")}s`}
      </span>
    </div>
  );
}

export function MonthlyHub({
  featured,
  pastChallenges,
  monthlyLeaderboard,
  participationHistory,
}: {
  featured: MonthlyChallengeView | null;
  pastChallenges: MonthlyChallengeView[];
  monthlyLeaderboard: Array<{
    user_id: string;
    username: string;
    college_name: string | null;
    monthly_xp: number;
    rank: number;
  }>;
  participationHistory: Array<{
    challenge_id: string;
    status: string;
    xp_awarded: number;
    attempts: number;
    updated_at: string;
  }>;
}) {
  const [mainAnswer, setMainAnswer] = useState("");
  const [mainSolved, setMainSolved] = useState(featured?.mainSolved ?? false);
  const [mainExplanation, setMainExplanation] = useState<string | null>(
    featured?.explanation ?? null
  );
  const [mainFeedback, setMainFeedback] = useState<string | null>(null);
  const [submittingMain, setSubmittingMain] = useState(false);

  const [solvedMinis, setSolvedMinis] = useState<string[]>(
    featured?.solvedMinis ?? []
  );
  const [miniInputs, setMiniInputs] = useState<Record<string, string>>({});
  const [miniFeedback, setMiniFeedback] = useState<Record<string, string>>({});
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  async function submitMainFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!featured || !mainAnswer.trim()) return;
    setSubmittingMain(true);
    setMainFeedback(null);

    try {
      const res = await fetch(`/api/monthly/${featured.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: mainAnswer }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMainFeedback(data.error || "Submission failed.");
        return;
      }

      if (data.isCorrect) {
        setMainSolved(true);
        setMainExplanation(data.explanation);
        setBannerMsg(
          data.xpAwarded > 0
            ? `Competition Flag Accepted! +${data.xpAwarded} XP added to your Monthly Leaderboard score.`
            : "Competition Flag Verified!"
        );
      } else {
        setMainFeedback("Incorrect flag. Inspect the artifact encoding and try again.");
      }
    } finally {
      setSubmittingMain(false);
    }
  }

  async function submitMini(miniId: string) {
    if (!featured || !miniInputs[miniId]?.trim()) return;
    setMiniFeedback((prev) => ({ ...prev, [miniId]: "" }));

    const res = await fetch(`/api/monthly/${featured.id}/mini`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ miniId, answer: miniInputs[miniId] }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMiniFeedback((prev) => ({
        ...prev,
        [miniId]: data.error || "Error submitting mini-challenge.",
      }));
      return;
    }

    if (data.isCorrect) {
      setSolvedMinis(data.solvedMinis);
      if (data.xpAwarded > 0) {
        setBannerMsg(`Weekly Mini-Challenge cleared! +${data.xpAwarded} XP awarded.`);
      }
    } else {
      setMiniFeedback((prev) => ({
        ...prev,
        [miniId]: "Incorrect answer. Check the hint and try again.",
      }));
    }
  }

  return (
    <div className="space-y-6">
      {bannerMsg && (
        <div className="rounded-xl border border-white/40 bg-white/10 px-4 py-3 text-sm text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-white shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {featured ? (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Featured Competition Left 8 cols */}
          <div className="lg:col-span-8 space-y-6">
            <Card className="border-white/40 bg-gradient-to-br from-[#0a0a0a] via-[#0a0a0a] to-[#000000]">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="default">
                      <CalendarClock className="h-3 w-3" />
                      {featured.month_label} Featured
                    </Badge>
                    <Badge variant={difficultyBadgeVariant(featured.difficulty)}>
                      {featured.difficulty}
                    </Badge>
                  </div>
                  <CountdownTimer endsAt={featured.ends_at} />
                </div>

                <CardTitle className="text-2xl pt-2">{featured.title}</CardTitle>
                <CardDescription className="text-neutral-300">
                  {featured.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="rounded-xl border border-neutral-800 bg-[#000000] p-4 space-y-2">
                  <div className="text-xs font-semibold text-neutral-200">
                    Mission Briefing
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {featured.briefing}
                  </p>
                  <pre className="mt-2 rounded-lg border border-neutral-800 bg-[#000000] p-3 text-xs font-mono text-white overflow-x-auto whitespace-pre-wrap">
                    {featured.artifact}
                  </pre>
                  <div className="text-xs text-neutral-200 pt-1">{featured.prompt}</div>
                </div>

                {mainSolved ? (
                  <div className="rounded-xl border border-white/40 bg-white/10 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <CheckCircle2 className="h-4 w-4" />
                      Featured Competition Cleared (+{featured.xp_reward} XP)
                    </div>
                    {mainExplanation && (
                      <p className="text-xs text-neutral-200">{mainExplanation}</p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={submitMainFlag} className="space-y-3">
                    {mainFeedback && (
                      <div className="flex items-center gap-2 text-xs text-neutral-200">
                        <XCircle className="h-4 w-4" />
                        <span>{mainFeedback}</span>
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Input
                        required
                        placeholder="Enter competition flag (e.g. CYBER{...})"
                        className="font-mono"
                        value={mainAnswer}
                        onChange={(e) => setMainAnswer(e.target.value)}
                      />
                      <Button type="submit" disabled={submittingMain} className="shrink-0">
                        <Zap className="h-4 w-4" />
                        {submittingMain
                          ? "Verifying..."
                          : `Submit Flag (+${featured.xp_reward} XP)`}
                      </Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>

            {/* Weekly Mini-Challenges */}
            <Card>
              <CardHeader>
                <CardTitle>Weekly Mini-Challenges</CardTitle>
                <CardDescription>
                  Earn bonus monthly XP each week ({solvedMinis.length}/
                  {featured.weeklyMinis.length} solved)
                </CardDescription>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4">
                {featured.weeklyMinis.map((mini) => {
                  const done = solvedMinis.includes(mini.id);
                  return (
                    <div
                      key={mini.id}
                      className={`task-pop-card rounded-xl border p-4 space-y-3 ${
                        done
                          ? "border-white/40 bg-white/10"
                          : "border-neutral-800 bg-[#0a0a0a]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-neutral-100">
                          {mini.title}
                        </span>
                        <Badge variant={done ? "default" : "cyan"} className="font-mono">
                          {done ? "Solved" : `+${mini.xp} XP`}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-300">{mini.prompt}</p>
                      {mini.hint && !done && (
                        <p className="text-[11px] text-neutral-500">Hint: {mini.hint}</p>
                      )}
                      {!done && (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <Input
                              placeholder="Answer..."
                              className="h-8 text-xs font-mono"
                              value={miniInputs[mini.id] ?? ""}
                              onChange={(e) =>
                                setMiniInputs((prev) => ({
                                  ...prev,
                                  [mini.id]: e.target.value,
                                }))
                              }
                            />
                            <Button
                              size="sm"
                              type="button"
                              onClick={() => submitMini(mini.id)}
                            >
                              Check
                            </Button>
                          </div>
                          {miniFeedback[mini.id] && (
                            <div className="text-[11px] text-neutral-200">
                              {miniFeedback[mini.id]}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {/* Right 4 cols: Monthly Leaderboard & History */}
          <div className="lg:col-span-4 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-neutral-200" />
                  Monthly Top 10 XP
                </CardTitle>
                <CardDescription>
                  Top 10 unlock the Top Performer achievement badge
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {monthlyLeaderboard.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No monthly XP logged yet. Be the first on the board!
                  </p>
                ) : (
                  monthlyLeaderboard.map((row) => (
                    <div
                      key={row.user_id}
                      className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#0a0a0a] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-neutral-500 w-5">
                          #{row.rank}
                        </span>
                        <div className="truncate">
                          <div className="font-medium text-neutral-200 truncate">
                            @{row.username}
                          </div>
                          {row.college_name && (
                            <div className="text-[10px] text-neutral-500 truncate">
                              {row.college_name}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-white shrink-0">
                        {formatXp(row.monthly_xp)} XP
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Award className="h-4 w-4 text-neutral-200" />
                  Your Competition History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {participationHistory.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    Submit a flag or mini-challenge to record participation.
                  </p>
                ) : (
                  participationHistory.map((h) => (
                    <div
                      key={h.challenge_id}
                      className="rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs flex items-center justify-between"
                    >
                      <div>
                        <div className="font-medium text-neutral-200 capitalize">
                          Status: {h.status.replace("_", " ")}
                        </div>
                        <div className="text-neutral-500">Attempts: {h.attempts}</div>
                      </div>
                      <Badge variant="default" className="font-mono">
                        +{h.xp_awarded} XP
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center text-sm text-neutral-400">
            No featured monthly competition is active right now.
          </CardContent>
        </Card>
      )}

      {/* Past Competitions & Winner Archive */}
      {pastChallenges.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Past Competitions &amp; Winner Recognition</CardTitle>
            <CardDescription>
              Historical monthly operations and recognized champions
            </CardDescription>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-4">
            {pastChallenges.map((pc) => (
              <div
                key={pc.id}
                className="rounded-xl border border-neutral-800 bg-[#0a0a0a] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">{pc.month_label}</Badge>
                  <Badge variant={difficultyBadgeVariant(pc.difficulty)}>
                    {pc.difficulty}
                  </Badge>
                </div>
                <div className="font-semibold text-neutral-100">{pc.title}</div>
                <p className="text-xs text-neutral-400">{pc.description}</p>
                <div className="text-xs text-neutral-200 flex items-center gap-1.5 pt-1">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>
                    Winner:{" "}
                    {pc.winnerUsername ? `@${pc.winnerUsername}` : "Open Practice Archive"}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
