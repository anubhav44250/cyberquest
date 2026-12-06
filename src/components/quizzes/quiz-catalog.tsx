"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Clock, Zap, CheckCircle2, ArrowRight, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, difficultyBadgeVariant } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface QuizCatalogItem {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  time_limit_seconds: number;
  xp_reward: number;
  questionCount: number;
  bestPercentage: number | null;
  passed: boolean;
}

const ALL_CATEGORIES = [
  "All",
  "Cybersecurity Fundamentals",
  "Networking and Network Security",
  "Linux Fundamentals",
  "Web Application Security",
  "OWASP Top 10",
  "Cryptography",
  "Ethical Hacking",
  "Digital Forensics",
  "Malware Analysis",
  "Social Engineering",
  "Cloud Security",
  "Incident Response",
];

export function QuizCatalog({ items }: { items: QuizCatalogItem[] }) {
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [category, setCategory] = useState("All");

  const filtered = useMemo(() => {
    return items.filter((q) => {
      const matchDiff = difficulty === "All" || q.difficulty === difficulty;
      const matchCat = category === "All" || q.category === category;
      const matchSearch =
        !search.trim() ||
        q.title.toLowerCase().includes(search.toLowerCase()) ||
        q.category.toLowerCase().includes(search.toLowerCase()) ||
        q.description.toLowerCase().includes(search.toLowerCase());
      return matchDiff && matchCat && matchSearch;
    });
  }, [items, search, difficulty, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-neutral-500 absolute left-3 top-3" />
          <Input
            placeholder="Search quizzes by topic, OWASP, Linux, forensics..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-lg border border-neutral-700/80 bg-[#0a0a0a] px-3 text-sm text-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {ALL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="h-10 rounded-lg border border-neutral-700/80 bg-[#0a0a0a] px-3 text-sm text-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <option value="All">All Difficulties</option>
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-neutral-400">
            No quizzes match your current filter. Try clearing the search or selecting &ldquo;All&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((q) => (
            <Card
              key={q.id}
              className="task-pop-card flex flex-col justify-between"
            >
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <Badge variant="secondary">{q.category}</Badge>
                  <div className="flex items-center gap-2">
                    {q.passed && (
                      <Badge variant="default">
                        <CheckCircle2 className="h-3 w-3" />
                        Passed ({Math.round(q.bestPercentage ?? 0)}%)
                      </Badge>
                    )}
                    <Badge variant={difficultyBadgeVariant(q.difficulty)}>
                      {q.difficulty}
                    </Badge>
                  </div>
                </div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-white shrink-0" />
                  {q.title}
                </CardTitle>
                <CardDescription>{q.description}</CardDescription>
              </CardHeader>

              <CardContent className="pt-0 space-y-4">
                <div className="flex items-center justify-between text-xs text-neutral-400 font-mono border-t border-neutral-800/80 pt-3">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-neutral-200" />
                    {Math.round(q.time_limit_seconds / 60)} min &bull; {q.questionCount} Qs
                  </span>
                  <span className="flex items-center gap-1 text-white font-semibold">
                    <Zap className="h-3.5 w-3.5" />+{q.xp_reward} XP
                  </span>
                </div>

                <Button asChild className="w-full" variant={q.passed ? "outline" : "default"}>
                  <Link href={`/quizzes/${q.id}`}>
                    {q.passed ? "Retake Assessment" : "Start Timed Quiz"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
