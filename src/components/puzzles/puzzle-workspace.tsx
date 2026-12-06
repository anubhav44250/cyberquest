"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Puzzle,
  HelpCircle,
  CheckCircle2,
  XCircle,
  Wrench,
  Zap,
  Award,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

export function PuzzleWorkspace({
  puzzleId,
  title,
  category,
  difficulty,
  prompt,
  workspaceData,
  basePoints,
  initialSolved,
  initialAttempts,
  initialScore,
  initialExplanation,
}: {
  puzzleId: string;
  title: string;
  category: string;
  difficulty: string;
  prompt: string;
  workspaceData: Record<string, unknown>;
  basePoints: number;
  initialSolved: boolean;
  initialAttempts: number;
  initialScore: number;
  initialExplanation: string | null;
}) {
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [solved, setSolved] = useState(initialSolved);
  const [attempts, setAttempts] = useState(initialAttempts);
  const [earnedXp, setEarnedXp] = useState(initialScore);
  const [explanation, setExplanation] = useState<string | null>(initialExplanation);
  const [hint, setHint] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);

  // Built-in Analyst Scratchpad state
  const [scratchInput, setScratchInput] = useState("");
  const [scratchMode, setScratchMode] = useState<
    "base64" | "hex" | "binary" | "caesar" | "xor"
  >("base64");
  const [caesarShift, setCaesarShift] = useState(13);
  const [xorKeyHex, setXorKeyHex] = useState("5A");

  function computeScratchOutput(): string {
    const raw = scratchInput.trim();
    if (!raw) return "";
    try {
      if (scratchMode === "base64") {
        return atob(raw);
      }
      if (scratchMode === "hex") {
        const clean = raw.replace(/[^0-9a-fA-F]/g, "");
        let out = "";
        for (let i = 0; i + 1 < clean.length; i += 2) {
          out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16));
        }
        return out;
      }
      if (scratchMode === "binary") {
        return raw
          .split(/\s+/)
          .filter(Boolean)
          .map((b) => String.fromCharCode(parseInt(b, 2)))
          .join("");
      }
      if (scratchMode === "caesar") {
        return raw.replace(/[a-zA-Z]/g, (ch) => {
          const base = ch >= "a" ? 97 : 65;
          return String.fromCharCode(
            ((ch.charCodeAt(0) - base - caesarShift + 26) % 26) + base
          );
        });
      }
      if (scratchMode === "xor") {
        const keyByte = parseInt(xorKeyHex.replace(/^0x/i, ""), 16) || 0;
        const clean = raw.replace(/[^0-9a-fA-F]/g, "");
        let out = "";
        for (let i = 0; i + 1 < clean.length; i += 2) {
          out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16) ^ keyByte);
        }
        return out;
      }
    } catch {
      return "Unable to decode input with selected method.";
    }
    return "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!answer.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/puzzles/${puzzleId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Submission failed.");
        return;
      }

      setAttempts(data.attempts);
      if (data.isCorrect) {
        setSolved(true);
        setExplanation(data.explanation);
        if (data.xpAwarded > 0) setEarnedXp(data.xpAwarded);
        if (data.newlyUnlocked?.length) setNewlyUnlocked(data.newlyUnlocked);
      } else {
        setFeedback(
          `Incorrect answer (Attempt #${data.attempts}). Verify formatting or use the decoder workbench.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevealHint() {
    if (hint) return;
    const res = await fetch(`/api/puzzles/${puzzleId}/hint`, { method: "POST" });
    const data = await res.json();
    if (res.ok && data.hint) {
      setHint(data.hint);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="cyan">{category}</Badge>
              <Badge variant={difficultyBadgeVariant(difficulty)}>{difficulty}</Badge>
              {solved && <Badge variant="default">SOLVED</Badge>}
            </div>
            <span className="text-xs font-mono text-white flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" />
              Base {basePoints} XP &bull; Attempts: {attempts}
            </span>
          </div>
          <CardTitle className="text-2xl flex items-center gap-2 pt-1">
            <Puzzle className="h-6 w-6 text-white shrink-0" />
            {title}
          </CardTitle>
          <CardDescription className="text-neutral-200 leading-relaxed">
            {prompt}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <pre className="rounded-xl border border-neutral-800 bg-[#000000] p-4 text-xs font-mono text-neutral-200 overflow-x-auto whitespace-pre-wrap leading-relaxed">
            {JSON.stringify(workspaceData, null, 2)}
          </pre>

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleRevealHint}
              disabled={Boolean(hint) || solved}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {hint ? "Hint Revealed" : "Request Hint (-15% XP)"}
            </Button>
          </div>

          {hint && (
            <div className="rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
              <strong>Hint:</strong> {hint}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Interactive Analyst Decoder Workbench */}
      <Card className="border-neutral-800 bg-[#0a0a0a]">
        <CardHeader>
          <CardTitle className="text-sm font-mono flex items-center gap-2 text-neutral-200">
            <Wrench className="h-4 w-4" />
            INTERACTIVE DECODER SCRATCHPAD
          </CardTitle>
          <CardDescription>
            Paste encoded strings, hex bytes, binary, or ciphertext below to test transformations locally.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["base64", "Base64 Decode"],
                ["hex", "Hex -> ASCII"],
                ["binary", "Binary -> ASCII"],
                ["caesar", "Caesar Unshift"],
                ["xor", "Single-Byte XOR"],
              ] as const
            ).map(([mode, label]) => (
              <Button
                key={mode}
                type="button"
                size="sm"
                variant={scratchMode === mode ? "default" : "secondary"}
                onClick={() => setScratchMode(mode)}
              >
                {label}
              </Button>
            ))}
          </div>

          {scratchMode === "caesar" && (
            <div className="flex items-center gap-3 text-xs text-neutral-300">
              <span>Shift: {caesarShift}</span>
              <input
                type="range"
                min={1}
                max={25}
                value={caesarShift}
                onChange={(e) => setCaesarShift(Number(e.target.value))}
                className="accent-white"
              />
            </div>
          )}

          {scratchMode === "xor" && (
            <div className="flex items-center gap-2 max-w-xs">
              <span className="text-xs text-neutral-300 shrink-0">XOR Key (hex):</span>
              <Input
                value={xorKeyHex}
                onChange={(e) => setXorKeyHex(e.target.value)}
                className="h-8 font-mono text-xs"
                placeholder="5A"
              />
            </div>
          )}

          <Textarea
            placeholder="Paste artifact string here..."
            className="font-mono text-xs"
            value={scratchInput}
            onChange={(e) => setScratchInput(e.target.value)}
          />

          {scratchInput.trim() && (
            <div className="rounded-lg border border-neutral-800 bg-[#000000] p-3">
              <div className="text-[11px] font-mono text-neutral-500 mb-1">OUTPUT:</div>
              <div className="font-mono text-xs text-white break-all">
                {computeScratchOutput()}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Answer Submission */}
      {solved && explanation ? (
        <Card className="animate-task-complete border-white/40 bg-gradient-to-br from-white/10 via-[#0a0a0a] to-[#0a0a0a]">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="default">
                <CheckCircle2 className="h-3 w-3" />
                PUZZLE SOLVED
              </Badge>
              {earnedXp > 0 && (
                <Badge variant="cyan" className="font-mono">
                  +{earnedXp} XP Earned
                </Badge>
              )}
            </div>
            <CardTitle className="text-lg text-white pt-1">
              Solution Walkthrough
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-neutral-200 leading-relaxed">{explanation}</p>
            {newlyUnlocked.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
                <Award className="h-4 w-4 text-neutral-200" />
                <span>Unlocked: {newlyUnlocked.join(", ")}</span>
              </div>
            )}
            <Button asChild variant="outline">
              <Link href="/puzzles">
                More Cyber Puzzles
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submit Decoded Flag / Solution</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              {feedback && (
                <div className="flex items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-900 p-3 text-xs text-neutral-200">
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-3">
                <Input
                  required
                  placeholder="Enter exact flag, IP, password, or decoded answer..."
                  className="font-mono"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                />
                <Button type="submit" disabled={submitting} className="shrink-0">
                  {submitting ? "Checking..." : "Submit Answer"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
