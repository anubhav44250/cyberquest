"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  Pin,
  Users,
  Clock,
  HelpCircle,
  CheckCircle2,
  XCircle,
  FileText,
  Zap,
  Award,
  ArrowRight,
  Columns2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface SuspectItem {
  id: string;
  name: string;
  role: string;
  department: string;
  alibi: string;
}

export interface EvidenceItem {
  id: string;
  title: string;
  evidence_type: string;
  source: string;
  timestamp_label: string;
  content: string;
  clue_summary: string | null;
}

export interface TimelineEvent {
  id: string;
  label: string;
}

export function InvestigationBoard({
  investigationId,
  caseNumber,
  title,
  category,
  difficulty,
  briefing,
  suspects,
  evidence,
  timelineEvents,
  totalHintsCount,
  xpReward,
  initialCompleted,
  initialReportSummary,
  initialPinnedIds,
}: {
  investigationId: string;
  caseNumber: string;
  title: string;
  category: string;
  difficulty: string;
  briefing: string;
  suspects: SuspectItem[];
  evidence: EvidenceItem[];
  timelineEvents: TimelineEvent[];
  totalHintsCount: number;
  xpReward: number;
  initialCompleted: boolean;
  initialReportSummary: string | null;
  initialPinnedIds: string[];
}) {
  const [pinnedIds, setPinnedIds] = useState<string[]>(initialPinnedIds);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string>(
    evidence[0]?.id ?? ""
  );
  const [unlockedHints, setUnlockedHints] = useState<string[]>([]);
  const [culpritId, setCulpritId] = useState("");
  const [compromisedAccount, setCompromisedAccount] = useState("");
  const [suspiciousIp, setSuspiciousIp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<{
    culpritCorrect: boolean;
    accountCorrect: boolean;
    ipCorrect: boolean;
  } | null>(null);
  const [solved, setSolved] = useState(initialCompleted);
  const [reportSummary, setReportSummary] = useState<string | null>(
    initialReportSummary
  );
  const [xpAwarded, setXpAwarded] = useState(0);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);

  const activeEvidence =
    evidence.find((e) => e.id === selectedEvidenceId) ?? evidence[0];

  function togglePin(id: string) {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  async function revealNextHint() {
    const idx = unlockedHints.length;
    if (idx >= totalHintsCount) return;
    const res = await fetch(`/api/investigations/${investigationId}/hint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hintIndex: idx }),
    });
    const data = await res.json();
    if (res.ok && data.hint) {
      setUnlockedHints((prev) => [...prev, data.hint]);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setChecks(null);

    try {
      const res = await fetch(`/api/investigations/${investigationId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          culpritId,
          compromisedAccount,
          suspiciousIp,
          collectedEvidenceIds: pinnedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to submit case report.");
        return;
      }

      setChecks(data.checks);
      if (data.solved) {
        setSolved(true);
        setReportSummary(data.reportSummary);
        if (data.xpAwarded) setXpAwarded(data.xpAwarded);
        if (data.newlyUnlocked?.length) setNewlyUnlocked(data.newlyUnlocked);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Case Briefing Header */}
      <Card className="border-neutral-800 bg-gradient-to-br from-[#0a0a0a] to-[#0a0a0a]">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="cyan" className="font-mono">
                {caseNumber}
              </Badge>
              <Badge variant="secondary">{category}</Badge>
              <Badge variant={difficultyBadgeVariant(difficulty)}>
                {difficulty}
              </Badge>
              {solved && <Badge variant="default">CASE CLOSED</Badge>}
            </div>
            <span className="text-xs font-mono text-white flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" />+{xpReward} XP
            </span>
          </div>
          <CardTitle className="text-2xl flex items-center gap-2 pt-1">
            <Search className="h-6 w-6 text-white shrink-0" />
            {title}
          </CardTitle>
          <CardDescription className="text-neutral-300 leading-relaxed">
            {briefing}
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Suspects Dossier */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
          <Users className="h-4 w-4 text-neutral-200" />
          Suspects &amp; Persons of Interest
        </h2>
        <div className="grid md:grid-cols-3 gap-4">
          {suspects.map((s) => (
            <Card
              key={s.id}
              className={`cursor-pointer transition-all ${
                culpritId === s.id
                  ? "border-white/40 bg-white/10"
                  : "hover:border-neutral-700"
              }`}
              onClick={() => !solved && setCulpritId(s.id)}
            >
              <CardHeader className="p-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">{s.name}</CardTitle>
                  <Badge variant="secondary" className="text-[10px]">
                    {s.department}
                  </Badge>
                </div>
                <div className="text-xs text-neutral-200">{s.role}</div>
                <p className="text-xs text-neutral-400 pt-1 leading-relaxed">
                  Alibi: {s.alibi}
                </p>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>

      {/* Evidence Board + Artifact Inspector */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
              <FileText className="h-4 w-4 text-white" />
              Evidence Locker ({pinnedIds.length} pinned)
            </h2>
          </div>

          <div className="space-y-2.5">
            {evidence.map((item) => {
              const active = item.id === activeEvidence?.id;
              const pinned = pinnedIds.includes(item.id);
              const compared = compareIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedEvidenceId(item.id)}
                  className={`rounded-xl border p-3.5 cursor-pointer transition-all ${
                    active
                      ? "border-white/40 bg-white/10"
                      : "border-neutral-800 bg-[#0a0a0a] hover:border-neutral-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-neutral-100">
                        {item.title}
                      </div>
                      <div className="text-[11px] font-mono text-neutral-400 mt-0.5">
                        {item.evidence_type.toUpperCase()} &bull; {item.source} &bull;{" "}
                        {item.timestamp_label}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompare(item.id);
                        }}
                        title="Compare side-by-side"
                        className={`rounded p-1.5 text-xs border cursor-pointer ${
                          compared
                            ? "border-white/30 bg-white/10 text-neutral-200"
                            : "border-neutral-800 text-neutral-500 hover:text-neutral-200"
                        }`}
                      >
                        <Columns2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePin(item.id);
                        }}
                        title="Pin to case board"
                        className={`rounded p-1.5 text-xs border cursor-pointer ${
                          pinned
                            ? "border-white/40 bg-white/10 text-white"
                            : "border-neutral-800 text-neutral-500 hover:text-neutral-200"
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {activeEvidence && (
            <Card className="border-neutral-800 bg-[#0a0a0a]">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="cyan" className="font-mono uppercase text-[10px]">
                    {activeEvidence.evidence_type}
                  </Badge>
                  <span className="text-xs font-mono text-neutral-400">
                    {activeEvidence.timestamp_label}
                  </span>
                </div>
                <CardTitle className="text-lg">{activeEvidence.title}</CardTitle>
                <CardDescription className="font-mono text-xs">
                  Source: {activeEvidence.source}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <pre className="rounded-xl border border-neutral-800 bg-[#000000] p-4 text-xs font-mono text-neutral-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {activeEvidence.content}
                </pre>
                {activeEvidence.clue_summary && (
                  <div className="rounded-lg border border-neutral-800 bg-[#0a0a0a] px-3 py-2 text-xs text-neutral-300">
                    <span className="text-neutral-200 font-semibold">Analyst Note: </span>
                    {activeEvidence.clue_summary}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Side-by-side Evidence Comparison */}
          {compareIds.length === 2 && (
            <Card className="border-white/30 bg-[#0a0a0a]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-neutral-200">
                  <Columns2 className="h-4 w-4" />
                  Side-by-Side Evidence Comparison
                </CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-3">
                {compareIds.map((cid) => {
                  const ev = evidence.find((x) => x.id === cid);
                  if (!ev) return null;
                  return (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-neutral-800 bg-[#000000] p-3 space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-neutral-200">{ev.title}</div>
                      <div className="text-[11px] font-mono text-neutral-400">
                        {ev.timestamp_label}
                      </div>
                      <pre className="text-[11px] font-mono text-neutral-300 whitespace-pre-wrap">
                        {ev.content}
                      </pre>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Incident Timeline & Progressive Hints */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-neutral-200" />
              Reconstructed Event Timeline
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {timelineEvents.map((ev, idx) => (
              <div
                key={ev.id}
                className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-[#0a0a0a] px-3 py-2.5 text-xs"
              >
                <span className="h-5 w-5 rounded-full bg-white/10 border border-white/40 text-white font-mono flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="text-neutral-200">{ev.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-neutral-200" />
                Progressive Detective Hints
              </CardTitle>
              <CardDescription>
                {unlockedHints.length} of {totalHintsCount} clues revealed
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={unlockedHints.length >= totalHintsCount || solved}
              onClick={revealNextHint}
            >
              Reveal Next Hint
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {unlockedHints.length === 0 ? (
              <p className="text-xs text-neutral-500">
                Try correlating the evidence logs first. Request a hint if you get stuck.
              </p>
            ) : (
              unlockedHints.map((h, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200"
                >
                  <strong>Clue #{i + 1}:</strong> {h}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Final Investigation Report */}
      {solved && reportSummary ? (
        <Card className="border-white/40 bg-gradient-to-br from-white/10 via-[#0a0a0a] to-[#0a0a0a]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">CASE CLOSED // VERIFIED REPORT</Badge>
              {xpAwarded > 0 && (
                <Badge variant="cyan" className="font-mono">
                  +{xpAwarded} XP Awarded
                </Badge>
              )}
            </div>
            <CardTitle className="text-xl text-white pt-1">
              Investigation Solved
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-neutral-200 leading-relaxed">{reportSummary}</p>
            {newlyUnlocked.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
                <Award className="h-4 w-4 text-neutral-200" />
                <span>Unlocked: {newlyUnlocked.join(", ")}</span>
              </div>
            )}
            <Button asChild variant="outline">
              <Link href="/investigations">
                Back to Case Files
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-neutral-800">
          <CardHeader>
            <CardTitle>Submit Final Investigation Report</CardTitle>
            <CardDescription>
              Identify the perpetrator/source, the compromised account, and the suspicious IP address.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitReport} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
                  {error}
                </div>
              )}

              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">
                    Responsible Culprit / Target
                  </label>
                  <select
                    required
                    value={culpritId}
                    onChange={(e) => setCulpritId(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-neutral-700/80 bg-[#0a0a0a] px-3 py-2 text-sm text-neutral-100"
                  >
                    <option value="">Select suspect...</option>
                    {suspects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">
                    Compromised / Leaking Account
                  </label>
                  <Input
                    required
                    placeholder="e.g. elena.vance"
                    value={compromisedAccount}
                    onChange={(e) => setCompromisedAccount(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-neutral-300">
                    Suspicious IP Address
                  </label>
                  <Input
                    required
                    placeholder="e.g. 198.51.100.204"
                    value={suspiciousIp}
                    onChange={(e) => setSuspiciousIp(e.target.value)}
                  />
                </div>
              </div>

              {checks && (
                <div className="flex flex-wrap gap-3 text-xs">
                  <span
                    className={`flex items-center gap-1 ${
                      checks.culpritCorrect ? "text-white" : "text-neutral-200"
                    }`}
                  >
                    {checks.culpritCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Culprit
                  </span>
                  <span
                    className={`flex items-center gap-1 ${
                      checks.accountCorrect ? "text-white" : "text-neutral-200"
                    }`}
                  >
                    {checks.accountCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Account
                  </span>
                  <span
                    className={`flex items-center gap-1 ${
                      checks.ipCorrect ? "text-white" : "text-neutral-200"
                    }`}
                  >
                    {checks.ipCorrect ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Suspicious IP
                  </span>
                </div>
              )}

              <Button type="submit" disabled={submitting}>
                {submitting ? "Verifying Case Findings..." : "Close Case & Submit Report"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
