"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Users,
  ClipboardCheck,
  ShieldAlert,
  Search,
  Puzzle,
  CalendarClock,
  Trophy,
  Megaphone,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
  LockKeyhole,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { formatXp } from "@/lib/utils";

type AdminTab =
  | "analytics"
  | "users"
  | "quizzes"
  | "scenarios"
  | "investigations"
  | "puzzles"
  | "monthly"
  | "leaderboard"
  | "announcements";

export interface AdminUserRow {
  id: string;
  email: string | null;
  username: string;
  college_name: string | null;
  total_xp: number;
  current_level: number;
  is_suspended: boolean;
  role: string;
}

export function AdminConsole({
  analytics,
  users,
  quizzes,
  scenarios,
  investigations,
  puzzles,
  monthlyChallenges,
  leaderboardSettings,
  announcements,
}: {
  analytics: {
    totalUsers: number;
    totalQuizAttempts: number;
    totalCompletedChallenges: number;
    totalXpGranted: number;
    moduleBreakdown: { name: string; count: number }[];
  };
  users: AdminUserRow[];
  quizzes: Array<{
    id: string;
    title: string;
    category: string;
    difficulty: string;
    xp_reward: number;
    is_published: boolean;
  }>;
  scenarios: Array<{
    id: string;
    title: string;
    category: string;
    difficulty: string;
    xp_reward: number;
    is_published: boolean;
  }>;
  investigations: Array<{
    id: string;
    case_number: string;
    title: string;
    difficulty: string;
    xp_reward: number;
    is_published: boolean;
  }>;
  puzzles: Array<{
    id: string;
    title: string;
    category: string;
    difficulty: string;
    base_points: number;
    is_published: boolean;
  }>;
  monthlyChallenges: Array<{
    id: string;
    title: string;
    month_label: string;
    xp_reward: number;
    is_featured: boolean;
    is_published: boolean;
  }>;
  leaderboardSettings: {
    season_name: string;
    scoring_rules_summary: string;
    show_college_leaderboard: boolean;
    min_xp_to_rank: number;
  };
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    severity: string;
    is_pinned: boolean;
  }>;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("analytics");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  // Forms state
  const [xpAmount, setXpAmount] = useState("100");
  const [xpReason, setXpReason] = useState("Competition bonus");

  const [quizForm, setQuizForm] = useState({
    title: "",
    description: "",
    category: "Cybersecurity Fundamentals",
    difficulty: "Beginner",
    timeLimitSeconds: 300,
    xpReward: 100,
    questionPrompt: "",
    questionType: "multiple_choice",
    optionsCsv: "Option A, Option B, Option C, Option D",
    correctAnswer: "Option A",
    explanation: "",
  });

  const [scenarioForm, setScenarioForm] = useState({
    title: "",
    category: "Phishing Investigation",
    difficulty: "Beginner",
    summary: "",
    incidentDescription: "",
    logArtifact: "",
    stepPrompt: "",
    optionsCsv: "Choice 1, Choice 2, Choice 3",
    expectedAnswer: "Choice 1",
    stepHint: "",
    finalVerdict: "",
    detailedExplanation: "",
    xpReward: 150,
  });

  const [invForm, setInvForm] = useState({
    caseNumber: "CASE-CQ-104",
    title: "",
    category: "Forensics",
    difficulty: "Intermediate",
    briefing: "",
    culpritName: "",
    culpritRole: "Employee",
    compromisedAccount: "",
    suspiciousIp: "",
    evidenceTitle: "",
    evidenceContent: "",
    hint: "",
    reportSummary: "",
    xpReward: 220,
  });

  const [puzzleForm, setPuzzleForm] = useState({
    title: "",
    category: "Cryptography",
    difficulty: "Medium",
    prompt: "",
    artifact: "",
    hint: "",
    acceptedAnswer: "",
    solutionExplanation: "",
    basePoints: 120,
  });

  const [monthlyForm, setMonthlyForm] = useState(() => ({
    title: "",
    monthLabel: "January 2027",
    description: "",
    difficulty: "Intermediate",
    briefing: "",
    artifact: "",
    prompt: "",
    acceptedAnswer: "",
    explanation: "",
    startsAt: new Date().toISOString().slice(0, 16),
    endsAt: new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 16),
    xpReward: 500,
    isFeatured: true,
  }));

  const [lbForm, setLbForm] = useState({
    seasonName: leaderboardSettings.season_name,
    scoringRulesSummary: leaderboardSettings.scoring_rules_summary,
    showCollegeLeaderboard: leaderboardSettings.show_college_leaderboard,
    minXpToRank: leaderboardSettings.min_xp_to_rank,
  });

  const [annForm, setAnnForm] = useState({
    title: "",
    body: "",
    severity: "info",
    isPinned: true,
  });

  async function apiCall(
    url: string,
    method: string,
    payload?: unknown,
    successText?: string
  ) {
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(url, {
        method,
        headers: payload ? { "Content-Type": "application/json" } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error || "Action failed." });
        return false;
      }
      if (successText) setToast({ type: "ok", text: successText });
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "users", label: "Users & Roles", icon: Users },
    { id: "quizzes", label: "Quizzes", icon: ClipboardCheck },
    { id: "scenarios", label: "Scenarios", icon: ShieldAlert },
    { id: "investigations", label: "Investigations", icon: Search },
    { id: "puzzles", label: "Puzzles", icon: Puzzle },
    { id: "monthly", label: "Monthly", icon: CalendarClock },
    { id: "leaderboard", label: "Leaderboard", icon: Trophy },
    { id: "announcements", label: "Announcements", icon: Megaphone },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="cyan">
              <LockKeyhole className="h-3 w-3" />
              SUPER ADMIN CONSOLE
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-100 mt-2">
            Platform Command &amp; Content Management
          </h1>
        </div>
      </div>

      {toast && (
        <div
          className={`animate-xp-banner rounded-xl border px-4 py-3 text-xs flex items-center gap-2 ${
            toast.type === "ok"
              ? "border-white/40 bg-white/10 text-white"
              : "border-neutral-700 bg-neutral-900 text-neutral-200"
          }`}
        >
          {toast.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-white" />
          ) : (
            <AlertCircle className="h-4 w-4 text-neutral-200" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar border-b border-neutral-800 pb-4">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <Button
              key={t.id}
              size="sm"
              variant={tab === t.id ? "default" : "secondary"}
              onClick={() => setTab(t.id)}
              className="transition-all duration-200 shrink-0"
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </Button>
          );
        })}
      </div>

      <div key={tab} className="animate-tab-enter">
      {/* 1. ANALYTICS */}
      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-5">
                <div className="text-xs text-neutral-400">Registered Analysts</div>
                <div className="text-2xl font-bold font-mono text-neutral-100 mt-1">
                  {analytics.totalUsers}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs text-neutral-400">Quiz Attempts</div>
                <div className="text-2xl font-bold font-mono text-neutral-200 mt-1">
                  {analytics.totalQuizAttempts}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs text-neutral-400">Challenges Solved</div>
                <div className="text-2xl font-bold font-mono text-white mt-1">
                  {analytics.totalCompletedChallenges}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs text-neutral-400">Total XP Issued</div>
                <div className="text-2xl font-bold font-mono text-neutral-200 mt-1">
                  {formatXp(analytics.totalXpGranted)}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Challenge Participation by Module</CardTitle>
              <CardDescription>
                Live database counts across quizzes, scenarios, investigations, puzzles, and monthly ops
              </CardDescription>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.moduleBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0a0a0a",
                      borderColor: "rgba(16,185,129,0.3)",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="count" fill="#ffffff" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 2. USERS & ROLES */}
      {tab === "users" && (
        <Card>
          <CardHeader>
            <CardTitle>User &amp; RBAC Management</CardTitle>
            <CardDescription>
              Manage roles, account suspension, and audited XP adjustments
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3 items-center rounded-xl border border-neutral-800 bg-[#0a0a0a] p-3">
              <span className="text-xs text-neutral-400">XP Adjustment Controls:</span>
              <Input
                type="number"
                className="w-28 h-8 text-xs font-mono"
                value={xpAmount}
                onChange={(e) => setXpAmount(e.target.value)}
              />
              <Input
                className="w-64 h-8 text-xs"
                placeholder="Audit reason"
                value={xpReason}
                onChange={(e) => setXpReason(e.target.value)}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-neutral-800 text-left text-neutral-400">
                    <th className="py-2.5 pr-3">Analyst</th>
                    <th className="py-2.5 pr-3">Role</th>
                    <th className="py-2.5 pr-3">XP / Level</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/70">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-neutral-100">@{u.username}</div>
                        <div className="text-neutral-500">{u.email}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge
                          variant={
                            u.role === "super_admin"
                              ? "cyan"
                              : u.role === "admin"
                              ? "amber"
                              : "secondary"
                          }
                        >
                          {u.role}
                        </Badge>
                      </td>
                      <td className="py-3 pr-3 font-mono text-white">
                        {formatXp(u.total_xp)} XP (Lvl {u.current_level})
                      </td>
                      <td className="py-3 pr-3">
                        {u.is_suspended ? (
                          <Badge variant="rose">Suspended</Badge>
                        ) : (
                          <Badge variant="default">Active</Badge>
                        )}
                      </td>
                      <td className="py-3 text-right space-x-2 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            apiCall(
                              "/api/admin/users",
                              "PATCH",
                              {
                                action: "adjust_xp",
                                targetUserId: u.id,
                                amount: Number(xpAmount) || 0,
                                reason: xpReason || "Admin adjustment",
                              },
                              `Adjusted XP for @${u.username}`
                            )
                          }
                        >
                          Grant XP
                        </Button>
                        {u.role !== "super_admin" && (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onClick={() =>
                                apiCall(
                                  "/api/admin/users",
                                  "PATCH",
                                  {
                                    action: "set_role",
                                    targetUserId: u.id,
                                    role: u.role === "admin" ? "user" : "admin",
                                  },
                                  `Updated role for @${u.username}`
                                )
                              }
                            >
                              {u.role === "admin" ? "Demote User" : "Make Admin"}
                            </Button>
                            <Button
                              size="sm"
                              variant={u.is_suspended ? "default" : "destructive"}
                              disabled={busy}
                              onClick={() =>
                                apiCall(
                                  "/api/admin/users",
                                  "PATCH",
                                  {
                                    action: "toggle_suspend",
                                    targetUserId: u.id,
                                    isSuspended: !u.is_suspended,
                                  },
                                  `${u.is_suspended ? "Restored" : "Suspended"} @${u.username}`
                                )
                              }
                            >
                              {u.is_suspended ? "Unsuspend" : "Suspend"}
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. QUIZZES */}
      {tab === "quizzes" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Create New Quiz</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await apiCall(
                    "/api/admin/quizzes",
                    "POST",
                    {
                      ...quizForm,
                      options: quizForm.optionsCsv
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                    "Quiz published!"
                  );
                  if (ok) {
                    setQuizForm({
                      ...quizForm,
                      title: "",
                      description: "",
                      questionPrompt: "",
                      explanation: "",
                    });
                  }
                }}
                className="space-y-3"
              >
                <Input
                  required
                  placeholder="Quiz Title"
                  value={quizForm.title}
                  onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                />
                <Textarea
                  required
                  placeholder="Description"
                  value={quizForm.description}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, description: e.target.value })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Category"
                    value={quizForm.category}
                    onChange={(e) =>
                      setQuizForm({ ...quizForm, category: e.target.value })
                    }
                  />
                  <select
                    value={quizForm.difficulty}
                    onChange={(e) =>
                      setQuizForm({ ...quizForm, difficulty: e.target.value })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-[#0a0a0a] px-2 text-xs text-neutral-100"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="number"
                    placeholder="Time (sec)"
                    value={quizForm.timeLimitSeconds}
                    onChange={(e) =>
                      setQuizForm({
                        ...quizForm,
                        timeLimitSeconds: Number(e.target.value),
                      })
                    }
                  />
                  <Input
                    type="number"
                    placeholder="XP Reward"
                    value={quizForm.xpReward}
                    onChange={(e) =>
                      setQuizForm({ ...quizForm, xpReward: Number(e.target.value) })
                    }
                  />
                </div>
                <Input
                  required
                  placeholder="Initial Question Prompt"
                  value={quizForm.questionPrompt}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, questionPrompt: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Comma-separated options"
                  value={quizForm.optionsCsv}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, optionsCsv: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Exact Correct Answer"
                  value={quizForm.correctAnswer}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, correctAnswer: e.target.value })
                  }
                />
                <Textarea
                  required
                  placeholder="Answer Explanation"
                  value={quizForm.explanation}
                  onChange={(e) =>
                    setQuizForm({ ...quizForm, explanation: e.target.value })
                  }
                />
                <Button type="submit" disabled={busy} className="w-full">
                  <Plus className="h-4 w-4" />
                  Create &amp; Publish Quiz
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Existing Quizzes ({quizzes.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {quizzes.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-neutral-100">{q.title}</div>
                    <div className="text-neutral-400">
                      {q.category} &bull; {q.difficulty} &bull; +{q.xp_reward} XP
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiCall("/api/admin/quizzes", "PATCH", {
                          id: q.id,
                          isPublished: !q.is_published,
                        })
                      }
                    >
                      {q.is_published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button
                      size="icon"
                      variant="destructive"
                      onClick={() =>
                        apiCall(`/api/admin/quizzes?id=${q.id}`, "DELETE", undefined, "Quiz deleted.")
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 4. SCENARIOS */}
      {tab === "scenarios" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Create Cyber Scenario</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await apiCall(
                    "/api/admin/scenarios",
                    "POST",
                    {
                      ...scenarioForm,
                      stepOptions: scenarioForm.optionsCsv
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                    "Scenario published!"
                  );
                  if (ok) setScenarioForm({ ...scenarioForm, title: "", summary: "" });
                }}
                className="space-y-3"
              >
                <Input
                  required
                  placeholder="Scenario Title"
                  value={scenarioForm.title}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, title: e.target.value })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Category"
                    value={scenarioForm.category}
                    onChange={(e) =>
                      setScenarioForm({ ...scenarioForm, category: e.target.value })
                    }
                  />
                  <select
                    value={scenarioForm.difficulty}
                    onChange={(e) =>
                      setScenarioForm({ ...scenarioForm, difficulty: e.target.value })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-[#0a0a0a] px-2 text-xs text-neutral-100"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <Input
                  required
                  placeholder="Short Summary"
                  value={scenarioForm.summary}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, summary: e.target.value })
                  }
                />
                <Textarea
                  required
                  placeholder="Full Incident Description"
                  value={scenarioForm.incidentDescription}
                  onChange={(e) =>
                    setScenarioForm({
                      ...scenarioForm,
                      incidentDescription: e.target.value,
                    })
                  }
                />
                <Textarea
                  required
                  placeholder="Simulated Log / Evidence Artifact"
                  className="font-mono text-xs"
                  value={scenarioForm.logArtifact}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, logArtifact: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Investigation Step Prompt"
                  value={scenarioForm.stepPrompt}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, stepPrompt: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Options (comma separated)"
                  value={scenarioForm.optionsCsv}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, optionsCsv: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Expected Answer"
                  value={scenarioForm.expectedAnswer}
                  onChange={(e) =>
                    setScenarioForm({
                      ...scenarioForm,
                      expectedAnswer: e.target.value,
                    })
                  }
                />
                <Input
                  required
                  placeholder="Analyst Hint"
                  value={scenarioForm.stepHint}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, stepHint: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Final Verdict"
                  value={scenarioForm.finalVerdict}
                  onChange={(e) =>
                    setScenarioForm({ ...scenarioForm, finalVerdict: e.target.value })
                  }
                />
                <Textarea
                  required
                  placeholder="Detailed Explanation"
                  value={scenarioForm.detailedExplanation}
                  onChange={(e) =>
                    setScenarioForm({
                      ...scenarioForm,
                      detailedExplanation: e.target.value,
                    })
                  }
                />
                <Input
                  type="number"
                  placeholder="XP Reward"
                  value={scenarioForm.xpReward}
                  onChange={(e) =>
                    setScenarioForm({
                      ...scenarioForm,
                      xpReward: Number(e.target.value),
                    })
                  }
                />
                <Button type="submit" disabled={busy} className="w-full">
                  <Plus className="h-4 w-4" />
                  Create Scenario
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Existing Scenarios ({scenarios.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {scenarios.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-neutral-100">{s.title}</div>
                    <div className="text-neutral-400">
                      {s.category} &bull; {s.difficulty} &bull; +{s.xp_reward} XP
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiCall("/api/admin/scenarios", "PATCH", {
                          id: s.id,
                          isPublished: !s.is_published,
                        })
                      }
                    >
                      {s.is_published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button
                      size="icon"
                      variant="destructive"
                      onClick={() =>
                        apiCall(`/api/admin/scenarios?id=${s.id}`, "DELETE", undefined, "Scenario deleted.")
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 5. INVESTIGATIONS */}
      {tab === "investigations" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Add Investigation Case</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiCall(
                    "/api/admin/investigations",
                    "POST",
                    invForm,
                    "Investigation case published!"
                  );
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Case # (e.g. CASE-CQ-104)"
                    value={invForm.caseNumber}
                    onChange={(e) =>
                      setInvForm({ ...invForm, caseNumber: e.target.value })
                    }
                  />
                  <select
                    value={invForm.difficulty}
                    onChange={(e) =>
                      setInvForm({ ...invForm, difficulty: e.target.value })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-[#0a0a0a] px-2 text-xs text-neutral-100"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <Input
                  required
                  placeholder="Case Title"
                  value={invForm.title}
                  onChange={(e) => setInvForm({ ...invForm, title: e.target.value })}
                />
                <Textarea
                  required
                  placeholder="Case Briefing"
                  value={invForm.briefing}
                  onChange={(e) =>
                    setInvForm({ ...invForm, briefing: e.target.value })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Culprit Name"
                    value={invForm.culpritName}
                    onChange={(e) =>
                      setInvForm({ ...invForm, culpritName: e.target.value })
                    }
                  />
                  <Input
                    required
                    placeholder="Compromised Account"
                    value={invForm.compromisedAccount}
                    onChange={(e) =>
                      setInvForm({
                        ...invForm,
                        compromisedAccount: e.target.value,
                      })
                    }
                  />
                </div>
                <Input
                  required
                  placeholder="Suspicious IP"
                  value={invForm.suspiciousIp}
                  onChange={(e) =>
                    setInvForm({ ...invForm, suspiciousIp: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Primary Evidence Title"
                  value={invForm.evidenceTitle}
                  onChange={(e) =>
                    setInvForm({ ...invForm, evidenceTitle: e.target.value })
                  }
                />
                <Textarea
                  required
                  placeholder="Evidence Log Content"
                  className="font-mono text-xs"
                  value={invForm.evidenceContent}
                  onChange={(e) =>
                    setInvForm({ ...invForm, evidenceContent: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Detective Hint"
                  value={invForm.hint}
                  onChange={(e) => setInvForm({ ...invForm, hint: e.target.value })}
                />
                <Textarea
                  required
                  placeholder="Final Case Report Summary"
                  value={invForm.reportSummary}
                  onChange={(e) =>
                    setInvForm({ ...invForm, reportSummary: e.target.value })
                  }
                />
                <Button type="submit" disabled={busy} className="w-full">
                  <Plus className="h-4 w-4" />
                  Create Case File
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Active Case Files ({investigations.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {investigations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-neutral-100">
                      {inv.case_number} &bull; {inv.title}
                    </div>
                    <div className="text-neutral-400">
                      {inv.difficulty} &bull; +{inv.xp_reward} XP
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiCall("/api/admin/investigations", "PATCH", {
                          id: inv.id,
                          isPublished: !inv.is_published,
                        })
                      }
                    >
                      {inv.is_published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button
                      size="icon"
                      variant="destructive"
                      onClick={() =>
                        apiCall(
                          `/api/admin/investigations?id=${inv.id}`,
                          "DELETE",
                          undefined,
                          "Investigation deleted."
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 6. PUZZLES */}
      {tab === "puzzles" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Add Cybersecurity Puzzle</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiCall(
                    "/api/admin/puzzles",
                    "POST",
                    puzzleForm,
                    "Puzzle added!"
                  );
                }}
                className="space-y-3"
              >
                <Input
                  required
                  placeholder="Puzzle Title"
                  value={puzzleForm.title}
                  onChange={(e) =>
                    setPuzzleForm({ ...puzzleForm, title: e.target.value })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Category"
                    value={puzzleForm.category}
                    onChange={(e) =>
                      setPuzzleForm({ ...puzzleForm, category: e.target.value })
                    }
                  />
                  <select
                    value={puzzleForm.difficulty}
                    onChange={(e) =>
                      setPuzzleForm({ ...puzzleForm, difficulty: e.target.value })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-[#0a0a0a] px-2 text-xs text-neutral-100"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <Textarea
                  required
                  placeholder="Puzzle Prompt"
                  value={puzzleForm.prompt}
                  onChange={(e) =>
                    setPuzzleForm({ ...puzzleForm, prompt: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Encoded Artifact / Ciphertext"
                  className="font-mono text-xs"
                  value={puzzleForm.artifact}
                  onChange={(e) =>
                    setPuzzleForm({ ...puzzleForm, artifact: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Hint"
                  value={puzzleForm.hint}
                  onChange={(e) =>
                    setPuzzleForm({ ...puzzleForm, hint: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Accepted Answer"
                  className="font-mono text-xs"
                  value={puzzleForm.acceptedAnswer}
                  onChange={(e) =>
                    setPuzzleForm({
                      ...puzzleForm,
                      acceptedAnswer: e.target.value,
                    })
                  }
                />
                <Textarea
                  required
                  placeholder="Solution Walkthrough"
                  value={puzzleForm.solutionExplanation}
                  onChange={(e) =>
                    setPuzzleForm({
                      ...puzzleForm,
                      solutionExplanation: e.target.value,
                    })
                  }
                />
                <Input
                  type="number"
                  placeholder="Base Points"
                  value={puzzleForm.basePoints}
                  onChange={(e) =>
                    setPuzzleForm({
                      ...puzzleForm,
                      basePoints: Number(e.target.value),
                    })
                  }
                />
                <Button type="submit" disabled={busy} className="w-full">
                  <Plus className="h-4 w-4" />
                  Add Puzzle
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Existing Puzzles ({puzzles.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {puzzles.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-neutral-100">{p.title}</div>
                    <div className="text-neutral-400">
                      {p.category} &bull; {p.difficulty} &bull; {p.base_points} pts
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiCall("/api/admin/puzzles", "PATCH", {
                          id: p.id,
                          isPublished: !p.is_published,
                        })
                      }
                    >
                      {p.is_published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button
                      size="icon"
                      variant="destructive"
                      onClick={() =>
                        apiCall(`/api/admin/puzzles?id=${p.id}`, "DELETE", undefined, "Puzzle deleted.")
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 7. MONTHLY COMPETITIONS */}
      {tab === "monthly" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Schedule Monthly Competition</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiCall(
                    "/api/admin/monthly",
                    "POST",
                    monthlyForm,
                    "Monthly competition scheduled!"
                  );
                }}
                className="space-y-3"
              >
                <Input
                  required
                  placeholder="Competition Title"
                  value={monthlyForm.title}
                  onChange={(e) =>
                    setMonthlyForm({ ...monthlyForm, title: e.target.value })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    placeholder="Month Label"
                    value={monthlyForm.monthLabel}
                    onChange={(e) =>
                      setMonthlyForm({
                        ...monthlyForm,
                        monthLabel: e.target.value,
                      })
                    }
                  />
                  <select
                    value={monthlyForm.difficulty}
                    onChange={(e) =>
                      setMonthlyForm({
                        ...monthlyForm,
                        difficulty: e.target.value,
                      })
                    }
                    className="h-10 rounded-lg border border-neutral-700 bg-[#0a0a0a] px-2 text-xs text-neutral-100"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <Textarea
                  required
                  placeholder="Competition Description"
                  value={monthlyForm.description}
                  onChange={(e) =>
                    setMonthlyForm({
                      ...monthlyForm,
                      description: e.target.value,
                    })
                  }
                />
                <Input
                  required
                  placeholder="Mission Briefing"
                  value={monthlyForm.briefing}
                  onChange={(e) =>
                    setMonthlyForm({ ...monthlyForm, briefing: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Artifact / Encoded Payload"
                  className="font-mono text-xs"
                  value={monthlyForm.artifact}
                  onChange={(e) =>
                    setMonthlyForm({ ...monthlyForm, artifact: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Prompt"
                  value={monthlyForm.prompt}
                  onChange={(e) =>
                    setMonthlyForm({ ...monthlyForm, prompt: e.target.value })
                  }
                />
                <Input
                  required
                  placeholder="Accepted Flag"
                  className="font-mono text-xs"
                  value={monthlyForm.acceptedAnswer}
                  onChange={(e) =>
                    setMonthlyForm({
                      ...monthlyForm,
                      acceptedAnswer: e.target.value,
                    })
                  }
                />
                <Input
                  required
                  placeholder="Solution Explanation"
                  value={monthlyForm.explanation}
                  onChange={(e) =>
                    setMonthlyForm({
                      ...monthlyForm,
                      explanation: e.target.value,
                    })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="datetime-local"
                    value={monthlyForm.startsAt}
                    onChange={(e) =>
                      setMonthlyForm({ ...monthlyForm, startsAt: e.target.value })
                    }
                  />
                  <Input
                    type="datetime-local"
                    value={monthlyForm.endsAt}
                    onChange={(e) =>
                      setMonthlyForm({ ...monthlyForm, endsAt: e.target.value })
                    }
                  />
                </div>
                <Input
                  type="number"
                  placeholder="XP Reward"
                  value={monthlyForm.xpReward}
                  onChange={(e) =>
                    setMonthlyForm({
                      ...monthlyForm,
                      xpReward: Number(e.target.value),
                    })
                  }
                />
                <Button type="submit" disabled={busy} className="w-full">
                  <Plus className="h-4 w-4" />
                  Schedule Competition
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Scheduled Competitions ({monthlyChallenges.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {monthlyChallenges.map((mc) => (
                <div
                  key={mc.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-neutral-100 flex items-center gap-2">
                      {mc.title}
                      {mc.is_featured && <Badge variant="default">Featured</Badge>}
                    </div>
                    <div className="text-neutral-400">
                      {mc.month_label} &bull; +{mc.xp_reward} XP
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        apiCall("/api/admin/monthly", "PATCH", {
                          id: mc.id,
                          isFeatured: true,
                        })
                      }
                    >
                      Set Featured
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* 8. LEADERBOARD SETTINGS */}
      {tab === "leaderboard" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Leaderboard Settings</CardTitle>
            <CardDescription>
              Configure season title, transparent scoring rules, and campus visibility
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiCall(
                  "/api/admin/leaderboard-settings",
                  "PATCH",
                  lbForm,
                  "Leaderboard settings updated!"
                );
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-300">Active Season Name</label>
                <Input
                  required
                  value={lbForm.seasonName}
                  onChange={(e) =>
                    setLbForm({ ...lbForm, seasonName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-300">Scoring Rules Summary</label>
                <Textarea
                  required
                  value={lbForm.scoringRulesSummary}
                  onChange={(e) =>
                    setLbForm({ ...lbForm, scoringRulesSummary: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4 items-center">
                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-300">Minimum XP to Rank</label>
                  <Input
                    type="number"
                    min={0}
                    value={lbForm.minXpToRank}
                    onChange={(e) =>
                      setLbForm({ ...lbForm, minXpToRank: Number(e.target.value) })
                    }
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-neutral-200 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lbForm.showCollegeLeaderboard}
                    onChange={(e) =>
                      setLbForm({
                        ...lbForm,
                        showCollegeLeaderboard: e.target.checked,
                      })
                    }
                    className="accent-white"
                  />
                  Show College Leaderboard Tab
                </label>
              </div>
              <Button type="submit" disabled={busy}>
                Save Leaderboard Settings
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 9. ANNOUNCEMENTS */}
      {tab === "announcements" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Publish Announcement</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await apiCall(
                    "/api/admin/announcements",
                    "POST",
                    annForm,
                    "Announcement published!"
                  );
                  if (ok) setAnnForm({ ...annForm, title: "", body: "" });
                }}
                className="space-y-3"
              >
                <Input
                  required
                  placeholder="Announcement Title"
                  value={annForm.title}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, title: e.target.value })
                  }
                />
                <Textarea
                  required
                  placeholder="Announcement Message"
                  value={annForm.body}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, body: e.target.value })
                  }
                />
                <select
                  value={annForm.severity}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, severity: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-neutral-700 bg-[#0a0a0a] px-3 text-xs text-neutral-100"
                >
                  <option value="info">Info</option>
                  <option value="competition">Competition</option>
                  <option value="security">Security</option>
                  <option value="maintenance">Maintenance</option>
                </select>
                <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annForm.isPinned}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, isPinned: e.target.checked })
                    }
                    className="accent-white"
                  />
                  Pin to User Dashboard
                </label>
                <Button type="submit" disabled={busy} className="w-full">
                  <Megaphone className="h-4 w-4" />
                  Publish Announcement
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Active Announcements ({announcements.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] p-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-semibold text-neutral-100 flex items-center gap-2">
                      {a.title}
                      <Badge variant="cyan">{a.severity}</Badge>
                    </div>
                    <p className="text-neutral-400">{a.body}</p>
                  </div>
                  <Button
                    size="icon"
                    variant="destructive"
                    onClick={() =>
                      apiCall(
                        `/api/admin/announcements?id=${a.id}`,
                        "DELETE",
                        undefined,
                        "Announcement deleted."
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
      </div>
    </div>
  );
}
